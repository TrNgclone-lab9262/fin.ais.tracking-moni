import {
  GoldAlertCondition,
  GoldAlertRule,
  GoldCategory,
  GoldPortfolioState,
  GoldPriceQuote,
  GoldPriceSnapshot,
  MortgageContract,
} from "@/types/finance";
import {
  GOLD_CATEGORY_META,
  GOLD_STORAGE_LABELS,
  GoldPortfolioMetrics,
  computeDomesticPremium,
  computeGoldPortfolioMetrics,
  computeWorldGoldPricePerChiVnd,
  convertGoldUnit,
} from "./goldUnitsAndValuation";

export function createDefaultGoldQuotes(nowIso = "2026-11-20T08:00:00.000Z"): Record<GoldCategory, GoldPriceQuote> {
  return {
    NHAN_9999: {
      category: "NHAN_9999",
      brandLabel: "Nhẫn trơn 9999 (PNJ / SJC)",
      buyPricePerChi: 9_050_000,
      sellPricePerChi: 9_230_000,
      updatedAt: nowIso,
      source: "MANUAL",
    },
    SJC_BAR: {
      category: "SJC_BAR",
      brandLabel: "Vàng miếng SJC",
      buyPricePerChi: 9_150_000,
      sellPricePerChi: 9_380_000,
      updatedAt: nowIso,
      source: "MANUAL",
    },
    GOLD_24K_JEWELRY: {
      category: "GOLD_24K_JEWELRY",
      brandLabel: "Vàng 24K Trang sức",
      buyPricePerChi: 8_920_000,
      sellPricePerChi: 9_180_000,
      updatedAt: nowIso,
      source: "MANUAL",
    },
    GOLD_18K: {
      category: "GOLD_18K",
      brandLabel: "Vàng 18K (750)",
      buyPricePerChi: 6_350_000,
      sellPricePerChi: 6_850_000,
      updatedAt: nowIso,
      source: "MANUAL",
    },
    DIGITAL_GOLD: {
      category: "DIGITAL_GOLD",
      brandLabel: "Vàng tích lũy eGold",
      buyPricePerChi: 9_040_000,
      sellPricePerChi: 9_220_000,
      updatedAt: nowIso,
      source: "MANUAL",
    },
  };
}

export function createDefaultGoldPortfolio(): GoldPortfolioState {
  const nowIso = new Date().toISOString();
  return {
    lots: [],
    sales: [],
    quotes: createDefaultGoldQuotes(nowIso),
    macro: {
      worldXauUsdPerOz: 0,
      usdVndRate: 25_450,
      updatedAt: nowIso,
    },
    dcaPlan: {
      enabled: false,
      targetCategory: "NHAN_9999",
      monthlyTargetChi: 0,
      monthlyBudgetVnd: 0,
      targetAllocationPercentOfNetWorth: 15,
      targetReserveChiFor2027: 0,
    },
    includeInNetWorth: true,
    priceHistory: [],
    alerts: [],
    updatedAt: nowIso,
  };
}

// ============================================================================
// PRIORITY 1, 2 & 3 — GOLD MARKET INTELLIGENCE, NAV HISTORY, ALERTS & AUDIT
// ============================================================================

export const GOLD_ALERT_CONDITION_META: Record<
  GoldAlertCondition,
  { label: string; unit: string; shortLabel: string }
> = {
  TARGET_BID_ABOVE: {
    label: "Giá thu mua (Bid) đạt mục tiêu chốt lời",
    unit: "đ/chỉ",
    shortLabel: "Bid ≥ mục tiêu",
  },
  WORLD_PREMIUM_BELOW_PCT: {
    label: "Chênh lệch Trong nước / Thế giới hạ nhiệt (Vùng mua tốt)",
    unit: "%",
    shortLabel: "Premium ≤ ngưỡng",
  },
  SPREAD_ABOVE_PCT: {
    label: "Biên độ Mua – Bán (Spread) giãn rộng (Tránh bán tháo)",
    unit: "%",
    shortLabel: "Spread ≥ ngưỡng",
  },
  UNREALIZED_PNL_PCT_ABOVE: {
    label: "Lãi tạm tính danh mục đạt ngưỡng khóa lợi nhuận",
    unit: "%",
    shortLabel: "Lãi danh mục ≥ %",
  },
};

export function createDefaultGoldAlerts(_nowIso = new Date().toISOString()): GoldAlertRule[] {
  return [];
}

export function createGoldPriceSnapshot(
  portfolio: GoldPortfolioState,
  nowIso = new Date().toISOString()
): GoldPriceSnapshot {
  const metrics = computeGoldPortfolioMetrics(portfolio);
  return {
    date: nowIso.slice(0, 10),
    recordedAt: nowIso,
    nhan9999BidPerChi: portfolio.quotes.NHAN_9999?.buyPricePerChi || 0,
    nhan9999AskPerChi: portfolio.quotes.NHAN_9999?.sellPricePerChi || 0,
    sjcBidPerChi: portfolio.quotes.SJC_BAR?.buyPricePerChi || 0,
    sjcAskPerChi: portfolio.quotes.SJC_BAR?.sellPricePerChi || 0,
    worldXauUsdPerOz: portfolio.macro.worldXauUsdPerOz,
    usdVndRate: portfolio.macro.usdVndRate,
    portfolioBidValueVnd: metrics.totalLiquidationValueBid,
    portfolioCostBasisVnd: metrics.totalCostBasis,
    totalRemainingChi: metrics.totalRemainingChi,
  };
}

export function upsertGoldPriceSnapshot(
  existing: GoldPriceSnapshot[] | undefined,
  snapshot: GoldPriceSnapshot,
  maxPoints = 90
): GoldPriceSnapshot[] {
  const list = [...(existing ?? [])];
  const idx = list.findIndex((p) => p.date === snapshot.date);
  if (idx >= 0) {
    list[idx] = snapshot;
  } else {
    list.push(snapshot);
  }
  return list
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-maxPoints);
}

export interface GoldNavTimelinePoint {
  date: string;
  label: string;
  costBasisVnd: number;
  bidValueVnd: number;
  unrealizedPnlVnd: number;
  totalChi: number;
  nhanBidPerChi: number;
  source: "LOT_EVENT" | "SNAPSHOT" | "CURRENT";
}

/**
 * Xây dựng chuỗi thời gian NAV thực tế (không dùng dữ liệu ngẫu nhiên):
 * Kết hợp các mốc mua/bán thực tế của từng lô vàng với các snapshot giá đã ghi nhận
 * và điểm định giá hiện tại theo giá Bid.
 */
export function buildGoldNavHistorySeries(
  portfolio: GoldPortfolioState
): GoldNavTimelinePoint[] {
  const pointMap = new Map<string, GoldNavTimelinePoint>();
  const sortedLots = [...portfolio.lots].sort((a, b) =>
    a.purchaseDate.localeCompare(b.purchaseDate)
  );
  const sortedSales = [...portfolio.sales].sort((a, b) =>
    a.saleDate.localeCompare(b.saleDate)
  );

  const eventDates = Array.from(
    new Set([
      ...sortedLots.map((l) => l.purchaseDate),
      ...sortedSales.map((s) => s.saleDate),
    ])
  ).sort((a, b) => a.localeCompare(b));

  const formatShortDate = (isoDate: string): string => {
    const parts = isoDate.split("-");
    if (parts.length !== 3) return isoDate;
    return `${parts[2]}/${parts[1]}/${parts[0].slice(2)}`;
  };

  for (const d of eventDates) {
    let cumChi = 0;
    let cumCost = 0;
    let lastKnownPrice = 0;

    for (const lot of sortedLots) {
      if (lot.purchaseDate > d) break;
      cumChi += lot.quantityChi;
      cumCost += Math.round(lot.quantityChi * lot.unitBuyPricePerChi + (lot.makingFee || 0));
      lastKnownPrice = lot.unitBuyPricePerChi;
    }

    for (const sale of sortedSales) {
      if (sale.saleDate > d) break;
      cumChi = Math.max(0, cumChi - sale.totalSoldChi);
      cumCost = Math.max(0, cumCost - sale.costBasisAllocated);
      lastKnownPrice = sale.unitSellPricePerChi;
    }

    const estBidValue = Math.round(cumChi * lastKnownPrice);
    pointMap.set(d, {
      date: d,
      label: formatShortDate(d),
      costBasisVnd: cumCost,
      bidValueVnd: estBidValue,
      unrealizedPnlVnd: estBidValue - cumCost,
      totalChi: Number(cumChi.toFixed(3)),
      nhanBidPerChi: lastKnownPrice,
      source: "LOT_EVENT",
    });
  }

  for (const snap of portfolio.priceHistory ?? []) {
    pointMap.set(snap.date, {
      date: snap.date,
      label: formatShortDate(snap.date),
      costBasisVnd: snap.portfolioCostBasisVnd,
      bidValueVnd: snap.portfolioBidValueVnd,
      unrealizedPnlVnd: snap.portfolioBidValueVnd - snap.portfolioCostBasisVnd,
      totalChi: snap.totalRemainingChi,
      nhanBidPerChi: snap.nhan9999BidPerChi,
      source: "SNAPSHOT",
    });
  }

  const metrics = computeGoldPortfolioMetrics(portfolio);
  const todayStr = (portfolio.updatedAt || new Date().toISOString()).slice(0, 10);
  pointMap.set(todayStr, {
    date: todayStr,
    label: "Hiện tại",
    costBasisVnd: metrics.totalCostBasis,
    bidValueVnd: metrics.totalLiquidationValueBid,
    unrealizedPnlVnd: metrics.unrealizedPnl,
    totalChi: metrics.totalRemainingChi,
    nhanBidPerChi: portfolio.quotes.NHAN_9999?.buyPricePerChi || metrics.weightedBidPerChi,
    source: "CURRENT",
  });

  return Array.from(pointMap.values()).sort((a, b) => a.date.localeCompare(b.date));
}

export interface EvaluatedGoldAlert {
  rule: GoldAlertRule;
  triggered: boolean;
  currentValue: number;
  currentValueLabel: string;
  thresholdLabel: string;
  severity: "OPPORTUNITY" | "WARNING" | "PROFIT_TARGET";
  summary: string;
}

export function evaluateGoldAlerts(
  portfolio: GoldPortfolioState,
  metricsInput?: GoldPortfolioMetrics
): EvaluatedGoldAlert[] {
  const metrics = metricsInput ?? computeGoldPortfolioMetrics(portfolio);
  const rules = portfolio.alerts ?? createDefaultGoldAlerts(portfolio.updatedAt);

  return rules.map((rule) => {
    const quote = portfolio.quotes[rule.category] || portfolio.quotes.NHAN_9999;
    const premium = computeDomesticPremium(quote, portfolio.macro);
    const catLabel = GOLD_CATEGORY_META[rule.category].shortLabel;

    if (rule.condition === "TARGET_BID_ABOVE") {
      const currentValue = quote.buyPricePerChi;
      const triggered = rule.enabled && currentValue >= rule.threshold;
      return {
        rule,
        triggered,
        currentValue,
        currentValueLabel: `${(currentValue / 1_000_000).toFixed(2)} tr/chỉ`,
        thresholdLabel: `≥ ${(rule.threshold / 1_000_000).toFixed(2)} tr/chỉ`,
        severity: "PROFIT_TARGET",
        summary: triggered
          ? `${catLabel} giá thu mua đạt ${(currentValue / 1_000_000).toFixed(2)} tr/chỉ — đã chạm mục tiêu chốt lời.`
          : `Còn thiếu ${Math.max(0, Math.round((rule.threshold - currentValue) / 1000)).toLocaleString("vi-VN")}k/chỉ để đạt ngưỡng chốt lời.`,
      };
    }

    if (rule.condition === "WORLD_PREMIUM_BELOW_PCT") {
      const currentValue = premium.premiumOverWorldPct;
      const triggered = rule.enabled && currentValue <= rule.threshold;
      return {
        rule,
        triggered,
        currentValue,
        currentValueLabel: `${currentValue > 0 ? "+" : ""}${currentValue.toFixed(1)}%`,
        thresholdLabel: `≤ +${rule.threshold}%`,
        severity: "OPPORTUNITY",
        summary: triggered
          ? `Chênh lệch ${catLabel}/Thế giới đang ở ${currentValue.toFixed(1)}% (vùng hợp lý để tích sản DCA).`
          : `Chênh lệch hiện ở +${currentValue.toFixed(1)}%, cao hơn ngưỡng mua đẹp (${rule.threshold}%).`,
      };
    }

    if (rule.condition === "SPREAD_ABOVE_PCT") {
      const currentValue = premium.spreadPct;
      const triggered = rule.enabled && currentValue >= rule.threshold;
      return {
        rule,
        triggered,
        currentValue,
        currentValueLabel: `${currentValue.toFixed(2)}%`,
        thresholdLabel: `≥ ${rule.threshold}%`,
        severity: "WARNING",
        summary: triggered
          ? `Biên độ Mua–Bán ${catLabel} giãn lên ${currentValue.toFixed(2)}% — cân nhắc tránh chốt bán gấp.`
          : `Spread ${catLabel} ở mức ${currentValue.toFixed(2)}% (an toàn dưới ngưỡng ${rule.threshold}%).`,
      };
    }

    const currentValue = metrics.unrealizedPnlPct;
    const triggered = rule.enabled && currentValue >= rule.threshold;
    return {
      rule,
      triggered,
      currentValue,
      currentValueLabel: `${currentValue > 0 ? "+" : ""}${currentValue.toFixed(1)}%`,
      thresholdLabel: `≥ +${rule.threshold}%`,
      severity: "PROFIT_TARGET",
      summary: triggered
        ? `Danh mục đang lãi tạm tính +${currentValue.toFixed(1)}% — đạt mốc khóa lợi nhuận.`
        : `Lãi tạm tính hiện tại ${currentValue.toFixed(1)}% so với mốc mục tiêu +${rule.threshold}%.`,
    };
  });
}

export interface GoldVsMortgageBenchmarkResult {
  weightedAvgHoldingDays: number;
  actualSimpleReturnPct: number;
  actualAnnualizedReturnPct: number;
  skyoneFixedRatePct: number;
  skyoneFloatingRatePct: number;
  bankDepositRatePct: number;
  prepaymentPenaltyPct: number;
  currentSpreadPct: number;
  /** Tốc độ tăng giá vàng tối thiểu (%/năm) cần đạt để GIỮ VÀNG có lợi hơn BÁN VÀNG TRẢ NỢ TRƯỚC HẠN */
  breakEvenGoldGrowthVsFloatingPct: number;
  breakEvenGoldGrowthVsFixedPct: number;
  projectedGoldValue1YrVnd: number;
  projectedInterestSaved1YrIfPrepayVnd: number;
  netAdvantageHoldingGold1YrVnd: number;
  verdict: "HOLD_GOLD" | "NEUTRAL" | "PREPAY_MORTGAGE";
  verdictTitle: string;
  verdictDetail: string;
}

export function computeGoldVsMortgageBenchmark(
  portfolio: GoldPortfolioState,
  metricsInput?: GoldPortfolioMetrics,
  skyoneLoan?: MortgageContract | null,
  options?: {
    expectedGoldGrowthPct?: number;
    bankDepositRatePct?: number;
    prepaymentPenaltyPct?: number;
    referenceDateIso?: string;
  }
): GoldVsMortgageBenchmarkResult {
  const metrics = metricsInput ?? computeGoldPortfolioMetrics(portfolio);
  const refDateMs = Date.parse(
    options?.referenceDateIso || portfolio.updatedAt || new Date().toISOString()
  );

  let weightedDaysNum = 0;
  let totalBasisWeight = 0;
  for (const ev of metrics.lotEvaluations) {
    const buyMs = Date.parse(ev.lot.purchaseDate);
    if (!Number.isFinite(buyMs) || ev.remainingCostBasis <= 0) continue;
    const days = Math.max(15, Math.round((refDateMs - buyMs) / (1000 * 60 * 60 * 24)));
    weightedDaysNum += days * ev.remainingCostBasis;
    totalBasisWeight += ev.remainingCostBasis;
  }
  const weightedAvgHoldingDays =
    totalBasisWeight > 0 ? Math.round(weightedDaysNum / totalBasisWeight) : 180;
  const yearsHeld = Math.max(0.15, weightedAvgHoldingDays / 365);

  const actualSimpleReturnPct = metrics.unrealizedPnlPct;
  const growthFactor = Math.max(0.1, 1 + actualSimpleReturnPct / 100);
  const actualAnnualizedReturnPct = Number(
    ((Math.pow(growthFactor, 1 / yearsHeld) - 1) * 100).toFixed(2)
  );

  const skyoneFixedRatePct = skyoneLoan?.fixedInterestRate ?? 5.5;
  const skyoneFloatingRatePct = Number(
    ((skyoneLoan?.floatingBaseRate ?? 7.0) + (skyoneLoan?.floatingSpread ?? 3.5)).toFixed(2)
  );
  const bankDepositRatePct = options?.bankDepositRatePct ?? 6.0;
  const prepaymentPenaltyPct = options?.prepaymentPenaltyPct ?? 1.0;

  const currentSpreadPct =
    metrics.totalAskReplacementValue > 0
      ? Number(((metrics.totalSpreadCostVnd / metrics.totalAskReplacementValue) * 100).toFixed(2))
      : 1.95;

  const breakEvenGoldGrowthVsFloatingPct = Number(
    Math.max(0, skyoneFloatingRatePct - prepaymentPenaltyPct).toFixed(2)
  );
  const breakEvenGoldGrowthVsFixedPct = Number(
    Math.max(0, skyoneFixedRatePct - prepaymentPenaltyPct).toFixed(2)
  );

  const expectedGoldGrowthPct = options?.expectedGoldGrowthPct ?? 9.0;
  const capitalVnd = metrics.totalLiquidationValueBid;
  const projectedGoldGain1YrVnd = Math.round(capitalVnd * (expectedGoldGrowthPct / 100));
  const projectedGoldValue1YrVnd = capitalVnd + projectedGoldGain1YrVnd;
  const projectedInterestSaved1YrIfPrepayVnd = Math.round(
    capitalVnd * (breakEvenGoldGrowthVsFloatingPct / 100)
  );
  const netAdvantageHoldingGold1YrVnd =
    projectedGoldGain1YrVnd - projectedInterestSaved1YrIfPrepayVnd;

  let verdict: GoldVsMortgageBenchmarkResult["verdict"] = "NEUTRAL";
  let verdictTitle = "Cân bằng giữa Giữ Vàng và Trả gốc SKYONE";
  let verdictDetail = `Kỳ vọng tăng giá vàng (${expectedGoldGrowthPct}%/năm) đang xấp xỉ ngưỡng hòa vốn lãi thả nổi sau phí phạt (${breakEvenGoldGrowthVsFloatingPct}%/năm). Nên chia đôi: giữ phần lõi phòng vệ, chốt một phần khi hết ân hạn 08/2028.`;

  if (expectedGoldGrowthPct >= breakEvenGoldGrowthVsFloatingPct + 1.5) {
    verdict = "HOLD_GOLD";
    verdictTitle = "Ưu tiên Giữ Vàng tích sản — Chi phí lãi vay thấp hơn kỳ vọng vàng";
    verdictDetail = `Kỳ vọng tăng giá vàng (${expectedGoldGrowthPct}%/năm) cao hơn ngưỡng hòa vốn trả nợ thả nổi (${breakEvenGoldGrowthVsFloatingPct}%/năm) và lãi cố định (${skyoneFixedRatePct}%/năm). Chỉ nên bán đúng số chỉ thiếu cho Nội thất Q3/2027.`;
  } else if (expectedGoldGrowthPct <= breakEvenGoldGrowthVsFloatingPct - 1.5) {
    verdict = "PREPAY_MORTGAGE";
    verdictTitle = "Cân nhắc Chốt một phần Vàng để tất toán gốc khi sang lãi thả nổi";
    verdictDetail = `Lãi vay thả nổi SKYONE (${skyoneFloatingRatePct}%/năm, hòa vốn ${breakEvenGoldGrowthVsFloatingPct}%/năm sau phí phạt) cao hơn kỳ vọng tăng giá vàng (${expectedGoldGrowthPct}%/năm). Bán vàng trả gốc tại mốc 08/2028 mang lại mức tiết kiệm chắc chắn không rủi ro.`;
  }

  return {
    weightedAvgHoldingDays,
    actualSimpleReturnPct,
    actualAnnualizedReturnPct,
    skyoneFixedRatePct,
    skyoneFloatingRatePct,
    bankDepositRatePct,
    prepaymentPenaltyPct,
    currentSpreadPct,
    breakEvenGoldGrowthVsFloatingPct,
    breakEvenGoldGrowthVsFixedPct,
    projectedGoldValue1YrVnd,
    projectedInterestSaved1YrIfPrepayVnd,
    netAdvantageHoldingGold1YrVnd,
    verdict,
    verdictTitle,
    verdictDetail,
  };
}

export interface NetWorthAllocationGuardrail {
  actualSharePct: number;
  targetSharePct: number;
  minBandPct: number;
  maxBandPct: number;
  deviationPct: number;
  status: "UNDERWEIGHT" | "BALANCED" | "OVERWEIGHT";
  deltaVndToTarget: number;
  deltaChiToTarget: number;
  headline: string;
}

export function computeNetWorthAllocationGuardrail(
  goldBidValueVnd: number,
  totalHouseholdNetWorthVnd: number,
  targetPct: number,
  nhan9999BidPerChiVnd: number
): NetWorthAllocationGuardrail {
  const safeNetWorth = Math.max(0, totalHouseholdNetWorthVnd);
  const safeTarget = Math.max(5, Math.min(50, targetPct || 15));
  const minBandPct = Math.max(0, safeTarget - 5);
  const maxBandPct = Math.min(60, safeTarget + 5);
  const actualSharePct =
    safeNetWorth > 0 ? Number(((goldBidValueVnd / safeNetWorth) * 100).toFixed(1)) : 0;
  const deviationPct = Number((actualSharePct - safeTarget).toFixed(1));

  const targetGoldVnd = Math.round(safeNetWorth * (safeTarget / 100));
  const deltaVndToTarget = targetGoldVnd - goldBidValueVnd;
  const deltaChiToTarget =
    nhan9999BidPerChiVnd > 0
      ? Number((Math.abs(deltaVndToTarget) / nhan9999BidPerChiVnd).toFixed(2))
      : 0;

  let status: NetWorthAllocationGuardrail["status"] = "BALANCED";
  let headline = `Tỷ trọng Vàng (${actualSharePct}%) nằm trong vùng an toàn ${minBandPct}% – ${maxBandPct}% Tài sản ròng.`;
  if (actualSharePct < minBandPct) {
    status = "UNDERWEIGHT";
    headline = `Tỷ trọng Vàng (${actualSharePct}%) thấp hơn mục tiêu ${safeTarget}% — có thể DCA thêm khoảng ${deltaChiToTarget} chỉ.`;
  } else if (actualSharePct > maxBandPct) {
    status = "OVERWEIGHT";
    headline = `Tỷ trọng Vàng (${actualSharePct}%) vượt trần ${maxBandPct}% — thuận lợi chốt lời ~${deltaChiToTarget} chỉ cho Quỹ nhận nhà.`;
  }

  return {
    actualSharePct,
    targetSharePct: safeTarget,
    minBandPct,
    maxBandPct,
    deviationPct,
    status,
    deltaVndToTarget,
    deltaChiToTarget,
    headline,
  };
}

const CSV_FORMULA_PREFIX_RE = /^[=+\-@\t\r]/;

/**
 * Bảo vệ chống CSV Formula Injection (CWE-1236) + escape RFC-4180 chuẩn Excel / Google Sheets.
 */
function escapeGoldCsv(val: string): string {
  const safeVal = CSV_FORMULA_PREFIX_RE.test(val) ? `'${val}` : val;
  return `"${safeVal.replace(/"/g, '""')}"`;
}

export interface GoldVaultCsvOptions {
  includeSoldLots?: boolean;
  maskSensitive?: boolean;
  generatedAtIso?: string;
}

/**
 * Hàm thuần túy (zero DOM) dựng nội dung CSV kiểm kê Kho Vàng (UTF-8 BOM, chống CWE-1236)
 * hỗ trợ tùy chọn xuất cả lô đã bán hết & che ẩn thông tin nhạy cảm khi bật Privacy Mode.
 */
export function buildGoldVaultCsvContent(
  portfolio: GoldPortfolioState,
  metricsInput?: GoldPortfolioMetrics,
  options?: GoldVaultCsvOptions
): string {
  const metrics = metricsInput ?? computeGoldPortfolioMetrics(portfolio);
  const includeSoldLots = options?.includeSoldLots ?? false;
  const maskSensitive = options?.maskSensitive ?? false;
  const generatedAt = options?.generatedAtIso ?? portfolio.updatedAt ?? new Date().toISOString();
  const worldPerChi = computeWorldGoldPricePerChiVnd(portfolio.macro);

  const maskText = (text: string | undefined): string => {
    if (!text) return "";
    return maskSensitive ? "•••" : text;
  };
  const maskMoney = (amount: number): string => (maskSensitive ? "•••" : String(amount));

  const metadataRows = [
    [
      escapeGoldCsv("BÁO CÁO KIỂM KÊ KHO TÍCH SẢN VÀNG — HOME MONI"),
      escapeGoldCsv(`Ngày xuất: ${generatedAt.slice(0, 10)}`),
      escapeGoldCsv(`XAU/USD: ${portfolio.macro.worldXauUsdPerOz} USD/oz`),
      escapeGoldCsv(`USD/VND: ${portfolio.macro.usdVndRate}`),
      escapeGoldCsv(`Quy đổi TG/chỉ: ${worldPerChi} VND`),
    ].join(","),
    "",
  ];

  const headers = [
    "STT",
    "Phân loại",
    "Thương hiệu",
    "Trạng thái",
    "Độ tinh khiết",
    "Số seri",
    "Mã hóa đơn/Chứng nhận",
    "Cửa hàng mua",
    "Ngày mua",
    "Số chỉ gốc",
    "Còn nắm giữ (chỉ)",
    "Còn nắm giữ (lượng)",
    "Còn nắm giữ (gram)",
    "Giá mua/chỉ (VND)",
    "Tiền công (VND)",
    "Giá vốn còn lại (VND)",
    "Giá Bid hiện tại/chỉ (VND)",
    "Giá trị thu mua Bid (VND)",
    "Lãi/Lỗ tạm tính (VND)",
    "Lãi/Lỗ (%)",
    "Nơi cất giữ",
    "Ghi chú",
  ];

  const activeRows = metrics.lotEvaluations.map((ev, idx) =>
    [
      String(idx + 1),
      escapeGoldCsv(GOLD_CATEGORY_META[ev.lot.category].label),
      escapeGoldCsv(ev.lot.brand),
      escapeGoldCsv(ev.lot.status),
      escapeGoldCsv(ev.lot.purityLabel || ""),
      escapeGoldCsv(maskText(ev.lot.serialNumber)),
      escapeGoldCsv(maskText(ev.lot.certificateCode)),
      escapeGoldCsv(maskText(ev.lot.storeName)),
      escapeGoldCsv(ev.lot.purchaseDate),
      String(ev.lot.quantityChi),
      String(ev.lot.remainingChi),
      String(convertGoldUnit(ev.lot.remainingChi, "CHI", "LUONG", 4)),
      String(convertGoldUnit(ev.lot.remainingChi, "CHI", "GRAM", 3)),
      maskMoney(ev.lot.unitBuyPricePerChi),
      maskMoney(ev.lot.makingFee || 0),
      maskMoney(ev.remainingCostBasis),
      String(ev.currentBidPerChi),
      maskMoney(ev.liquidationValueBid),
      maskMoney(ev.unrealizedPnl),
      `${ev.unrealizedPnlPct}%`,
      escapeGoldCsv(GOLD_STORAGE_LABELS[ev.lot.storageLocation]),
      escapeGoldCsv(maskText(ev.lot.invoiceNote)),
    ].join(",")
  );

  const soldRows: string[] = [];
  if (includeSoldLots) {
    const soldLots = portfolio.lots.filter((l) => l.remainingChi <= 0.0001 || l.status === "SOLD");
    soldLots.forEach((lot, idx) => {
      const quote = portfolio.quotes[lot.category];
      soldRows.push(
        [
          String(activeRows.length + idx + 1),
          escapeGoldCsv(GOLD_CATEGORY_META[lot.category].label),
          escapeGoldCsv(lot.brand),
          escapeGoldCsv("SOLD"),
          escapeGoldCsv(lot.purityLabel || ""),
          escapeGoldCsv(maskText(lot.serialNumber)),
          escapeGoldCsv(maskText(lot.certificateCode)),
          escapeGoldCsv(maskText(lot.storeName)),
          escapeGoldCsv(lot.purchaseDate),
          String(lot.quantityChi),
          "0",
          "0",
          "0",
          maskMoney(lot.unitBuyPricePerChi),
          maskMoney(lot.makingFee || 0),
          "0",
          String(quote?.buyPricePerChi ?? 0),
          "0",
          "0",
          "0%",
          escapeGoldCsv(GOLD_STORAGE_LABELS[lot.storageLocation]),
          escapeGoldCsv(maskText(lot.invoiceNote)),
        ].join(",")
      );
    });
  }

  const rows: string[] = [...activeRows, ...soldRows];

  rows.push(
    [
      "",
      escapeGoldCsv("TỔNG CỘNG DANH MỤC ĐANG NẮM GIỮ"),
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      String(metrics.totalRemainingChi),
      String(convertGoldUnit(metrics.totalRemainingChi, "CHI", "LUONG", 4)),
      String(convertGoldUnit(metrics.totalRemainingChi, "CHI", "GRAM", 3)),
      maskMoney(metrics.weightedAvgCostPerChi),
      "",
      maskMoney(metrics.totalCostBasis),
      String(metrics.weightedBidPerChi),
      maskMoney(metrics.totalLiquidationValueBid),
      maskMoney(metrics.unrealizedPnl),
      `${metrics.unrealizedPnlPct}%`,
      "",
      "",
    ].join(",")
  );

  if (portfolio.sales.length > 0) {
    rows.push("");
    rows.push(escapeGoldCsv("LỊCH SỬ BÁN / CHỐT LỜI ĐÃ THỰC HIỆN"));
    rows.push(
      [
        "Ngày bán",
        "Loại vàng",
        "Phương thức",
        "Số chỉ bán",
        "Giá bán Bid/chỉ (VND)",
        "Tiền thu về (VND)",
        "Giá vốn phân bổ (VND)",
        "Lãi/Lỗ thực nhận (VND)",
        "Mục đích",
        "Ghi chú",
      ]
        .map(escapeGoldCsv)
        .join(",")
    );
    for (const s of portfolio.sales) {
      rows.push(
        [
          escapeGoldCsv(s.saleDate),
          escapeGoldCsv(GOLD_CATEGORY_META[s.category].label),
          escapeGoldCsv(s.allocationMode || "FIFO"),
          String(s.totalSoldChi),
          String(s.unitSellPricePerChi),
          maskMoney(s.totalProceeds),
          maskMoney(s.costBasisAllocated),
          maskMoney(s.realizedPnl),
          escapeGoldCsv(s.purpose),
          escapeGoldCsv(maskText(s.note)),
        ].join(",")
      );
    }
  }

  return (
    "\uFEFF" +
    [...metadataRows, headers.map(escapeGoldCsv).join(","), ...rows].join("\r\n")
  );
}

export function exportGoldVaultToCsv(
  portfolio: GoldPortfolioState,
  metricsInput?: GoldPortfolioMetrics,
  options?: GoldVaultCsvOptions
): void {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  const csvContent = buildGoldVaultCsvContent(portfolio, metricsInput, options);
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `gold_vault_audit_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportSelectedGoldLotsToCsv(
  portfolio: GoldPortfolioState,
  selectedLotIds: readonly string[],
  options?: GoldVaultCsvOptions
): void {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  const idSet = new Set(selectedLotIds);
  const selectedLots = portfolio.lots.filter((l) => idSet.has(l.id));
  if (selectedLots.length === 0) return;

  const filteredPortfolio: GoldPortfolioState = {
    ...portfolio,
    lots: selectedLots,
    sales: [],
  };
  const filteredMetrics = computeGoldPortfolioMetrics(filteredPortfolio);
  const csvContent = buildGoldVaultCsvContent(
    filteredPortfolio,
    filteredMetrics,
    { ...options, includeSoldLots: false }
  );
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `gold_vault_selected_${selectedLots.length}_lots_${new Date()
    .toISOString()
    .slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

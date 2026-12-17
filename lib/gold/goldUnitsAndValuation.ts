import {
  FamilyMember,
  GoldCategory,
  GoldLiquidationStrategy,
  GoldLot,
  GoldMacroContext,
  GoldPortfolioState,
  GoldPriceQuote,
  GoldStorageLocation,
} from "@/types/finance";

export const GRAMS_PER_LUONG = 37.5;
export const GRAMS_PER_CHI = 3.75;
export const CHI_PER_LUONG = 10;
export const PHAN_PER_CHI = 10;
export const LY_PER_CHI = 100;
export const MICRO_CHI_SCALE = 10_000; // 1 chỉ = 10.000 vi-chỉ (1e-4 chỉ = 0.01 ly)
export const GRAMS_PER_TROY_OZ = 31.1034768;
export const TROY_OZ_PER_LUONG = GRAMS_PER_LUONG / GRAMS_PER_TROY_OZ; // ~1.205653027

export const GOLD_CATEGORY_META: Record<
  GoldCategory,
  { label: string; shortLabel: string; color: string; defaultBrand: string }
> = {
  NHAN_9999: {
    label: "Nhẫn trơn 9999",
    shortLabel: "Nhẫn 9999",
    color: "#D97706",
    defaultBrand: "PNJ / SJC 9999",
  },
  SJC_BAR: {
    label: "Vàng miếng SJC",
    shortLabel: "SJC Miếng",
    color: "#B45309",
    defaultBrand: "SJC",
  },
  GOLD_24K_JEWELRY: {
    label: "Vàng 24K Trang sức",
    shortLabel: "24K TS",
    color: "#F59E0B",
    defaultBrand: "PNJ 24K",
  },
  GOLD_18K: {
    label: "Vàng 18K (750)",
    shortLabel: "Vàng 18K",
    color: "#92400E",
    defaultBrand: "PNJ 18K",
  },
  DIGITAL_GOLD: {
    label: "Vàng tích lũy / Chứng chỉ",
    shortLabel: "Tích lũy",
    color: "#0284C7",
    defaultBrand: "DOJI eGold",
  },
};

export const GOLD_STORAGE_LABELS: Record<GoldStorageLocation, string> = {
  HOME_SAFE: "Két gia đình",
  BANK_VAULT: "Gửi két ngân hàng",
  STORE_KEEP: "Gửi giữ hộ tại tiệm",
  PARENTS: "Gửi nhà nội/ngoại",
};

/**
 * Làm tròn thập phân chuẩn xác bằng phép dịch mũ chuỗi (decimal shift),
 * loại bỏ hoàn toàn lỗi làm tròn nhị phân IEEE-754 (ví dụ: 1.005 -> 1.01, 35.855 -> 35.86, 0.1 + 0.2 -> 0.3).
 */
export function roundGoldDecimal(value: number, precision = 4): number {
  if (!Number.isFinite(value) || value === 0) return 0;
  const safePrecision = Math.max(0, Math.min(8, Math.trunc(precision)));
  const sign = value < 0 ? -1 : 1;
  const cleaned = Number(Math.abs(value).toPrecision(12));
  const str = cleaned.toString();
  let shifted: number;
  if (str.includes("e") || str.includes("E")) {
    const [mantissa, expStr] = str.toLowerCase().split("e");
    const newExp = Number(expStr) + safePrecision;
    shifted = Number(`${mantissa}e${newExp}`);
  } else {
    shifted = Number(`${str}e${safePrecision}`);
  }
  const roundedInt = Math.round(shifted);
  if (roundedInt === 0) return 0;
  const unshifted = Number(`${roundedInt}e-${safePrecision}`);
  const result = sign * unshifted;
  return Object.is(result, -0) ? 0 : result;
}

/**
 * Chuyển đổi số chỉ sang số nguyên tỷ lệ vi-chỉ (1 chỉ = 10.000 vi-chỉ)
 * để cộng/trừ sổ cái tồn kho hoàn toàn bằng số nguyên, không trôi sai số thập phân.
 */
export function toMicroChi(chi: number): number {
  if (!Number.isFinite(chi) || chi === 0) return 0;
  const normalized = roundGoldDecimal(chi, 4);
  return Math.round(Number(`${normalized}e4`));
}

export function fromMicroChi(microChi: number): number {
  if (!Number.isFinite(microChi) || microChi === 0) return 0;
  return roundGoldDecimal(microChi / MICRO_CHI_SCALE, 4);
}

export function sumChiExact(values: readonly number[]): number {
  let totalMicro = 0;
  for (const val of values) {
    totalMicro += toMicroChi(val);
  }
  return fromMicroChi(totalMicro);
}

export function subtractChiExact(a: number, b: number): number {
  return fromMicroChi(toMicroChi(a) - toMicroChi(b));
}

export type GoldWeightUnit = "CHI" | "LUONG" | "PHAN" | "LY" | "GRAM" | "TROY_OZ";

/**
 * Quy đổi nội bộ sang đơn vị Chỉ giữ nguyên độ chính xác IEEE-754 (không làm tròn sớm),
 * loại bỏ hoàn toàn sai số làm tròn kép (Zero Double-Rounding).
 */
function toExactChi(value: number, from: GoldWeightUnit): number {
  if (!Number.isFinite(value) || value < 0) return 0;
  switch (from) {
    case "CHI":
      return value;
    case "LUONG":
      return value * CHI_PER_LUONG;
    case "PHAN":
      return value / PHAN_PER_CHI;
    case "LY":
      return value / LY_PER_CHI;
    case "GRAM":
      return value / GRAMS_PER_CHI;
    case "TROY_OZ":
      return (value * GRAMS_PER_TROY_OZ) / GRAMS_PER_CHI;
  }
}

function fromExactChi(exactChi: number, to: GoldWeightUnit): number {
  if (!Number.isFinite(exactChi) || exactChi < 0) return 0;
  switch (to) {
    case "CHI":
      return exactChi;
    case "LUONG":
      return exactChi / CHI_PER_LUONG;
    case "PHAN":
      return exactChi * PHAN_PER_CHI;
    case "LY":
      return exactChi * LY_PER_CHI;
    case "GRAM":
      return exactChi * GRAMS_PER_CHI;
    case "TROY_OZ":
      return (exactChi * GRAMS_PER_CHI) / GRAMS_PER_TROY_OZ;
  }
}

export function chiToLuong(chi: number, precision = 4): number {
  return roundGoldDecimal(fromExactChi(toExactChi(chi, "CHI"), "LUONG"), precision);
}

export function luongToChi(luong: number, precision = 4): number {
  return roundGoldDecimal(toExactChi(luong, "LUONG"), precision);
}

export function chiToGrams(chi: number, precision = 3): number {
  return roundGoldDecimal(fromExactChi(toExactChi(chi, "CHI"), "GRAM"), precision);
}

export function chiToPhan(chi: number, precision = 2): number {
  return roundGoldDecimal(fromExactChi(toExactChi(chi, "CHI"), "PHAN"), precision);
}

export function chiToLy(chi: number, precision = 2): number {
  return roundGoldDecimal(fromExactChi(toExactChi(chi, "CHI"), "LY"), precision);
}

export function chiToTroyOz(chi: number, precision = 4): number {
  return roundGoldDecimal(fromExactChi(toExactChi(chi, "CHI"), "TROY_OZ"), precision);
}

export function gramsToChi(grams: number, precision = 4): number {
  return roundGoldDecimal(toExactChi(grams, "GRAM"), precision);
}

export function phanToChi(phan: number, precision = 4): number {
  return roundGoldDecimal(toExactChi(phan, "PHAN"), precision);
}

export function lyToChi(ly: number, precision = 4): number {
  return roundGoldDecimal(toExactChi(ly, "LY"), precision);
}

export function troyOzToChi(oz: number, precision = 4): number {
  return roundGoldDecimal(toExactChi(oz, "TROY_OZ"), precision);
}

export function convertGoldUnit(
  value: number,
  from: GoldWeightUnit,
  to: GoldWeightUnit,
  precision?: number
): number {
  if (!Number.isFinite(value) || value < 0) return 0;
  const defaultPrecision =
    to === "GRAM" ? 3 : to === "PHAN" || to === "LY" ? 2 : 4;
  const targetPrecision = precision ?? defaultPrecision;
  if (from === to) return roundGoldDecimal(value, targetPrecision);
  const exactChi = toExactChi(value, from);
  const exactTarget = fromExactChi(exactChi, to);
  return roundGoldDecimal(exactTarget, targetPrecision);
}

export interface VietnameseGoldUnitDecomposition {
  luong: number;
  chi: number;
  phan: number;
  ly: number;
}

/**
 * Tách trọng lượng theo Chỉ sang bộ đơn vị đo lường vật lý Việt Nam (Lượng · Chỉ · Phân · Ly)
 * bằng số học nguyên theo đơn vị Ly (1 chỉ = 100 ly) để chống sai số dấu phẩy động.
 */
export function decomposeChiToVietnameseUnits(chi: number): VietnameseGoldUnitDecomposition {
  if (!Number.isFinite(chi) || chi <= 0) {
    return { luong: 0, chi: 0, phan: 0, ly: 0 };
  }
  const totalLy = Math.round(chi * LY_PER_CHI);
  const luong = Math.floor(totalLy / (CHI_PER_LUONG * LY_PER_CHI));
  const remAfterLuong = totalLy % (CHI_PER_LUONG * LY_PER_CHI);
  const chiPart = Math.floor(remAfterLuong / LY_PER_CHI);
  const remAfterChi = remAfterLuong % LY_PER_CHI;
  const phan = Math.floor(remAfterChi / 10);
  const ly = remAfterChi % 10;
  return { luong, chi: chiPart, phan, ly };
}

export function formatChiWeight(chi: number, masked = false): string {
  if (masked) return "••• chỉ";
  const rounded = Math.round(chi * 100) / 100;
  return `${rounded.toLocaleString("vi-VN", { maximumFractionDigits: 2 })} chỉ`;
}

export function formatLuongWeight(chi: number, masked = false): string {
  if (masked) return "••• lượng";
  const luong = chi / CHI_PER_LUONG;
  return `${luong.toLocaleString("vi-VN", { maximumFractionDigits: 2 })} lượng`;
}

export function computeWorldGoldPricePerChiVnd(macro: GoldMacroContext): number {
  if (macro.worldXauUsdPerOz <= 0 || macro.usdVndRate <= 0) return 0;
  const perLuong = macro.worldXauUsdPerOz * macro.usdVndRate * TROY_OZ_PER_LUONG;
  return Math.round(perLuong / CHI_PER_LUONG);
}

export interface DomesticPremiumMetric {
  category: GoldCategory;
  worldPricePerChiVnd: number;
  domesticAskPerChiVnd: number;
  domesticBidPerChiVnd: number;
  spreadPerChiVnd: number;
  spreadPct: number;
  premiumOverWorldVnd: number;
  premiumOverWorldPct: number;
  riskLevel: "LOW" | "MODERATE" | "HIGH";
}

export function computeDomesticPremium(
  quote: GoldPriceQuote,
  macro: GoldMacroContext
): DomesticPremiumMetric {
  const worldPricePerChiVnd = computeWorldGoldPricePerChiVnd(macro);
  const spreadPerChiVnd = Math.max(0, quote.sellPricePerChi - quote.buyPricePerChi);
  const spreadPct =
    quote.sellPricePerChi > 0 ? (spreadPerChiVnd / quote.sellPricePerChi) * 100 : 0;
  const premiumOverWorldVnd = quote.sellPricePerChi - worldPricePerChiVnd;
  const premiumOverWorldPct =
    worldPricePerChiVnd > 0 ? (premiumOverWorldVnd / worldPricePerChiVnd) * 100 : 0;

  let riskLevel: "LOW" | "MODERATE" | "HIGH" = "LOW";
  if (premiumOverWorldPct >= 12 || spreadPct >= 3.5) {
    riskLevel = "HIGH";
  } else if (premiumOverWorldPct >= 6 || spreadPct >= 2.2) {
    riskLevel = "MODERATE";
  }

  return {
    category: quote.category,
    worldPricePerChiVnd,
    domesticAskPerChiVnd: quote.sellPricePerChi,
    domesticBidPerChiVnd: quote.buyPricePerChi,
    spreadPerChiVnd,
    spreadPct: Number(spreadPct.toFixed(2)),
    premiumOverWorldVnd,
    premiumOverWorldPct: Number(premiumOverWorldPct.toFixed(2)),
    riskLevel,
  };
}

export function getLotRemainingCostBasis(lot: GoldLot): number {
  if (lot.quantityChi <= 0 || lot.remainingChi <= 0) return 0;
  const totalOriginalCost = lot.quantityChi * lot.unitBuyPricePerChi + (lot.makingFee || 0);
  const ratio = Math.min(1, lot.remainingChi / lot.quantityChi);
  return Math.round(totalOriginalCost * ratio);
}

export interface GoldLotEvaluation {
  lot: GoldLot;
  remainingCostBasis: number;
  wacPerChi: number;
  currentBidPerChi: number;
  currentAskPerChi: number;
  liquidationValueBid: number;
  unrealizedPnl: number;
  unrealizedPnlPct: number;
  trueBreakevenAskPerChi: number;
  spreadPerChi: number;
}

export interface GoldCategoryBreakdown {
  category: GoldCategory;
  label: string;
  color: string;
  remainingChi: number;
  costBasis: number;
  liquidationValueBid: number;
  unrealizedPnl: number;
  sharePct: number;
}

export interface GoldPortfolioMetrics {
  totalRemainingChi: number;
  totalRemainingLuong: number;
  totalRemainingGrams: number;
  totalRemainingTroyOz: number;
  totalCostBasis: number;
  totalLiquidationValueBid: number;
  totalAskReplacementValue: number;
  totalSpreadCostVnd: number;
  unrealizedPnl: number;
  unrealizedPnlPct: number;
  realizedPnl: number;
  combinedPnl: number;
  weightedAvgCostPerChi: number;
  weightedBidPerChi: number;
  weightedSpreadPerChi: number;
  trueBreakevenAskPerChi: number;
  holdingLotCount: number;
  lotEvaluations: GoldLotEvaluation[];
  byCategory: GoldCategoryBreakdown[];
  byMember: Record<FamilyMember, { chi: number; liquidationValue: number }>;
  byStorage: Record<GoldStorageLocation, { chi: number; liquidationValue: number }>;
  worldPricePerChiVnd: number;
  nhan9999Premium: DomesticPremiumMetric;
  sjcPremium: DomesticPremiumMetric;
  dcaProgressPct: number;
  netWorthSharePct: number;
}

export function computeGoldPortfolioMetrics(
  portfolio: GoldPortfolioState,
  totalHouseholdNetWorthVnd = 0
): GoldPortfolioMetrics {
  const activeLots = portfolio.lots.filter((l) => l.remainingChi > 0 && l.status !== "SOLD");

  let totalRemainingChi = 0;
  let totalCostBasis = 0;
  let totalLiquidationValueBid = 0;
  let totalAskReplacementValue = 0;

  const byMember: Record<FamilyMember, { chi: number; liquidationValue: number }> = {
    HUSBAND: { chi: 0, liquidationValue: 0 },
    WIFE: { chi: 0, liquidationValue: 0 },
    SHARED: { chi: 0, liquidationValue: 0 },
  };

  const byStorage: Record<GoldStorageLocation, { chi: number; liquidationValue: number }> = {
    HOME_SAFE: { chi: 0, liquidationValue: 0 },
    BANK_VAULT: { chi: 0, liquidationValue: 0 },
    STORE_KEEP: { chi: 0, liquidationValue: 0 },
    PARENTS: { chi: 0, liquidationValue: 0 },
  };

  const categoryMap = new Map<
    GoldCategory,
    { remainingChi: number; costBasis: number; liquidationValueBid: number }
  >();

  const lotEvaluations: GoldLotEvaluation[] = activeLots.map((lot) => {
    const quote = portfolio.quotes[lot.category] || portfolio.quotes.NHAN_9999;
    const currentBidPerChi = quote?.buyPricePerChi || 0;
    const currentAskPerChi = quote?.sellPricePerChi || currentBidPerChi;
    const spreadPerChi = Math.max(0, currentAskPerChi - currentBidPerChi);
    const remainingCostBasis = getLotRemainingCostBasis(lot);
    const wacPerChi = lot.remainingChi > 0 ? Math.round(remainingCostBasis / lot.remainingChi) : 0;
    const liquidationValueBid = Math.round(lot.remainingChi * currentBidPerChi);
    const askReplacement = Math.round(lot.remainingChi * currentAskPerChi);
    const unrealizedPnl = liquidationValueBid - remainingCostBasis;
    const unrealizedPnlPct =
      remainingCostBasis > 0 ? (unrealizedPnl / remainingCostBasis) * 100 : 0;

    totalRemainingChi += lot.remainingChi;
    totalCostBasis += remainingCostBasis;
    totalLiquidationValueBid += liquidationValueBid;
    totalAskReplacementValue += askReplacement;

    byMember[lot.memberId].chi += lot.remainingChi;
    byMember[lot.memberId].liquidationValue += liquidationValueBid;

    byStorage[lot.storageLocation].chi += lot.remainingChi;
    byStorage[lot.storageLocation].liquidationValue += liquidationValueBid;

    const prevCat = categoryMap.get(lot.category) || {
      remainingChi: 0,
      costBasis: 0,
      liquidationValueBid: 0,
    };
    categoryMap.set(lot.category, {
      remainingChi: prevCat.remainingChi + lot.remainingChi,
      costBasis: prevCat.costBasis + remainingCostBasis,
      liquidationValueBid: prevCat.liquidationValueBid + liquidationValueBid,
    });

    return {
      lot,
      remainingCostBasis,
      wacPerChi,
      currentBidPerChi,
      currentAskPerChi,
      liquidationValueBid,
      unrealizedPnl,
      unrealizedPnlPct: Number(unrealizedPnlPct.toFixed(2)),
      trueBreakevenAskPerChi: wacPerChi + spreadPerChi,
      spreadPerChi,
    };
  });

  const realizedPnl = portfolio.sales.reduce((sum, s) => sum + s.realizedPnl, 0);
  const unrealizedPnl = totalLiquidationValueBid - totalCostBasis;
  const unrealizedPnlPct = totalCostBasis > 0 ? (unrealizedPnl / totalCostBasis) * 100 : 0;
  const totalSpreadCostVnd = Math.max(0, totalAskReplacementValue - totalLiquidationValueBid);
  const weightedAvgCostPerChi =
    totalRemainingChi > 0 ? Math.round(totalCostBasis / totalRemainingChi) : 0;
  const weightedBidPerChi =
    totalRemainingChi > 0 ? Math.round(totalLiquidationValueBid / totalRemainingChi) : 0;
  const weightedSpreadPerChi =
    totalRemainingChi > 0 ? Math.round(totalSpreadCostVnd / totalRemainingChi) : 0;
  const trueBreakevenAskPerChi = weightedAvgCostPerChi + weightedSpreadPerChi;

  const byCategory: GoldCategoryBreakdown[] = Array.from(categoryMap.entries())
    .map(([category, agg]) => ({
      category,
      label: GOLD_CATEGORY_META[category].label,
      color: GOLD_CATEGORY_META[category].color,
      remainingChi: Number(agg.remainingChi.toFixed(3)),
      costBasis: agg.costBasis,
      liquidationValueBid: agg.liquidationValueBid,
      unrealizedPnl: agg.liquidationValueBid - agg.costBasis,
      sharePct:
        totalLiquidationValueBid > 0
          ? Number(((agg.liquidationValueBid / totalLiquidationValueBid) * 100).toFixed(1))
          : 0,
    }))
    .sort((a, b) => b.liquidationValueBid - a.liquidationValueBid);

  const worldPricePerChiVnd = computeWorldGoldPricePerChiVnd(portfolio.macro);
  const nhan9999Premium = computeDomesticPremium(portfolio.quotes.NHAN_9999, portfolio.macro);
  const sjcPremium = computeDomesticPremium(portfolio.quotes.SJC_BAR, portfolio.macro);

  const dcaProgressPct =
    portfolio.dcaPlan.targetReserveChiFor2027 > 0
      ? Math.min(
          100,
          Number(((totalRemainingChi / portfolio.dcaPlan.targetReserveChiFor2027) * 100).toFixed(1))
        )
      : 0;

  const netWorthSharePct =
    totalHouseholdNetWorthVnd > 0
      ? Number(((totalLiquidationValueBid / totalHouseholdNetWorthVnd) * 100).toFixed(1))
      : 0;

  return {
    totalRemainingChi: Number(totalRemainingChi.toFixed(3)),
    totalRemainingLuong: chiToLuong(totalRemainingChi),
    totalRemainingGrams: chiToGrams(totalRemainingChi),
    totalRemainingTroyOz: chiToTroyOz(totalRemainingChi),
    totalCostBasis,
    totalLiquidationValueBid,
    totalAskReplacementValue,
    totalSpreadCostVnd,
    unrealizedPnl,
    unrealizedPnlPct: Number(unrealizedPnlPct.toFixed(2)),
    realizedPnl,
    combinedPnl: unrealizedPnl + realizedPnl,
    weightedAvgCostPerChi,
    weightedBidPerChi,
    weightedSpreadPerChi,
    trueBreakevenAskPerChi,
    holdingLotCount: activeLots.length,
    lotEvaluations,
    byCategory,
    byMember,
    byStorage,
    worldPricePerChiVnd,
    nhan9999Premium,
    sjcPremium,
    dcaProgressPct,
    netWorthSharePct,
  };
}

export interface GoldLiquidationPlanStep {
  lotId: string;
  brand: string;
  category: GoldCategory;
  purchaseDate: string;
  sellChi: number;
  lotRemainingAfterChi: number;
  bidPricePerChi: number;
  proceedsVnd: number;
  costBasisAllocatedVnd: number;
  realizedPnlVnd: number;
  spreadPct: number;
}

export interface GoldLiquidationSimulationResult {
  targetCashVnd: number;
  strategy: GoldLiquidationStrategy;
  steps: GoldLiquidationPlanStep[];
  totalSellChi: number;
  totalProceedsVnd: number;
  totalCostBasisVnd: number;
  totalRealizedPnlVnd: number;
  remainingChiAfterSale: number;
  remainingLiquidationValueVnd: number;
  shortfallVnd: number;
  isFullyCovered: boolean;
}

export function simulateGoldLiquidation(
  portfolio: GoldPortfolioState,
  targetCashVnd: number,
  strategy: GoldLiquidationStrategy = "MIN_SPREAD_FIRST"
): GoldLiquidationSimulationResult {
  const metrics = computeGoldPortfolioMetrics(portfolio);
  const safeTarget = Math.max(0, Math.round(targetCashVnd));

  if (safeTarget === 0 || metrics.lotEvaluations.length === 0) {
    return {
      targetCashVnd: safeTarget,
      strategy,
      steps: [],
      totalSellChi: 0,
      totalProceedsVnd: 0,
      totalCostBasisVnd: 0,
      totalRealizedPnlVnd: 0,
      remainingChiAfterSale: metrics.totalRemainingChi,
      remainingLiquidationValueVnd: metrics.totalLiquidationValueBid,
      shortfallVnd: safeTarget,
      isFullyCovered: safeTarget === 0,
    };
  }

  const sorted = [...metrics.lotEvaluations].sort((a, b) => {
    if (strategy === "FIFO") {
      return a.lot.purchaseDate.localeCompare(b.lot.purchaseDate);
    }
    if (strategy === "HIGHEST_PROFIT_FIRST") {
      return b.unrealizedPnlPct - a.unrealizedPnlPct;
    }
    // MIN_SPREAD_FIRST: ưu tiên lô có % spread thấp nhất (Nhẫn 9999 ít thiệt spread), sau đó đến lãi cao hơn
    const spreadPctA = a.currentAskPerChi > 0 ? a.spreadPerChi / a.currentAskPerChi : 1;
    const spreadPctB = b.currentAskPerChi > 0 ? b.spreadPerChi / b.currentAskPerChi : 1;
    if (Math.abs(spreadPctA - spreadPctB) > 0.002) {
      return spreadPctA - spreadPctB;
    }
    return b.unrealizedPnlPct - a.unrealizedPnlPct;
  });

  let remainingNeed = safeTarget;
  const steps: GoldLiquidationPlanStep[] = [];
  let totalSellChi = 0;
  let totalProceedsVnd = 0;
  let totalCostBasisVnd = 0;

  for (const item of sorted) {
    if (remainingNeed <= 0) break;
    if (item.currentBidPerChi <= 0 || item.lot.remainingChi <= 0) continue;

    // Làm tròn theo bước 0.5 chỉ (vì vàng vật chất nhẫn 9999 tối thiểu bán lẻ 0.5 chỉ, hoặc hết lô)
    const rawNeededChi = remainingNeed / item.currentBidPerChi;
    const steppedChi = Math.ceil(rawNeededChi * 2) / 2;
    const sellChi = Math.min(item.lot.remainingChi, Math.max(0.5, steppedChi));
    const sellRatio = sellChi / item.lot.remainingChi;

    const proceedsVnd = Math.round(sellChi * item.currentBidPerChi);
    const costBasisAllocatedVnd = Math.round(item.remainingCostBasis * sellRatio);
    const realizedPnlVnd = proceedsVnd - costBasisAllocatedVnd;
    const spreadPct =
      item.currentAskPerChi > 0
        ? Number(((item.spreadPerChi / item.currentAskPerChi) * 100).toFixed(2))
        : 0;

    steps.push({
      lotId: item.lot.id,
      brand: item.lot.brand,
      category: item.lot.category,
      purchaseDate: item.lot.purchaseDate,
      sellChi: Number(sellChi.toFixed(3)),
      lotRemainingAfterChi: Number(Math.max(0, item.lot.remainingChi - sellChi).toFixed(3)),
      bidPricePerChi: item.currentBidPerChi,
      proceedsVnd,
      costBasisAllocatedVnd,
      realizedPnlVnd,
      spreadPct,
    });

    totalSellChi += sellChi;
    totalProceedsVnd += proceedsVnd;
    totalCostBasisVnd += costBasisAllocatedVnd;
    remainingNeed = Math.max(0, safeTarget - totalProceedsVnd);
  }

  return {
    targetCashVnd: safeTarget,
    strategy,
    steps,
    totalSellChi: Number(totalSellChi.toFixed(3)),
    totalProceedsVnd,
    totalCostBasisVnd,
    totalRealizedPnlVnd: totalProceedsVnd - totalCostBasisVnd,
    remainingChiAfterSale: Number(Math.max(0, metrics.totalRemainingChi - totalSellChi).toFixed(3)),
    remainingLiquidationValueVnd: Math.max(0, metrics.totalLiquidationValueBid - totalProceedsVnd),
    shortfallVnd: Math.max(0, safeTarget - totalProceedsVnd),
    isFullyCovered: totalProceedsVnd >= safeTarget,
  };
}

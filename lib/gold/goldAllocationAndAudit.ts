import {
  GoldCategory,
  GoldLot,
  GoldPortfolioState,
  GoldPriceSnapshot,
  GoldSaleAllocation,
  GoldSaleEvent,
} from "@/types/finance";
import {
  GOLD_CATEGORY_META,
  GoldPortfolioMetrics,
  computeGoldPortfolioMetrics,
  computeWorldGoldPricePerChiVnd,
  fromMicroChi,
  getLotRemainingCostBasis,
  roundGoldDecimal,
  toMicroChi,
} from "./goldUnitsAndValuation";

export function allocateFifoGoldSale(
  lots: GoldLot[],
  category: GoldCategory,
  sellChi: number
): { allocations: GoldSaleAllocation[]; updatedLots: GoldLot[]; ok: boolean; error?: string } {
  const candidates = lots
    .filter((l) => l.category === category && l.remainingChi > 0 && l.status !== "SOLD")
    .sort((a, b) => a.purchaseDate.localeCompare(b.purchaseDate));

  const available = candidates.reduce((s, l) => s + l.remainingChi, 0);
  if (sellChi <= 0 || sellChi > available + 0.0001) {
    return {
      allocations: [],
      updatedLots: lots,
      ok: false,
      error: `Số chỉ bán (${sellChi} chỉ) vượt quá tồn kho khả dụng (${available.toFixed(2)} chỉ).`,
    };
  }

  let left = sellChi;
  const allocations: GoldSaleAllocation[] = [];
  const updateMap = new Map<string, { remainingChi: number; status: GoldLot["status"] }>();

  for (const lot of candidates) {
    if (left <= 0.0001) break;
    const take = Math.min(lot.remainingChi, left);
    const remainingBasis = getLotRemainingCostBasis(lot);
    const allocatedBasis = Math.round(remainingBasis * (take / lot.remainingChi));
    const nextRemaining = Number(Math.max(0, lot.remainingChi - take).toFixed(4));

    allocations.push({
      lotId: lot.id,
      soldChi: Number(take.toFixed(4)),
      costBasisAllocated: allocatedBasis,
    });
    updateMap.set(lot.id, {
      remainingChi: nextRemaining,
      status: nextRemaining <= 0.0001 ? "SOLD" : "PARTIAL_SOLD",
    });

    left = Number(Math.max(0, left - take).toFixed(4));
  }

  const nowIso = new Date().toISOString();
  const updatedLots = lots.map((lot) => {
    const patch = updateMap.get(lot.id);
    if (!patch) return lot;
    return {
      ...lot,
      remainingChi: patch.remainingChi,
      status: patch.status,
      updatedAt: nowIso,
    };
  });

  return { allocations, updatedLots, ok: true };
}

export function allocateSpecificLotSale(
  lots: GoldLot[],
  lotId: string,
  sellChi: number
): { allocations: GoldSaleAllocation[]; updatedLots: GoldLot[]; ok: boolean; error?: string } {
  const target = lots.find((l) => l.id === lotId);
  if (!target || target.remainingChi <= 0) {
    return { allocations: [], updatedLots: lots, ok: false, error: "Không tìm thấy lô vàng khả dụng." };
  }
  if (sellChi <= 0 || sellChi > target.remainingChi + 0.0001) {
    return {
      allocations: [],
      updatedLots: lots,
      ok: false,
      error: `Lô này chỉ còn ${target.remainingChi} chỉ.`,
    };
  }

  const remainingBasis = getLotRemainingCostBasis(target);
  const allocatedBasis = Math.round(remainingBasis * (sellChi / target.remainingChi));
  const nextRemaining = Number(Math.max(0, target.remainingChi - sellChi).toFixed(4));
  const nowIso = new Date().toISOString();

  const updatedLots = lots.map((lot) =>
    lot.id === lotId
      ? {
          ...lot,
          remainingChi: nextRemaining,
          status: nextRemaining <= 0.0001 ? ("SOLD" as const) : ("PARTIAL_SOLD" as const),
          updatedAt: nowIso,
        }
      : lot
  );

  return {
    allocations: [
      {
        lotId,
        soldChi: Number(sellChi.toFixed(4)),
        costBasisAllocated: allocatedBasis,
      },
    ],
    updatedLots,
    ok: true,
  };
}

/**
 * Xuất bán theo phương pháp Bình quân gia quyền (WAC — Weighted Average Cost):
 * Tính đơn giá vốn bình quân trên toàn bộ tồn kho đang nắm giữ của loại vàng,
 * trừ khối lượng theo thứ tự cũ -> mới nhưng phân bổ giá vốn chính xác theo đơn giá WAC.
 */
export function allocateWacGoldSale(
  lots: GoldLot[],
  category: GoldCategory,
  sellChi: number
): {
  allocations: GoldSaleAllocation[];
  updatedLots: GoldLot[];
  wacPerChi: number;
  ok: boolean;
  error?: string;
} {
  const candidates = lots
    .filter((l) => l.category === category && l.remainingChi > 0 && l.status !== "SOLD")
    .sort((a, b) => a.purchaseDate.localeCompare(b.purchaseDate));

  const available = candidates.reduce((s, l) => s + l.remainingChi, 0);
  if (sellChi <= 0 || sellChi > available + 0.0001) {
    return {
      allocations: [],
      updatedLots: lots,
      wacPerChi: 0,
      ok: false,
      error: `Số chỉ bán (${sellChi} chỉ) vượt quá tồn kho khả dụng (${available.toFixed(2)} chỉ).`,
    };
  }

  const totalCategoryBasis = candidates.reduce(
    (sum, lot) => sum + getLotRemainingCostBasis(lot),
    0
  );
  const wacPerChi = available > 0 ? totalCategoryBasis / available : 0;

  let left = sellChi;
  const allocations: GoldSaleAllocation[] = [];
  const updateMap = new Map<string, { remainingChi: number; status: GoldLot["status"] }>();

  for (const lot of candidates) {
    if (left <= 0.0001) break;
    const take = Math.min(lot.remainingChi, left);
    const allocatedBasis = Math.round(take * wacPerChi);
    const nextRemaining = Number(Math.max(0, lot.remainingChi - take).toFixed(4));

    allocations.push({
      lotId: lot.id,
      soldChi: Number(take.toFixed(4)),
      costBasisAllocated: allocatedBasis,
    });
    updateMap.set(lot.id, {
      remainingChi: nextRemaining,
      status: nextRemaining <= 0.0001 ? "SOLD" : "PARTIAL_SOLD",
    });

    left = Number(Math.max(0, left - take).toFixed(4));
  }

  const nowIso = new Date().toISOString();
  const updatedLots = lots.map((lot) => {
    const patch = updateMap.get(lot.id);
    if (!patch) return lot;
    return {
      ...lot,
      remainingChi: patch.remainingChi,
      status: patch.status,
      updatedAt: nowIso,
    };
  });

  return {
    allocations,
    updatedLots,
    wacPerChi: Math.round(wacPerChi),
    ok: true,
  };
}

/**
 * Thực thi bán nhiều lô 1 lượt từ danh sách bước mô phỏng thanh khoản.
 */
export function allocateBatchGoldSale(
  lots: GoldLot[],
  steps: Array<{ lotId: string; sellChi: number }>
): { allocations: GoldSaleAllocation[]; updatedLots: GoldLot[]; ok: boolean; error?: string } {
  if (steps.length === 0) {
    return { allocations: [], updatedLots: lots, ok: false, error: "Chưa có lô nào trong kế hoạch bán." };
  }
  let workingLots = [...lots];
  const allAllocations: GoldSaleAllocation[] = [];

  for (const step of steps) {
    const res = allocateSpecificLotSale(workingLots, step.lotId, step.sellChi);
    if (!res.ok) {
      return { allocations: [], updatedLots: lots, ok: false, error: res.error };
    }
    workingLots = res.updatedLots;
    allAllocations.push(...res.allocations);
  }

  return { allocations: allAllocations, updatedLots: workingLots, ok: true };
}

/**
 * Hoàn tác một sự kiện bán vàng: cộng trả chính xác remainingChi về từng lô bị trừ và cập nhật status.
 */
export function revertGoldSaleAllocation(
  lots: GoldLot[],
  saleEvent: GoldSaleEvent
): GoldLot[] {
  const restoreMap = new Map<string, number>();
  for (const alloc of saleEvent.allocations) {
    restoreMap.set(alloc.lotId, (restoreMap.get(alloc.lotId) || 0) + alloc.soldChi);
  }
  const nowIso = new Date().toISOString();
  return lots.map((lot) => {
    const restoreChi = restoreMap.get(lot.id);
    if (!restoreChi) return lot;
    const nextRemaining = Number(
      Math.min(lot.quantityChi, lot.remainingChi + restoreChi).toFixed(4)
    );
    const nextStatus: GoldLot["status"] =
      nextRemaining >= lot.quantityChi - 0.0001
        ? "HOLDING"
        : nextRemaining > 0.0001
          ? "PARTIAL_SOLD"
          : "SOLD";
    return {
      ...lot,
      remainingChi: nextRemaining,
      status: nextStatus,
      updatedAt: nowIso,
    };
  });
}

export interface GoldIntegrityIssue {
  code: string;
  severity: "WARNING" | "ERROR";
  message: string;
  entityId?: string;
}

export interface GoldIntegrityAuditReport {
  ok: boolean;
  errorCount: number;
  warningCount: number;
  issues: GoldIntegrityIssue[];
  summary: string;
}

/**
 * Kiểm toán toàn vẹn kế toán kho vàng chuẩn Bank-Grade theo đủ 7 nhóm bất biến:
 * 1. Định luật bảo toàn sổ cái: quantityChi - sum(soldAllocations) === remainingChi
 * 2. Biên tồn kho lô: 0 <= remainingChi <= quantityChi
 * 3. Nhất quán trạng thái lô: HOLDING / PARTIAL_SOLD / SOLD
 * 4. Toàn vẹn sự kiện bán: tổng phân bổ, phương trình P&L, tham chiếu lô mồ côi
 * 5. Tính duy nhất định danh: lot.id, sale.id, priceHistory.date
 * 6. Hợp lý bảng giá & vĩ mô: Bid <= Ask, giá dương hữu hạn, tỷ giá hợp lệ
 * 7. Chi phí & khối lượng lô hợp lệ: quantityChi > 0, unitBuyPricePerChi > 0, makingFee >= 0
 */
export function verifyGoldPortfolioIntegrity(
  portfolio: GoldPortfolioState
): GoldIntegrityAuditReport {
  const issues: GoldIntegrityIssue[] = [];
  const lotIds = new Set<string>();
  const duplicateLotIds = new Set<string>();
  const soldByLotId = new Map<string, number>();

  for (const lot of portfolio.lots) {
    if (lotIds.has(lot.id)) {
      if (!duplicateLotIds.has(lot.id)) {
        duplicateLotIds.add(lot.id);
        issues.push({
          code: "DUPLICATE_LOT_ID",
          severity: "ERROR",
          entityId: lot.id,
          message: `Phát hiện mã lô vàng trùng lặp (${lot.id}).`,
        });
      }
    } else {
      lotIds.add(lot.id);
    }
  }

  const saleIds = new Set<string>();
  const duplicateSaleIds = new Set<string>();
  for (const sale of portfolio.sales) {
    if (saleIds.has(sale.id)) {
      if (!duplicateSaleIds.has(sale.id)) {
        duplicateSaleIds.add(sale.id);
        issues.push({
          code: "DUPLICATE_SALE_ID",
          severity: "ERROR",
          entityId: sale.id,
          message: `Phát hiện mã giao dịch bán vàng trùng lặp (${sale.id}).`,
        });
      }
    } else {
      saleIds.add(sale.id);
    }

    const sumAlloc = sale.allocations.reduce((s, a) => s + a.soldChi, 0);
    if (Math.abs(sumAlloc - sale.totalSoldChi) > 0.0005) {
      issues.push({
        code: "SALE_ALLOCATION_SUM_MISMATCH",
        severity: "ERROR",
        entityId: sale.id,
        message: `Giao dịch bán ${sale.saleDate} có tổng phân bổ (${roundGoldDecimal(sumAlloc, 4)} chỉ) khác tổng số chỉ bán (${sale.totalSoldChi} chỉ).`,
      });
    }

    const expectedPnl = sale.totalProceeds - sale.costBasisAllocated;
    if (Math.abs(expectedPnl - sale.realizedPnl) > 5) {
      issues.push({
        code: "SALE_PNL_EQUATION_MISMATCH",
        severity: "ERROR",
        entityId: sale.id,
        message: `Giao dịch bán ${sale.saleDate} sai phương trình P&L (Thu về - Giá vốn lệch ${Math.round(Math.abs(expectedPnl - sale.realizedPnl)).toLocaleString("vi-VN")}đ).`,
      });
    }

    for (const alloc of sale.allocations) {
      if (!lotIds.has(alloc.lotId)) {
        issues.push({
          code: "ORPHAN_SALE_ALLOCATION",
          severity: "WARNING",
          entityId: sale.id,
          message: `Giao dịch bán ${sale.saleDate} tham chiếu lô đã bị xóa (${alloc.lotId}).`,
        });
      } else {
        soldByLotId.set(alloc.lotId, (soldByLotId.get(alloc.lotId) ?? 0) + alloc.soldChi);
      }
    }
  }

  for (const lot of portfolio.lots) {
    if (!Number.isFinite(lot.quantityChi) || lot.quantityChi <= 0) {
      issues.push({
        code: "NON_POSITIVE_LOT_QUANTITY",
        severity: "ERROR",
        entityId: lot.id,
        message: `Lô ${lot.brand} có khối lượng gốc không hợp lệ (${lot.quantityChi} chỉ).`,
      });
    }
    if (!Number.isFinite(lot.unitBuyPricePerChi) || lot.unitBuyPricePerChi <= 0) {
      issues.push({
        code: "NON_POSITIVE_UNIT_PRICE",
        severity: "ERROR",
        entityId: lot.id,
        message: `Lô ${lot.brand} có đơn giá mua không hợp lệ (${lot.unitBuyPricePerChi}).`,
      });
    }
    if (!Number.isFinite(lot.makingFee) || lot.makingFee < 0) {
      issues.push({
        code: "NEGATIVE_MAKING_FEE",
        severity: "ERROR",
        entityId: lot.id,
        message: `Lô ${lot.brand} có tiền công âm (${lot.makingFee}).`,
      });
    }

    if (lot.remainingChi < -0.0001) {
      issues.push({
        code: "NEGATIVE_REMAINING",
        severity: "ERROR",
        entityId: lot.id,
        message: `Lô ${lot.brand} có tồn kho âm (${lot.remainingChi} chỉ).`,
      });
    }
    if (lot.remainingChi > lot.quantityChi + 0.0001) {
      issues.push({
        code: "REMAINING_EXCEEDS_ORIGINAL",
        severity: "ERROR",
        entityId: lot.id,
        message: `Lô ${lot.brand} có tồn kho (${lot.remainingChi} chỉ) lớn hơn số mua gốc (${lot.quantityChi} chỉ).`,
      });
    }

    const soldFromLot = soldByLotId.get(lot.id) ?? 0;
    const expectedRemaining = Math.max(0, lot.quantityChi - soldFromLot);
    if (Math.abs(expectedRemaining - lot.remainingChi) > 0.0005) {
      issues.push({
        code: "LEDGER_CONSERVATION_MISMATCH",
        severity: "ERROR",
        entityId: lot.id,
        message: `Lô ${lot.brand} lệch sổ cái: mua ${lot.quantityChi} - đã bán ${roundGoldDecimal(soldFromLot, 4)} = ${roundGoldDecimal(expectedRemaining, 4)} chỉ, nhưng đang lưu ${lot.remainingChi} chỉ.`,
      });
    }

    if (lot.remainingChi <= 0.0001 && lot.status !== "SOLD") {
      issues.push({
        code: "STATUS_MISMATCH_SOLD",
        severity: "WARNING",
        entityId: lot.id,
        message: `Lô ${lot.brand} đã bán hết nhưng trạng thái đang là ${lot.status} (cần SOLD).`,
      });
    } else if (
      lot.quantityChi > 0 &&
      Math.abs(lot.remainingChi - lot.quantityChi) <= 0.0001 &&
      lot.status !== "HOLDING"
    ) {
      issues.push({
        code: "STATUS_MISMATCH_HOLDING",
        severity: "WARNING",
        entityId: lot.id,
        message: `Lô ${lot.brand} còn nguyên khối lượng gốc nhưng trạng thái đang là ${lot.status} (cần HOLDING).`,
      });
    } else if (
      lot.remainingChi > 0.0001 &&
      lot.remainingChi < lot.quantityChi - 0.0001 &&
      lot.status !== "PARTIAL_SOLD"
    ) {
      issues.push({
        code: "STATUS_MISMATCH_PARTIAL",
        severity: "WARNING",
        entityId: lot.id,
        message: `Lô ${lot.brand} đã bán một phần nhưng trạng thái đang là ${lot.status} (cần PARTIAL_SOLD).`,
      });
    }
  }

  if (portfolio.priceHistory && portfolio.priceHistory.length > 1) {
    const seenDates = new Set<string>();
    const dupDates = new Set<string>();
    for (const snap of portfolio.priceHistory) {
      if (seenDates.has(snap.date)) {
        if (!dupDates.has(snap.date)) {
          dupDates.add(snap.date);
          issues.push({
            code: "DUPLICATE_PRICE_SNAPSHOT_DATE",
            severity: "WARNING",
            entityId: snap.date,
            message: `Lịch sử giá vàng bị trùng mốc ngày ${snap.date}.`,
          });
        }
      } else {
        seenDates.add(snap.date);
      }
    }
  }

  for (const cat of Object.keys(portfolio.quotes) as GoldCategory[]) {
    const quote = portfolio.quotes[cat];
    if (!quote) continue;
    if (
      !Number.isFinite(quote.buyPricePerChi) ||
      !Number.isFinite(quote.sellPricePerChi) ||
      quote.buyPricePerChi <= 0 ||
      quote.sellPricePerChi <= 0
    ) {
      issues.push({
        code: "INVALID_QUOTE_PRICE",
        severity: "ERROR",
        entityId: cat,
        message: `Bảng giá ${GOLD_CATEGORY_META[cat]?.shortLabel || cat} chứa giá Bid/Ask không hợp lệ.`,
      });
    } else if (quote.buyPricePerChi > quote.sellPricePerChi) {
      issues.push({
        code: "INVERTED_BID_ASK_SPREAD",
        severity: "ERROR",
        entityId: cat,
        message: `Bảng giá ${GOLD_CATEGORY_META[cat]?.shortLabel || cat} bị đảo chiều (Giá mua vào Bid > Giá bán ra Ask).`,
      });
    }
  }

  if (
    !portfolio.macro ||
    !Number.isFinite(portfolio.macro.worldXauUsdPerOz) ||
    portfolio.macro.worldXauUsdPerOz <= 0 ||
    !Number.isFinite(portfolio.macro.usdVndRate) ||
    portfolio.macro.usdVndRate <= 0
  ) {
    issues.push({
      code: "INVALID_MACRO_RATE",
      severity: "WARNING",
      entityId: "macro",
      message: "Thông số vĩ mô XAU/USD hoặc tỷ giá USD/VND không hợp lệ.",
    });
  }

  const errorCount = issues.filter((i) => i.severity === "ERROR").length;
  const warningCount = issues.filter((i) => i.severity === "WARNING").length;
  const ok = errorCount === 0;
  const summary =
    errorCount === 0 && warningCount === 0
      ? "Sổ cái Kho Vàng đạt chuẩn toàn vẹn tuyệt đối (0 lỗi · 0 cảnh báo)."
      : errorCount === 0
        ? `Sổ cái hợp lệ (0 lỗi nghiêm trọng · ${warningCount} cảnh báo cần lưu ý).`
        : `Phát hiện ${errorCount} lỗi kế toán và ${warningCount} cảnh báo cần đối soát.`;

  return {
    ok,
    errorCount,
    warningCount,
    issues,
    summary,
  };
}

/**
 * Tự động đối soát an toàn (Immutable): tính lại remainingChi & status cho từng lô từ sổ phân bổ bán,
 * khử trùng mốc ngày trong priceHistory mà không xóa bỏ lịch sử giao dịch.
 */
export function reconcileGoldPortfolioIntegrity(portfolio: GoldPortfolioState): {
  reconciledPortfolio: GoldPortfolioState;
  fixedLotIds: string[];
  repairedQuoteCategories: GoldCategory[];
  remainingIssues: GoldIntegrityIssue[];
} {
  const soldByLotId = new Map<string, number>();
  for (const sale of portfolio.sales) {
    for (const alloc of sale.allocations) {
      soldByLotId.set(alloc.lotId, (soldByLotId.get(alloc.lotId) ?? 0) + alloc.soldChi);
    }
  }

  const fixedLotIds: string[] = [];
  const nextLots: GoldLot[] = portfolio.lots.map((lot) => {
    const soldChi = soldByLotId.get(lot.id) ?? 0;
    const expectedRemaining = roundGoldDecimal(Math.max(0, lot.quantityChi - soldChi), 4);
    const expectedStatus: GoldLot["status"] =
      expectedRemaining <= 0.0001
        ? "SOLD"
        : Math.abs(expectedRemaining - lot.quantityChi) <= 0.0001
          ? "HOLDING"
          : "PARTIAL_SOLD";

    if (
      Math.abs(lot.remainingChi - expectedRemaining) > 0.0001 ||
      lot.status !== expectedStatus
    ) {
      fixedLotIds.push(lot.id);
      return {
        ...lot,
        remainingChi: expectedRemaining,
        status: expectedStatus,
      };
    }
    return lot;
  });

  let nextPriceHistory = portfolio.priceHistory;
  if (portfolio.priceHistory && portfolio.priceHistory.length > 1) {
    const byDate = new Map<string, GoldPriceSnapshot>();
    for (const snap of portfolio.priceHistory) {
      const prev = byDate.get(snap.date);
      if (!prev || snap.recordedAt.localeCompare(prev.recordedAt) > 0) {
        byDate.set(snap.date, snap);
      }
    }
    nextPriceHistory = Array.from(byDate.values()).sort((a, b) => a.date.localeCompare(b.date));
  }

  const repairedQuoteCategories: GoldCategory[] = [];
  const nextQuotes = { ...portfolio.quotes };
  for (const cat of Object.keys(nextQuotes) as GoldCategory[]) {
    const q = nextQuotes[cat];
    if (
      q &&
      Number.isFinite(q.buyPricePerChi) &&
      Number.isFinite(q.sellPricePerChi) &&
      q.buyPricePerChi > 0 &&
      q.buyPricePerChi > q.sellPricePerChi
    ) {
      repairedQuoteCategories.push(cat);
      nextQuotes[cat] = {
        ...q,
        sellPricePerChi: q.buyPricePerChi,
      };
    }
  }

  const reconciledPortfolio: GoldPortfolioState = {
    ...portfolio,
    lots: nextLots,
    quotes: nextQuotes,
    priceHistory: nextPriceHistory,
  };

  const audit = verifyGoldPortfolioIntegrity(reconciledPortfolio);
  return {
    reconciledPortfolio,
    fixedLotIds,
    repairedQuoteCategories,
    remainingIssues: audit.issues,
  };
}

export type GoldLedgerRowStatus =
  | "MATCHED"
  | "BOOK_DRIFT"
  | "PHYSICAL_SURPLUS"
  | "PHYSICAL_SHORTAGE";

export interface GoldLedgerCategoryBalanceRow {
  category: GoldCategory;
  purchasedChi: number;
  soldAllocatedChi: number;
  expectedBookRemainingChi: number;
  recordedLotsRemainingChi: number;
  bookDriftChi: number;
  physicalCountChi: number | null;
  physicalVarianceChi: number | null;
  physicalVarianceVnd: number | null;
  bidPricePerChi: number;
  status: GoldLedgerRowStatus;
}

export interface GoldLedgerIntegrityResult {
  totalPurchasedChi: number;
  totalSoldAllocatedChi: number;
  expectedBookRemainingChi: number;
  recordedLotsRemainingChi: number;
  bookDriftChi: number;
  isBookBalanced: boolean;
  hasPhysicalAudit: boolean;
  totalPhysicalCountChi: number | null;
  totalPhysicalVarianceChi: number | null;
  totalPhysicalVarianceVnd: number | null;
  isPhysicallyBalanced: boolean | null;
  byCategory: GoldLedgerCategoryBalanceRow[];
  auditReport: GoldIntegrityAuditReport;
  summary: string;
}

const ORDERED_GOLD_CATEGORIES: readonly GoldCategory[] = [
  "NHAN_9999",
  "SJC_BAR",
  "GOLD_24K_JEWELRY",
  "GOLD_18K",
  "DIGITAL_GOLD",
];

/**
 * Đối soát định lượng sổ cái kế toán (Tổng mua gốc - Tổng đã phân bổ bán = Tồn sổ sách kỳ vọng vs Tồn ghi nhận trên lô)
 * kết hợp kiểm đếm két vật lý thực tế (Physical Vault Stocktake) theo từng loại vàng bằng số học nguyên tỷ lệ (1e-4 chỉ).
 */
export function calculateLedgerIntegrity(
  portfolio: GoldPortfolioState,
  physicalCountByCategory?: Partial<Record<GoldCategory, number | null | undefined>>
): GoldLedgerIntegrityResult {
  const auditReport = verifyGoldPortfolioIntegrity(portfolio);

  const lotCategoryById = new Map<string, GoldCategory>();
  const purchasedMicroByCat = new Map<GoldCategory, number>();
  const recordedMicroByCat = new Map<GoldCategory, number>();
  const soldMicroByCat = new Map<GoldCategory, number>();
  const activeCategories = new Set<GoldCategory>();

  for (const lot of portfolio.lots) {
    activeCategories.add(lot.category);
    lotCategoryById.set(lot.id, lot.category);
    purchasedMicroByCat.set(
      lot.category,
      (purchasedMicroByCat.get(lot.category) ?? 0) + toMicroChi(lot.quantityChi)
    );
    recordedMicroByCat.set(
      lot.category,
      (recordedMicroByCat.get(lot.category) ?? 0) + toMicroChi(lot.remainingChi)
    );
  }

  for (const sale of portfolio.sales) {
    activeCategories.add(sale.category);
    for (const alloc of sale.allocations) {
      const cat = lotCategoryById.get(alloc.lotId) ?? sale.category;
      activeCategories.add(cat);
      soldMicroByCat.set(cat, (soldMicroByCat.get(cat) ?? 0) + toMicroChi(alloc.soldChi));
    }
  }

  if (physicalCountByCategory) {
    for (const cat of ORDERED_GOLD_CATEGORIES) {
      const rawCount = physicalCountByCategory[cat];
      if (typeof rawCount === "number" && Number.isFinite(rawCount) && rawCount >= 0) {
        activeCategories.add(cat);
      }
    }
  }

  let totalPurchasedMicro = 0;
  let totalSoldMicro = 0;
  let totalExpectedMicro = 0;
  let totalRecordedMicro = 0;
  let hasPhysicalAudit = false;
  let totalPhysicalMicro = 0;
  let totalPhysicalVarianceMicro = 0;
  let totalPhysicalVarianceVnd = 0;
  let anyPhysicalMismatch = false;

  const byCategory: GoldLedgerCategoryBalanceRow[] = [];

  for (const cat of ORDERED_GOLD_CATEGORIES) {
    if (!activeCategories.has(cat)) continue;

    const purchasedMicro = purchasedMicroByCat.get(cat) ?? 0;
    const soldMicro = soldMicroByCat.get(cat) ?? 0;
    const expectedMicro = Math.max(0, purchasedMicro - soldMicro);
    const recordedMicro = recordedMicroByCat.get(cat) ?? 0;
    const bookDriftMicro = recordedMicro - expectedMicro;

    totalPurchasedMicro += purchasedMicro;
    totalSoldMicro += soldMicro;
    totalExpectedMicro += expectedMicro;
    totalRecordedMicro += recordedMicro;

    const bidPricePerChi = portfolio.quotes[cat]?.buyPricePerChi ?? 0;
    const rawPhysical = physicalCountByCategory?.[cat];
    const hasRowPhysical =
      typeof rawPhysical === "number" && Number.isFinite(rawPhysical) && rawPhysical >= 0;

    let physicalCountChi: number | null = null;
    let physicalVarianceChi: number | null = null;
    let physicalVarianceVnd: number | null = null;

    if (hasRowPhysical) {
      hasPhysicalAudit = true;
      const physMicro = toMicroChi(rawPhysical);
      const varMicro = physMicro - recordedMicro;
      physicalCountChi = fromMicroChi(physMicro);
      physicalVarianceChi = fromMicroChi(varMicro);
      physicalVarianceVnd = Math.round(physicalVarianceChi * bidPricePerChi);

      totalPhysicalMicro += physMicro;
      totalPhysicalVarianceMicro += varMicro;
      totalPhysicalVarianceVnd += physicalVarianceVnd;
      if (Math.abs(varMicro) > 1) {
        anyPhysicalMismatch = true;
      }
    }

    let status: GoldLedgerRowStatus = "MATCHED";
    if (Math.abs(bookDriftMicro) > 1) {
      status = "BOOK_DRIFT";
    } else if (physicalVarianceChi !== null && physicalVarianceChi > 0.0001) {
      status = "PHYSICAL_SURPLUS";
    } else if (physicalVarianceChi !== null && physicalVarianceChi < -0.0001) {
      status = "PHYSICAL_SHORTAGE";
    }

    byCategory.push({
      category: cat,
      purchasedChi: fromMicroChi(purchasedMicro),
      soldAllocatedChi: fromMicroChi(soldMicro),
      expectedBookRemainingChi: fromMicroChi(expectedMicro),
      recordedLotsRemainingChi: fromMicroChi(recordedMicro),
      bookDriftChi: fromMicroChi(bookDriftMicro),
      physicalCountChi,
      physicalVarianceChi,
      physicalVarianceVnd,
      bidPricePerChi,
      status,
    });
  }

  const totalPurchasedChi = fromMicroChi(totalPurchasedMicro);
  const totalSoldAllocatedChi = fromMicroChi(totalSoldMicro);
  const expectedBookRemainingChi = fromMicroChi(totalExpectedMicro);
  const recordedLotsRemainingChi = fromMicroChi(totalRecordedMicro);
  const bookDriftChi = fromMicroChi(totalRecordedMicro - totalExpectedMicro);
  const isBookBalanced = Math.abs(totalRecordedMicro - totalExpectedMicro) <= 1 && auditReport.errorCount === 0;

  const totalPhysicalCountChi = hasPhysicalAudit ? fromMicroChi(totalPhysicalMicro) : null;
  const totalPhysicalVarianceChi = hasPhysicalAudit ? fromMicroChi(totalPhysicalVarianceMicro) : null;
  const isPhysicallyBalanced = hasPhysicalAudit ? !anyPhysicalMismatch : null;

  let summary: string;
  if (!isBookBalanced) {
    summary = `Phát hiện lệch sổ cái ${bookDriftChi > 0 ? "+" : ""}${bookDriftChi} chỉ (${auditReport.errorCount} lỗi kiểm toán). Nên chạy Tự đối soát sổ cái.`;
  } else if (!hasPhysicalAudit) {
    summary = `Sổ sách cân bằng tuyệt đối (${recordedLotsRemainingChi} chỉ đang nắm giữ, sai lệch 0 chỉ).`;
  } else if (isPhysicallyBalanced) {
    summary = `Khớp hoàn toàn 100% giữa két vật lý thực tế và sổ sách (${totalPhysicalCountChi} chỉ).`;
  } else {
    const sign = (totalPhysicalVarianceChi ?? 0) > 0 ? "+" : "";
    summary = `Chênh lệch két vật lý so với sổ sách: ${sign}${totalPhysicalVarianceChi} chỉ.`;
  }

  return {
    totalPurchasedChi,
    totalSoldAllocatedChi,
    expectedBookRemainingChi,
    recordedLotsRemainingChi,
    bookDriftChi,
    isBookBalanced,
    hasPhysicalAudit,
    totalPhysicalCountChi,
    totalPhysicalVarianceChi,
    totalPhysicalVarianceVnd: hasPhysicalAudit ? totalPhysicalVarianceVnd : null,
    isPhysicallyBalanced,
    byCategory,
    auditReport,
    summary,
  };
}

export interface GoldStressTestScenario {
  id: string;
  label: string;
  xauShockPct: number;
  fxShockPct: number;
  spreadPct: number;
  projectedXauUsd: number;
  projectedUsdVnd: number;
  projectedBidValueVnd: number;
  deltaVsCurrentBidVnd: number;
  projectedUnrealizedPnlVnd: number;
  projectedUnrealizedPnlPct: number;
}

/**
 * Ma trận Stress-Test Giá Vàng: mô phỏng tác động của XAU/USD (±10%), USD/VND (±3%) và Spread (2.0%–3.5%)
 * lên Giá trị thu mua thực (Bid) và Lãi/Lỗ ròng của Kho Vàng hiện tại.
 */
export function computeGoldStressTestMatrix(
  portfolio: GoldPortfolioState,
  metricsInput?: GoldPortfolioMetrics
): GoldStressTestScenario[] {
  const baseMetrics = metricsInput ?? computeGoldPortfolioMetrics(portfolio);
  const baseXau = portfolio.macro.worldXauUsdPerOz || 2800;
  const baseFx = portfolio.macro.usdVndRate || 25450;
  const baseWorldPerChi = computeWorldGoldPricePerChiVnd(portfolio.macro) || 1;
  const baseBid = baseMetrics.totalLiquidationValueBid;
  const baseCost = baseMetrics.totalCostBasis;

  const specs: Array<{
    id: string;
    label: string;
    xauShockPct: number;
    fxShockPct: number;
    spreadPct: number;
  }> = [
    { id: "stress_bear_severe", label: "Sốc giảm sâu (XAU -10%, Tỷ giá -3%, Spread giãn 3,5%)", xauShockPct: -10, fxShockPct: -3, spreadPct: 3.5 },
    { id: "stress_bear_xau", label: "Vàng thế giới điều chỉnh (XAU -10%, Tỷ giá 0%, Spread 2,5%)", xauShockPct: -10, fxShockPct: 0, spreadPct: 2.5 },
    { id: "stress_spread_wide", label: "Biên độ Mua–Bán giãn rộng (XAU 0%, Tỷ giá 0%, Spread 3,5%)", xauShockPct: 0, fxShockPct: 0, spreadPct: 3.5 },
    { id: "stress_base", label: "Kịch bản cơ sở hiện tại (XAU 0%, Tỷ giá 0%, Spread 2,0%)", xauShockPct: 0, fxShockPct: 0, spreadPct: 2.0 },
    { id: "stress_fx_up", label: "USD/VND tăng nóng (XAU 0%, Tỷ giá +3%, Spread 2,0%)", xauShockPct: 0, fxShockPct: 3, spreadPct: 2.0 },
    { id: "stress_bull_xau", label: "Vàng bứt phá (XAU +10%, Tỷ giá 0%, Spread 2,0%)", xauShockPct: 10, fxShockPct: 0, spreadPct: 2.0 },
    { id: "stress_bull_combo", label: "Cộng hưởng tăng mạnh (XAU +10%, Tỷ giá +3%, Spread 2,0%)", xauShockPct: 10, fxShockPct: 3, spreadPct: 2.0 },
  ];

  return specs.map((sp) => {
    const projectedXauUsd = Math.round(baseXau * (1 + sp.xauShockPct / 100) * 10) / 10;
    const projectedUsdVnd = Math.round(baseFx * (1 + sp.fxShockPct / 100));
    const newWorldPerChi = computeWorldGoldPricePerChiVnd({
      worldXauUsdPerOz: projectedXauUsd,
      usdVndRate: projectedUsdVnd,
      updatedAt: portfolio.macro.updatedAt,
    });
    const priceMultiplier = newWorldPerChi / baseWorldPerChi;

    let projectedBidValueVnd = 0;
    for (const ev of baseMetrics.lotEvaluations) {
      const shockedAskPerChi = ev.currentAskPerChi * priceMultiplier;
      const shockedBidPerChi = Math.max(0, shockedAskPerChi * (1 - sp.spreadPct / 100));
      projectedBidValueVnd += Math.round(ev.lot.remainingChi * shockedBidPerChi);
    }

    const projectedUnrealizedPnlVnd = projectedBidValueVnd - baseCost;
    const projectedUnrealizedPnlPct =
      baseCost > 0 ? Number(((projectedUnrealizedPnlVnd / baseCost) * 100).toFixed(2)) : 0;

    return {
      id: sp.id,
      label: sp.label,
      xauShockPct: sp.xauShockPct,
      fxShockPct: sp.fxShockPct,
      spreadPct: sp.spreadPct,
      projectedXauUsd,
      projectedUsdVnd,
      projectedBidValueVnd,
      deltaVsCurrentBidVnd: projectedBidValueVnd - baseBid,
      projectedUnrealizedPnlVnd,
      projectedUnrealizedPnlPct,
    };
  });
}

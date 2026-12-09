"use client";

import React, { useCallback } from "react";
import {
  Category,
  GoldAlertRule,
  GoldCategory,
  GoldDcaPlan,
  GoldLot,
  GoldMacroContext,
  GoldPortfolioState,
  GoldPriceQuote,
  GoldSaleAllocationMode,
  GoldSaleEvent,
  GoldSalePurpose,
  Transaction,
} from "@/types/finance";
import {
  allocateBatchGoldSale,
  allocateFifoGoldSale,
  allocateSpecificLotSale,
  allocateWacGoldSale,
  createDefaultGoldAlerts,
  createDefaultGoldPortfolio,
  createGoldPriceSnapshot,
  reconcileGoldPortfolioIntegrity,
  revertGoldSaleAllocation,
  upsertGoldPriceSnapshot,
} from "@/lib/goldEngine";
import type { StoredAppStateV3 } from "@/lib/storage";
import type { CloudMutation } from "@/lib/offlineOutbox";
import { createEntityId, TransactionInput } from "@/context/financeContextTypes";

interface UseGoldDomainParams {
  goldPortfolio: GoldPortfolioState;
  setGoldPortfolio: React.Dispatch<React.SetStateAction<GoldPortfolioState>>;
  categories: Category[];
  stateSnapshotRef: React.MutableRefObject<StoredAppStateV3>;
  queueCloudMutation: (mutation: CloudMutation) => void;
  addTransaction: (input: TransactionInput) => Transaction;
  deleteTransaction: (id: string) => void;
}

export function useGoldDomain({
  goldPortfolio,
  setGoldPortfolio,
  categories,
  stateSnapshotRef,
  queueCloudMutation,
  addTransaction,
  deleteTransaction,
}: UseGoldDomainParams) {
  const updateGoldPortfolioState = useCallback(
    (
      updater: (prev: GoldPortfolioState) => GoldPortfolioState,
      options?: { recordSnapshot?: boolean }
    ) => {
      const prev = stateSnapshotRef.current.goldPortfolio;
      const nowIso = new Date().toISOString();
      const draft: GoldPortfolioState = {
        ...updater(prev),
        updatedAt: nowIso,
      };
      const shouldSnap = options?.recordSnapshot !== false;
      const next: GoldPortfolioState = shouldSnap
        ? {
            ...draft,
            priceHistory: upsertGoldPriceSnapshot(
              draft.priceHistory,
              createGoldPriceSnapshot(draft, nowIso)
            ),
          }
        : draft;
      stateSnapshotRef.current = { ...stateSnapshotRef.current, goldPortfolio: next };
      setGoldPortfolio(next);
      queueCloudMutation({ type: "UPSERT_GOLD_PORTFOLIO", payload: next });
    },
    [stateSnapshotRef, setGoldPortfolio, queueCloudMutation]
  );

  const addGoldLot = useCallback(
    (
      lot: Omit<GoldLot, "id" | "remainingChi" | "status" | "createdAt" | "updatedAt">,
      options?: { linkAccountId?: string }
    ): GoldLot => {
      const nowIso = new Date().toISOString();
      let linkedTransactionId = lot.linkedTransactionId;
      const totalBuyCost = Math.round(lot.quantityChi * lot.unitBuyPricePerChi + lot.makingFee);

      if (options?.linkAccountId && totalBuyCost > 0) {
        const tx = addTransaction({
          amount: totalBuyCost,
          date: lot.purchaseDate,
          type: "EXPENSE",
          categoryId:
            categories.find((c) => c.type === "EXPENSE" && c.name.toLowerCase().includes("đầu tư"))?.id ||
            "cat_expense_other",
          accountId: options.linkAccountId,
          memberId: lot.memberId,
          scope: "FAMILY",
          tag: "INVESTMENT",
          note: `Mua ${lot.quantityChi} chỉ ${lot.brand} (${lot.category})${lot.invoiceNote ? ` · ${lot.invoiceNote}` : ""}`,
        });
        linkedTransactionId = tx.id;
      }

      const newLot: GoldLot = {
        ...lot,
        id: `gold_lot_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
        remainingChi: lot.quantityChi,
        status: "HOLDING",
        linkedTransactionId,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      updateGoldPortfolioState((prev) => ({
        ...prev,
        lots: [newLot, ...prev.lots],
      }));
      return newLot;
    },
    [addTransaction, categories, updateGoldPortfolioState]
  );

  const updateGoldLot = useCallback(
    (id: string, patch: Partial<GoldLot>) => {
      updateGoldPortfolioState((prev) => ({
        ...prev,
        lots: prev.lots.map((l) =>
          l.id === id ? { ...l, ...patch, updatedAt: new Date().toISOString() } : l
        ),
      }));
    },
    [updateGoldPortfolioState]
  );

  const deleteGoldLot = useCallback(
    (id: string) => {
      updateGoldPortfolioState((prev) => ({
        ...prev,
        lots: prev.lots.filter((l) => l.id !== id),
      }));
    },
    [updateGoldPortfolioState]
  );

  const bulkUpdateGoldLots = useCallback(
    (
      ids: string[],
      patch: Partial<Pick<GoldLot, "storageLocation">>
    ): number => {
      if (ids.length === 0) return 0;
      const idSet = new Set(ids);
      const nowIso = new Date().toISOString();
      let updatedCount = 0;
      updateGoldPortfolioState((prev) => ({
        ...prev,
        lots: prev.lots.map((l) => {
          if (!idSet.has(l.id)) return l;
          updatedCount += 1;
          return { ...l, ...patch, updatedAt: nowIso };
        }),
      }));
      return updatedCount;
    },
    [updateGoldPortfolioState]
  );

  const bulkDeleteGoldLots = useCallback(
    (ids: string[]): number => {
      if (ids.length === 0) return 0;
      const idSet = new Set(ids);
      let deletedCount = 0;
      updateGoldPortfolioState((prev) => {
        const nextLots = prev.lots.filter((l) => {
          if (idSet.has(l.id)) {
            deletedCount += 1;
            return false;
          }
          return true;
        });
        return {
          ...prev,
          lots: nextLots,
        };
      });
      return deletedCount;
    },
    [updateGoldPortfolioState]
  );

  const recordGoldSale = useCallback(
    (input: {
      saleDate: string;
      category: GoldCategory;
      quantityChi: number;
      unitSellPricePerChi: number;
      mode: GoldSaleAllocationMode;
      specificLotId?: string;
      purpose: GoldSalePurpose;
      note?: string;
      linkAccountId?: string;
    }): { ok: boolean; saleEvent?: GoldSaleEvent; error?: string } => {
      const allocationResult =
        input.mode === "SPECIFIC_LOT" && input.specificLotId
          ? allocateSpecificLotSale(goldPortfolio.lots, input.specificLotId, input.quantityChi)
          : input.mode === "WAC"
            ? allocateWacGoldSale(goldPortfolio.lots, input.category, input.quantityChi)
            : allocateFifoGoldSale(goldPortfolio.lots, input.category, input.quantityChi);

      if (!allocationResult.ok) {
        return { ok: false, error: allocationResult.error };
      }

      const totalCostBasis = allocationResult.allocations.reduce(
        (sum, alloc) => sum + alloc.costBasisAllocated,
        0
      );
      const totalProceeds = Math.round(input.quantityChi * input.unitSellPricePerChi);
      const realizedPnl = totalProceeds - totalCostBasis;

      let linkedTransactionId: string | undefined;
      if (input.linkAccountId && totalProceeds > 0) {
        const tx = addTransaction({
          amount: totalProceeds,
          date: input.saleDate,
          type: "INCOME",
          categoryId:
            categories.find((c) => c.type === "INCOME" && c.name.toLowerCase().includes("đầu tư"))?.id ||
            categories.find((c) => c.type === "INCOME")?.id ||
            "cat_income_other",
          accountId: input.linkAccountId,
          memberId: "SHARED",
          scope: "FAMILY",
          tag: "INVESTMENT",
          note: `Bán ${input.quantityChi} chỉ vàng (${input.category} · ${input.mode}) · ${input.purpose}${input.note ? ` · ${input.note}` : ""}`,
        });
        linkedTransactionId = tx.id;
      }

      const saleEvent: GoldSaleEvent = {
        id: createEntityId("gold_sale"),
        saleDate: input.saleDate,
        category: input.category,
        allocationMode: input.mode,
        allocations: allocationResult.allocations,
        totalSoldChi: input.quantityChi,
        unitSellPricePerChi: input.unitSellPricePerChi,
        totalProceeds,
        costBasisAllocated: totalCostBasis,
        realizedPnl,
        purpose: input.purpose,
        linkedTransactionId,
        note: input.note,
        createdAt: new Date().toISOString(),
      };

      updateGoldPortfolioState((prev) => ({
        ...prev,
        lots: allocationResult.updatedLots,
        sales: [saleEvent, ...prev.sales],
      }));

      return { ok: true, saleEvent };
    },
    [goldPortfolio.lots, addTransaction, categories, updateGoldPortfolioState]
  );

  const recordBatchGoldSale = useCallback(
    (input: {
      saleDate: string;
      steps: Array<{
        lotId: string;
        category: GoldCategory;
        sellChi: number;
        unitSellPricePerChi: number;
      }>;
      purpose: GoldSalePurpose;
      note?: string;
      linkAccountId?: string;
    }): { ok: boolean; saleEvents?: GoldSaleEvent[]; error?: string } => {
      if (!input.steps.length) {
        return { ok: false, error: "Chưa có lô vàng nào trong kế hoạch bán hàng loạt." };
      }

      const batchRes = allocateBatchGoldSale(
        goldPortfolio.lots,
        input.steps.map((s) => ({ lotId: s.lotId, sellChi: s.sellChi }))
      );
      if (!batchRes.ok) {
        return { ok: false, error: batchRes.error };
      }

      const groups = new Map<
        GoldCategory,
        {
          allocations: GoldSaleEvent["allocations"];
          totalSoldChi: number;
          totalProceeds: number;
          costBasisAllocated: number;
        }
      >();

      input.steps.forEach((step, idx) => {
        const alloc = batchRes.allocations[idx];
        if (!alloc) return;
        const current = groups.get(step.category) || {
          allocations: [],
          totalSoldChi: 0,
          totalProceeds: 0,
          costBasisAllocated: 0,
        };
        current.allocations.push(alloc);
        current.totalSoldChi = Number((current.totalSoldChi + alloc.soldChi).toFixed(4));
        current.totalProceeds += Math.round(alloc.soldChi * step.unitSellPricePerChi);
        current.costBasisAllocated += alloc.costBasisAllocated;
        groups.set(step.category, current);
      });

      const nowMs = Date.now();
      const nowIso = new Date().toISOString();
      const createdEvents: GoldSaleEvent[] = [];
      const incomeCatId =
        categories.find((c) => c.type === "INCOME" && c.name.toLowerCase().includes("đầu tư"))?.id ||
        categories.find((c) => c.type === "INCOME")?.id ||
        "cat_income_other";

      let groupIdx = 0;
      groups.forEach((grp, category) => {
        const unitSellPricePerChi =
          grp.totalSoldChi > 0 ? Math.round(grp.totalProceeds / grp.totalSoldChi) : 0;
        const realizedPnl = grp.totalProceeds - grp.costBasisAllocated;

        let linkedTransactionId: string | undefined;
        if (input.linkAccountId && grp.totalProceeds > 0) {
          const tx = addTransaction({
            amount: grp.totalProceeds,
            date: input.saleDate,
            type: "INCOME",
            categoryId: incomeCatId,
            accountId: input.linkAccountId,
            memberId: "SHARED",
            scope: "FAMILY",
            tag: "INVESTMENT",
            note: `Chốt bán ${grp.totalSoldChi} chỉ (${category} · ${grp.allocations.length} lô)${input.note ? ` · ${input.note}` : ""}`,
          });
          linkedTransactionId = tx.id;
        }

        createdEvents.push({
          id: `gold_sale_${nowMs}_${groupIdx++}`,
          saleDate: input.saleDate,
          category,
          allocationMode: "SPECIFIC_LOT",
          allocations: grp.allocations,
          totalSoldChi: grp.totalSoldChi,
          unitSellPricePerChi,
          totalProceeds: grp.totalProceeds,
          costBasisAllocated: grp.costBasisAllocated,
          realizedPnl,
          purpose: input.purpose,
          linkedTransactionId,
          note: input.note,
          createdAt: nowIso,
        });
      });

      updateGoldPortfolioState((prev) => ({
        ...prev,
        lots: batchRes.updatedLots,
        sales: [...createdEvents, ...prev.sales],
      }));

      return { ok: true, saleEvents: createdEvents };
    },
    [goldPortfolio.lots, addTransaction, categories, updateGoldPortfolioState]
  );

  const undoGoldSale = useCallback(
    (
      saleId: string,
      options?: { deleteLinkedFinanceTx?: boolean }
    ): { ok: boolean; error?: string } => {
      const targetSale = goldPortfolio.sales.find((s) => s.id === saleId);
      if (!targetSale) {
        return { ok: false, error: "Không tìm thấy giao dịch bán vàng cần hoàn tác." };
      }

      const restoredLots = revertGoldSaleAllocation(goldPortfolio.lots, targetSale);
      updateGoldPortfolioState((prev) => ({
        ...prev,
        lots: restoredLots,
        sales: prev.sales.filter((s) => s.id !== saleId),
      }));

      if (options?.deleteLinkedFinanceTx && targetSale.linkedTransactionId) {
        deleteTransaction(targetSale.linkedTransactionId);
      }

      return { ok: true };
    },
    [goldPortfolio.lots, goldPortfolio.sales, updateGoldPortfolioState, deleteTransaction]
  );

  const updateGoldPriceQuote = useCallback(
    (
      category: GoldCategory,
      patch: Partial<Pick<GoldPriceQuote, "brandLabel" | "buyPricePerChi" | "sellPricePerChi" | "source">>
    ) => {
      updateGoldPortfolioState((prev) => {
        const current = prev.quotes[category];
        const nextBid =
          patch.buyPricePerChi !== undefined && Number.isFinite(patch.buyPricePerChi) && patch.buyPricePerChi > 0
            ? patch.buyPricePerChi
            : current.buyPricePerChi;
        let nextAsk =
          patch.sellPricePerChi !== undefined && Number.isFinite(patch.sellPricePerChi) && patch.sellPricePerChi > 0
            ? patch.sellPricePerChi
            : current.sellPricePerChi;

        if (nextBid > nextAsk) {
          nextAsk = nextBid;
        }

        return {
          ...prev,
          quotes: {
            ...prev.quotes,
            [category]: {
              ...current,
              ...patch,
              buyPricePerChi: nextBid,
              sellPricePerChi: nextAsk,
              source: patch.source ?? "MANUAL",
              updatedAt: new Date().toISOString(),
            },
          },
        };
      });
    },
    [updateGoldPortfolioState]
  );

  const updateGoldMacro = useCallback(
    (patch: Partial<Pick<GoldMacroContext, "worldXauUsdPerOz" | "usdVndRate">>) => {
      updateGoldPortfolioState((prev) => ({
        ...prev,
        macro: {
          ...prev.macro,
          ...patch,
          updatedAt: new Date().toISOString(),
        },
      }));
    },
    [updateGoldPortfolioState]
  );

  const updateGoldDcaPlan = useCallback(
    (patch: Partial<GoldDcaPlan>) => {
      updateGoldPortfolioState((prev) => ({
        ...prev,
        dcaPlan: {
          ...prev.dcaPlan,
          ...patch,
        },
      }));
    },
    [updateGoldPortfolioState]
  );

  const toggleGoldIncludeInNetWorth = useCallback(
    (include: boolean) => {
      updateGoldPortfolioState(
        (prev) => ({
          ...prev,
          includeInNetWorth: include,
        }),
        { recordSnapshot: false }
      );
    },
    [updateGoldPortfolioState]
  );

  const addGoldAlertRule = useCallback(
    (rule: Omit<GoldAlertRule, "id" | "createdAt">) => {
      const nowIso = new Date().toISOString();
      const created: GoldAlertRule = {
        ...rule,
        id: `gold_alert_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
        createdAt: nowIso,
      };
      updateGoldPortfolioState(
        (prev) => ({
          ...prev,
          alerts: [created, ...(prev.alerts ?? createDefaultGoldAlerts(prev.updatedAt))],
        }),
        { recordSnapshot: false }
      );
    },
    [updateGoldPortfolioState]
  );

  const toggleGoldAlertRule = useCallback(
    (id: string) => {
      updateGoldPortfolioState(
        (prev) => {
          const base = prev.alerts ?? createDefaultGoldAlerts(prev.updatedAt);
          return {
            ...prev,
            alerts: base.map((a) => (a.id === id ? { ...a, enabled: !a.enabled } : a)),
          };
        },
        { recordSnapshot: false }
      );
    },
    [updateGoldPortfolioState]
  );

  const deleteGoldAlertRule = useCallback(
    (id: string) => {
      updateGoldPortfolioState(
        (prev) => {
          const base = prev.alerts ?? createDefaultGoldAlerts(prev.updatedAt);
          return {
            ...prev,
            alerts: base.filter((a) => a.id !== id),
          };
        },
        { recordSnapshot: false }
      );
    },
    [updateGoldPortfolioState]
  );

  const fetchReferenceGoldPrices = useCallback(
    async (
      force = false,
      calibration?: {
        nhanPremiumPct?: number;
        sjcPremiumPct?: number;
        nhanSpreadVnd?: number;
        sjcSpreadVnd?: number;
      }
    ): Promise<{ ok: boolean; mode?: string; note?: string; error?: string }> => {
      try {
        const params = new URLSearchParams();
        if (force) params.set("force", "1");
        if (calibration?.nhanPremiumPct !== undefined) {
          params.set("nhanPremiumPct", String(calibration.nhanPremiumPct));
        }
        if (calibration?.sjcPremiumPct !== undefined) {
          params.set("sjcPremiumPct", String(calibration.sjcPremiumPct));
        }
        if (calibration?.nhanSpreadVnd !== undefined) {
          params.set("nhanSpreadVnd", String(calibration.nhanSpreadVnd));
        }
        if (calibration?.sjcSpreadVnd !== undefined) {
          params.set("sjcSpreadVnd", String(calibration.sjcSpreadVnd));
        }
        const qs = params.toString();
        const res = await fetch(`/api/gold/reference-prices${qs ? `?${qs}` : ""}`);
        if (!res.ok) {
          const errBody = (await res.json().catch(() => null)) as {
            error?: string;
            message?: string;
          } | null;
          return {
            ok: false,
            error:
              errBody?.error ||
              errBody?.message ||
              `Không thể lấy giá tham khảo từ máy chủ (HTTP ${res.status}).`,
          };
        }
        const data = (await res.json()) as {
          mode?: string;
          fetchedAt?: string;
          note?: string;
          macro?: { worldXauUsdPerOz: number; usdVndRate: number };
          quotes?: Record<
            GoldCategory,
            { brandLabel: string; buyPricePerChi: number; sellPricePerChi: number }
          >;
        };
        const ts = data.fetchedAt || new Date().toISOString();
        updateGoldPortfolioState((prev) => {
          const nextQuotes = { ...prev.quotes };
          if (data.quotes) {
            (Object.keys(data.quotes) as GoldCategory[]).forEach((cat) => {
              const incoming = data.quotes![cat];
              if (incoming) {
                nextQuotes[cat] = {
                  category: cat,
                  brandLabel: incoming.brandLabel,
                  buyPricePerChi: incoming.buyPricePerChi,
                  sellPricePerChi: incoming.sellPricePerChi,
                  updatedAt: ts,
                  source: "SERVER_REFERENCE",
                };
              }
            });
          }
          return {
            ...prev,
            quotes: nextQuotes,
            macro: data.macro
              ? {
                  worldXauUsdPerOz: data.macro.worldXauUsdPerOz,
                  usdVndRate: data.macro.usdVndRate,
                  updatedAt: ts,
                }
              : prev.macro,
          };
        });
        return { ok: true, mode: data.mode, note: data.note };
      } catch {
        return { ok: false, error: "Đang ngoại tuyến hoặc máy chủ không phản hồi." };
      }
    },
    [updateGoldPortfolioState]
  );

  const reconcileGoldPortfolio = useCallback((): {
    fixedLotIds: string[];
    repairedQuoteCategories: GoldCategory[];
    remainingIssuesCount: number;
  } => {
    const result = reconcileGoldPortfolioIntegrity(goldPortfolio);
    if (
      result.fixedLotIds.length > 0 ||
      result.repairedQuoteCategories.length > 0 ||
      result.reconciledPortfolio.priceHistory?.length !== goldPortfolio.priceHistory?.length
    ) {
      updateGoldPortfolioState(() => result.reconciledPortfolio, { recordSnapshot: false });
    }
    return {
      fixedLotIds: result.fixedLotIds,
      repairedQuoteCategories: result.repairedQuoteCategories,
      remainingIssuesCount: result.remainingIssues.length,
    };
  }, [goldPortfolio, updateGoldPortfolioState]);

  const resetGoldPortfolio = useCallback(() => {
    const fresh = createDefaultGoldPortfolio();
    stateSnapshotRef.current = { ...stateSnapshotRef.current, goldPortfolio: fresh };
    setGoldPortfolio(fresh);
    queueCloudMutation({ type: "UPSERT_GOLD_PORTFOLIO", payload: fresh });
  }, [stateSnapshotRef, setGoldPortfolio, queueCloudMutation]);

  return {
    addGoldLot,
    updateGoldLot,
    deleteGoldLot,
    bulkUpdateGoldLots,
    bulkDeleteGoldLots,
    recordGoldSale,
    recordBatchGoldSale,
    undoGoldSale,
    updateGoldPriceQuote,
    updateGoldMacro,
    updateGoldDcaPlan,
    toggleGoldIncludeInNetWorth,
    addGoldAlertRule,
    toggleGoldAlertRule,
    deleteGoldAlertRule,
    fetchReferenceGoldPrices,
    reconcileGoldPortfolio,
    resetGoldPortfolio,
  };
}

"use client";

import React, { useCallback } from "react";
import {
  Category,
  FamilyMember,
  HandoverChecklistItem,
  HandoverChecklistStatus,
  InteriorBoqPaymentRecord,
  InteriorBoqPaymentStage,
  InteriorCameraBookmark,
  InteriorDesignScenario,
  InteriorDoorMode,
  InteriorExecutionPhase,
  InteriorExtraBoqItem,
  InteriorFloorPattern,
  InteriorFurnitureItem,
  InteriorLightingZones,
  InteriorMepPoint,
  InteriorProcurementStatus,
  InteriorStudioState,
  InteriorStylePreset,
  InteriorWallOverride,
  Transaction,
} from "@/types/finance";
import {
  DEFAULT_LIGHTING_ZONES,
  createDefaultInteriorStudio,
  createDefaultSkyOneA2MepPoints,
  resolveFinishForStylePreset,
} from "@/lib/interiorFloorplan";
import { calculateFurnitureItemCostVnd } from "@/lib/interiorBoqEngine";
import { deleteCustomGlbBuffer } from "@/lib/interiorGlbVault";
import type { StoredAppStateV3 } from "@/lib/storage";
import type { CloudMutation } from "@/lib/offlineOutbox";
import { createEntityId, TransactionInput } from "@/context/financeContextTypes";

interface UseInteriorDomainParams {
  interiorStudio: InteriorStudioState;
  setInteriorStudio: React.Dispatch<React.SetStateAction<InteriorStudioState>>;
  setInteriorUndoStack: React.Dispatch<React.SetStateAction<InteriorStudioState[]>>;
  setInteriorRedoStack: React.Dispatch<React.SetStateAction<InteriorStudioState[]>>;
  interiorUndoStackRef: React.MutableRefObject<InteriorStudioState[]>;
  interiorRedoStackRef: React.MutableRefObject<InteriorStudioState[]>;
  interiorCloudDebounceRef: React.MutableRefObject<number | null>;
  pendingInteriorCloudStateRef: React.MutableRefObject<InteriorStudioState | null>;
  stateSnapshotRef: React.MutableRefObject<StoredAppStateV3>;
  categories: Category[];
  queueCloudMutation: (mutation: CloudMutation) => void;
  addTransaction: (input: TransactionInput) => Transaction;
  deleteTransaction: (id: string) => void;
}

export function useInteriorDomain({
  interiorStudio,
  setInteriorStudio,
  setInteriorUndoStack,
  setInteriorRedoStack,
  interiorUndoStackRef,
  interiorRedoStackRef,
  interiorCloudDebounceRef,
  pendingInteriorCloudStateRef,
  stateSnapshotRef,
  categories,
  queueCloudMutation,
  addTransaction,
  deleteTransaction,
}: UseInteriorDomainParams) {
  const cleanupUnusedGlbIds = useCallback(
    (candidateIds: Array<string | undefined>, remainingScenarios: InteriorDesignScenario[]) => {
      const uniqueCandidates = Array.from(
        new Set(candidateIds.filter((id): id is string => Boolean(id)))
      );
      if (uniqueCandidates.length === 0) return;
      const stillReferenced = new Set<string>();
      for (const sc of remainingScenarios) {
        for (const item of sc.items) {
          if (item.customGlbId) stillReferenced.add(item.customGlbId);
        }
      }
      for (const glbId of uniqueCandidates) {
        if (!stillReferenced.has(glbId)) {
          void deleteCustomGlbBuffer(glbId);
        }
      }
    },
    []
  );

  const updateInteriorState = useCallback(
    (
      updater: (prev: InteriorStudioState) => InteriorStudioState,
      options?: { skipUndoHistory?: boolean; debounceCloudMs?: number }
    ): InteriorStudioState => {
      const prev = stateSnapshotRef.current.interiorStudio;
      if (!options?.skipUndoHistory) {
        const nextUndo = [...interiorUndoStackRef.current.slice(-24), prev];
        interiorUndoStackRef.current = nextUndo;
        interiorRedoStackRef.current = [];
        setInteriorUndoStack(nextUndo);
        setInteriorRedoStack([]);
      }
      const next: InteriorStudioState = {
        ...updater(prev),
        updatedAt: new Date().toISOString(),
      };
      stateSnapshotRef.current = { ...stateSnapshotRef.current, interiorStudio: next };
      setInteriorStudio(next);

      const debounceMs = options?.debounceCloudMs ?? 0;
      if (debounceMs > 0 && typeof window !== "undefined") {
        pendingInteriorCloudStateRef.current = next;
        if (interiorCloudDebounceRef.current !== null) {
          window.clearTimeout(interiorCloudDebounceRef.current);
        }
        interiorCloudDebounceRef.current = window.setTimeout(() => {
          interiorCloudDebounceRef.current = null;
          const latestPending = pendingInteriorCloudStateRef.current;
          pendingInteriorCloudStateRef.current = null;
          if (latestPending) {
            queueCloudMutation({ type: "UPSERT_INTERIOR_STUDIO", payload: latestPending });
          }
        }, debounceMs);
      } else {
        if (interiorCloudDebounceRef.current !== null && typeof window !== "undefined") {
          window.clearTimeout(interiorCloudDebounceRef.current);
          interiorCloudDebounceRef.current = null;
        }
        pendingInteriorCloudStateRef.current = null;
        queueCloudMutation({ type: "UPSERT_INTERIOR_STUDIO", payload: next });
      }
      return next;
    },
    [
      stateSnapshotRef,
      interiorUndoStackRef,
      interiorRedoStackRef,
      setInteriorUndoStack,
      setInteriorRedoStack,
      setInteriorStudio,
      pendingInteriorCloudStateRef,
      interiorCloudDebounceRef,
      queueCloudMutation,
    ]
  );

  const setActiveInteriorScenario = useCallback(
    (scenarioId: string) => {
      updateInteriorState(
        (prev) => ({
          ...prev,
          activeScenarioId: prev.scenarios.some((s) => s.id === scenarioId)
            ? scenarioId
            : prev.activeScenarioId,
        }),
        { skipUndoHistory: true }
      );
    },
    [updateInteriorState]
  );

  const updateInteriorScenarioMeta = useCallback(
    (
      scenarioId: string,
      patch: Partial<
        Pick<
          InteriorDesignScenario,
          | "name"
          | "shortLabel"
          | "description"
          | "stylePreset"
          | "targetBudgetMinVnd"
          | "targetBudgetMaxVnd"
          | "contingencyPercent"
          | "lastCameraView"
        >
      >,
      options?: { skipUndoHistory?: boolean }
    ) => {
      updateInteriorState(
        (prev) => ({
          ...prev,
          scenarios: prev.scenarios.map((sc) =>
            sc.id === scenarioId
              ? { ...sc, ...patch, updatedAt: new Date().toISOString() }
              : sc
          ),
        }),
        options
      );
    },
    [updateInteriorState]
  );

  const duplicateInteriorScenario = useCallback(
    (sourceScenarioId: string, newName?: string): InteriorDesignScenario | null => {
      const source = interiorStudio.scenarios.find((s) => s.id === sourceScenarioId);
      if (!source) return null;
      const nowIso = new Date().toISOString();
      const nextCode = String.fromCharCode(65 + interiorStudio.scenarios.length);
      const clone: InteriorDesignScenario = {
        ...source,
        id: createEntityId("scenario"),
        code: nextCode,
        name: newName?.trim() || `${source.name} (Bản sao)`,
        shortLabel: `Phương án ${nextCode}`,
        items: source.items.map((it) => ({
          ...it,
          position: { ...it.position },
          dimensionsCm: { ...it.dimensionsCm },
          payments: it.payments ? it.payments.map((p) => ({ ...p })) : undefined,
        })),
        extraBoqItems: source.extraBoqItems.map((ex) => ({
          ...ex,
          payments: ex.payments ? ex.payments.map((p) => ({ ...p })) : undefined,
        })),
        mepPoints: (source.mepPoints ?? createDefaultSkyOneA2MepPoints()).map((m) => ({ ...m })),
        wallOverrides: source.wallOverrides
          ? Object.fromEntries(
              Object.entries(source.wallOverrides).map(([k, v]) => [k, { ...v }])
            )
          : undefined,
        doorOverrides: source.doorOverrides ? { ...source.doorOverrides } : undefined,
        roomFloorOverrides: source.roomFloorOverrides ? { ...source.roomFloorOverrides } : undefined,
        lightingZones: source.lightingZones ? { ...source.lightingZones } : undefined,
        curtainOpenRatio: source.curtainOpenRatio,
        isLockedBaseline: false,
        cameraBookmarks: source.cameraBookmarks ? source.cameraBookmarks.map((b) => ({ ...b })) : undefined,
        updatedAt: nowIso,
      };
      updateInteriorState((prev) => ({
        ...prev,
        activeScenarioId: clone.id,
        scenarios: [...prev.scenarios, clone],
      }));
      return clone;
    },
    [interiorStudio.scenarios, updateInteriorState]
  );

  const deleteInteriorScenario = useCallback(
    (scenarioId: string): boolean => {
      if (interiorStudio.scenarios.length <= 1) return false;
      const target = interiorStudio.scenarios.find((s) => s.id === scenarioId);
      if (!target || target.isLockedBaseline) return false;
      const candidateGlbIds = target.items.map((it) => it.customGlbId);
      const nextState = updateInteriorState((prev) => {
        if (prev.scenarios.length <= 1) return prev;
        const remaining = prev.scenarios.filter((s) => s.id !== scenarioId);
        const nextActiveId =
          prev.activeScenarioId === scenarioId ? remaining[0].id : prev.activeScenarioId;
        return {
          ...prev,
          activeScenarioId: nextActiveId,
          scenarios: remaining,
        };
      });
      cleanupUnusedGlbIds(candidateGlbIds, nextState.scenarios);
      return true;
    },
    [interiorStudio.scenarios, updateInteriorState, cleanupUnusedGlbIds]
  );

  const toggleInteriorScenarioBaselineLock = useCallback(
    (scenarioId: string) => {
      updateInteriorState((prev) => ({
        ...prev,
        scenarios: prev.scenarios.map((sc) =>
          sc.id === scenarioId
            ? {
                ...sc,
                isLockedBaseline: !sc.isLockedBaseline,
                updatedAt: new Date().toISOString(),
              }
            : sc
        ),
      }));
    },
    [updateInteriorState]
  );

  const addInteriorCameraBookmark = useCallback(
    (
      scenarioId: string,
      bookmark: Omit<InteriorCameraBookmark, "id" | "createdAt">
    ): InteriorCameraBookmark | null => {
      const targetScenario = interiorStudio.scenarios.find((s) => s.id === scenarioId);
      if (!targetScenario) return null;
      const existing = targetScenario.cameraBookmarks ?? [];
      if (existing.length >= 6) return null;
      const created: InteriorCameraBookmark = {
        ...bookmark,
        id: `cam_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
        name: bookmark.name.trim() || `Góc nhìn ${existing.length + 1}`,
        createdAt: new Date().toISOString(),
      };
      updateInteriorState(
        (prev) => ({
          ...prev,
          scenarios: prev.scenarios.map((sc) =>
            sc.id === scenarioId
              ? {
                  ...sc,
                  cameraBookmarks: [...(sc.cameraBookmarks ?? []).slice(0, 5), created],
                  updatedAt: new Date().toISOString(),
                }
              : sc
          ),
        }),
        { skipUndoHistory: true }
      );
      return created;
    },
    [interiorStudio.scenarios, updateInteriorState]
  );

  const deleteInteriorCameraBookmark = useCallback(
    (scenarioId: string, bookmarkId: string) => {
      updateInteriorState(
        (prev) => ({
          ...prev,
          scenarios: prev.scenarios.map((sc) =>
            sc.id === scenarioId
              ? {
                  ...sc,
                  cameraBookmarks: (sc.cameraBookmarks ?? []).filter((b) => b.id !== bookmarkId),
                  updatedAt: new Date().toISOString(),
                }
              : sc
          ),
        }),
        { skipUndoHistory: true }
      );
    },
    [updateInteriorState]
  );

  const addInteriorFurnitureItem = useCallback(
    (item: Omit<InteriorFurnitureItem, "id">): InteriorFurnitureItem => {
      const created: InteriorFurnitureItem = {
        ...item,
        id: `furn_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      };
      updateInteriorState((prev) => ({
        ...prev,
        scenarios: prev.scenarios.map((sc) =>
          sc.id === prev.activeScenarioId
            ? { ...sc, items: [...sc.items, created], updatedAt: new Date().toISOString() }
            : sc
        ),
      }));
      return created;
    },
    [updateInteriorState]
  );

  const updateInteriorFurnitureItem = useCallback(
    (
      id: string,
      patch: Partial<InteriorFurnitureItem>,
      options?: { skipUndoHistory?: boolean }
    ) => {
      updateInteriorState(
        (prev) => ({
          ...prev,
          scenarios: prev.scenarios.map((sc) =>
            sc.id === prev.activeScenarioId
              ? {
                  ...sc,
                  items: sc.items.map((it) => (it.id === id ? { ...it, ...patch } : it)),
                  updatedAt: new Date().toISOString(),
                }
              : sc
          ),
        }),
        {
          ...options,
          debounceCloudMs: options?.skipUndoHistory ? 800 : 0,
        }
      );
    },
    [updateInteriorState]
  );

  const relinkCustomGlbItem = useCallback(
    (itemId: string, customGlbId: string, customGlbName: string) => {
      updateInteriorState((prev) => ({
        ...prev,
        scenarios: prev.scenarios.map((sc) =>
          sc.id === prev.activeScenarioId
            ? {
                ...sc,
                items: sc.items.map((it) =>
                  it.id === itemId
                    ? { ...it, customGlbId, customGlbName }
                    : it
                ),
                updatedAt: new Date().toISOString(),
              }
            : sc
        ),
      }));
    },
    [updateInteriorState]
  );

  const deleteInteriorFurnitureItem = useCallback(
    (id: string) => {
      const activeScenario = stateSnapshotRef.current.interiorStudio.scenarios.find(
        (sc) => sc.id === stateSnapshotRef.current.interiorStudio.activeScenarioId
      );
      const removedItem = activeScenario?.items.find((it) => it.id === id);
      const nextState = updateInteriorState((prev) => ({
        ...prev,
        scenarios: prev.scenarios.map((sc) =>
          sc.id === prev.activeScenarioId
            ? {
                ...sc,
                items: sc.items.filter((it) => it.id !== id),
                updatedAt: new Date().toISOString(),
              }
            : sc
        ),
      }));
      if (removedItem?.customGlbId) {
        cleanupUnusedGlbIds([removedItem.customGlbId], nextState.scenarios);
      }
    },
    [stateSnapshotRef, updateInteriorState, cleanupUnusedGlbIds]
  );

  const addInteriorExtraBoqItem = useCallback(
    (item: Omit<InteriorExtraBoqItem, "id">): InteriorExtraBoqItem => {
      const created: InteriorExtraBoqItem = {
        ...item,
        id: `boq_extra_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      };
      updateInteriorState((prev) => ({
        ...prev,
        scenarios: prev.scenarios.map((sc) =>
          sc.id === prev.activeScenarioId
            ? {
                ...sc,
                extraBoqItems: [...sc.extraBoqItems, created],
                updatedAt: new Date().toISOString(),
              }
            : sc
        ),
      }));
      return created;
    },
    [updateInteriorState]
  );

  const addInteriorExtraBoqItemsBatch = useCallback(
    (items: Omit<InteriorExtraBoqItem, "id">[]): InteriorExtraBoqItem[] => {
      if (items.length === 0) return [];
      const baseTs = Date.now();
      const createdList: InteriorExtraBoqItem[] = items.map((item, idx) => ({
        ...item,
        id: `boq_extra_${baseTs}_${idx}_${Math.floor(Math.random() * 1000)}`,
      }));
      updateInteriorState((prev) => ({
        ...prev,
        scenarios: prev.scenarios.map((sc) =>
          sc.id === prev.activeScenarioId
            ? {
                ...sc,
                extraBoqItems: [...sc.extraBoqItems, ...createdList],
                updatedAt: new Date().toISOString(),
              }
            : sc
        ),
      }));
      return createdList;
    },
    [updateInteriorState]
  );

  const updateInteriorExtraBoqItem = useCallback(
    (id: string, patch: Partial<InteriorExtraBoqItem>) => {
      updateInteriorState((prev) => ({
        ...prev,
        scenarios: prev.scenarios.map((sc) =>
          sc.id === prev.activeScenarioId
            ? {
                ...sc,
                extraBoqItems: sc.extraBoqItems.map((ex) =>
                  ex.id === id ? { ...ex, ...patch } : ex
                ),
                updatedAt: new Date().toISOString(),
              }
            : sc
        ),
      }));
    },
    [updateInteriorState]
  );

  const deleteInteriorExtraBoqItem = useCallback(
    (id: string) => {
      updateInteriorState((prev) => ({
        ...prev,
        scenarios: prev.scenarios.map((sc) =>
          sc.id === prev.activeScenarioId
            ? {
                ...sc,
                extraBoqItems: sc.extraBoqItems.filter((ex) => ex.id !== id),
                updatedAt: new Date().toISOString(),
              }
            : sc
        ),
      }));
    },
    [updateInteriorState]
  );

  const showAllHiddenInteriorItems = useCallback(() => {
    updateInteriorState((prev) => ({
      ...prev,
      scenarios: prev.scenarios.map((sc) =>
        sc.id === prev.activeScenarioId
          ? {
              ...sc,
              items: sc.items.map((it) => (it.isHidden ? { ...it, isHidden: false } : it)),
              updatedAt: new Date().toISOString(),
            }
          : sc
      ),
    }));
  }, [updateInteriorState]);

  const updateBoqItemStatus = useCallback(
    (origin: "3D_ITEM" | "EXTRA_LINE", id: string, status: InteriorProcurementStatus) => {
      if (origin === "3D_ITEM") {
        updateInteriorFurnitureItem(id, { procurementStatus: status });
      } else {
        updateInteriorExtraBoqItem(id, { procurementStatus: status });
      }
    },
    [updateInteriorFurnitureItem, updateInteriorExtraBoqItem]
  );

  const bulkUpdateBoqItems = useCallback(
    (
      items: Array<{ origin: "3D_ITEM" | "EXTRA_LINE"; id: string }>,
      patch: {
        procurementStatus?: InteriorProcurementStatus;
        executionPhase?: InteriorExecutionPhase;
      }
    ): number => {
      if (items.length === 0) return 0;
      const furnitureIds = new Set(
        items.filter((i) => i.origin === "3D_ITEM").map((i) => i.id)
      );
      const extraIds = new Set(
        items.filter((i) => i.origin === "EXTRA_LINE").map((i) => i.id)
      );
      let updatedCount = 0;

      updateInteriorState((prev) => ({
        ...prev,
        scenarios: prev.scenarios.map((sc) => {
          if (sc.id !== prev.activeScenarioId) return sc;
          const nextItems = sc.items.map((it) => {
            if (!furnitureIds.has(it.id) || it.source === "DEVELOPER_INCLUDED") {
              return it;
            }
            updatedCount += 1;
            return { ...it, ...patch };
          });
          const nextExtras = sc.extraBoqItems.map((ex) => {
            if (!extraIds.has(ex.id) || ex.source === "DEVELOPER_INCLUDED") {
              return ex;
            }
            updatedCount += 1;
            return { ...ex, ...patch };
          });
          return {
            ...sc,
            items: nextItems,
            extraBoqItems: nextExtras,
            updatedAt: new Date().toISOString(),
          };
        }),
      }));

      return updatedCount;
    },
    [updateInteriorState]
  );

  const bulkDeleteExtraBoqItems = useCallback(
    (ids: string[]): number => {
      if (ids.length === 0) return 0;
      const idSet = new Set(ids);
      let deletedCount = 0;
      updateInteriorState((prev) => ({
        ...prev,
        scenarios: prev.scenarios.map((sc) => {
          if (sc.id !== prev.activeScenarioId || sc.isLockedBaseline) return sc;
          const nextExtras = sc.extraBoqItems.filter((ex) => {
            if (idSet.has(ex.id)) {
              deletedCount += 1;
              return false;
            }
            return true;
          });
          return {
            ...sc,
            extraBoqItems: nextExtras,
            updatedAt: new Date().toISOString(),
          };
        }),
      }));
      return deletedCount;
    },
    [updateInteriorState]
  );

  const recordBoqPaymentToFinance = useCallback(
    (input: {
      origin: "3D_ITEM" | "EXTRA_LINE";
      itemId: string;
      itemName: string;
      amountVnd: number;
      accountId: string;
      memberId: FamilyMember;
      date: string;
      stage?: InteriorBoqPaymentStage;
      statusAfter?: "DEPOSITED" | "INSTALLED";
      note?: string;
    }): Transaction => {
      const stage: InteriorBoqPaymentStage = input.stage ?? "DEPOSIT";
      const stagePrefix =
        stage === "DEPOSIT"
          ? "Đặt cọc"
          : stage === "DELIVERY"
            ? "Giao hàng"
            : stage === "ACCEPTANCE"
              ? "Nghiệm thu"
              : "Thanh toán";

      const tx = addTransaction({
        amount: input.amountVnd,
        date: input.date,
        type: "EXPENSE",
        categoryId:
          categories.find((c) => c.type === "EXPENSE" && c.name.toLowerCase().includes("mua sắm"))?.id ||
          "cat_expense_shopping",
        accountId: input.accountId,
        memberId: input.memberId,
        scope: "FAMILY",
        tag: "NORMAL",
        note: `[Nội thất ${interiorStudio.apartmentCode || "căn hộ"} · ${stagePrefix}] ${input.itemName}${input.note ? ` · ${input.note}` : ""}`,
      });

      const paymentRecord: InteriorBoqPaymentRecord = {
        id: `boq_pay_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
        stage,
        amountVnd: input.amountVnd,
        date: input.date,
        accountId: input.accountId,
        memberId: input.memberId,
        linkedTransactionId: tx.id,
        note: input.note,
      };

      updateInteriorState((prev) => ({
        ...prev,
        scenarios: prev.scenarios.map((sc) => {
          if (sc.id !== prev.activeScenarioId) return sc;
          if (input.origin === "3D_ITEM") {
            return {
              ...sc,
              items: sc.items.map((it) => {
                if (it.id !== input.itemId) return it;
                const nextPayments = [...(it.payments ?? []), paymentRecord];
                const totalPaid = nextPayments.reduce((s, p) => s + p.amountVnd, 0);
                const rowTotal = calculateFurnitureItemCostVnd(it);
                const computedStatus: InteriorProcurementStatus =
                  input.statusAfter ??
                  (rowTotal > 0 && totalPaid >= rowTotal ? "INSTALLED" : "DEPOSITED");
                return {
                  ...it,
                  payments: nextPayments,
                  linkedTransactionId: tx.id,
                  procurementStatus: computedStatus,
                };
              }),
              updatedAt: new Date().toISOString(),
            };
          }
          return {
            ...sc,
            extraBoqItems: sc.extraBoqItems.map((ex) => {
              if (ex.id !== input.itemId) return ex;
              const nextPayments = [...(ex.payments ?? []), paymentRecord];
              const totalPaid = nextPayments.reduce((s, p) => s + p.amountVnd, 0);
              const rowTotal = Math.round(ex.quantity * ex.unitPriceVnd);
              const computedStatus: InteriorProcurementStatus =
                input.statusAfter ??
                (rowTotal > 0 && totalPaid >= rowTotal ? "INSTALLED" : "DEPOSITED");
              return {
                ...ex,
                payments: nextPayments,
                linkedTransactionId: tx.id,
                procurementStatus: computedStatus,
              };
            }),
            updatedAt: new Date().toISOString(),
          };
        }),
      }));

      return tx;
    },
    [addTransaction, categories, interiorStudio.apartmentCode, updateInteriorState]
  );

  const deleteBoqPaymentRecord = useCallback(
    (
      origin: "3D_ITEM" | "EXTRA_LINE",
      itemId: string,
      paymentId: string,
      options?: { deleteLinkedFinanceTx?: boolean }
    ): { ok: boolean } => {
      const activeScenario = interiorStudio.scenarios.find(
        (sc) => sc.id === interiorStudio.activeScenarioId
      );
      if (!activeScenario) return { ok: false };

      let targetPayment: InteriorBoqPaymentRecord | undefined;
      if (origin === "3D_ITEM") {
        const item = activeScenario.items.find((it) => it.id === itemId);
        targetPayment = item?.payments?.find((p) => p.id === paymentId);
      } else {
        const ex = activeScenario.extraBoqItems.find((e) => e.id === itemId);
        targetPayment = ex?.payments?.find((p) => p.id === paymentId);
      }
      if (!targetPayment) return { ok: false };

      if (options?.deleteLinkedFinanceTx && targetPayment.linkedTransactionId) {
        deleteTransaction(targetPayment.linkedTransactionId);
      }

      updateInteriorState((prev) => ({
        ...prev,
        scenarios: prev.scenarios.map((sc) => {
          if (sc.id !== prev.activeScenarioId) return sc;
          if (origin === "3D_ITEM") {
            return {
              ...sc,
              items: sc.items.map((it) => {
                if (it.id !== itemId) return it;
                const remainingPayments = (it.payments ?? []).filter((p) => p.id !== paymentId);
                const totalPaid = remainingPayments.reduce((s, p) => s + p.amountVnd, 0);
                const rowTotal = calculateFurnitureItemCostVnd(it);
                const nextStatus: InteriorProcurementStatus =
                  totalPaid <= 0
                    ? "QUOTED"
                    : rowTotal > 0 && totalPaid >= rowTotal
                      ? "INSTALLED"
                      : "DEPOSITED";
                return {
                  ...it,
                  payments: remainingPayments,
                  linkedTransactionId:
                    remainingPayments[remainingPayments.length - 1]?.linkedTransactionId,
                  procurementStatus: nextStatus,
                };
              }),
              updatedAt: new Date().toISOString(),
            };
          }
          return {
            ...sc,
            extraBoqItems: sc.extraBoqItems.map((ex) => {
              if (ex.id !== itemId) return ex;
              const remainingPayments = (ex.payments ?? []).filter((p) => p.id !== paymentId);
              const totalPaid = remainingPayments.reduce((s, p) => s + p.amountVnd, 0);
              const rowTotal = Math.round(ex.quantity * ex.unitPriceVnd);
              const nextStatus: InteriorProcurementStatus =
                totalPaid <= 0
                  ? "QUOTED"
                  : rowTotal > 0 && totalPaid >= rowTotal
                    ? "INSTALLED"
                    : "DEPOSITED";
              return {
                ...ex,
                payments: remainingPayments,
                linkedTransactionId:
                  remainingPayments[remainingPayments.length - 1]?.linkedTransactionId,
                procurementStatus: nextStatus,
              };
            }),
            updatedAt: new Date().toISOString(),
          };
        }),
      }));

      return { ok: true };
    },
    [interiorStudio.scenarios, interiorStudio.activeScenarioId, deleteTransaction, updateInteriorState]
  );

  const applyInteriorStylePaletteToAllFurniture = useCallback(
    (scenarioId: string, preset: InteriorStylePreset) => {
      updateInteriorState((prev) => ({
        ...prev,
        scenarios: prev.scenarios.map((sc) =>
          sc.id === scenarioId
            ? {
                ...sc,
                stylePreset: preset,
                items: sc.items.map((it) => ({
                  ...it,
                  materialFinish: resolveFinishForStylePreset(it, preset),
                })),
                updatedAt: new Date().toISOString(),
              }
            : sc
        ),
      }));
    },
    [updateInteriorState]
  );

  const addInteriorMepPoint = useCallback(
    (point: Omit<InteriorMepPoint, "id">): InteriorMepPoint => {
      const created: InteriorMepPoint = {
        ...point,
        id: `mep_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      };
      updateInteriorState((prev) => ({
        ...prev,
        scenarios: prev.scenarios.map((sc) =>
          sc.id === prev.activeScenarioId
            ? {
                ...sc,
                mepPoints: [...(sc.mepPoints ?? createDefaultSkyOneA2MepPoints()), created],
                updatedAt: new Date().toISOString(),
              }
            : sc
        ),
      }));
      return created;
    },
    [updateInteriorState]
  );

  const updateInteriorMepPoint = useCallback(
    (
      id: string,
      patch: Partial<InteriorMepPoint>,
      options?: { skipUndoHistory?: boolean }
    ) => {
      updateInteriorState(
        (prev) => ({
          ...prev,
          scenarios: prev.scenarios.map((sc) => {
            if (sc.id !== prev.activeScenarioId) return sc;
            const currentMep = sc.mepPoints ?? createDefaultSkyOneA2MepPoints();
            return {
              ...sc,
              mepPoints: currentMep.map((m) => (m.id === id ? { ...m, ...patch } : m)),
              updatedAt: new Date().toISOString(),
            };
          }),
        }),
        {
          ...options,
          debounceCloudMs: options?.skipUndoHistory ? 800 : 0,
        }
      );
    },
    [updateInteriorState]
  );

  const deleteInteriorMepPoint = useCallback(
    (id: string) => {
      updateInteriorState((prev) => ({
        ...prev,
        scenarios: prev.scenarios.map((sc) => {
          if (sc.id !== prev.activeScenarioId) return sc;
          const currentMep = sc.mepPoints ?? createDefaultSkyOneA2MepPoints();
          return {
            ...sc,
            mepPoints: currentMep.filter((m) => m.id !== id),
            updatedAt: new Date().toISOString(),
          };
        }),
      }));
    },
    [updateInteriorState]
  );

  const resetInteriorMepPoints = useCallback(() => {
    updateInteriorState((prev) => ({
      ...prev,
      scenarios: prev.scenarios.map((sc) =>
        sc.id === prev.activeScenarioId
          ? {
              ...sc,
              mepPoints: createDefaultSkyOneA2MepPoints(),
              updatedAt: new Date().toISOString(),
            }
          : sc
      ),
    }));
  }, [updateInteriorState]);

  const updateInteriorWallOverride = useCallback(
    (wallId: string, patch: Partial<InteriorWallOverride>) => {
      updateInteriorState((prev) => ({
        ...prev,
        scenarios: prev.scenarios.map((sc) => {
          if (sc.id !== prev.activeScenarioId) return sc;
          const currentMap = sc.wallOverrides ?? {};
          const existing = currentMap[wallId] ?? { mode: "SOLID" as const, accentFinish: "DEFAULT" as const };
          const nextEntry: InteriorWallOverride = {
            mode: patch.mode ?? existing.mode,
            accentFinish: patch.accentFinish ?? existing.accentFinish,
          };
          const nextMap = { ...currentMap };
          if (nextEntry.mode === "SOLID" && (!nextEntry.accentFinish || nextEntry.accentFinish === "DEFAULT")) {
            delete nextMap[wallId];
          } else {
            nextMap[wallId] = nextEntry;
          }
          return {
            ...sc,
            wallOverrides: Object.keys(nextMap).length > 0 ? nextMap : undefined,
            updatedAt: new Date().toISOString(),
          };
        }),
      }));
    },
    [updateInteriorState]
  );

  const updateInteriorDoorOverride = useCallback(
    (openingId: string, mode: InteriorDoorMode) => {
      updateInteriorState((prev) => ({
        ...prev,
        scenarios: prev.scenarios.map((sc) => {
          if (sc.id !== prev.activeScenarioId) return sc;
          const nextMap = { ...(sc.doorOverrides ?? {}) };
          if (mode === "SWING_90") {
            delete nextMap[openingId];
          } else {
            nextMap[openingId] = mode;
          }
          return {
            ...sc,
            doorOverrides: Object.keys(nextMap).length > 0 ? nextMap : undefined,
            updatedAt: new Date().toISOString(),
          };
        }),
      }));
    },
    [updateInteriorState]
  );

  const updateInteriorFloorPattern = useCallback(
    (roomId: string, pattern: InteriorFloorPattern) => {
      updateInteriorState((prev) => ({
        ...prev,
        scenarios: prev.scenarios.map((sc) => {
          if (sc.id !== prev.activeScenarioId) return sc;
          const nextMap = { ...(sc.roomFloorOverrides ?? {}) };
          if (pattern === "STRAIGHT") {
            delete nextMap[roomId];
          } else {
            nextMap[roomId] = pattern;
          }
          return {
            ...sc,
            roomFloorOverrides: Object.keys(nextMap).length > 0 ? nextMap : undefined,
            updatedAt: new Date().toISOString(),
          };
        }),
      }));
    },
    [updateInteriorState]
  );

  const updateInteriorLightingZones = useCallback(
    (patch: Partial<InteriorLightingZones>) => {
      updateInteriorState(
        (prev) => ({
          ...prev,
          scenarios: prev.scenarios.map((sc) => {
            if (sc.id !== prev.activeScenarioId) return sc;
            return {
              ...sc,
              lightingZones: {
                ...(sc.lightingZones ?? DEFAULT_LIGHTING_ZONES),
                ...patch,
              },
              updatedAt: new Date().toISOString(),
            };
          }),
        }),
        { skipUndoHistory: true, debounceCloudMs: 900 }
      );
    },
    [updateInteriorState]
  );

  const updateInteriorCurtainOpenRatio = useCallback(
    (ratio: number) => {
      const clamped = Math.max(0, Math.min(1, Number(ratio.toFixed(2))));
      updateInteriorState(
        (prev) => ({
          ...prev,
          scenarios: prev.scenarios.map((sc) =>
            sc.id === prev.activeScenarioId
              ? { ...sc, curtainOpenRatio: clamped, updatedAt: new Date().toISOString() }
              : sc
          ),
        }),
        { skipUndoHistory: true, debounceCloudMs: 900 }
      );
    },
    [updateInteriorState]
  );

  const commitInteriorUndoSnapshot = useCallback(
    (snapshot: InteriorStudioState) => {
      const nextUndo = [...interiorUndoStackRef.current.slice(-24), snapshot];
      interiorUndoStackRef.current = nextUndo;
      interiorRedoStackRef.current = [];
      setInteriorUndoStack(nextUndo);
      setInteriorRedoStack([]);
    },
    [interiorUndoStackRef, interiorRedoStackRef, setInteriorUndoStack, setInteriorRedoStack]
  );

  const toggleHandoverChecklistItem = useCallback(
    (id: string) => {
      const nowIso = new Date().toISOString();
      updateInteriorState(
        (prev) => ({
          ...prev,
          handoverChecklist: prev.handoverChecklist.map((it) => {
            if (it.id !== id) return it;
            const nextChecked = !it.checked;
            return {
              ...it,
              checked: nextChecked,
              status: nextChecked ? "PASSED" : "PENDING",
              updatedAt: nowIso,
            };
          }),
        }),
        { skipUndoHistory: true }
      );
    },
    [updateInteriorState]
  );

  const updateHandoverChecklistStatus = useCallback(
    (id: string, status: HandoverChecklistStatus) => {
      const nowIso = new Date().toISOString();
      updateInteriorState(
        (prev) => ({
          ...prev,
          handoverChecklist: prev.handoverChecklist.map((it) =>
            it.id === id
              ? {
                  ...it,
                  status,
                  checked: status === "PASSED",
                  updatedAt: nowIso,
                }
              : it
          ),
        }),
        { skipUndoHistory: true }
      );
    },
    [updateInteriorState]
  );

  const updateHandoverChecklistNote = useCallback(
    (id: string, note: string) => {
      const nowIso = new Date().toISOString();
      updateInteriorState(
        (prev) => ({
          ...prev,
          handoverChecklist: prev.handoverChecklist.map((it) =>
            it.id === id ? { ...it, note, updatedAt: nowIso } : it
          ),
        }),
        { skipUndoHistory: true, debounceCloudMs: 900 }
      );
    },
    [updateInteriorState]
  );

  const updateHandoverChecklistPhoto = useCallback(
    (id: string, localPhotoKey: string | undefined) => {
      const nowIso = new Date().toISOString();
      updateInteriorState(
        (prev) => ({
          ...prev,
          handoverChecklist: prev.handoverChecklist.map((it) =>
            it.id === id ? { ...it, localPhotoKey, updatedAt: nowIso } : it
          ),
        }),
        { skipUndoHistory: true }
      );
    },
    [updateInteriorState]
  );

  const addHandoverChecklistItem = useCallback(
    (input: {
      zoneCode: string;
      zoneName: string;
      title: string;
      specDetail: string;
      status?: HandoverChecklistStatus;
      note?: string;
    }): HandoverChecklistItem => {
      const nowIso = new Date().toISOString();
      const status: HandoverChecklistStatus = input.status ?? "DEFECT_MINOR";
      const created: HandoverChecklistItem = {
        id: `snag_custom_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
        zoneCode: input.zoneCode,
        zoneName: input.zoneName,
        title: input.title.trim(),
        specDetail: input.specDetail.trim() || "Hạng mục phát sinh kiểm tra tại hiện trường",
        checked: status === "PASSED",
        status,
        isCustom: true,
        note: input.note?.trim() || undefined,
        updatedAt: nowIso,
      };
      updateInteriorState(
        (prev) => ({
          ...prev,
          handoverChecklist: [created, ...prev.handoverChecklist],
        }),
        { skipUndoHistory: true }
      );
      return created;
    },
    [updateInteriorState]
  );

  const deleteHandoverChecklistItem = useCallback(
    (id: string) => {
      updateInteriorState(
        (prev) => ({
          ...prev,
          handoverChecklist: prev.handoverChecklist.filter((it) => !(it.id === id && it.isCustom)),
        }),
        { skipUndoHistory: true }
      );
    },
    [updateInteriorState]
  );

  const undoInteriorChange = useCallback(() => {
    const currentStack = interiorUndoStackRef.current;
    if (currentStack.length === 0) return;
    const previous = currentStack[currentStack.length - 1];
    const nextUndo = currentStack.slice(0, -1);
    const nextRedo = [...interiorRedoStackRef.current.slice(-24), stateSnapshotRef.current.interiorStudio];

    interiorUndoStackRef.current = nextUndo;
    interiorRedoStackRef.current = nextRedo;
    stateSnapshotRef.current = { ...stateSnapshotRef.current, interiorStudio: previous };

    setInteriorUndoStack(nextUndo);
    setInteriorRedoStack(nextRedo);
    setInteriorStudio(previous);
    queueCloudMutation({ type: "UPSERT_INTERIOR_STUDIO", payload: previous });
  }, [
    interiorUndoStackRef,
    interiorRedoStackRef,
    stateSnapshotRef,
    setInteriorUndoStack,
    setInteriorRedoStack,
    setInteriorStudio,
    queueCloudMutation,
  ]);

  const redoInteriorChange = useCallback(() => {
    const currentRedo = interiorRedoStackRef.current;
    if (currentRedo.length === 0) return;
    const next = currentRedo[currentRedo.length - 1];
    const nextRedo = currentRedo.slice(0, -1);
    const nextUndo = [...interiorUndoStackRef.current.slice(-24), stateSnapshotRef.current.interiorStudio];

    interiorRedoStackRef.current = nextRedo;
    interiorUndoStackRef.current = nextUndo;
    stateSnapshotRef.current = { ...stateSnapshotRef.current, interiorStudio: next };

    setInteriorRedoStack(nextRedo);
    setInteriorUndoStack(nextUndo);
    setInteriorStudio(next);
    queueCloudMutation({ type: "UPSERT_INTERIOR_STUDIO", payload: next });
  }, [
    interiorRedoStackRef,
    interiorUndoStackRef,
    stateSnapshotRef,
    setInteriorRedoStack,
    setInteriorUndoStack,
    setInteriorStudio,
    queueCloudMutation,
  ]);

  const updateInteriorTargetHandoverDate = useCallback(
    (targetHandoverDate: string) => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(targetHandoverDate)) return;
      updateInteriorState(
        (prev) => ({
          ...prev,
          targetHandoverDate,
        }),
        { skipUndoHistory: true }
      );
    },
    [updateInteriorState]
  );

  const resetInteriorStudio = useCallback(() => {
    const previousScenarios = stateSnapshotRef.current.interiorStudio.scenarios;
    const candidateGlbIds = previousScenarios.flatMap((sc) =>
      sc.items.map((it) => it.customGlbId)
    );
    const fresh = createDefaultInteriorStudio();
    if (interiorCloudDebounceRef.current !== null && typeof window !== "undefined") {
      window.clearTimeout(interiorCloudDebounceRef.current);
      interiorCloudDebounceRef.current = null;
    }
    pendingInteriorCloudStateRef.current = null;
    interiorUndoStackRef.current = [];
    interiorRedoStackRef.current = [];
    stateSnapshotRef.current = { ...stateSnapshotRef.current, interiorStudio: fresh };
    setInteriorUndoStack([]);
    setInteriorRedoStack([]);
    setInteriorStudio(fresh);
    queueCloudMutation({ type: "UPSERT_INTERIOR_STUDIO", payload: fresh });
    cleanupUnusedGlbIds(candidateGlbIds, fresh.scenarios);
  }, [
    stateSnapshotRef,
    interiorCloudDebounceRef,
    pendingInteriorCloudStateRef,
    interiorUndoStackRef,
    interiorRedoStackRef,
    setInteriorUndoStack,
    setInteriorRedoStack,
    setInteriorStudio,
    queueCloudMutation,
    cleanupUnusedGlbIds,
  ]);

  return {
    setActiveInteriorScenario,
    updateInteriorScenarioMeta,
    duplicateInteriorScenario,
    deleteInteriorScenario,
    toggleInteriorScenarioBaselineLock,
    addInteriorCameraBookmark,
    deleteInteriorCameraBookmark,
    addInteriorFurnitureItem,
    updateInteriorFurnitureItem,
    relinkCustomGlbItem,
    deleteInteriorFurnitureItem,
    addInteriorExtraBoqItem,
    addInteriorExtraBoqItemsBatch,
    updateInteriorExtraBoqItem,
    deleteInteriorExtraBoqItem,
    showAllHiddenInteriorItems,
    updateBoqItemStatus,
    bulkUpdateBoqItems,
    bulkDeleteExtraBoqItems,
    recordBoqPaymentToFinance,
    deleteBoqPaymentRecord,
    applyInteriorStylePaletteToAllFurniture,
    addInteriorMepPoint,
    updateInteriorMepPoint,
    deleteInteriorMepPoint,
    resetInteriorMepPoints,
    updateInteriorWallOverride,
    updateInteriorDoorOverride,
    updateInteriorFloorPattern,
    updateInteriorLightingZones,
    updateInteriorCurtainOpenRatio,
    commitInteriorUndoSnapshot,
    toggleHandoverChecklistItem,
    updateHandoverChecklistStatus,
    updateHandoverChecklistNote,
    updateHandoverChecklistPhoto,
    addHandoverChecklistItem,
    deleteHandoverChecklistItem,
    undoInteriorChange,
    redoInteriorChange,
    updateInteriorTargetHandoverDate,
    resetInteriorStudio,
  };
}

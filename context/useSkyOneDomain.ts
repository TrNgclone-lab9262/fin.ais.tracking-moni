"use client";

import React, { useCallback, useMemo } from "react";
import {
  FamilyMember,
  MortgageContract,
  MortgagePaidInstallmentRecord,
  MortgagePeriodCashflowOverride,
  MortgagePrepayStrategy,
  MortgageRateAdjustment,
  SkyOneTransactionLink,
  Transaction,
} from "@/types/finance";
import {
  MAX_MORTGAGE_TERM_MONTHS,
  applyActualPaymentDateOverrides,
  createDefaultSkyOneLoan,
  generateMortgageSchedule,
  getTodayIsoDate,
  simulatePrepayment,
  togglePinkBook5PctDisbursement,
} from "@/lib/mortgageEngine";
import type { StoredAppStateV3 } from "@/lib/storage";
import type { CloudMutation } from "@/lib/offlineOutbox";
import { createEntityId, TransactionInput } from "@/context/financeContextTypes";

interface UseSkyOneDomainParams {
  skyoneLoan: MortgageContract;
  setSkyoneLoan: React.Dispatch<React.SetStateAction<MortgageContract>>;
  stateSnapshotRef: React.MutableRefObject<StoredAppStateV3>;
  queueCloudMutation: (mutation: CloudMutation) => void;
  addTransaction: (input: TransactionInput) => Transaction;
  addTransactionsBatch: (inputs: TransactionInput[]) => Transaction[];
  updateTransaction: (id: string, input: Partial<TransactionInput>) => void;
  deleteTransaction: (id: string) => void;
}

export function useSkyOneDomain({
  skyoneLoan,
  setSkyoneLoan,
  stateSnapshotRef,
  queueCloudMutation,
  addTransaction,
  addTransactionsBatch,
  updateTransaction,
  deleteTransaction,
}: UseSkyOneDomainParams) {
  const updateSkyOneContract = useCallback(
    (patch: Partial<MortgageContract>) => {
      const prev = stateSnapshotRef.current.skyoneLoan;
      const rawTerm = patch.termMonths ?? prev.termMonths;
      const cleanTerm = Math.max(12, Math.min(MAX_MORTGAGE_TERM_MONTHS, Math.round(rawTerm)));
      const rawFixed = patch.fixedRateMonths ?? prev.fixedRateMonths;
      const cleanFixed = Math.max(0, Math.min(cleanTerm, Math.round(rawFixed)));
      const next: MortgageContract = {
        ...prev,
        ...patch,
        termMonths: cleanTerm,
        fixedRateMonths: cleanFixed,
        updatedAt: new Date().toISOString(),
      };
      stateSnapshotRef.current = { ...stateSnapshotRef.current, skyoneLoan: next };
      setSkyoneLoan(next);
      queueCloudMutation({ type: "UPSERT_SKYONE_LOAN", payload: next });
    },
    [stateSnapshotRef, setSkyoneLoan, queueCloudMutation]
  );

  const setSkyOneCashflowLocked = useCallback(
    (locked: boolean) => {
      const prev = stateSnapshotRef.current.skyoneLoan;
      const next: MortgageContract = {
        ...prev,
        cashflowLocked: locked,
        updatedAt: new Date().toISOString(),
      };
      stateSnapshotRef.current = { ...stateSnapshotRef.current, skyoneLoan: next };
      setSkyoneLoan(next);
      queueCloudMutation({ type: "UPSERT_SKYONE_LOAN", payload: next });
    },
    [stateSnapshotRef, setSkyoneLoan, queueCloudMutation]
  );

  const saveAndLockSkyOneCashflow = useCallback(
    (input: {
      contractPatch?: Partial<MortgageContract>;
      periodOverrides: MortgagePeriodCashflowOverride[];
    }) => {
      const cleanedOverrides = input.periodOverrides
        .filter(
          (ov) =>
            ov.principal !== undefined ||
            ov.interest !== undefined ||
            ov.appliedRate !== undefined ||
            ov.paidAt !== undefined ||
            (ov.note !== undefined && ov.note.trim().length > 0)
        )
        .sort((a, b) => a.period - b.period);

      const overrideByPeriod = new Map(cleanedOverrides.map((ov) => [ov.period, ov]));
      const currentLoan = stateSnapshotRef.current.skyoneLoan;

      currentLoan.paidRecords.forEach((rec) => {
        const ov = overrideByPeriod.get(rec.period);
        if (!ov || !rec.linkedTransactionId) return;
        const nextPrincipal =
          ov.principal !== undefined ? Math.max(0, Math.round(ov.principal)) : rec.paidPrincipal;
        const nextInterest =
          ov.interest !== undefined ? Math.max(0, Math.round(ov.interest)) : rec.paidInterest;
        updateTransaction(rec.linkedTransactionId, {
          amount: nextPrincipal + nextInterest,
          date: ov.paidAt || rec.paidAt,
          note: `${currentLoan.projectName} · Kỳ #${rec.period} (Gốc ${nextPrincipal.toLocaleString(
            "vi-VN"
          )}đ + Lãi ${nextInterest.toLocaleString("vi-VN")}đ${ov.note ? ` · ${ov.note}` : ""})`,
        });
      });

      const prev = stateSnapshotRef.current.skyoneLoan;
      const patch = input.contractPatch || {};
      const rawTerm = patch.termMonths ?? prev.termMonths;
      const cleanTerm = Math.max(12, Math.min(MAX_MORTGAGE_TERM_MONTHS, Math.round(rawTerm)));
      const rawFixed = patch.fixedRateMonths ?? prev.fixedRateMonths;
      const cleanFixed = Math.max(0, Math.min(cleanTerm, Math.round(rawFixed)));

      const updatedPaidRecords = prev.paidRecords.map((rec) => {
        const ov = overrideByPeriod.get(rec.period);
        if (!ov) return rec;
        return {
          ...rec,
          paidPrincipal:
            ov.principal !== undefined ? Math.max(0, Math.round(ov.principal)) : rec.paidPrincipal,
          paidInterest:
            ov.interest !== undefined ? Math.max(0, Math.round(ov.interest)) : rec.paidInterest,
          appliedRate: ov.appliedRate !== undefined ? ov.appliedRate : rec.appliedRate,
          paidAt: ov.paidAt || rec.paidAt,
          note: ov.note !== undefined ? ov.note : rec.note,
        };
      });

      const next: MortgageContract = {
        ...prev,
        ...patch,
        termMonths: cleanTerm,
        fixedRateMonths: cleanFixed,
        paidRecords: updatedPaidRecords,
        periodOverrides: cleanedOverrides,
        cashflowLocked: true,
        updatedAt: new Date().toISOString(),
      };
      stateSnapshotRef.current = { ...stateSnapshotRef.current, skyoneLoan: next };
      setSkyoneLoan(next);
      queueCloudMutation({ type: "UPSERT_SKYONE_LOAN", payload: next });
    },
    [stateSnapshotRef, setSkyoneLoan, updateTransaction, queueCloudMutation]
  );

  const confirmSkyOnePeriods = useCallback(
    (
      periods: number[],
      options?: { linkAccountId?: string; paidAt?: string; note?: string }
    ): number => {
      if (periods.length === 0) return 0;
      const currentLoan = stateSnapshotRef.current.skyoneLoan;
      const periodSet = new Set(periods);
      const paidDate = options?.paidAt || getTodayIsoDate();
      const effectiveContract = applyActualPaymentDateOverrides(
        currentLoan,
        periods,
        paidDate
      );
      const schedule = generateMortgageSchedule(effectiveContract);
      const targets = schedule.rows.filter(
        (r) => periodSet.has(r.period) && r.status !== "PAID"
      );
      if (targets.length === 0) return 0;

      let createdTxs: Transaction[] = [];

      if (options?.linkAccountId) {
        const srcAcc = stateSnapshotRef.current.accounts.find((a) => a.id === options.linkAccountId);
        const ownerMember: FamilyMember =
          srcAcc?.owner && srcAcc.owner !== "SHARED" ? srcAcc.owner : "HUSBAND";
        const txInputs: TransactionInput[] = targets.map((row) => ({
          amount: row.totalPayment,
          date: row.dueDate,
          type: "EXPENSE",
          categoryId: "cat_expense_rent",
          accountId: options.linkAccountId!,
          memberId: ownerMember,
          scope: "FAMILY",
          tag: "DEBT",
          note: `${currentLoan.projectName} · Kỳ #${row.period} (Gốc ${row.principal.toLocaleString(
            "vi-VN"
          )}đ + Lãi ${row.interest.toLocaleString("vi-VN")}đ · ${row.dayCountUsed} ngày Actual/365)`,
        }));
        createdTxs = addTransactionsBatch(txInputs);
      }

      const newRecords: MortgagePaidInstallmentRecord[] = targets.map((row, idx) => ({
        period: row.period,
        paidAt: row.dueDate,
        paidPrincipal: row.principal,
        paidInterest: row.interest,
        appliedRate: row.appliedRate,
        linkedTransactionId: createdTxs[idx]?.id,
        note: options?.note,
      }));

      const prev = stateSnapshotRef.current.skyoneLoan;
      const existingPeriods = new Set(prev.paidRecords.map((r) => r.period));
      const merged = [
        ...prev.paidRecords,
        ...newRecords.filter((r) => !existingPeriods.has(r.period)),
      ].sort((a, b) => a.period - b.period);

      const confirmedSet = new Set(newRecords.map((r) => r.period));
      const cleanedOverrides = (prev.periodOverrides || [])
        .map((ov) => {
          if (confirmedSet.has(ov.period)) {
            return { ...ov, paidAt: undefined, interest: undefined };
          }
          if (confirmedSet.has(ov.period - 1) && ov.interest !== undefined) {
            return { ...ov, interest: undefined };
          }
          return ov;
        })
        .filter(
          (ov) =>
            ov.principal !== undefined ||
            ov.interest !== undefined ||
            ov.appliedRate !== undefined ||
            Boolean(ov.paidAt) ||
            Boolean(ov.note)
        );

      const next: MortgageContract = {
        ...prev,
        paidRecords: merged,
        periodOverrides: cleanedOverrides,
        updatedAt: new Date().toISOString(),
      };
      stateSnapshotRef.current = { ...stateSnapshotRef.current, skyoneLoan: next };
      setSkyoneLoan(next);
      queueCloudMutation({ type: "UPSERT_SKYONE_LOAN", payload: next });

      return newRecords.length;
    },
    [stateSnapshotRef, setSkyoneLoan, addTransactionsBatch, queueCloudMutation]
  );

  const undoSkyOnePeriod = useCallback(
    (period: number) => {
      const targetRecord = stateSnapshotRef.current.skyoneLoan.paidRecords.find(
        (r) => r.period === period
      );
      if (targetRecord?.linkedTransactionId) {
        deleteTransaction(targetRecord.linkedTransactionId);
      }
      const prev = stateSnapshotRef.current.skyoneLoan;
      const next: MortgageContract = {
        ...prev,
        paidRecords: prev.paidRecords.filter((r) => r.period !== period),
        updatedAt: new Date().toISOString(),
      };
      stateSnapshotRef.current = { ...stateSnapshotRef.current, skyoneLoan: next };
      setSkyoneLoan(next);
      queueCloudMutation({ type: "UPSERT_SKYONE_LOAN", payload: next });
    },
    [stateSnapshotRef, setSkyoneLoan, deleteTransaction, queueCloudMutation]
  );

  const addSkyOnePrepayment = useCallback(
    (input: {
      amount: number;
      afterPeriod?: number;
      strategy: MortgagePrepayStrategy;
      date: string;
      note?: string;
      linkAccountId?: string;
    }) => {
      const currentLoan = stateSnapshotRef.current.skyoneLoan;
      const sim = simulatePrepayment(currentLoan, {
        amount: input.amount,
        afterPeriod: input.afterPeriod,
        strategy: input.strategy,
        referenceDate: input.date,
      });

      const appliedAmount = Math.min(
        Math.max(0, Math.round(input.amount)),
        sim.remainingBalanceBefore
      );
      if (appliedAmount <= 0) return;

      let linkedTransactionId: string | undefined;
      if (input.linkAccountId) {
        const srcAcc = stateSnapshotRef.current.accounts.find((a) => a.id === input.linkAccountId);
        const totalOutflow = appliedAmount + sim.penaltyAmount;
        const tx = addTransaction({
          amount: totalOutflow,
          date: input.date,
          type: "EXPENSE",
          categoryId: "cat_expense_rent",
          accountId: input.linkAccountId,
          memberId: srcAcc?.owner && srcAcc.owner !== "SHARED" ? srcAcc.owner : "HUSBAND",
          scope: "FAMILY",
          tag: "DEBT",
          note: `Trả gốc trước hạn ${currentLoan.projectName}${
            sim.penaltyAmount > 0
              ? ` (gồm phí phạt ${sim.penaltyAmount.toLocaleString("vi-VN")}đ)`
              : ""
          }${input.note ? ` · ${input.note}` : ""}`,
        });
        linkedTransactionId = tx.id;
      }

      const prev = stateSnapshotRef.current.skyoneLoan;
      const next: MortgageContract = {
        ...prev,
        prepayments: [
          ...prev.prepayments,
          {
            id: createEntityId("prepay"),
            date: input.date,
            afterPeriod: sim.appliedAfterPeriod,
            amount: appliedAmount,
            penaltyAmount: sim.penaltyAmount,
            feePercent: sim.penaltyFeePercent,
            strategy: input.strategy,
            linkedTransactionId,
            note: input.note?.trim() || undefined,
          },
        ].sort((a, b) => a.afterPeriod - b.afterPeriod || a.date.localeCompare(b.date)),
        updatedAt: new Date().toISOString(),
      };
      stateSnapshotRef.current = { ...stateSnapshotRef.current, skyoneLoan: next };
      setSkyoneLoan(next);
      queueCloudMutation({ type: "UPSERT_SKYONE_LOAN", payload: next });
    },
    [stateSnapshotRef, setSkyoneLoan, addTransaction, queueCloudMutation]
  );

  const deleteSkyOnePrepayment = useCallback(
    (id: string) => {
      const targetPrepay = stateSnapshotRef.current.skyoneLoan.prepayments.find(
        (p) => p.id === id
      );
      if (targetPrepay?.linkedTransactionId) {
        deleteTransaction(targetPrepay.linkedTransactionId);
      }
      const prev = stateSnapshotRef.current.skyoneLoan;
      const next: MortgageContract = {
        ...prev,
        prepayments: prev.prepayments.filter((p) => p.id !== id),
        updatedAt: new Date().toISOString(),
      };
      stateSnapshotRef.current = { ...stateSnapshotRef.current, skyoneLoan: next };
      setSkyoneLoan(next);
      queueCloudMutation({ type: "UPSERT_SKYONE_LOAN", payload: next });
    },
    [stateSnapshotRef, setSkyoneLoan, deleteTransaction, queueCloudMutation]
  );

  const skyoneLinkedTxMap = useMemo(() => {
    const map = new Map<string, SkyOneTransactionLink>();
    skyoneLoan.paidRecords.forEach((rec) => {
      if (rec.linkedTransactionId) {
        map.set(rec.linkedTransactionId, {
          kind: "INSTALLMENT",
          period: rec.period,
          label: `Xem kỳ #${rec.period} trong SKYONE`,
        });
      }
    });
    skyoneLoan.prepayments.forEach((prep) => {
      if (prep.linkedTransactionId) {
        map.set(prep.linkedTransactionId, {
          kind: "PREPAYMENT",
          prepaymentId: prep.id,
          label: "Xem trả trước hạn SKYONE",
        });
      }
    });
    return map;
  }, [skyoneLoan.paidRecords, skyoneLoan.prepayments]);

  const getSkyOneLinkForTransaction = useCallback(
    (txId: string) => skyoneLinkedTxMap.get(txId),
    [skyoneLinkedTxMap]
  );

  const addSkyOneRateAdjustment = useCallback(
    (adj: Omit<MortgageRateAdjustment, "id">) => {
      const prev = stateSnapshotRef.current.skyoneLoan;
      const next: MortgageContract = {
        ...prev,
        rateAdjustments: [
          ...prev.rateAdjustments,
          {
            ...adj,
            id: createEntityId("rate_adj"),
          },
        ].sort((a, b) => a.effectiveFromPeriod - b.effectiveFromPeriod),
        updatedAt: new Date().toISOString(),
      };
      stateSnapshotRef.current = { ...stateSnapshotRef.current, skyoneLoan: next };
      setSkyoneLoan(next);
      queueCloudMutation({ type: "UPSERT_SKYONE_LOAN", payload: next });
    },
    [stateSnapshotRef, setSkyoneLoan, queueCloudMutation]
  );

  const deleteSkyOneRateAdjustment = useCallback(
    (id: string) => {
      const prev = stateSnapshotRef.current.skyoneLoan;
      const next: MortgageContract = {
        ...prev,
        rateAdjustments: prev.rateAdjustments.filter((r) => r.id !== id),
        updatedAt: new Date().toISOString(),
      };
      stateSnapshotRef.current = { ...stateSnapshotRef.current, skyoneLoan: next };
      setSkyoneLoan(next);
      queueCloudMutation({ type: "UPSERT_SKYONE_LOAN", payload: next });
    },
    [stateSnapshotRef, setSkyoneLoan, queueCloudMutation]
  );

  const toggleSkyOnePinkBook5Pct = useCallback(
    (enabled?: boolean) => {
      const prev = stateSnapshotRef.current.skyoneLoan;
      const next: MortgageContract = {
        ...togglePinkBook5PctDisbursement(prev, enabled),
        updatedAt: new Date().toISOString(),
      };
      stateSnapshotRef.current = { ...stateSnapshotRef.current, skyoneLoan: next };
      setSkyoneLoan(next);
      queueCloudMutation({ type: "UPSERT_SKYONE_LOAN", payload: next });
    },
    [stateSnapshotRef, setSkyoneLoan, queueCloudMutation]
  );

  const resetSkyOneLoan = useCallback(() => {
    const next = createDefaultSkyOneLoan();
    stateSnapshotRef.current = { ...stateSnapshotRef.current, skyoneLoan: next };
    setSkyoneLoan(next);
    queueCloudMutation({ type: "UPSERT_SKYONE_LOAN", payload: next });
  }, [stateSnapshotRef, setSkyoneLoan, queueCloudMutation]);

  return {
    updateSkyOneContract,
    setSkyOneCashflowLocked,
    saveAndLockSkyOneCashflow,
    confirmSkyOnePeriods,
    undoSkyOnePeriod,
    addSkyOnePrepayment,
    deleteSkyOnePrepayment,
    getSkyOneLinkForTransaction,
    addSkyOneRateAdjustment,
    deleteSkyOneRateAdjustment,
    toggleSkyOnePinkBook5Pct,
    resetSkyOneLoan,
  };
}

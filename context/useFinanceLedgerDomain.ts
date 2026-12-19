"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {
  Account,
  AppSettings,
  Category,
  CategoryBudget,
  DebtItem,
  GoldPortfolioState,
  InteriorStudioState,
  InvestmentItem,
  MortgageContract,
  RecurringRule,
  SavingsChallenge,
  SavingsGoal,
  Transaction,
} from "@/types/finance";
import {
  type AutoPostNotice,
  type PerspectiveMode,
  type QuickRecordUndoEntry,
  type TransactionInput,
  createEntityId,
} from "@/context/financeContextTypes";
import { ALL_DATA_REALTIME_TABLES, createTxId } from "@/context/financeDomainHelpers";
import { DEFAULT_CATEGORIES } from "@/constants/defaultCategories";
import { migrateLegacyPlaintextPin } from "@/lib/authSecurity";
import { restoreDefaultCategoriesList } from "@/lib/categoryUtils";
import { getDaysInMonth } from "@/lib/financeEngine";
import { getCurrentMonthKey } from "@/lib/formatters";
import { createDefaultGoldPortfolio } from "@/lib/goldEngine";
import { createDefaultInteriorStudio } from "@/lib/interiorFloorplan";
import type { CloudMutation } from "@/lib/offlineOutbox";
import {
  type RecurringHistorySuggestion,
  detectRecurringSuggestionsFromHistory,
  evaluateAutoPostCandidates,
} from "@/lib/recurringAutomation";
import {
  type MergeOptions,
  type StoredAppStateV3,
  buildSyncBundleJson,
  createEmptyAppState,
  exportDataToJsonV3,
  exportTransactionsToCsv,
  importDataFromJsonV3,
  mergeFinanceData,
  parseSyncBundleText,
  previewMergeDiff,
  recalculateAccountBalances,
  saveStoredDataV3,
} from "@/lib/storage";
import { isSupabaseConfigured } from "@/lib/supabaseClient";
import { type HouseholdInfo, supabaseService } from "@/lib/supabaseService";

export interface UseFinanceLedgerDomainParams {
  isLoaded: boolean;
  hasCompletedInitialCloudSync: boolean;
  categories: Category[];
  setCategories: React.Dispatch<React.SetStateAction<Category[]>>;
  accounts: Account[];
  setAccounts: React.Dispatch<React.SetStateAction<Account[]>>;
  transactions: Transaction[];
  setTransactions: React.Dispatch<React.SetStateAction<Transaction[]>>;
  budgets: CategoryBudget[];
  setBudgets: React.Dispatch<React.SetStateAction<CategoryBudget[]>>;
  goals: SavingsGoal[];
  setGoals: React.Dispatch<React.SetStateAction<SavingsGoal[]>>;
  debts: DebtItem[];
  setDebts: React.Dispatch<React.SetStateAction<DebtItem[]>>;
  investments: InvestmentItem[];
  setInvestments: React.Dispatch<React.SetStateAction<InvestmentItem[]>>;
  recurringRules: RecurringRule[];
  setRecurringRules: React.Dispatch<React.SetStateAction<RecurringRule[]>>;
  savingsChallenges: SavingsChallenge[];
  setSavingsChallenges: React.Dispatch<React.SetStateAction<SavingsChallenge[]>>;
  settings: AppSettings;
  setSettings: React.Dispatch<React.SetStateAction<AppSettings>>;
  skyoneLoan: MortgageContract;
  setSkyoneLoan: React.Dispatch<React.SetStateAction<MortgageContract>>;
  goldPortfolio: GoldPortfolioState;
  setGoldPortfolio: React.Dispatch<React.SetStateAction<GoldPortfolioState>>;
  interiorStudio: InteriorStudioState;
  setInteriorStudio: React.Dispatch<React.SetStateAction<InteriorStudioState>>;
  setInteriorUndoStack: React.Dispatch<React.SetStateAction<InteriorStudioState[]>>;
  setInteriorRedoStack: React.Dispatch<React.SetStateAction<InteriorStudioState[]>>;
  interiorUndoStackRef: React.MutableRefObject<InteriorStudioState[]>;
  interiorRedoStackRef: React.MutableRefObject<InteriorStudioState[]>;
  selectedMonth: string;
  setSelectedMonth: React.Dispatch<React.SetStateAction<string>>;
  setActivePerspective: React.Dispatch<React.SetStateAction<PerspectiveMode>>;
  setIsAppLocked: React.Dispatch<React.SetStateAction<boolean>>;
  stateSnapshotRef: React.MutableRefObject<StoredAppStateV3>;
  household: HouseholdInfo | null;
  householdRef: React.MutableRefObject<HouseholdInfo | null>;
  setHousehold: React.Dispatch<React.SetStateAction<HouseholdInfo | null>>;
  setCloudError: React.Dispatch<React.SetStateAction<string | null>>;
  suppressRealtimeTables: (tables: readonly string[], durationMs?: number) => void;
  queueCloudMutation: (mutation: CloudMutation) => void;
  queueAffectedAccountsMutation: (
    prevAccounts: Account[],
    nextAccounts: Account[],
    touchedAccountIds?: Iterable<string | undefined>
  ) => void;
}

export function useFinanceLedgerDomain(params: UseFinanceLedgerDomainParams) {
  const {
    isLoaded,
    hasCompletedInitialCloudSync,
    categories,
    setCategories,
    accounts,
    setAccounts,
    transactions,
    setTransactions,
    budgets,
    setBudgets,
    goals,
    setGoals,
    debts,
    setDebts,
    investments,
    setInvestments,
    recurringRules,
    setRecurringRules,
    savingsChallenges,
    setSavingsChallenges,
    settings,
    setSettings,
    skyoneLoan,
    setSkyoneLoan,
    goldPortfolio,
    setGoldPortfolio,
    interiorStudio,
    setInteriorStudio,
    setInteriorUndoStack,
    setInteriorRedoStack,
    interiorUndoStackRef,
    interiorRedoStackRef,
    selectedMonth,
    setSelectedMonth,
    setActivePerspective,
    setIsAppLocked,
    stateSnapshotRef,
    household,
    householdRef,
    setHousehold,
    setCloudError,
    suppressRealtimeTables,
    queueCloudMutation,
    queueAffectedAccountsMutation,
  } = params;

  const [quickRecordUndo, setQuickRecordUndo] = useState<QuickRecordUndoEntry | null>(null);
  const undoTimerRef = useRef<number | null>(null);
  const pausedAutoPostKeysRef = useRef<Set<string>>(new Set());
  const [autoPostNotice, setAutoPostNotice] = useState<AutoPostNotice | null>(null);

  const dismissAutoPostNotice = useCallback(() => {
    setAutoPostNotice(null);
  }, []);

  useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && undoTimerRef.current !== null) {
        window.clearTimeout(undoTimerRef.current);
        undoTimerRef.current = null;
      }
    };
  }, []);

  const scheduleUndoAutoDismiss = useCallback(() => {
    if (typeof window === "undefined") return;
    if (undoTimerRef.current !== null) {
      window.clearTimeout(undoTimerRef.current);
    }
    undoTimerRef.current = window.setTimeout(() => {
      setQuickRecordUndo(null);
      undoTimerRef.current = null;
    }, 12000);
  }, []);

  const dismissQuickRecordUndo = useCallback(() => {
    if (typeof window !== "undefined" && undoTimerRef.current !== null) {
      window.clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }
    setQuickRecordUndo(null);
  }, []);

  // CRUD Danh mục
  const addCategory = useCallback(
    (cat: Omit<Category, "id">): Category => {
      const newCat: Category = {
        ...cat,
        id: createEntityId(`cat_${cat.type.toLowerCase()}`),
        isDefault: false,
      };
      const next = [...stateSnapshotRef.current.categories, newCat];
      stateSnapshotRef.current = { ...stateSnapshotRef.current, categories: next };
      setCategories(next);
      queueCloudMutation({ type: "UPSERT_CATEGORY", payload: newCat });
      return newCat;
    },
    [stateSnapshotRef, setCategories, queueCloudMutation]
  );

  const updateCategory = useCallback(
    (id: string, cat: Partial<Category>) => {
      let updated: Category | undefined;
      const next = stateSnapshotRef.current.categories.map((c) => {
        if (c.id !== id) return c;
        updated = { ...c, ...cat };
        return updated;
      });
      if (!updated) return;
      stateSnapshotRef.current = { ...stateSnapshotRef.current, categories: next };
      setCategories(next);
      queueCloudMutation({ type: "UPSERT_CATEGORY", payload: updated });
    },
    [stateSnapshotRef, setCategories, queueCloudMutation]
  );

  const deleteCategory = useCallback(
    (id: string): { ok: boolean; error?: string } => {
      const snap = stateSnapshotRef.current;
      const linkedTxCount = snap.transactions.filter((tx) => tx.categoryId === id).length;
      const linkedBudgetCount = snap.budgets.filter((b) => b.categoryId === id).length;
      const linkedRuleCount = snap.recurringRules.filter((r) => r.categoryId === id).length;

      if (linkedTxCount > 0 || linkedBudgetCount > 0 || linkedRuleCount > 0) {
        const reasons: string[] = [];
        if (linkedTxCount > 0) reasons.push(`${linkedTxCount} giao dịch`);
        if (linkedBudgetCount > 0) reasons.push(`${linkedBudgetCount} ngân sách`);
        if (linkedRuleCount > 0) reasons.push(`${linkedRuleCount} quy tắc định kỳ`);
        return {
          ok: false,
          error: `Không thể xóa danh mục vì còn ${reasons.join(", ")} đang liên kết. Vui lòng ẩn danh mục thay vì xóa để bảo toàn lịch sử báo cáo.`,
        };
      }

      const next = snap.categories.filter((c) => c.id !== id);
      stateSnapshotRef.current = { ...snap, categories: next };
      setCategories(next);
      queueCloudMutation({ type: "DELETE_CATEGORY", id });
      return { ok: true };
    },
    [stateSnapshotRef, setCategories, queueCloudMutation]
  );

  const toggleCategoryVisibility = useCallback(
    (id: string) => {
      let updated: Category | undefined;
      const next = stateSnapshotRef.current.categories.map((c) => {
        if (c.id !== id) return c;
        updated = { ...c, isHidden: !c.isHidden };
        return updated;
      });
      if (!updated) return;
      stateSnapshotRef.current = { ...stateSnapshotRef.current, categories: next };
      setCategories(next);
      queueCloudMutation({ type: "UPSERT_CATEGORY", payload: updated });
    },
    [stateSnapshotRef, setCategories, queueCloudMutation]
  );

  const restoreDefaultCategories = useCallback((): number => {
    const prev = stateSnapshotRef.current.categories;
    const hiddenDefaults = prev.filter((c) => c.isDefault && c.isHidden).length;
    const existingIds = new Set(prev.map((c) => c.id));
    const missingDefaults = DEFAULT_CATEGORIES.filter((d) => !existingIds.has(d.id)).length;
    const restoredCount = hiddenDefaults + missingDefaults;
    if (restoredCount === 0) return 0;

    const next = restoreDefaultCategoriesList(prev, DEFAULT_CATEGORIES);
    stateSnapshotRef.current = { ...stateSnapshotRef.current, categories: next };
    setCategories(next);
    queueCloudMutation({ type: "UPSERT_CATEGORIES_BATCH", payload: next });
    return restoredCount;
  }, [stateSnapshotRef, setCategories, queueCloudMutation]);

  // CRUD Giao dịch
  const addTransaction = useCallback(
    (input: TransactionInput): Transaction => {
      const now = new Date().toISOString();
      const newTx: Transaction = {
        id: createTxId(),
        amount: Math.abs(input.amount),
        date: input.date,
        type: input.type,
        categoryId: input.categoryId,
        accountId: input.accountId,
        toAccountId: input.toAccountId,
        memberId: input.memberId,
        scope: input.scope,
        note: input.note?.trim() || "",
        tag: input.tag || "NORMAL",
        valueTag: input.valueTag || undefined,
        coupleReview: input.coupleReview || undefined,
        createdAt: now,
        updatedAt: now,
      };

      const prevAccounts = stateSnapshotRef.current.accounts;
      const nextTransactions = [newTx, ...stateSnapshotRef.current.transactions];
      const recalcAccounts = recalculateAccountBalances(prevAccounts, nextTransactions);
      stateSnapshotRef.current = {
        ...stateSnapshotRef.current,
        transactions: nextTransactions,
        accounts: recalcAccounts,
      };
      setTransactions(nextTransactions);
      setAccounts(recalcAccounts);

      queueCloudMutation({ type: "UPSERT_TRANSACTION", payload: newTx });
      queueAffectedAccountsMutation(prevAccounts, recalcAccounts, [
        newTx.accountId,
        newTx.toAccountId,
      ]);

      return newTx;
    },
    [
      stateSnapshotRef,
      setTransactions,
      setAccounts,
      queueCloudMutation,
      queueAffectedAccountsMutation,
    ]
  );

  const addTransactionsBatch = useCallback(
    (inputs: TransactionInput[]): Transaction[] => {
      if (inputs.length === 0) return [];
      const now = new Date().toISOString();
      const created: Transaction[] = inputs.map((input, idx) => ({
        id: `${createTxId()}_${idx}`,
        amount: Math.abs(input.amount),
        date: input.date,
        type: input.type,
        categoryId: input.categoryId,
        accountId: input.accountId,
        toAccountId: input.toAccountId,
        memberId: input.memberId,
        scope: input.scope,
        note: input.note?.trim() || "",
        tag: input.tag || "NORMAL",
        valueTag: input.valueTag || undefined,
        coupleReview: input.coupleReview || undefined,
        createdAt: now,
        updatedAt: now,
      }));

      const prevAccounts = stateSnapshotRef.current.accounts;
      const nextTransactions = [...created, ...stateSnapshotRef.current.transactions];
      const recalcAccounts = recalculateAccountBalances(prevAccounts, nextTransactions);
      stateSnapshotRef.current = {
        ...stateSnapshotRef.current,
        transactions: nextTransactions,
        accounts: recalcAccounts,
      };
      setTransactions(nextTransactions);
      setAccounts(recalcAccounts);

      queueCloudMutation({ type: "UPSERT_TRANSACTIONS_BATCH", payload: created });
      queueAffectedAccountsMutation(
        prevAccounts,
        recalcAccounts,
        created.flatMap((t) => [t.accountId, t.toAccountId])
      );

      return created;
    },
    [
      stateSnapshotRef,
      setTransactions,
      setAccounts,
      queueCloudMutation,
      queueAffectedAccountsMutation,
    ]
  );

  const updateTransaction = useCallback(
    (id: string, input: Partial<TransactionInput>) => {
      let oldTx: Transaction | undefined;
      let updatedTx: Transaction | undefined;
      const nextTransactions = stateSnapshotRef.current.transactions.map((tx) => {
        if (tx.id !== id) return tx;
        oldTx = tx;
        const nextValueTag =
          input.valueTag === null
            ? undefined
            : input.valueTag !== undefined
              ? input.valueTag
              : tx.valueTag;
        const nextCoupleReview =
          input.coupleReview === null
            ? undefined
            : input.coupleReview !== undefined
              ? input.coupleReview
              : tx.coupleReview;
        updatedTx = {
          ...tx,
          amount: input.amount !== undefined ? Math.abs(input.amount) : tx.amount,
          date: input.date !== undefined ? input.date : tx.date,
          type: input.type !== undefined ? input.type : tx.type,
          categoryId: input.categoryId !== undefined ? input.categoryId : tx.categoryId,
          accountId: input.accountId !== undefined ? input.accountId : tx.accountId,
          toAccountId: input.toAccountId !== undefined ? input.toAccountId : tx.toAccountId,
          memberId: input.memberId !== undefined ? input.memberId : tx.memberId,
          scope: input.scope !== undefined ? input.scope : tx.scope,
          note: input.note !== undefined ? input.note.trim() : tx.note,
          tag: input.tag !== undefined ? input.tag : tx.tag,
          valueTag: nextValueTag,
          coupleReview: nextCoupleReview,
          updatedAt: new Date().toISOString(),
        };
        return updatedTx;
      });
      if (!updatedTx) return;

      const prevAccounts = stateSnapshotRef.current.accounts;
      const recalcAccounts = recalculateAccountBalances(prevAccounts, nextTransactions);
      stateSnapshotRef.current = {
        ...stateSnapshotRef.current,
        transactions: nextTransactions,
        accounts: recalcAccounts,
      };
      setTransactions(nextTransactions);
      setAccounts(recalcAccounts);

      queueCloudMutation({ type: "UPSERT_TRANSACTION", payload: updatedTx });
      queueAffectedAccountsMutation(prevAccounts, recalcAccounts, [
        oldTx?.accountId,
        oldTx?.toAccountId,
        updatedTx.accountId,
        updatedTx.toAccountId,
      ]);
    },
    [
      stateSnapshotRef,
      setTransactions,
      setAccounts,
      queueCloudMutation,
      queueAffectedAccountsMutation,
    ]
  );

  const deleteTransaction = useCallback(
    (id: string) => {
      const targetTx = stateSnapshotRef.current.transactions.find((tx) => tx.id === id);
      const prevAccounts = stateSnapshotRef.current.accounts;
      const nextTransactions = stateSnapshotRef.current.transactions.filter((tx) => tx.id !== id);
      const recalcAccounts = recalculateAccountBalances(prevAccounts, nextTransactions);
      stateSnapshotRef.current = {
        ...stateSnapshotRef.current,
        transactions: nextTransactions,
        accounts: recalcAccounts,
      };
      setTransactions(nextTransactions);
      setAccounts(recalcAccounts);

      queueCloudMutation({ type: "DELETE_TRANSACTION", id });
      queueAffectedAccountsMutation(prevAccounts, recalcAccounts, [
        targetTx?.accountId,
        targetTx?.toAccountId,
      ]);
    },
    [
      stateSnapshotRef,
      setTransactions,
      setAccounts,
      queueCloudMutation,
      queueAffectedAccountsMutation,
    ]
  );

  const deleteTransactionsBatch = useCallback(
    (ids: string[]) => {
      if (ids.length === 0) return;
      const idSet = new Set(ids);
      const prevAccounts = stateSnapshotRef.current.accounts;
      const deletedTxs = stateSnapshotRef.current.transactions.filter((tx) => idSet.has(tx.id));
      const nextTransactions = stateSnapshotRef.current.transactions.filter(
        (tx) => !idSet.has(tx.id)
      );
      const recalcAccounts = recalculateAccountBalances(prevAccounts, nextTransactions);
      stateSnapshotRef.current = {
        ...stateSnapshotRef.current,
        transactions: nextTransactions,
        accounts: recalcAccounts,
      };
      setTransactions(nextTransactions);
      setAccounts(recalcAccounts);

      queueCloudMutation({ type: "DELETE_TRANSACTIONS_BATCH", ids });
      queueAffectedAccountsMutation(
        prevAccounts,
        recalcAccounts,
        deletedTxs.flatMap((t) => [t.accountId, t.toAccountId])
      );
    },
    [
      stateSnapshotRef,
      setTransactions,
      setAccounts,
      queueCloudMutation,
      queueAffectedAccountsMutation,
    ]
  );

  const updateTransactionsBatch = useCallback(
    (
      ids: string[],
      patch: Partial<Pick<Transaction, "categoryId" | "memberId" | "scope">>
    ): number => {
      if (ids.length === 0) return 0;
      const idSet = new Set(ids);
      const nowIso = new Date().toISOString();
      const updatedTxs: Transaction[] = [];

      const nextTransactions = stateSnapshotRef.current.transactions.map((tx) => {
        if (!idSet.has(tx.id)) return tx;
        const nextTx: Transaction = {
          ...tx,
          ...(patch.memberId !== undefined ? { memberId: patch.memberId } : {}),
          ...(patch.scope !== undefined ? { scope: patch.scope } : {}),
          ...(patch.categoryId !== undefined && tx.type !== "TRANSFER"
            ? { categoryId: patch.categoryId }
            : {}),
          updatedAt: nowIso,
        };
        updatedTxs.push(nextTx);
        return nextTx;
      });

      if (updatedTxs.length === 0) return 0;

      stateSnapshotRef.current = {
        ...stateSnapshotRef.current,
        transactions: nextTransactions,
      };
      setTransactions(nextTransactions);
      queueCloudMutation({ type: "UPSERT_TRANSACTIONS_BATCH", payload: updatedTxs });
      return updatedTxs.length;
    },
    [stateSnapshotRef, setTransactions, queueCloudMutation]
  );

  // Quản lý Tài khoản (Ví)
  const addAccount = useCallback(
    (acc: Omit<Account, "id" | "currentBalance">) => {
      const newId = createEntityId("acc");
      const newAccount: Account = {
        ...acc,
        id: newId,
        currentBalance: acc.initialBalance,
      };
      const nextAccounts = [...stateSnapshotRef.current.accounts, newAccount];
      stateSnapshotRef.current = { ...stateSnapshotRef.current, accounts: nextAccounts };
      setAccounts(nextAccounts);
      queueCloudMutation({ type: "UPSERT_ACCOUNT", payload: newAccount });
    },
    [stateSnapshotRef, setAccounts, queueCloudMutation]
  );

  const updateAccount = useCallback(
    (id: string, acc: Partial<Account>) => {
      const mapped = stateSnapshotRef.current.accounts.map((a) =>
        a.id === id ? { ...a, ...acc } : a
      );
      const recalc = recalculateAccountBalances(mapped, stateSnapshotRef.current.transactions);
      const target = recalc.find((a) => a.id === id);
      if (!target) return;
      stateSnapshotRef.current = { ...stateSnapshotRef.current, accounts: recalc };
      setAccounts(recalc);
      queueCloudMutation({ type: "UPSERT_ACCOUNT", payload: target });
    },
    [stateSnapshotRef, setAccounts, queueCloudMutation]
  );

  const deleteAccount = useCallback(
    (id: string): { ok: boolean; error?: string } => {
      const snap = stateSnapshotRef.current;
      const linkedTxCount = snap.transactions.filter(
        (tx) => tx.accountId === id || tx.toAccountId === id
      ).length;
      const linkedRuleCount = snap.recurringRules.filter(
        (r) => r.accountId === id || r.toAccountId === id
      ).length;

      if (linkedTxCount > 0 || linkedRuleCount > 0) {
        const reasons: string[] = [];
        if (linkedTxCount > 0) reasons.push(`${linkedTxCount} giao dịch`);
        if (linkedRuleCount > 0) reasons.push(`${linkedRuleCount} quy tắc định kỳ`);
        return {
          ok: false,
          error: `Không thể xóa tài khoản vì còn ${reasons.join(" và ")} đang liên kết. Vui lòng chuyển hoặc xóa các bản ghi liên quan trước.`,
        };
      }

      const nextAccounts = snap.accounts.filter((a) => a.id !== id);
      stateSnapshotRef.current = { ...snap, accounts: nextAccounts };
      setAccounts(nextAccounts);
      queueCloudMutation({ type: "DELETE_ACCOUNT", id });
      return { ok: true };
    },
    [stateSnapshotRef, setAccounts, queueCloudMutation]
  );

  // Ngân sách
  const setCategoryBudget = useCallback(
    (categoryId: string, limitAmount: number, month?: string) => {
      const targetMonth = month || (selectedMonth === "ALL" ? getCurrentMonthKey() : selectedMonth);
      const targetBudget: CategoryBudget = { categoryId, limitAmount, month: targetMonth };

      const prevBudgets = stateSnapshotRef.current.budgets;
      const exists = prevBudgets.some(
        (b) => b.categoryId === categoryId && b.month === targetMonth
      );
      const nextBudgets = exists
        ? prevBudgets.map((b) =>
            b.categoryId === categoryId && b.month === targetMonth
              ? { ...b, limitAmount }
              : b
          )
        : [...prevBudgets, targetBudget];

      stateSnapshotRef.current = { ...stateSnapshotRef.current, budgets: nextBudgets };
      setBudgets(nextBudgets);
      queueCloudMutation({ type: "UPSERT_BUDGET", payload: targetBudget });
    },
    [selectedMonth, stateSnapshotRef, setBudgets, queueCloudMutation]
  );

  const deleteBudget = useCallback(
    (categoryId: string, month?: string) => {
      const targetMonth = month || (selectedMonth === "ALL" ? getCurrentMonthKey() : selectedMonth);
      const nextBudgets = stateSnapshotRef.current.budgets.filter(
        (b) => !(b.categoryId === categoryId && b.month === targetMonth)
      );
      stateSnapshotRef.current = { ...stateSnapshotRef.current, budgets: nextBudgets };
      setBudgets(nextBudgets);
      queueCloudMutation({ type: "DELETE_BUDGET", categoryId, month: targetMonth });
    },
    [selectedMonth, stateSnapshotRef, setBudgets, queueCloudMutation]
  );

  const copyBudgetsFromMonth = useCallback(
    (fromMonth: string, toMonth: string): number => {
      const prevBudgets = stateSnapshotRef.current.budgets;
      const source = prevBudgets.filter((b) => b.month === fromMonth);
      if (source.length === 0) return 0;
      const existingKeys = new Set(
        prevBudgets.filter((b) => b.month === toMonth).map((b) => b.categoryId)
      );
      const additions = source
        .filter((b) => !existingKeys.has(b.categoryId))
        .map((b) => ({ ...b, month: toMonth }));
      if (additions.length === 0) return 0;

      const nextBudgets = [...prevBudgets, ...additions];
      stateSnapshotRef.current = { ...stateSnapshotRef.current, budgets: nextBudgets };
      setBudgets(nextBudgets);
      queueCloudMutation({ type: "UPSERT_BUDGETS_BATCH", payload: additions });
      return additions.length;
    },
    [stateSnapshotRef, setBudgets, queueCloudMutation]
  );

  // Mục tiêu
  const addGoal = useCallback(
    (goal: Omit<SavingsGoal, "id" | "isCompleted">) => {
      const newGoal: SavingsGoal = {
        ...goal,
        id: `goal_${Date.now()}`,
        isCompleted: goal.currentAmount >= goal.targetAmount,
      };
      const nextGoals = [...stateSnapshotRef.current.goals, newGoal];
      stateSnapshotRef.current = { ...stateSnapshotRef.current, goals: nextGoals };
      setGoals(nextGoals);
      queueCloudMutation({ type: "UPSERT_GOAL", payload: newGoal });
    },
    [stateSnapshotRef, setGoals, queueCloudMutation]
  );

  const updateGoal = useCallback(
    (id: string, goal: Partial<SavingsGoal>) => {
      let target: SavingsGoal | undefined;
      const nextGoals = stateSnapshotRef.current.goals.map((g) => {
        if (g.id !== id) return g;
        target = { ...g, ...goal };
        target.isCompleted = target.currentAmount >= target.targetAmount;
        return target;
      });
      if (!target) return;
      stateSnapshotRef.current = { ...stateSnapshotRef.current, goals: nextGoals };
      setGoals(nextGoals);
      queueCloudMutation({ type: "UPSERT_GOAL", payload: target });
    },
    [stateSnapshotRef, setGoals, queueCloudMutation]
  );

  const deleteGoal = useCallback(
    (id: string) => {
      const nextGoals = stateSnapshotRef.current.goals.filter((g) => g.id !== id);
      stateSnapshotRef.current = { ...stateSnapshotRef.current, goals: nextGoals };
      setGoals(nextGoals);
      queueCloudMutation({ type: "DELETE_GOAL", id });
    },
    [stateSnapshotRef, setGoals, queueCloudMutation]
  );

  const depositGoal = useCallback(
    (id: string, amount: number, sourceAccountId?: string) => {
      let targetGoalName = "Mục tiêu";
      let target: SavingsGoal | undefined;
      const nextGoals = stateSnapshotRef.current.goals.map((g) => {
        if (g.id !== id) return g;
        targetGoalName = g.name;
        const newCurrent = g.currentAmount + amount;
        target = {
          ...g,
          currentAmount: newCurrent,
          isCompleted: newCurrent >= g.targetAmount,
        };
        return target;
      });
      if (target) {
        stateSnapshotRef.current = { ...stateSnapshotRef.current, goals: nextGoals };
        setGoals(nextGoals);
        queueCloudMutation({ type: "UPSERT_GOAL", payload: target });
      }

      if (sourceAccountId) {
        const srcAcc = stateSnapshotRef.current.accounts.find((a) => a.id === sourceAccountId);
        addTransaction({
          amount,
          date: new Date().toISOString().slice(0, 10),
          type: "TRANSFER",
          categoryId: "cat_expense_other",
          accountId: sourceAccountId,
          toAccountId: `goal_${id}`,
          memberId: srcAcc?.owner && srcAcc.owner !== "SHARED" ? srcAcc.owner : "HUSBAND",
          scope: "FAMILY",
          tag: "INVESTMENT",
          note: `Nạp hũ tích lũy: ${targetGoalName}`,
        });
      }
    },
    [stateSnapshotRef, setGoals, addTransaction, queueCloudMutation]
  );

  // Thử thách tiết kiệm hàng tháng
  const addSavingsChallenge = useCallback(
    (challenge: Omit<SavingsChallenge, "id" | "createdAt">): SavingsChallenge => {
      const created: SavingsChallenge = {
        ...challenge,
        id: `chg_${Date.now()}_${Math.floor(100 + Math.random() * 900)}`,
        createdAt: new Date().toISOString(),
      };
      const nextChallenges = [
        ...(stateSnapshotRef.current.savingsChallenges || []),
        created,
      ];
      stateSnapshotRef.current = {
        ...stateSnapshotRef.current,
        savingsChallenges: nextChallenges,
      };
      setSavingsChallenges(nextChallenges);
      queueCloudMutation({ type: "UPSERT_SAVINGS_CHALLENGE", payload: created });
      return created;
    },
    [stateSnapshotRef, setSavingsChallenges, queueCloudMutation]
  );

  const updateSavingsChallenge = useCallback(
    (id: string, patch: Partial<SavingsChallenge>) => {
      let target: SavingsChallenge | undefined;
      const nextChallenges = (stateSnapshotRef.current.savingsChallenges || []).map((c) => {
        if (c.id !== id) return c;
        target = { ...c, ...patch };
        return target;
      });
      if (!target) return;
      stateSnapshotRef.current = {
        ...stateSnapshotRef.current,
        savingsChallenges: nextChallenges,
      };
      setSavingsChallenges(nextChallenges);
      queueCloudMutation({ type: "UPSERT_SAVINGS_CHALLENGE", payload: target });
    },
    [stateSnapshotRef, setSavingsChallenges, queueCloudMutation]
  );

  const deleteSavingsChallenge = useCallback(
    (id: string) => {
      const nextChallenges = (stateSnapshotRef.current.savingsChallenges || []).filter(
        (c) => c.id !== id
      );
      stateSnapshotRef.current = {
        ...stateSnapshotRef.current,
        savingsChallenges: nextChallenges,
      };
      setSavingsChallenges(nextChallenges);
      queueCloudMutation({ type: "DELETE_SAVINGS_CHALLENGE", id });
    },
    [stateSnapshotRef, setSavingsChallenges, queueCloudMutation]
  );

  const contributeSavingsChallenge = useCallback(
    (id: string, deltaAmount: number) => {
      let target: SavingsChallenge | undefined;
      const nextChallenges = (stateSnapshotRef.current.savingsChallenges || []).map((c) => {
        if (c.id !== id) return c;
        target = {
          ...c,
          manualSavedAmount: Math.max(0, (c.manualSavedAmount || 0) + deltaAmount),
        };
        return target;
      });
      if (!target) return;
      stateSnapshotRef.current = {
        ...stateSnapshotRef.current,
        savingsChallenges: nextChallenges,
      };
      setSavingsChallenges(nextChallenges);
      queueCloudMutation({ type: "UPSERT_SAVINGS_CHALLENGE", payload: target });
    },
    [stateSnapshotRef, setSavingsChallenges, queueCloudMutation]
  );

  // Nợ & Đầu tư
  const addDebt = useCallback(
    (debt: Omit<DebtItem, "id">) => {
      const newDebt: DebtItem = { ...debt, id: createEntityId("debt") };
      const nextDebts = [...stateSnapshotRef.current.debts, newDebt];
      stateSnapshotRef.current = { ...stateSnapshotRef.current, debts: nextDebts };
      setDebts(nextDebts);
      queueCloudMutation({ type: "UPSERT_DEBT", payload: newDebt });
    },
    [stateSnapshotRef, setDebts, queueCloudMutation]
  );

  const updateDebt = useCallback(
    (id: string, debt: Partial<DebtItem>) => {
      let target: DebtItem | undefined;
      const nextDebts = stateSnapshotRef.current.debts.map((d) => {
        if (d.id !== id) return d;
        target = { ...d, ...debt };
        target.status =
          target.paidAmount >= target.totalAmount ? "PAID" : debt.status || target.status;
        return target;
      });
      if (!target) return;
      stateSnapshotRef.current = { ...stateSnapshotRef.current, debts: nextDebts };
      setDebts(nextDebts);
      queueCloudMutation({ type: "UPSERT_DEBT", payload: target });
    },
    [stateSnapshotRef, setDebts, queueCloudMutation]
  );

  const payDebt = useCallback(
    (id: string, amount: number, sourceAccountId?: string) => {
      const targetDebt = stateSnapshotRef.current.debts.find((d) => d.id === id);
      let updatedDebt: DebtItem | undefined;
      const nextDebts = stateSnapshotRef.current.debts.map((d) => {
        if (d.id !== id) return d;
        const newPaid = d.paidAmount + amount;
        updatedDebt = {
          ...d,
          paidAmount: newPaid,
          status: newPaid >= d.totalAmount ? "PAID" : "ACTIVE",
        };
        return updatedDebt;
      });
      if (updatedDebt) {
        stateSnapshotRef.current = { ...stateSnapshotRef.current, debts: nextDebts };
        setDebts(nextDebts);
        queueCloudMutation({ type: "UPSERT_DEBT", payload: updatedDebt });
      }

      if (sourceAccountId && targetDebt) {
        const srcAcc = stateSnapshotRef.current.accounts.find((a) => a.id === sourceAccountId);
        const isBorrow = targetDebt.type === "BORROW";
        addTransaction({
          amount,
          date: new Date().toISOString().slice(0, 10),
          type: isBorrow ? "EXPENSE" : "INCOME",
          categoryId: isBorrow ? "cat_expense_other" : "cat_income_investment",
          accountId: sourceAccountId,
          memberId: srcAcc?.owner && srcAcc.owner !== "SHARED" ? srcAcc.owner : "HUSBAND",
          scope: "FAMILY",
          tag: "DEBT",
          note: `${isBorrow ? "Trả nợ" : "Thu nợ"}: ${targetDebt.name}`,
        });
      }
    },
    [stateSnapshotRef, setDebts, addTransaction, queueCloudMutation]
  );

  const deleteDebt = useCallback(
    (id: string) => {
      const nextDebts = stateSnapshotRef.current.debts.filter((d) => d.id !== id);
      stateSnapshotRef.current = { ...stateSnapshotRef.current, debts: nextDebts };
      setDebts(nextDebts);
      queueCloudMutation({ type: "DELETE_DEBT", id });
    },
    [stateSnapshotRef, setDebts, queueCloudMutation]
  );

  const addInvestment = useCallback(
    (inv: Omit<InvestmentItem, "id">) => {
      const newInv: InvestmentItem = { ...inv, id: createEntityId("inv") };
      const nextInvestments = [...stateSnapshotRef.current.investments, newInv];
      stateSnapshotRef.current = { ...stateSnapshotRef.current, investments: nextInvestments };
      setInvestments(nextInvestments);
      queueCloudMutation({ type: "UPSERT_INVESTMENT", payload: newInv });
    },
    [stateSnapshotRef, setInvestments, queueCloudMutation]
  );

  const updateInvestment = useCallback(
    (id: string, inv: Partial<InvestmentItem>) => {
      let target: InvestmentItem | undefined;
      const nextInvestments = stateSnapshotRef.current.investments.map((i) => {
        if (i.id !== id) return i;
        target = { ...i, ...inv };
        return target;
      });
      if (!target) return;
      stateSnapshotRef.current = { ...stateSnapshotRef.current, investments: nextInvestments };
      setInvestments(nextInvestments);
      queueCloudMutation({ type: "UPSERT_INVESTMENT", payload: target });
    },
    [stateSnapshotRef, setInvestments, queueCloudMutation]
  );

  const deleteInvestment = useCallback(
    (id: string) => {
      const nextInvestments = stateSnapshotRef.current.investments.filter((i) => i.id !== id);
      stateSnapshotRef.current = { ...stateSnapshotRef.current, investments: nextInvestments };
      setInvestments(nextInvestments);
      queueCloudMutation({ type: "DELETE_INVESTMENT", id });
    },
    [stateSnapshotRef, setInvestments, queueCloudMutation]
  );

  // Giao dịch Định kỳ (Recurring Rules)
  const addRecurringRule = useCallback(
    (rule: Omit<RecurringRule, "id">) => {
      const newRule: RecurringRule = { ...rule, id: createEntityId("rec") };
      const nextRules = [...stateSnapshotRef.current.recurringRules, newRule];
      stateSnapshotRef.current = { ...stateSnapshotRef.current, recurringRules: nextRules };
      setRecurringRules(nextRules);
      queueCloudMutation({ type: "UPSERT_RECURRING_RULE", payload: newRule });
    },
    [stateSnapshotRef, setRecurringRules, queueCloudMutation]
  );

  const updateRecurringRule = useCallback(
    (id: string, rule: Partial<RecurringRule>) => {
      if (rule.autoPost) {
        pausedAutoPostKeysRef.current.delete(`${id}_${getCurrentMonthKey()}`);
      }
      let target: RecurringRule | undefined;
      const nextRules = stateSnapshotRef.current.recurringRules.map((r) => {
        if (r.id !== id) return r;
        target = { ...r, ...rule };
        return target;
      });
      if (!target) return;
      stateSnapshotRef.current = { ...stateSnapshotRef.current, recurringRules: nextRules };
      setRecurringRules(nextRules);
      queueCloudMutation({ type: "UPSERT_RECURRING_RULE", payload: target });
    },
    [stateSnapshotRef, setRecurringRules, queueCloudMutation]
  );

  const deleteRecurringRule = useCallback(
    (id: string) => {
      const nextRules = stateSnapshotRef.current.recurringRules.filter((r) => r.id !== id);
      stateSnapshotRef.current = { ...stateSnapshotRef.current, recurringRules: nextRules };
      setRecurringRules(nextRules);
      queueCloudMutation({ type: "DELETE_RECURRING_RULE", id });
    },
    [stateSnapshotRef, setRecurringRules, queueCloudMutation]
  );

  const applyRecurringRule = useCallback(
    (id: string, targetMonth?: string): Transaction | null => {
      const rule = stateSnapshotRef.current.recurringRules.find((r) => r.id === id);
      if (!rule) return null;

      const month =
        targetMonth || (selectedMonth !== "ALL" ? selectedMonth : getCurrentMonthKey());
      const safeDay = Math.min(getDaysInMonth(month), Math.max(1, rule.dayOfMonth));
      const txDate = `${month}-${String(safeDay).padStart(2, "0")}`;

      const created = addTransaction({
        amount: rule.amount,
        date: txDate,
        type: rule.type,
        categoryId: rule.categoryId,
        accountId: rule.accountId,
        toAccountId: rule.toAccountId,
        memberId: rule.memberId,
        scope: rule.scope,
        tag: "RECURRING",
        note: rule.note ? `${rule.name} (${rule.note})` : rule.name,
      });

      let updatedRule: RecurringRule | undefined;
      const nextRules = stateSnapshotRef.current.recurringRules.map((r) => {
        if (r.id !== id) return r;
        updatedRule = { ...r, lastAppliedMonth: month };
        return updatedRule;
      });
      if (updatedRule) {
        stateSnapshotRef.current = { ...stateSnapshotRef.current, recurringRules: nextRules };
        setRecurringRules(nextRules);
        queueCloudMutation({ type: "UPSERT_RECURRING_RULE", payload: updatedRule });
      }

      return created;
    },
    [selectedMonth, stateSnapshotRef, setRecurringRules, addTransaction, queueCloudMutation]
  );

  const applyAllPendingRecurringRules = useCallback(
    (targetMonth?: string): number => {
      const month =
        targetMonth || (selectedMonth !== "ALL" ? selectedMonth : getCurrentMonthKey());
      const pending = stateSnapshotRef.current.recurringRules.filter(
        (r) => r.isActive && r.lastAppliedMonth !== month
      );
      if (pending.length === 0) return 0;

      const batchInputs: TransactionInput[] = pending.map((rule) => {
        const safeDay = Math.min(getDaysInMonth(month), Math.max(1, rule.dayOfMonth));
        return {
          amount: rule.amount,
          date: `${month}-${String(safeDay).padStart(2, "0")}`,
          type: rule.type,
          categoryId: rule.categoryId,
          accountId: rule.accountId,
          toAccountId: rule.toAccountId,
          memberId: rule.memberId,
          scope: rule.scope,
          tag: "RECURRING",
          note: rule.note ? `${rule.name} (${rule.note})` : rule.name,
        };
      });

      addTransactionsBatch(batchInputs);

      const pendingIds = new Set(pending.map((p) => p.id));
      const updatedList: RecurringRule[] = [];
      const nextRules = stateSnapshotRef.current.recurringRules.map((r) => {
        if (!pendingIds.has(r.id)) return r;
        const updated = { ...r, lastAppliedMonth: month };
        updatedList.push(updated);
        return updated;
      });
      if (updatedList.length > 0) {
        stateSnapshotRef.current = { ...stateSnapshotRef.current, recurringRules: nextRules };
        setRecurringRules(nextRules);
        queueCloudMutation({
          type: "UPSERT_RECURRING_RULES_BATCH",
          payload: updatedList,
        });
      }

      return pending.length;
    },
    [selectedMonth, stateSnapshotRef, setRecurringRules, addTransactionsBatch, queueCloudMutation]
  );

  const quickApplyRecurringNotification = useCallback(
    (ruleId: string, monthKey?: string): Transaction | null => {
      const targetRule = stateSnapshotRef.current.recurringRules.find((r) => r.id === ruleId);
      if (!targetRule) return null;
      const targetMonth =
        monthKey || (selectedMonth !== "ALL" ? selectedMonth : getCurrentMonthKey());
      const prevApplied = targetRule.lastAppliedMonth;
      const created = applyRecurringRule(ruleId, targetMonth);
      if (!created) return null;

      setQuickRecordUndo({
        id: `undo_rec_${ruleId}_${Date.now()}`,
        kind: "RECURRING_RULE",
        label: targetRule.name,
        amount: created.amount,
        monthKey: targetMonth,
        ruleId,
        transactionId: created.id,
        previousLastAppliedMonth: prevApplied,
        createdAt: Date.now(),
      });
      scheduleUndoAutoDismiss();
      return created;
    },
    [selectedMonth, stateSnapshotRef, applyRecurringRule, scheduleUndoAutoDismiss]
  );

  const updateSettings = useCallback(
    (newSettings: Partial<AppSettings>) => {
      const next = { ...stateSnapshotRef.current.settings, ...newSettings };
      stateSnapshotRef.current = { ...stateSnapshotRef.current, settings: next };
      setSettings(next);

      const touchesShared =
        newSettings.themeColor !== undefined ||
        newSettings.notificationsEnabled !== undefined ||
        newSettings.husbandName !== undefined ||
        newSettings.wifeName !== undefined ||
        newSettings.sharedSplitRatioHusband !== undefined;

      if (touchesShared) {
        queueCloudMutation({ type: "UPSERT_SETTINGS", payload: next });
      }
    },
    [stateSnapshotRef, setSettings, queueCloudMutation]
  );

  const runAutoPostForDueRules = useCallback((): {
    postedCount: number;
    skippedCount: number;
  } => {
    if (!isLoaded) return { postedCount: 0, skippedCount: 0 };
    if (isSupabaseConfigured && householdRef.current && !hasCompletedInitialCloudSync) {
      return { postedCount: 0, skippedCount: 0 };
    }

    const currentMonth = getCurrentMonthKey();
    const eligibleRules = stateSnapshotRef.current.recurringRules.filter(
      (r) => !pausedAutoPostKeysRef.current.has(`${r.id}_${currentMonth}`)
    );

    const evalResult = evaluateAutoPostCandidates({
      rules: eligibleRules,
      transactions: stateSnapshotRef.current.transactions,
    });

    if (evalResult.toPost.length === 0 && evalResult.skippedDuplicates.length === 0) {
      return { postedCount: 0, skippedCount: 0 };
    }

    let createdTxs: Transaction[] = [];
    if (evalResult.toPost.length > 0) {
      const inputs: TransactionInput[] = evalResult.toPost.map(({ rule, txDate }) => ({
        amount: rule.amount,
        date: txDate,
        type: rule.type,
        categoryId: rule.categoryId,
        accountId: rule.accountId,
        toAccountId: rule.toAccountId,
        memberId: rule.memberId,
        scope: rule.scope,
        tag: "RECURRING",
        note: rule.note ? `${rule.name} (${rule.note})` : rule.name,
      }));
      createdTxs = addTransactionsBatch(inputs);
    }

    const postedIdSet = new Set(evalResult.toPost.map((p) => p.rule.id));
    const skippedIdSet = new Set(evalResult.skippedDuplicates.map((s) => s.rule.id));

    const updatedBatch: RecurringRule[] = [];
    const nextRules = stateSnapshotRef.current.recurringRules.map((r) => {
      if (postedIdSet.has(r.id)) {
        const updated: RecurringRule = {
          ...r,
          lastAppliedMonth: evalResult.monthKey,
          lastSkippedDuplicateMonth: undefined,
        };
        updatedBatch.push(updated);
        return updated;
      }
      if (skippedIdSet.has(r.id)) {
        const updated: RecurringRule = {
          ...r,
          lastAppliedMonth: evalResult.monthKey,
          lastSkippedDuplicateMonth: evalResult.monthKey,
        };
        updatedBatch.push(updated);
        return updated;
      }
      return r;
    });
    if (updatedBatch.length > 0) {
      stateSnapshotRef.current = { ...stateSnapshotRef.current, recurringRules: nextRules };
      setRecurringRules(nextRules);
      queueCloudMutation({
        type: "UPSERT_RECURRING_RULES_BATCH",
        payload: updatedBatch,
      });
    }

    if (evalResult.toPost.length === 1 && createdTxs[0]) {
      const single = evalResult.toPost[0];
      setQuickRecordUndo({
        id: `undo_auto_${single.rule.id}_${Date.now()}`,
        kind: "RECURRING_RULE",
        label: `Tự ghi: ${single.rule.name}`,
        amount: createdTxs[0].amount,
        monthKey: evalResult.monthKey,
        ruleId: single.rule.id,
        transactionId: createdTxs[0].id,
        previousLastAppliedMonth: single.rule.lastAppliedMonth,
        createdAt: Date.now(),
      });
      scheduleUndoAutoDismiss();
    }

    if (evalResult.toPost.length > 0 || evalResult.skippedDuplicates.length > 0) {
      setAutoPostNotice({
        monthKey: evalResult.monthKey,
        postedNames: evalResult.toPost.map((p) => p.rule.name),
        skippedNames: evalResult.skippedDuplicates.map((s) => s.rule.name),
        postedCount: evalResult.toPost.length,
        skippedCount: evalResult.skippedDuplicates.length,
      });
    }

    return {
      postedCount: evalResult.toPost.length,
      skippedCount: evalResult.skippedDuplicates.length,
    };
  }, [
    isLoaded,
    hasCompletedInitialCloudSync,
    householdRef,
    stateSnapshotRef,
    setRecurringRules,
    addTransactionsBatch,
    queueCloudMutation,
    scheduleUndoAutoDismiss,
  ]);

  useEffect(() => {
    if (!isLoaded) return;
    if (isSupabaseConfigured && household && !hasCompletedInitialCloudSync) return;
    runAutoPostForDueRules();
  }, [isLoaded, household, hasCompletedInitialCloudSync, runAutoPostForDueRules]);

  const recurringHistorySuggestions = useMemo(() => {
    const categoryNameMap = new Map(categories.map((c) => [c.id, c.name]));
    return detectRecurringSuggestionsFromHistory({
      transactions,
      existingRules: recurringRules,
      dismissedSignatures: settings.dismissedRecurringSuggestionKeys,
      categoryNameMap,
    });
  }, [transactions, recurringRules, categories, settings.dismissedRecurringSuggestionKeys]);

  const acceptRecurringSuggestion = useCallback(
    (
      suggestion: RecurringHistorySuggestion,
      options?: { autoPost?: boolean }
    ): RecurringRule => {
      const currentMonth = getCurrentMonthKey();
      const newRule: RecurringRule = {
        id: createEntityId("rec"),
        name: suggestion.suggestedName,
        amount: suggestion.amount,
        type: suggestion.type,
        categoryId: suggestion.categoryId,
        accountId: suggestion.accountId,
        memberId: suggestion.memberId,
        scope: suggestion.scope,
        dayOfMonth: suggestion.dayOfMonth,
        isActive: true,
        autoPost: options?.autoPost ?? true,
        lastAppliedMonth: suggestion.alreadyLoggedCurrentMonth ? currentMonth : undefined,
        note: `Tạo từ lịch sử (${suggestion.confidenceLabel})`,
      };
      const nextRules = [...stateSnapshotRef.current.recurringRules, newRule];
      stateSnapshotRef.current = { ...stateSnapshotRef.current, recurringRules: nextRules };
      setRecurringRules(nextRules);
      queueCloudMutation({ type: "UPSERT_RECURRING_RULE", payload: newRule });
      return newRule;
    },
    [stateSnapshotRef, setRecurringRules, queueCloudMutation]
  );

  const dismissRecurringSuggestion = useCallback(
    (signature: string) => {
      const current = settings.dismissedRecurringSuggestionKeys || [];
      if (current.includes(signature)) return;
      updateSettings({
        dismissedRecurringSuggestionKeys: [...current, signature],
      });
    },
    [settings.dismissedRecurringSuggestionKeys, updateSettings]
  );

  const resetToMockData = useCallback(() => {
    const empty = createEmptyAppState();
    stateSnapshotRef.current = empty;
    interiorUndoStackRef.current = [];
    interiorRedoStackRef.current = [];
    setCategories(empty.categories);
    setAccounts(empty.accounts);
    setTransactions(empty.transactions);
    setBudgets(empty.budgets);
    setGoals(empty.goals);
    setDebts(empty.debts);
    setInvestments(empty.investments);
    setRecurringRules(empty.recurringRules);
    setSavingsChallenges(empty.savingsChallenges || []);
    setSettings(empty.settings);
    setSkyoneLoan(empty.skyoneLoan);
    setGoldPortfolio(empty.goldPortfolio);
    setInteriorStudio(empty.interiorStudio);
    setInteriorUndoStack([]);
    setInteriorRedoStack([]);
    setSelectedMonth(getCurrentMonthKey());
    setActivePerspective("ALL");
    setIsAppLocked(false);

    if (isSupabaseConfigured && householdRef.current) {
      suppressRealtimeTables(ALL_DATA_REALTIME_TABLES, 3000);
      void supabaseService
        .replaceFullState(
          householdRef.current.id,
          empty,
          householdRef.current.stateRevision
        )
        .then((res) => {
          if (typeof res.stateRevision === "number") {
            setHousehold((prev) =>
              prev ? { ...prev, stateRevision: res.stateRevision } : prev
            );
          }
        })
        .catch((err) => {
          setCloudError(
            err instanceof Error ? err.message : "Không thể đồng bộ dữ liệu lên Cloud."
          );
        });
    }
  }, [
    stateSnapshotRef,
    interiorUndoStackRef,
    interiorRedoStackRef,
    householdRef,
    setCategories,
    setAccounts,
    setTransactions,
    setBudgets,
    setGoals,
    setDebts,
    setInvestments,
    setRecurringRules,
    setSavingsChallenges,
    setSettings,
    setSkyoneLoan,
    setGoldPortfolio,
    setInteriorStudio,
    setInteriorUndoStack,
    setInteriorRedoStack,
    setSelectedMonth,
    setActivePerspective,
    setIsAppLocked,
    setHousehold,
    setCloudError,
    suppressRealtimeTables,
  ]);

  const exportBackup = useCallback(() => {
    exportDataToJsonV3({
      categories,
      accounts,
      transactions,
      budgets,
      goals,
      debts,
      investments,
      recurringRules,
      savingsChallenges,
      settings,
      skyoneLoan,
      goldPortfolio,
      interiorStudio,
    });
  }, [
    categories,
    accounts,
    transactions,
    budgets,
    goals,
    debts,
    investments,
    recurringRules,
    savingsChallenges,
    settings,
    skyoneLoan,
    goldPortfolio,
    interiorStudio,
  ]);

  const exportCsvReport = useCallback(() => {
    exportTransactionsToCsv(
      transactions,
      categories,
      accounts,
      selectedMonth,
      settings.husbandName,
      settings.wifeName
    );
  }, [
    transactions,
    categories,
    accounts,
    selectedMonth,
    settings.husbandName,
    settings.wifeName,
  ]);

  const importBackup = useCallback(
    async (file: File): Promise<{ success: boolean; error?: string }> => {
      const res = await importDataFromJsonV3(file);
      if (res.success && res.data) {
        stateSnapshotRef.current = {
          ...res.data,
          recurringRules: res.data.recurringRules || [],
          savingsChallenges: res.data.savingsChallenges || [],
          goldPortfolio: res.data.goldPortfolio || createDefaultGoldPortfolio(),
          interiorStudio: res.data.interiorStudio || createDefaultInteriorStudio(),
        };
        setCategories(res.data.categories);
        setAccounts(res.data.accounts);
        setTransactions(res.data.transactions);
        setBudgets(res.data.budgets);
        setGoals(res.data.goals);
        setDebts(res.data.debts);
        setInvestments(res.data.investments);
        setRecurringRules(res.data.recurringRules || []);
        setSavingsChallenges(res.data.savingsChallenges || []);
        setSettings(res.data.settings);
        setSkyoneLoan(res.data.skyoneLoan);
        setGoldPortfolio(res.data.goldPortfolio || createDefaultGoldPortfolio());
        setInteriorStudio(res.data.interiorStudio || createDefaultInteriorStudio());
        saveStoredDataV3(res.data);

        if ("pinCode" in res.data.settings) {
          void migrateLegacyPlaintextPin(res.data.settings).then(
            ({ settings: migratedSettings, migrated }) => {
              if (!migrated) return;
              const updatedSnap = { ...stateSnapshotRef.current, settings: migratedSettings };
              stateSnapshotRef.current = updatedSnap;
              setSettings(migratedSettings);
              saveStoredDataV3(updatedSnap);
            }
          );
        }

        if (isSupabaseConfigured && householdRef.current) {
          suppressRealtimeTables(ALL_DATA_REALTIME_TABLES, 3000);
          void supabaseService
            .replaceFullState(
              householdRef.current.id,
              res.data,
              householdRef.current.stateRevision
            )
            .then((replaceRes) => {
              if (typeof replaceRes.stateRevision === "number") {
                setHousehold((prev) =>
                  prev ? { ...prev, stateRevision: replaceRes.stateRevision } : prev
                );
              }
            })
            .catch((err) => {
              setCloudError(
                err instanceof Error ? err.message : "Không thể đồng bộ bản sao lưu lên Cloud."
              );
            });
        }

        return { success: true };
      }
      return { success: false, error: res.error || "Nhập file thất bại" };
    },
    [
      stateSnapshotRef,
      householdRef,
      setCategories,
      setAccounts,
      setTransactions,
      setBudgets,
      setGoals,
      setDebts,
      setInvestments,
      setRecurringRules,
      setSavingsChallenges,
      setSettings,
      setSkyoneLoan,
      setGoldPortfolio,
      setInteriorStudio,
      setHousehold,
      setCloudError,
      suppressRealtimeTables,
    ]
  );

  const getSyncBundleJson = useCallback(() => {
    return buildSyncBundleJson({
      categories,
      accounts,
      transactions,
      budgets,
      goals,
      debts,
      investments,
      recurringRules,
      savingsChallenges,
      settings,
      skyoneLoan,
      goldPortfolio,
      interiorStudio,
    });
  }, [
    categories,
    accounts,
    transactions,
    budgets,
    goals,
    debts,
    investments,
    recurringRules,
    savingsChallenges,
    settings,
    skyoneLoan,
    goldPortfolio,
    interiorStudio,
  ]);

  const previewSyncBundle = useCallback(
    (rawText: string) => {
      const parsed = parseSyncBundleText(rawText);
      if (!parsed.success || !parsed.data) {
        return { success: false, error: parsed.error || "Gói đồng bộ không hợp lệ." };
      }
      const preview = previewMergeDiff(
        {
          categories,
          accounts,
          transactions,
          budgets,
          goals,
          debts,
          investments,
          recurringRules,
          savingsChallenges,
          settings,
          skyoneLoan,
          goldPortfolio,
          interiorStudio,
        },
        parsed.data
      );
      return { success: true, preview, parsedState: parsed.data };
    },
    [
      categories,
      accounts,
      transactions,
      budgets,
      goals,
      debts,
      investments,
      recurringRules,
      savingsChallenges,
      settings,
      skyoneLoan,
      goldPortfolio,
      interiorStudio,
    ]
  );

  const importSyncBundle = useCallback(
    (incoming: StoredAppStateV3, options: MergeOptions) => {
      const currentState: StoredAppStateV3 = {
        categories,
        accounts,
        transactions,
        budgets,
        goals,
        debts,
        investments,
        recurringRules,
        savingsChallenges,
        settings,
        skyoneLoan,
        goldPortfolio,
        interiorStudio,
      };
      const diff = previewMergeDiff(currentState, incoming);
      const nextState = mergeFinanceData(currentState, incoming, options);

      stateSnapshotRef.current = nextState;
      setCategories(nextState.categories);
      setAccounts(nextState.accounts);
      setTransactions(nextState.transactions);
      setBudgets(nextState.budgets);
      setGoals(nextState.goals);
      setDebts(nextState.debts);
      setInvestments(nextState.investments);
      setRecurringRules(nextState.recurringRules);
      setSavingsChallenges(nextState.savingsChallenges || []);
      setSettings(nextState.settings);
      setSkyoneLoan(nextState.skyoneLoan);
      setGoldPortfolio(nextState.goldPortfolio);
      setInteriorStudio(nextState.interiorStudio);
      saveStoredDataV3(nextState);

      if ("pinCode" in nextState.settings) {
        void migrateLegacyPlaintextPin(nextState.settings).then(
          ({ settings: migratedSettings, migrated }) => {
            if (!migrated) return;
            const updatedSnap = { ...stateSnapshotRef.current, settings: migratedSettings };
            stateSnapshotRef.current = updatedSnap;
            setSettings(migratedSettings);
            saveStoredDataV3(updatedSnap);
          }
        );
      }

      if (isSupabaseConfigured && householdRef.current) {
        const hhId = householdRef.current.id;
        const expectedRevision = householdRef.current.stateRevision;
        suppressRealtimeTables(ALL_DATA_REALTIME_TABLES, 3000);
        const cloudOp =
          options.mode === "REPLACE"
            ? supabaseService.replaceFullState(hhId, nextState, expectedRevision)
            : supabaseService.mergeFullState(hhId, nextState);
        void cloudOp
          .then((res) => {
            if (typeof res.stateRevision === "number") {
              setHousehold((prev) =>
                prev ? { ...prev, stateRevision: res.stateRevision } : prev
              );
            }
          })
          .catch((err) => {
            setCloudError(
              err instanceof Error ? err.message : "Không thể đồng bộ gói dữ liệu lên Cloud."
            );
          });
      }

      return { success: true, diff };
    },
    [
      categories,
      accounts,
      transactions,
      budgets,
      goals,
      debts,
      investments,
      recurringRules,
      savingsChallenges,
      settings,
      skyoneLoan,
      goldPortfolio,
      interiorStudio,
      stateSnapshotRef,
      householdRef,
      setCategories,
      setAccounts,
      setTransactions,
      setBudgets,
      setGoals,
      setDebts,
      setInvestments,
      setRecurringRules,
      setSavingsChallenges,
      setSettings,
      setSkyoneLoan,
      setGoldPortfolio,
      setInteriorStudio,
      setHousehold,
      setCloudError,
      suppressRealtimeTables,
    ]
  );

  return {
    addCategory,
    updateCategory,
    deleteCategory,
    toggleCategoryVisibility,
    restoreDefaultCategories,
    addTransaction,
    addTransactionsBatch,
    updateTransaction,
    deleteTransaction,
    deleteTransactionsBatch,
    updateTransactionsBatch,
    addAccount,
    updateAccount,
    deleteAccount,
    setCategoryBudget,
    deleteBudget,
    copyBudgetsFromMonth,
    addGoal,
    updateGoal,
    deleteGoal,
    depositGoal,
    addSavingsChallenge,
    updateSavingsChallenge,
    deleteSavingsChallenge,
    contributeSavingsChallenge,
    addDebt,
    updateDebt,
    payDebt,
    deleteDebt,
    addInvestment,
    updateInvestment,
    deleteInvestment,
    addRecurringRule,
    updateRecurringRule,
    deleteRecurringRule,
    applyRecurringRule,
    applyAllPendingRecurringRules,
    autoPostNotice,
    dismissAutoPostNotice,
    runAutoPostForDueRules,
    recurringHistorySuggestions,
    acceptRecurringSuggestion,
    dismissRecurringSuggestion,
    quickRecordUndo,
    setQuickRecordUndo,
    pausedAutoPostKeysRef,
    scheduleUndoAutoDismiss,
    dismissQuickRecordUndo,
    quickApplyRecurringNotification,
    updateSettings,
    resetToMockData,
    exportBackup,
    exportCsvReport,
    importBackup,
    getSyncBundleJson,
    previewSyncBundle,
    importSyncBundle,
  };
}

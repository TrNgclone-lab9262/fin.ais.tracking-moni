"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import type {
  Account,
  AppNotification,
  AppSettings,
  Category,
  CategoryBudget,
  CategoryExpenseStat,
  DataAdminCollectionKey,
  DebtItem,
  FamilyMember,
  FinanceTab,
  FinancialSummary,
  GoldPortfolioState,
  GoldRouteTab,
  InteriorRouteTab,
  InteriorStudioState,
  InvestmentItem,
  MortgageContract,
  RecurringRule,
  SkyOneRouteTab,
  SubAppId,
  SystemHubTabId,
  Transaction,
  TransactionType,
} from "@/types/finance";
import type {
  BudgetSummary,
  CreditCardInfo,
  MonthlyTrendItem,
  PerspectiveMode,
  QuickRecordUndoEntry,
} from "@/context/financeContextTypes";
import {
  buildAppNotifications,
  computeBudgetSummary,
  computeCategoryExpenseStats,
  computeFinanceSummary,
  computeMonthlyTrendData,
  filterAndSortTransactions,
} from "@/context/financeDomainHelpers";
import {
  type BrowserNotificationStatus,
  buildUnifiedDueReminders,
  getBrowserNotificationPermission,
  isBrowserNotificationOptedIn,
  requestBrowserNotificationAccess,
  setBrowserNotificationOptIn,
  triggerBudgetThresholdNotifications,
  triggerRecurringExpenseNotifications,
} from "@/lib/browserNotifications";
import {
  type UnifiedHouseholdNetWorth,
  calculateCoupleSettlement,
  calculateCreditCardCycleInfo,
  calculateTodaySpent,
  computeUnifiedHouseholdNetWorth,
} from "@/lib/financeEngine";
import { getCurrentMonthKey } from "@/lib/formatters";
import {
  evaluateSkyOneReminders,
  generateMortgageSchedule,
  getTodayIsoDate,
} from "@/lib/mortgageEngine";
import type { CloudMutation } from "@/lib/offlineOutbox";
import type { StoredAppStateV3 } from "@/lib/storage";
import {
  buildFloatingToastQueue,
  clearSnoozedToastIds,
  snoozeToastIdInSession,
} from "@/lib/toastSnooze";
import {
  type UnifiedEcosystemAlert,
  type UnifiedInboxSummary,
  buildUnifiedEcosystemAlerts,
  buildUnifiedNotificationInbox,
} from "@/lib/unifiedAlertsEngine";
import { buildCoupleActivityEvents } from "@/lib/coupleActivityAlerts";

export interface UseFinanceAnalyticsAndAlertsParams {
  isLoaded: boolean;
  categories: Category[];
  accounts: Account[];
  transactions: Transaction[];
  budgets: CategoryBudget[];
  debts: DebtItem[];
  investments: InvestmentItem[];
  recurringRules: RecurringRule[];
  settings: AppSettings;
  skyoneLoan: MortgageContract;
  goldPortfolio: GoldPortfolioState;
  interiorStudio: InteriorStudioState;
  selectedMonth: string;
  selectedCategory: string;
  selectedType: "ALL" | TransactionType;
  selectedAccount: string;
  activePerspective: PerspectiveMode;
  searchQuery: string;
  isPrivacyMode: boolean;
  failedOutboxCount: number;
  activeUserKey: string | null;
  loginSessionId: string;
  currentDateKey: string;
  setSnoozedToastIds: React.Dispatch<React.SetStateAction<string[]>>;
  quickRecordUndo: QuickRecordUndoEntry | null;
  setQuickRecordUndo: React.Dispatch<React.SetStateAction<QuickRecordUndoEntry | null>>;
  pausedAutoPostKeysRef: React.MutableRefObject<Set<string>>;
  scheduleUndoAutoDismiss: () => void;
  dismissQuickRecordUndo: () => void;
  stateSnapshotRef: React.MutableRefObject<StoredAppStateV3>;
  setRecurringRules: React.Dispatch<React.SetStateAction<RecurringRule[]>>;
  queueCloudMutation: (mutation: CloudMutation) => void;
  deleteTransaction: (id: string) => void;
  confirmSkyOnePeriods: (
    periods: number[],
    options?: {
      linkAccountId?: string;
      paidAt?: string;
      memberId?: FamilyMember;
      customNote?: string;
    }
  ) => number;
  undoSkyOnePeriod: (period: number) => void;
  openSystemHub: (tab?: SystemHubTabId, options?: { collection?: DataAdminCollectionKey }) => void;
  switchSubApp: (
    app: SubAppId,
    options?: {
      financeTab?: FinanceTab;
      skyoneTab?: SkyOneRouteTab;
      goldTab?: GoldRouteTab;
      interiorTab?: InteriorRouteTab;
      highlightPeriod?: number | null;
      goldTargetAmount?: number | null;
      interiorScenarioId?: string | null;
      restoreLastTab?: boolean;
    }
  ) => void;
}

export function useFinanceAnalyticsAndAlerts(params: UseFinanceAnalyticsAndAlertsParams) {
  const {
    isLoaded,
    categories,
    accounts,
    transactions,
    budgets,
    debts,
    investments,
    recurringRules,
    settings,
    skyoneLoan,
    goldPortfolio,
    interiorStudio,
    selectedMonth,
    selectedCategory,
    selectedType,
    selectedAccount,
    activePerspective,
    searchQuery,
    isPrivacyMode,
    failedOutboxCount,
    activeUserKey,
    loginSessionId,
    currentDateKey,
    setSnoozedToastIds,
    quickRecordUndo,
    setQuickRecordUndo,
    pausedAutoPostKeysRef,
    scheduleUndoAutoDismiss,
    dismissQuickRecordUndo,
    stateSnapshotRef,
    setRecurringRules,
    queueCloudMutation,
    deleteTransaction,
    confirmSkyOnePeriods,
    undoSkyOnePeriod,
    openSystemHub,
    switchSubApp,
  } = params;

  const [readNotifIds, setReadNotifIds] = useState<Set<string>>(new Set());
  const [repayingCreditAccountId, setRepayingCreditAccountId] = useState<string | null>(null);
  const [browserNotifStatus, setBrowserNotifStatus] =
    useState<BrowserNotificationStatus>("default");
  const [browserNotifEnabled, setBrowserNotifEnabled] = useState<boolean>(false);

  const availableMonths = useMemo(() => {
    const set = new Set<string>();
    set.add(getCurrentMonthKey());
    transactions.forEach((tx) => {
      if (tx.date && tx.date.length >= 7) {
        set.add(tx.date.substring(0, 7));
      }
    });
    budgets.forEach((b) => {
      if (b.month) set.add(b.month);
    });
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [transactions, budgets]);

  const getCategoryById = useCallback(
    (id: string) => categories.find((c) => c.id === id),
    [categories]
  );

  const getAccountById = useCallback(
    (id: string) => accounts.find((a) => a.id === id),
    [accounts]
  );

  // Thông tin 2 thẻ BIDV Credit
  const husbandCreditCard = useMemo<CreditCardInfo | null>(() => {
    const acc =
      accounts.find((a) => a.id === "acc_husband_bidv_credit") ||
      accounts.find((a) => a.type === "CREDIT_CARD" && a.owner === "HUSBAND");
    if (!acc) return null;
    return calculateCreditCardCycleInfo(acc, selectedMonth);
  }, [accounts, selectedMonth]);

  const wifeCreditCard = useMemo<CreditCardInfo | null>(() => {
    const acc =
      accounts.find((a) => a.id === "acc_wife_bidv_credit") ||
      accounts.find((a) => a.type === "CREDIT_CARD" && a.owner === "WIFE");
    if (!acc) return null;
    return calculateCreditCardCycleInfo(acc, selectedMonth);
  }, [accounts, selectedMonth]);

  // Tổng hợp Tài chính
  const summary = useMemo<FinancialSummary>(
    () =>
      computeFinanceSummary({
        accounts,
        debts,
        investments,
        transactions,
        selectedMonth,
        activePerspective,
        goldPortfolio,
      }),
    [accounts, debts, investments, transactions, selectedMonth, activePerspective, goldPortfolio]
  );

  // Ngân sách tháng (Dynamic daysRemaining)
  const budgetSummary = useMemo<BudgetSummary>(
    () =>
      computeBudgetSummary({
        budgets,
        transactions,
        selectedMonth,
        activePerspective,
        getCategoryById,
      }),
    [budgets, transactions, selectedMonth, activePerspective, getCategoryById]
  );

  const todaySpentInfo = useMemo(
    () => calculateTodaySpent(transactions, activePerspective, selectedMonth),
    [transactions, activePerspective, selectedMonth]
  );

  const coupleSettlement = useMemo(
    () =>
      calculateCoupleSettlement(
        transactions,
        selectedMonth,
        settings.sharedSplitRatioHusband ?? 50
      ),
    [transactions, selectedMonth, settings.sharedSplitRatioHusband]
  );

  const filteredTransactions = useMemo(
    () =>
      filterAndSortTransactions({
        transactions,
        selectedMonth,
        selectedType,
        selectedCategory,
        selectedAccount,
        activePerspective,
        searchQuery,
        getCategoryById,
        getAccountById,
      }),
    [
      transactions,
      selectedMonth,
      selectedType,
      selectedCategory,
      selectedAccount,
      activePerspective,
      searchQuery,
      getCategoryById,
      getAccountById,
    ]
  );

  const categoryExpenseStats = useMemo<CategoryExpenseStat[]>(
    () =>
      computeCategoryExpenseStats({
        transactions,
        selectedMonth,
        activePerspective,
        getCategoryById,
      }),
    [transactions, selectedMonth, activePerspective, getCategoryById]
  );

  const monthlyTrendData = useMemo<MonthlyTrendItem[]>(
    () =>
      computeMonthlyTrendData({
        transactions,
        activePerspective,
        selectedMonth,
        availableMonths,
      }),
    [transactions, activePerspective, selectedMonth, availableMonths]
  );

  const notifications = useMemo<AppNotification[]>(
    () =>
      buildAppNotifications({
        husbandCreditCard,
        wifeCreditCard,
        settings,
        isPrivacyMode,
        budgetSummary,
        recurringRules,
        skyoneLoan,
        selectedMonth,
        readNotifIds,
      }),
    [
      husbandCreditCard,
      wifeCreditCard,
      settings,
      isPrivacyMode,
      budgetSummary,
      recurringRules,
      skyoneLoan,
      selectedMonth,
      readNotifIds,
    ]
  );

  const defaultInstallmentAccount = useMemo(
    () =>
      accounts.find((a) => a.owner === "HUSBAND" && a.type !== "CREDIT_CARD") ||
      accounts.find((a) => a.type !== "CREDIT_CARD") ||
      accounts[0],
    [accounts]
  );

  const unifiedDueReminders = useMemo(
    () =>
      buildUnifiedDueReminders({
        rules: recurringRules,
        monthKey: getCurrentMonthKey(),
        contract: skyoneLoan,
        defaultInstallmentAccountId: defaultInstallmentAccount?.id,
      }),
    [recurringRules, skyoneLoan, defaultInstallmentAccount?.id]
  );

  const skyoneToastSchedule = useMemo(
    () => generateMortgageSchedule(skyoneLoan, currentDateKey),
    [skyoneLoan, currentDateKey]
  );

  const skyoneReminders = useMemo(
    () => evaluateSkyOneReminders(skyoneLoan, skyoneToastSchedule),
    [skyoneLoan, skyoneToastSchedule]
  );

  const floatingToastItems = useMemo(
    () =>
      buildFloatingToastQueue({
        unifiedDueReminders,
        skyoneReminders,
        skyoneLoan,
        skyoneSchedule: skyoneToastSchedule,
        accounts,
        settings,
        snoozedIds: [],
        maxVisible: 100,
        referenceDateKey: currentDateKey,
      }).allActive,
    [
      unifiedDueReminders,
      skyoneReminders,
      skyoneLoan,
      skyoneToastSchedule,
      accounts,
      settings,
      currentDateKey,
    ]
  );

  const snoozeFloatingToast = useCallback(
    (toastId: string) => {
      const next = snoozeToastIdInSession({
        userId: activeUserKey,
        loginSessionId,
        dateKey: currentDateKey,
        toastId,
      });
      setSnoozedToastIds(next);
    },
    [activeUserKey, loginSessionId, currentDateKey, setSnoozedToastIds]
  );

  const restoreSnoozedToasts = useCallback(() => {
    clearSnoozedToastIds({
      userId: activeUserKey,
      loginSessionId,
      dateKey: currentDateKey,
    });
    setSnoozedToastIds([]);
  }, [activeUserKey, loginSessionId, currentDateKey, setSnoozedToastIds]);

  const quickPayInstallmentNotification = useCallback(
    (period: number): boolean => {
      const target = unifiedDueReminders.find(
        (item) => item.source === "MORTGAGE_INSTALLMENT" && item.installmentPeriod === period
      );
      const count = confirmSkyOnePeriods([period], {
        linkAccountId: defaultInstallmentAccount?.id,
        paidAt: getTodayIsoDate(),
      });
      if (count <= 0) return false;

      setQuickRecordUndo({
        id: `undo_inst_${period}_${Date.now()}`,
        kind: "MORTGAGE_INSTALLMENT",
        label: target?.title || `Trả góp ${skyoneLoan.projectName} · Kỳ #${period}`,
        amount: target?.amount || 0,
        monthKey: target?.monthKey || getCurrentMonthKey(),
        installmentPeriod: period,
        createdAt: Date.now(),
      });
      scheduleUndoAutoDismiss();
      return true;
    },
    [
      unifiedDueReminders,
      confirmSkyOnePeriods,
      defaultInstallmentAccount?.id,
      skyoneLoan.projectName,
      setQuickRecordUndo,
      scheduleUndoAutoDismiss,
    ]
  );

  const undoLastQuickRecord = useCallback((): boolean => {
    if (!quickRecordUndo) return false;
    const entry = quickRecordUndo;

    if (entry.kind === "RECURRING_RULE" && entry.ruleId) {
      pausedAutoPostKeysRef.current.add(`${entry.ruleId}_${entry.monthKey}`);
      if (entry.transactionId) {
        deleteTransaction(entry.transactionId);
      }
      let updatedRule: RecurringRule | undefined;
      const nextRules = stateSnapshotRef.current.recurringRules.map((r) => {
        if (r.id !== entry.ruleId) return r;
        updatedRule = { ...r, lastAppliedMonth: entry.previousLastAppliedMonth };
        return updatedRule;
      });
      if (updatedRule) {
        stateSnapshotRef.current = { ...stateSnapshotRef.current, recurringRules: nextRules };
        setRecurringRules(nextRules);
        queueCloudMutation({ type: "UPSERT_RECURRING_RULE", payload: updatedRule });
      }
      dismissQuickRecordUndo();
      return true;
    }

    if (entry.kind === "MORTGAGE_INSTALLMENT" && entry.installmentPeriod !== undefined) {
      undoSkyOnePeriod(entry.installmentPeriod);
      dismissQuickRecordUndo();
      return true;
    }

    return false;
  }, [
    quickRecordUndo,
    pausedAutoPostKeysRef,
    deleteTransaction,
    stateSnapshotRef,
    setRecurringRules,
    queueCloudMutation,
    dismissQuickRecordUndo,
    undoSkyOnePeriod,
  ]);

  const markNotificationRead = useCallback((id: string, secondaryId?: string) => {
    setReadNotifIds((prev) => {
      const next = new Set(prev);
      next.add(id);
      if (secondaryId) next.add(secondaryId);
      return next;
    });
  }, []);

  const repayingCreditCardInfo = useMemo<CreditCardInfo | null>(() => {
    if (!repayingCreditAccountId) return null;
    const acc = accounts.find((a) => a.id === repayingCreditAccountId && a.type === "CREDIT_CARD");
    if (!acc) return null;
    const activeMonth = selectedMonth === "ALL" ? getCurrentMonthKey() : selectedMonth;
    return calculateCreditCardCycleInfo(acc, activeMonth);
  }, [repayingCreditAccountId, accounts, selectedMonth]);

  const openCreditCardRepayment = useCallback((accountId: string) => {
    setRepayingCreditAccountId(accountId);
  }, []);

  const closeCreditCardRepayment = useCallback(() => {
    setRepayingCreditAccountId(null);
  }, []);

  useEffect(() => {
    if (!isLoaded) return;
    setBrowserNotifStatus(getBrowserNotificationPermission());
    setBrowserNotifEnabled(
      isBrowserNotificationOptedIn() && getBrowserNotificationPermission() === "granted"
    );
  }, [isLoaded]);

  useEffect(() => {
    if (!isLoaded || !browserNotifEnabled || browserNotifStatus !== "granted") return;
    const activeMonth = selectedMonth === "ALL" ? getCurrentMonthKey() : selectedMonth;
    const currentCalendarMonth = getCurrentMonthKey();

    triggerBudgetThresholdNotifications({
      monthKey: activeMonth,
      items: budgetSummary.items,
      isPrivacyMode,
    });
    triggerRecurringExpenseNotifications({
      monthKey: currentCalendarMonth,
      rules: recurringRules,
      contract: skyoneLoan,
      isPrivacyMode,
    });
  }, [
    isLoaded,
    browserNotifEnabled,
    browserNotifStatus,
    budgetSummary.items,
    recurringRules,
    skyoneLoan,
    selectedMonth,
    isPrivacyMode,
  ]);

  const enableBrowserNotifications = useCallback(async (): Promise<boolean> => {
    const res = await requestBrowserNotificationAccess();
    setBrowserNotifStatus(res.status);
    setBrowserNotifEnabled(res.granted);
    if (res.granted) {
      const activeMonth = selectedMonth === "ALL" ? getCurrentMonthKey() : selectedMonth;
      const currentCalendarMonth = getCurrentMonthKey();
      triggerBudgetThresholdNotifications({
        monthKey: activeMonth,
        items: budgetSummary.items,
        isPrivacyMode,
      });
      triggerRecurringExpenseNotifications({
        monthKey: currentCalendarMonth,
        rules: recurringRules,
        contract: skyoneLoan,
        isPrivacyMode,
      });
    }
    return res.granted;
  }, [selectedMonth, budgetSummary.items, recurringRules, skyoneLoan, isPrivacyMode]);

  const disableBrowserNotifications = useCallback(() => {
    setBrowserNotificationOptIn(false);
    setBrowserNotifEnabled(false);
  }, []);

  const unifiedNetWorth = useMemo<UnifiedHouseholdNetWorth>(
    () =>
      computeUnifiedHouseholdNetWorth({
        accounts,
        investments,
        debts,
        goldPortfolio,
        skyoneLoan,
      }),
    [accounts, investments, debts, goldPortfolio, skyoneLoan]
  );

  const coupleActivityEvents = useMemo(
    () => {
      const [y, m, d] = currentDateKey.split("-").map(Number);
      const nowDate = y && m && d ? new Date(y, m - 1, d) : new Date();
      return buildCoupleActivityEvents({
        transactions,
        accounts,
        settings,
        activePerspective,
        now: nowDate,
      });
    },
    [transactions, accounts, settings, activePerspective, currentDateKey]
  );

  const unreadCoupleActivityEvents = useMemo(
    () => coupleActivityEvents.filter((ev) => !readNotifIds.has(ev.alertId)),
    [coupleActivityEvents, readNotifIds]
  );

  const unifiedEcosystemAlerts = useMemo<UnifiedEcosystemAlert[]>(() => {
    const activeMonth = selectedMonth === "ALL" ? getCurrentMonthKey() : selectedMonth;
    const [y, m, d] = currentDateKey.split("-").map(Number);
    const nowDate = y && m && d ? new Date(y, m - 1, d) : new Date();
    return buildUnifiedEcosystemAlerts({
      accounts,
      budgetItems: budgetSummary.items,
      recurringRules,
      currentMonthKey: activeMonth,
      skyoneLoan,
      goldPortfolio,
      interiorStudio,
      failedOutboxCount,
      now: nowDate,
      transactions,
      settings,
      activePerspective,
    });
  }, [
    accounts,
    budgetSummary.items,
    recurringRules,
    selectedMonth,
    skyoneLoan,
    goldPortfolio,
    interiorStudio,
    failedOutboxCount,
    currentDateKey,
    transactions,
    settings,
    activePerspective,
  ]);

  const unifiedInbox = useMemo<UnifiedInboxSummary>(() => {
    const activeMonth = selectedMonth === "ALL" ? getCurrentMonthKey() : selectedMonth;
    return buildUnifiedNotificationInbox({
      ecosystemAlerts: unifiedEcosystemAlerts,
      notifications,
      accounts,
      recurringRules,
      currentMonthKey: activeMonth,
      readIds: readNotifIds,
    });
  }, [
    unifiedEcosystemAlerts,
    notifications,
    accounts,
    recurringRules,
    selectedMonth,
    readNotifIds,
  ]);

  const navigateToEcosystemAlert = useCallback(
    (alert: UnifiedEcosystemAlert) => {
      if (alert.targetTab === "data_admin" || alert.metaKey === "outbox") {
        openSystemHub("data_admin", {
          collection: alert.metaKey === "outbox" ? "outbox" : undefined,
        });
        return;
      }
      if (alert.app === "FINANCE") {
        switchSubApp("FINANCE", { financeTab: alert.targetTab as FinanceTab });
      } else if (alert.app === "SKYONE") {
        switchSubApp("SKYONE", { skyoneTab: alert.targetTab as SkyOneRouteTab });
      } else if (alert.app === "GOLD") {
        switchSubApp("GOLD", { goldTab: alert.targetTab as GoldRouteTab });
      } else if (alert.app === "INTERIOR") {
        switchSubApp("INTERIOR", { interiorTab: alert.targetTab as InteriorRouteTab });
      }
    },
    [openSystemHub, switchSubApp]
  );

  return {
    availableMonths,
    getCategoryById,
    getAccountById,
    husbandCreditCard,
    wifeCreditCard,
    summary,
    budgetSummary,
    todaySpentInfo,
    coupleSettlement,
    filteredTransactions,
    categoryExpenseStats,
    monthlyTrendData,
    notifications,
    unifiedDueReminders,
    skyoneReminders,
    floatingToastItems,
    snoozeFloatingToast,
    restoreSnoozedToasts,
    quickPayInstallmentNotification,
    undoLastQuickRecord,
    markNotificationRead,
    repayingCreditCardInfo,
    openCreditCardRepayment,
    closeCreditCardRepayment,
    browserNotifStatus,
    browserNotifEnabled,
    enableBrowserNotifications,
    disableBrowserNotifications,
    unifiedNetWorth,
    coupleActivityEvents,
    unreadCoupleActivityEvents,
    unifiedEcosystemAlerts,
    unifiedInbox,
    navigateToEcosystemAlert,
  };
}

"use client";

import React, {
  type ReactNode,
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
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
  QuickAuthViewId,
  RecurringRule,
  SavingsChallenge,
  SavingsGoal,
  SubAppId,
  Transaction,
  TransactionType,
} from "@/types/finance";
import type {
  AnalyticsAlertsContextType,
  AuthGateStage,
  AutoPostNotice,
  CloudSyncContextType,
  CreditCardInfo,
  EcosystemDomainsContextType,
  FinanceContextType,
  FinanceLedgerContextType,
  NavTab,
  OverviewSubTab,
  PerspectiveMode,
  QuickRecordUndoEntry,
  ShellSecurityContextType,
  TransactionInput,
} from "@/context/financeContextTypes";
import { useCloudSyncDomain } from "@/context/useCloudSyncDomain";
import { useFinanceAnalyticsAndAlerts } from "@/context/useFinanceAnalyticsAndAlerts";
import { useFinanceLedgerDomain } from "@/context/useFinanceLedgerDomain";
import { useGoldDomain } from "@/context/useGoldDomain";
import { useInteriorDomain } from "@/context/useInteriorDomain";
import { useSecurityAndShellDomain } from "@/context/useSecurityAndShellDomain";
import { useSkyOneDomain } from "@/context/useSkyOneDomain";
import { DEFAULT_CATEGORIES } from "@/constants/defaultCategories";
import { DEFAULT_SETTINGS } from "@/constants/mockData";
import { getCurrentMonthKey } from "@/lib/formatters";
import { createDefaultGoldPortfolio } from "@/lib/goldEngine";
import { createDefaultInteriorStudio } from "@/lib/interiorFloorplan";
import { createDefaultSkyOneLoan } from "@/lib/mortgageEngine";
import { type StoredAppStateV3, createEmptyAppState } from "@/lib/storage";
import {
  getLocalDateKey,
  getOrCreateLoginSessionId,
  getSnoozedToastIds,
} from "@/lib/toastSnooze";

export type {
  AutoPostNotice,
  QuickRecordUndoEntry,
  NavTab,
  OverviewSubTab,
  PerspectiveMode,
  AuthGateStage,
  TransactionInput,
  CreditCardInfo,
};

export type {
  ShellSecurityContextType,
  CloudSyncContextType,
  FinanceLedgerContextType,
  EcosystemDomainsContextType,
  AnalyticsAlertsContextType,
};

const ShellSecurityContext = createContext<ShellSecurityContextType | undefined>(undefined);
const CloudSyncContext = createContext<CloudSyncContextType | undefined>(undefined);
const FinanceLedgerContext = createContext<FinanceLedgerContextType | undefined>(undefined);
const EcosystemDomainsContext = createContext<EcosystemDomainsContextType | undefined>(undefined);
const AnalyticsAlertsContext = createContext<AnalyticsAlertsContextType | undefined>(undefined);
const FinanceContext = createContext<FinanceContextType | undefined>(undefined);

export function FinanceProvider({ children }: { children: ReactNode }) {
  const [isLoaded, setIsLoaded] = useState<boolean>(false);
  const [activeApp, setActiveApp] = useState<SubAppId>("LAUNCHER");
  const [activePerspective, setActivePerspective] = useState<PerspectiveMode>("ALL");

  // Core domain state slices
  const [categories, setCategories] = useState<Category[]>(DEFAULT_CATEGORIES);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [budgets, setBudgets] = useState<CategoryBudget[]>([]);
  const [goals, setGoals] = useState<SavingsGoal[]>([]);
  const [debts, setDebts] = useState<DebtItem[]>([]);
  const [investments, setInvestments] = useState<InvestmentItem[]>([]);
  const [recurringRules, setRecurringRules] = useState<RecurringRule[]>([]);
  const [savingsChallenges, setSavingsChallenges] = useState<SavingsChallenge[]>([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [skyoneLoan, setSkyoneLoan] = useState<MortgageContract>(() =>
    createDefaultSkyOneLoan()
  );
  const [goldPortfolio, setGoldPortfolio] = useState<GoldPortfolioState>(() =>
    createDefaultGoldPortfolio()
  );
  const [interiorStudio, setInteriorStudio] = useState<InteriorStudioState>(() =>
    createDefaultInteriorStudio()
  );
  const [interiorUndoStack, setInteriorUndoStack] = useState<InteriorStudioState[]>([]);
  const [interiorRedoStack, setInteriorRedoStack] = useState<InteriorStudioState[]>([]);
  const interiorUndoStackRef = useRef<InteriorStudioState[]>([]);
  const interiorRedoStackRef = useRef<InteriorStudioState[]>([]);
  const interiorCloudDebounceRef = useRef<number | null>(null);
  const pendingInteriorCloudStateRef = useRef<InteriorStudioState | null>(null);
  const stateSnapshotRef = useRef<StoredAppStateV3>(createEmptyAppState());

  const [goldSimulatorPresetTarget, setGoldSimulatorPresetTarget] = useState<{
    amountVnd: number;
    label: string;
  } | null>(null);
  const [loginSessionId, setLoginSessionId] = useState<string>(() =>
    getOrCreateLoginSessionId(null)
  );
  const [currentDateKey, setCurrentDateKey] = useState<string>(() => getLocalDateKey());
  const [snoozedToastIds, setSnoozedToastIds] = useState<string[]>([]);
  const [isAppLocked, setIsAppLocked] = useState<boolean>(false);
  const [unlockedProtectedViews, setUnlockedProtectedViews] = useState<QuickAuthViewId[]>([]);

  // Filter state
  const [selectedMonth, setSelectedMonth] = useState<string>(() => getCurrentMonthKey());
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [selectedType, setSelectedType] = useState<"ALL" | TransactionType>("ALL");
  const [selectedAccount, setSelectedAccount] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");

  // Keep synchronous snapshot aligned with state
  useEffect(() => {
    stateSnapshotRef.current = {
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

  // 1. Cloud Sync, Auth, Households, Outbox & LocalStorage Persistence
  const cloudSync = useCloudSyncDomain({
    isLoaded,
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
    interiorUndoStackRef,
    interiorRedoStackRef,
    interiorCloudDebounceRef,
    pendingInteriorCloudStateRef,
    stateSnapshotRef,
    setSelectedMonth,
    setActiveApp,
    setActivePerspective,
    setIsAppLocked,
    setUnlockedProtectedViews,
    setLoginSessionId,
    setSnoozedToastIds,
  });

  const activeUserKey = cloudSync.cloudUser?.id ?? null;

  useEffect(() => {
    const sessId = getOrCreateLoginSessionId(activeUserKey);
    setLoginSessionId(sessId);
    const todayKey = getLocalDateKey();
    setCurrentDateKey(todayKey);
    setSnoozedToastIds(
      getSnoozedToastIds({
        userId: activeUserKey,
        loginSessionId: sessId,
        dateKey: todayKey,
      })
    );
  }, [activeUserKey]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const syncDateRollover = () => {
      const nextKey = getLocalDateKey();
      setCurrentDateKey((prev) => {
        if (prev === nextKey) return prev;
        setSnoozedToastIds(
          getSnoozedToastIds({
            userId: activeUserKey,
            loginSessionId,
            dateKey: nextKey,
          })
        );
        return nextKey;
      });
    };
    const intervalId = window.setInterval(syncDateRollover, 60_000);
    window.addEventListener("visibilitychange", syncDateRollover);
    window.addEventListener("focus", syncDateRollover);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener("visibilitychange", syncDateRollover);
      window.removeEventListener("focus", syncDateRollover);
    };
  }, [activeUserKey, loginSessionId]);

  // 2. Navigation Shell, Theme & Local PIN/Biometric Security Lock
  const securityAndShell = useSecurityAndShellDomain({
    isLoaded,
    setIsLoaded,
    activeApp,
    setActiveApp,
    activePerspective,
    setActivePerspective,
    settings,
    setSettings,
    isAppLocked,
    setIsAppLocked,
    unlockedProtectedViews,
    setUnlockedProtectedViews,
    activeUserKey,
    setLoginSessionId,
    setSnoozedToastIds,
    setInteriorStudio,
    setGoldSimulatorPresetTarget,
    stateSnapshotRef,
  });

  // 3. Core Finance Ledger, Recurring Rules, Settings & Backup/Merge
  const ledger = useFinanceLedgerDomain({
    isLoaded,
    hasCompletedInitialCloudSync: cloudSync.hasCompletedInitialCloudSync,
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
    household: cloudSync.household,
    householdRef: cloudSync.householdRef,
    setHousehold: cloudSync.setHousehold,
    setCloudError: cloudSync.setCloudError,
    suppressRealtimeTables: cloudSync.suppressRealtimeTables,
    queueCloudMutation: cloudSync.queueCloudMutation,
    queueAffectedAccountsMutation: cloudSync.queueAffectedAccountsMutation,
  });

  // 4. SKYONE Mortgage Sub-App Domain
  const skyoneDomain = useSkyOneDomain({
    skyoneLoan,
    setSkyoneLoan,
    stateSnapshotRef,
    queueCloudMutation: cloudSync.queueCloudMutation,
    addTransaction: ledger.addTransaction,
    addTransactionsBatch: ledger.addTransactionsBatch,
    updateTransaction: ledger.updateTransaction,
    deleteTransaction: ledger.deleteTransaction,
  });

  // 5. GOLD Vault Sub-App Domain
  const goldDomain = useGoldDomain({
    goldPortfolio,
    setGoldPortfolio,
    categories,
    stateSnapshotRef,
    queueCloudMutation: cloudSync.queueCloudMutation,
    addTransaction: ledger.addTransaction,
    deleteTransaction: ledger.deleteTransaction,
  });

  // 6. INTERIOR 3D Studio Sub-App Domain
  const interiorDomain = useInteriorDomain({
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
    queueCloudMutation: cloudSync.queueCloudMutation,
    addTransaction: ledger.addTransaction,
    deleteTransaction: ledger.deleteTransaction,
  });

  // 7. Analytics, Summaries, Notifications, Toasts & Unified Ecosystem Alerts
  const analyticsAndAlerts = useFinanceAnalyticsAndAlerts({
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
    isPrivacyMode: securityAndShell.isPrivacyMode,
    failedOutboxCount: cloudSync.failedOutboxCount,
    activeUserKey,
    loginSessionId,
    currentDateKey,
    setSnoozedToastIds,
    quickRecordUndo: ledger.quickRecordUndo,
    setQuickRecordUndo: ledger.setQuickRecordUndo,
    pausedAutoPostKeysRef: ledger.pausedAutoPostKeysRef,
    scheduleUndoAutoDismiss: ledger.scheduleUndoAutoDismiss,
    dismissQuickRecordUndo: ledger.dismissQuickRecordUndo,
    stateSnapshotRef,
    setRecurringRules,
    queueCloudMutation: cloudSync.queueCloudMutation,
    deleteTransaction: ledger.deleteTransaction,
    confirmSkyOnePeriods: skyoneDomain.confirmSkyOnePeriods,
    undoSkyOnePeriod: skyoneDomain.undoSkyOnePeriod,
    openSystemHub: securityAndShell.openSystemHub,
    switchSubApp: securityAndShell.switchSubApp,
  });

  const shellSecurityValue = useMemo<ShellSecurityContextType>(
    () => ({
      isLoaded,
      activeApp,
      activeTab: securityAndShell.activeTab,
      setActiveTab: securityAndShell.setActiveTab,
      overviewTab: securityAndShell.overviewTab,
      setOverviewTab: securityAndShell.setOverviewTab,
      transactionModalState: securityAndShell.transactionModalState,
      openAddTransactionModal: securityAndShell.openAddTransactionModal,
      openEditTransactionModal: securityAndShell.openEditTransactionModal,
      closeTransactionModal: securityAndShell.closeTransactionModal,
      skyoneTab: securityAndShell.skyoneTab,
      setSkyoneTab: securityAndShell.setSkyoneTab,
      skyoneHighlightPeriod: securityAndShell.skyoneHighlightPeriod,
      clearSkyoneHighlightPeriod: securityAndShell.clearSkyoneHighlightPeriod,
      goldTab: securityAndShell.goldTab,
      setGoldTab: securityAndShell.setGoldTab,
      interiorTab: securityAndShell.interiorTab,
      setInteriorTab: securityAndShell.setInteriorTab,
      switchSubApp: securityAndShell.switchSubApp,
      openAppLauncher: securityAndShell.openAppLauncher,
      systemHubState: securityAndShell.systemHubState,
      openSystemHub: securityAndShell.openSystemHub,
      closeSystemHub: securityAndShell.closeSystemHub,
      setSystemHubTab: securityAndShell.setSystemHubTab,
      activePerspective,
      setActivePerspective,
      themeMode: securityAndShell.themeMode,
      setThemeMode: securityAndShell.setThemeMode,
      toggleThemeMode: securityAndShell.toggleThemeMode,
      isPrivacyMode: securityAndShell.isPrivacyMode,
      togglePrivacyMode: securityAndShell.togglePrivacyMode,
      isAppLocked,
      hasPasscodeProtection: securityAndShell.hasPasscodeProtection,
      hasAuthCredential: securityAndShell.hasAuthCredential,
      unlockedProtectedViews,
      isViewProtectedByQuickAuth: securityAndShell.isViewProtectedByQuickAuth,
      isViewUnlockedInSession: securityAndShell.isViewUnlockedInSession,
      unlockProtectedView: securityAndShell.unlockProtectedView,
      toggleQuickAuthView: securityAndShell.toggleQuickAuthView,
      verifyMemberPasscode: securityAndShell.verifyMemberPasscode,
      unlockWithPasscode: securityAndShell.unlockWithPasscode,
      unlockWithBiometricSuccess: securityAndShell.unlockWithBiometricSuccess,
      setMemberPasscode: securityAndShell.setMemberPasscode,
      clearMemberPasscode: securityAndShell.clearMemberPasscode,
      updateMemberAuthConfig: securityAndShell.updateMemberAuthConfig,
      lockApp: securityAndShell.lockApp,
      bypassLockForFirstSetup: securityAndShell.bypassLockForFirstSetup,
    }),
    [isLoaded, activeApp, activePerspective, isAppLocked, unlockedProtectedViews, securityAndShell]
  );

  const cloudSyncValue = useMemo<CloudSyncContextType>(
    () => ({
      isSupabaseEnvReady: cloudSync.isSupabaseEnvReady,
      authGateStage: cloudSync.authGateStage,
      cloudUser: cloudSync.cloudUser,
      cloudProfile: cloudSync.cloudProfile,
      household: cloudSync.household,
      accessRequests: cloudSync.accessRequests,
      isCloudConnected: cloudSync.isCloudConnected,
      isSyncing: cloudSync.isSyncing,
      lastSyncedAt: cloudSync.lastSyncedAt,
      pendingOutboxCount: cloudSync.pendingOutboxCount,
      failedOutboxCount: cloudSync.failedOutboxCount,
      outboxEntries: cloudSync.outboxEntries,
      lastConflictNotice: cloudSync.lastConflictNotice,
      dismissConflictNotice: cloudSync.dismissConflictNotice,
      retryOutboxEntry: cloudSync.retryOutboxEntry,
      retryAllFailedOutbox: cloudSync.retryAllFailedOutbox,
      discardOutboxEntry: cloudSync.discardOutboxEntry,
      cloudError: cloudSync.cloudError,
      clearCloudError: cloudSync.clearCloudError,
      syncWithCloud: cloudSync.syncWithCloud,
      refreshAccessProfile: cloudSync.refreshAccessProfile,
      refreshAccessRequests: cloudSync.refreshAccessRequests,
      approveUserAccess: cloudSync.approveUserAccess,
      rejectOrSuspendUserAccess: cloudSync.rejectOrSuspendUserAccess,
      signInCloud: cloudSync.signInCloud,
      signUpCloud: cloudSync.signUpCloud,
      resendSignupConfirmationCloud: cloudSync.resendSignupConfirmationCloud,
      updateCloudProfile: cloudSync.updateCloudProfile,
      sendMagicLinkCloud: cloudSync.sendMagicLinkCloud,
      isPasswordRecoveryMode: cloudSync.isPasswordRecoveryMode,
      requestPasswordResetCloud: cloudSync.requestPasswordResetCloud,
      completePasswordRecoveryCloud: cloudSync.completePasswordRecoveryCloud,
      cancelPasswordRecoveryCloud: cloudSync.cancelPasswordRecoveryCloud,
      signOutCloud: cloudSync.signOutCloud,
      createCloudHousehold: cloudSync.createCloudHousehold,
      joinCloudHousehold: cloudSync.joinCloudHousehold,
      rotateHouseholdInviteCode: cloudSync.rotateHouseholdInviteCode,
      leaveCloudHousehold: cloudSync.leaveCloudHousehold,
      pushLocalStateToCloud: cloudSync.pushLocalStateToCloud,
    }),
    [cloudSync]
  );

  const ledgerValue = useMemo<FinanceLedgerContextType>(
    () => ({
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
      quickRecordUndo: ledger.quickRecordUndo,
      quickApplyRecurringNotification: ledger.quickApplyRecurringNotification,
      dismissQuickRecordUndo: ledger.dismissQuickRecordUndo,
      selectedMonth,
      selectedCategory,
      selectedType,
      selectedAccount,
      searchQuery,
      setSelectedMonth,
      setSelectedCategory,
      setSelectedType,
      setSelectedAccount,
      setSearchQuery,
      addCategory: ledger.addCategory,
      updateCategory: ledger.updateCategory,
      deleteCategory: ledger.deleteCategory,
      toggleCategoryVisibility: ledger.toggleCategoryVisibility,
      restoreDefaultCategories: ledger.restoreDefaultCategories,
      addTransaction: ledger.addTransaction,
      addTransactionsBatch: ledger.addTransactionsBatch,
      updateTransaction: ledger.updateTransaction,
      updateTransactionsBatch: ledger.updateTransactionsBatch,
      deleteTransaction: ledger.deleteTransaction,
      deleteTransactionsBatch: ledger.deleteTransactionsBatch,
      addAccount: ledger.addAccount,
      updateAccount: ledger.updateAccount,
      deleteAccount: ledger.deleteAccount,
      setCategoryBudget: ledger.setCategoryBudget,
      deleteBudget: ledger.deleteBudget,
      copyBudgetsFromMonth: ledger.copyBudgetsFromMonth,
      addGoal: ledger.addGoal,
      updateGoal: ledger.updateGoal,
      deleteGoal: ledger.deleteGoal,
      depositGoal: ledger.depositGoal,
      addSavingsChallenge: ledger.addSavingsChallenge,
      updateSavingsChallenge: ledger.updateSavingsChallenge,
      deleteSavingsChallenge: ledger.deleteSavingsChallenge,
      contributeSavingsChallenge: ledger.contributeSavingsChallenge,
      addDebt: ledger.addDebt,
      updateDebt: ledger.updateDebt,
      payDebt: ledger.payDebt,
      deleteDebt: ledger.deleteDebt,
      addInvestment: ledger.addInvestment,
      updateInvestment: ledger.updateInvestment,
      deleteInvestment: ledger.deleteInvestment,
      addRecurringRule: ledger.addRecurringRule,
      updateRecurringRule: ledger.updateRecurringRule,
      deleteRecurringRule: ledger.deleteRecurringRule,
      applyRecurringRule: ledger.applyRecurringRule,
      applyAllPendingRecurringRules: ledger.applyAllPendingRecurringRules,
      autoPostNotice: ledger.autoPostNotice,
      dismissAutoPostNotice: ledger.dismissAutoPostNotice,
      runAutoPostForDueRules: ledger.runAutoPostForDueRules,
      recurringHistorySuggestions: ledger.recurringHistorySuggestions,
      acceptRecurringSuggestion: ledger.acceptRecurringSuggestion,
      dismissRecurringSuggestion: ledger.dismissRecurringSuggestion,
      updateSettings: ledger.updateSettings,
      resetToMockData: ledger.resetToMockData,
      exportBackup: ledger.exportBackup,
      exportCsvReport: ledger.exportCsvReport,
      importBackup: ledger.importBackup,
      getSyncBundleJson: ledger.getSyncBundleJson,
      previewSyncBundle: ledger.previewSyncBundle,
      importSyncBundle: ledger.importSyncBundle,
    }),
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
      selectedMonth,
      selectedCategory,
      selectedType,
      selectedAccount,
      searchQuery,
      ledger,
    ]
  );

  const ecosystemValue = useMemo<EcosystemDomainsContextType>(
    () => ({
      getSkyOneLinkForTransaction: skyoneDomain.getSkyOneLinkForTransaction,
      skyoneLoan,
      skyoneAutoSyncedNotice: securityAndShell.skyoneAutoSyncedNotice,
      dismissSkyoneAutoSyncedNotice: securityAndShell.dismissSkyoneAutoSyncedNotice,
      updateSkyOneContract: skyoneDomain.updateSkyOneContract,
      confirmSkyOnePeriods: skyoneDomain.confirmSkyOnePeriods,
      undoSkyOnePeriod: skyoneDomain.undoSkyOnePeriod,
      addSkyOnePrepayment: skyoneDomain.addSkyOnePrepayment,
      deleteSkyOnePrepayment: skyoneDomain.deleteSkyOnePrepayment,
      addSkyOneRateAdjustment: skyoneDomain.addSkyOneRateAdjustment,
      deleteSkyOneRateAdjustment: skyoneDomain.deleteSkyOneRateAdjustment,
      setSkyOneCashflowLocked: skyoneDomain.setSkyOneCashflowLocked,
      saveAndLockSkyOneCashflow: skyoneDomain.saveAndLockSkyOneCashflow,
      toggleSkyOnePinkBook5Pct: skyoneDomain.toggleSkyOnePinkBook5Pct,
      resetSkyOneLoan: skyoneDomain.resetSkyOneLoan,
      goldPortfolio,
      addGoldLot: goldDomain.addGoldLot,
      updateGoldLot: goldDomain.updateGoldLot,
      deleteGoldLot: goldDomain.deleteGoldLot,
      bulkUpdateGoldLots: goldDomain.bulkUpdateGoldLots,
      bulkDeleteGoldLots: goldDomain.bulkDeleteGoldLots,
      recordGoldSale: goldDomain.recordGoldSale,
      recordBatchGoldSale: goldDomain.recordBatchGoldSale,
      undoGoldSale: goldDomain.undoGoldSale,
      updateGoldPriceQuote: goldDomain.updateGoldPriceQuote,
      updateGoldMacro: goldDomain.updateGoldMacro,
      updateGoldDcaPlan: goldDomain.updateGoldDcaPlan,
      toggleGoldIncludeInNetWorth: goldDomain.toggleGoldIncludeInNetWorth,
      addGoldAlertRule: goldDomain.addGoldAlertRule,
      toggleGoldAlertRule: goldDomain.toggleGoldAlertRule,
      deleteGoldAlertRule: goldDomain.deleteGoldAlertRule,
      goldSimulatorPresetTarget,
      setGoldSimulatorPresetTarget,
      fetchReferenceGoldPrices: goldDomain.fetchReferenceGoldPrices,
      reconcileGoldPortfolio: goldDomain.reconcileGoldPortfolio,
      resetGoldPortfolio: goldDomain.resetGoldPortfolio,
      interiorStudio,
      setActiveInteriorScenario: interiorDomain.setActiveInteriorScenario,
      updateInteriorScenarioMeta: interiorDomain.updateInteriorScenarioMeta,
      duplicateInteriorScenario: interiorDomain.duplicateInteriorScenario,
      deleteInteriorScenario: interiorDomain.deleteInteriorScenario,
      toggleInteriorScenarioBaselineLock: interiorDomain.toggleInteriorScenarioBaselineLock,
      addInteriorCameraBookmark: interiorDomain.addInteriorCameraBookmark,
      deleteInteriorCameraBookmark: interiorDomain.deleteInteriorCameraBookmark,
      addInteriorFurnitureItem: interiorDomain.addInteriorFurnitureItem,
      updateInteriorFurnitureItem: interiorDomain.updateInteriorFurnitureItem,
      relinkCustomGlbItem: interiorDomain.relinkCustomGlbItem,
      deleteInteriorFurnitureItem: interiorDomain.deleteInteriorFurnitureItem,
      addInteriorExtraBoqItem: interiorDomain.addInteriorExtraBoqItem,
      addInteriorExtraBoqItemsBatch: interiorDomain.addInteriorExtraBoqItemsBatch,
      updateInteriorExtraBoqItem: interiorDomain.updateInteriorExtraBoqItem,
      deleteInteriorExtraBoqItem: interiorDomain.deleteInteriorExtraBoqItem,
      showAllHiddenInteriorItems: interiorDomain.showAllHiddenInteriorItems,
      updateBoqItemStatus: interiorDomain.updateBoqItemStatus,
      bulkUpdateBoqItems: interiorDomain.bulkUpdateBoqItems,
      bulkDeleteExtraBoqItems: interiorDomain.bulkDeleteExtraBoqItems,
      recordBoqPaymentToFinance: interiorDomain.recordBoqPaymentToFinance,
      deleteBoqPaymentRecord: interiorDomain.deleteBoqPaymentRecord,
      applyInteriorStylePaletteToAllFurniture:
        interiorDomain.applyInteriorStylePaletteToAllFurniture,
      addInteriorMepPoint: interiorDomain.addInteriorMepPoint,
      updateInteriorMepPoint: interiorDomain.updateInteriorMepPoint,
      deleteInteriorMepPoint: interiorDomain.deleteInteriorMepPoint,
      resetInteriorMepPoints: interiorDomain.resetInteriorMepPoints,
      updateInteriorWallOverride: interiorDomain.updateInteriorWallOverride,
      updateInteriorDoorOverride: interiorDomain.updateInteriorDoorOverride,
      updateInteriorFloorPattern: interiorDomain.updateInteriorFloorPattern,
      updateInteriorLightingZones: interiorDomain.updateInteriorLightingZones,
      updateInteriorCurtainOpenRatio: interiorDomain.updateInteriorCurtainOpenRatio,
      commitInteriorUndoSnapshot: interiorDomain.commitInteriorUndoSnapshot,
      toggleHandoverChecklistItem: interiorDomain.toggleHandoverChecklistItem,
      updateHandoverChecklistStatus: interiorDomain.updateHandoverChecklistStatus,
      updateHandoverChecklistNote: interiorDomain.updateHandoverChecklistNote,
      updateHandoverChecklistPhoto: interiorDomain.updateHandoverChecklistPhoto,
      addHandoverChecklistItem: interiorDomain.addHandoverChecklistItem,
      deleteHandoverChecklistItem: interiorDomain.deleteHandoverChecklistItem,
      undoInteriorChange: interiorDomain.undoInteriorChange,
      redoInteriorChange: interiorDomain.redoInteriorChange,
      canUndoInterior: interiorUndoStack.length > 0,
      canRedoInterior: interiorRedoStack.length > 0,
      updateInteriorTargetHandoverDate: interiorDomain.updateInteriorTargetHandoverDate,
      resetInteriorStudio: interiorDomain.resetInteriorStudio,
    }),
    [
      skyoneLoan,
      goldPortfolio,
      goldSimulatorPresetTarget,
      interiorStudio,
      interiorUndoStack.length,
      interiorRedoStack.length,
      securityAndShell.skyoneAutoSyncedNotice,
      securityAndShell.dismissSkyoneAutoSyncedNotice,
      skyoneDomain,
      goldDomain,
      interiorDomain,
    ]
  );

  const analyticsValue = useMemo<AnalyticsAlertsContextType>(
    () => ({
      notifications: analyticsAndAlerts.notifications,
      unifiedDueReminders: analyticsAndAlerts.unifiedDueReminders,
      skyoneReminders: analyticsAndAlerts.skyoneReminders,
      floatingToastItems: analyticsAndAlerts.floatingToastItems,
      snoozedToastIds,
      snoozeFloatingToast: analyticsAndAlerts.snoozeFloatingToast,
      restoreSnoozedToasts: analyticsAndAlerts.restoreSnoozedToasts,
      quickPayInstallmentNotification: analyticsAndAlerts.quickPayInstallmentNotification,
      undoLastQuickRecord: analyticsAndAlerts.undoLastQuickRecord,
      markNotificationRead: analyticsAndAlerts.markNotificationRead,
      repayingCreditCardInfo: analyticsAndAlerts.repayingCreditCardInfo,
      openCreditCardRepayment: analyticsAndAlerts.openCreditCardRepayment,
      closeCreditCardRepayment: analyticsAndAlerts.closeCreditCardRepayment,
      browserNotifStatus: analyticsAndAlerts.browserNotifStatus,
      browserNotifEnabled: analyticsAndAlerts.browserNotifEnabled,
      enableBrowserNotifications: analyticsAndAlerts.enableBrowserNotifications,
      disableBrowserNotifications: analyticsAndAlerts.disableBrowserNotifications,
      availableMonths: analyticsAndAlerts.availableMonths,
      summary: analyticsAndAlerts.summary,
      budgetSummary: analyticsAndAlerts.budgetSummary,
      todaySpentInfo: analyticsAndAlerts.todaySpentInfo,
      coupleSettlement: analyticsAndAlerts.coupleSettlement,
      filteredTransactions: analyticsAndAlerts.filteredTransactions,
      categoryExpenseStats: analyticsAndAlerts.categoryExpenseStats,
      monthlyTrendData: analyticsAndAlerts.monthlyTrendData,
      getCategoryById: analyticsAndAlerts.getCategoryById,
      getAccountById: analyticsAndAlerts.getAccountById,
      husbandCreditCard: analyticsAndAlerts.husbandCreditCard,
      wifeCreditCard: analyticsAndAlerts.wifeCreditCard,
      unifiedNetWorth: analyticsAndAlerts.unifiedNetWorth,
      coupleActivityEvents: analyticsAndAlerts.coupleActivityEvents,
      unreadCoupleActivityEvents: analyticsAndAlerts.unreadCoupleActivityEvents,
      unifiedEcosystemAlerts: analyticsAndAlerts.unifiedEcosystemAlerts,
      unifiedInbox: analyticsAndAlerts.unifiedInbox,
      navigateToEcosystemAlert: analyticsAndAlerts.navigateToEcosystemAlert,
    }),
    [snoozedToastIds, analyticsAndAlerts]
  );

  const value = useMemo<FinanceContextType>(
    () => ({
      ...shellSecurityValue,
      ...cloudSyncValue,
      ...ledgerValue,
      ...ecosystemValue,
      ...analyticsValue,
    }),
    [shellSecurityValue, cloudSyncValue, ledgerValue, ecosystemValue, analyticsValue]
  );

  return (
    <ShellSecurityContext.Provider value={shellSecurityValue}>
      <CloudSyncContext.Provider value={cloudSyncValue}>
        <FinanceLedgerContext.Provider value={ledgerValue}>
          <EcosystemDomainsContext.Provider value={ecosystemValue}>
            <AnalyticsAlertsContext.Provider value={analyticsValue}>
              <FinanceContext.Provider value={value}>{children}</FinanceContext.Provider>
            </AnalyticsAlertsContext.Provider>
          </EcosystemDomainsContext.Provider>
        </FinanceLedgerContext.Provider>
      </CloudSyncContext.Provider>
    </ShellSecurityContext.Provider>
  );
}

export function useFinanceShell(): ShellSecurityContextType {
  const ctx = useContext(ShellSecurityContext);
  if (!ctx) throw new Error("useFinanceShell phải được sử dụng bên trong FinanceProvider");
  return ctx;
}

export function useFinanceCloud(): CloudSyncContextType {
  const ctx = useContext(CloudSyncContext);
  if (!ctx) throw new Error("useFinanceCloud phải được sử dụng bên trong FinanceProvider");
  return ctx;
}

export function useFinanceLedger(): FinanceLedgerContextType {
  const ctx = useContext(FinanceLedgerContext);
  if (!ctx) throw new Error("useFinanceLedger phải được sử dụng bên trong FinanceProvider");
  return ctx;
}

export function useFinanceEcosystem(): EcosystemDomainsContextType {
  const ctx = useContext(EcosystemDomainsContext);
  if (!ctx) throw new Error("useFinanceEcosystem phải được sử dụng bên trong FinanceProvider");
  return ctx;
}

export function useFinanceAnalytics(): AnalyticsAlertsContextType {
  const ctx = useContext(AnalyticsAlertsContext);
  if (!ctx) throw new Error("useFinanceAnalytics phải được sử dụng bên trong FinanceProvider");
  return ctx;
}

export function useFinance() {
  const context = useContext(FinanceContext);
  if (!context) {
    throw new Error("useFinance phải được sử dụng bên trong FinanceProvider");
  }
  return context;
}

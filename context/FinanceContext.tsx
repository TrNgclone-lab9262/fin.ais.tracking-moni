"use client";

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useMemo,
  useCallback,
  useRef,
  ReactNode,
} from "react";
import { flushSync } from "react-dom";
import {
  runThemeCircularReveal,
  ThemeTransitionTriggerEvent,
} from "@/lib/themeTransition";
import { JsonbCasConflictError } from "@/lib/jsonbCasSync";
import {
  Category,
  Account,
  Transaction,
  CategoryBudget,
  SavingsGoal,
  DebtItem,
  InvestmentItem,
  AppSettings,
  AppNotification,
  TransactionType,
  FinancialSummary,
  CategoryExpenseStat,
  FamilyMember,
  ExpenseScope,
  RecurringRule,
  AuthMemberId,
  MemberAuthConfig,
  MortgageContract,
  MortgagePaidInstallmentRecord,
  MortgagePrepayStrategy,
  MortgageRateAdjustment,
  ThemeMode,
  SubAppId,
  FinanceTab,
  SkyOneRouteTab,
  GoldRouteTab,
  InteriorRouteTab,
  SkyOneTransactionLink,
  SystemHubTabId,
  DataAdminCollectionKey,
  BudgetProgressItem,
  MortgagePeriodCashflowOverride,
  QuickAuthViewId,
  SavingsChallenge,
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
  GoldStorageLocation,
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
} from "@/types/finance";
import {
  createEmptyAppState,
  loadStoredDataV3,
  purgeUserScopedStorage,
  saveStoredDataV3,
  setActiveStorageScope,
  exportDataToJsonV3,
  exportTransactionsToCsv,
  importDataFromJsonV3,
  recalculateAccountBalances,
  buildSyncBundleJson,
  parseSyncBundleText,
  previewMergeDiff,
  mergeFinanceData,
  MergeDiffPreview,
  MergeOptions,
  StoredAppStateV3,
} from "@/lib/storage";
import { formatVNDMasked, getCurrentMonthKey } from "@/lib/formatters";
import { DEFAULT_CATEGORIES } from "@/constants/defaultCategories";
import { DEFAULT_SETTINGS } from "@/constants/mockData";
import {
  calculateDaysRemainingInMonth,
  calculateTodaySpent,
  calculateCreditCardCycleInfo,
  calculateCoupleSettlement,
  computeUnifiedHouseholdNetWorth,
  getDaysInMonth,
  matchesPerspectiveMember,
  shiftMonthKey,
  CoupleSettlementResult,
  CreditCardCycleStatus,
  UnifiedHouseholdNetWorth,
} from "@/lib/financeEngine";
import { restoreDefaultCategoriesList } from "@/lib/categoryUtils";
import {
  hashPasscode,
  verifyPasscode,
  isLegacyPasscodeHash,
  hasAnyAppPasscode,
  hasAnyAuthCredential,
  isQuickAuthViewProtected,
  getMemberAuthConfig,
} from "@/lib/authSecurity";
import {
  MAX_MORTGAGE_TERM_MONTHS,
  SkyOneReminderItem,
  applyActualPaymentDateOverrides,
  createDefaultSkyOneLoan,
  evaluateSkyOneReminders,
  generateMortgageSchedule,
  getTodayIsoDate,
  simulatePrepayment,
  togglePinkBook5PctDisbursement,
} from "@/lib/mortgageEngine";
import {
  FloatingToastItem,
  buildFloatingToastQueue,
  clearLoginSessionSnooze,
  clearSnoozedToastIds,
  getLocalDateKey,
  getOrCreateLoginSessionId,
  getSnoozedToastIds,
  rotateLoginSessionId,
  snoozeToastIdInSession,
} from "@/lib/toastSnooze";
import {
  allocateBatchGoldSale,
  allocateFifoGoldSale,
  allocateSpecificLotSale,
  allocateWacGoldSale,
  computeGoldPortfolioMetrics,
  createDefaultGoldAlerts,
  createDefaultGoldPortfolio,
  createGoldPriceSnapshot,
  reconcileGoldPortfolioIntegrity,
  revertGoldSaleAllocation,
  upsertGoldPriceSnapshot,
} from "@/lib/goldEngine";
import {
  DEFAULT_LIGHTING_ZONES,
  createDefaultInteriorStudio,
  createDefaultSkyOneA2MepPoints,
  resolveFinishForStylePreset,
} from "@/lib/interiorFloorplan";
import { calculateFurnitureItemCostVnd } from "@/lib/interiorBoqEngine";
import { isSupabaseConfigured } from "@/lib/supabaseClient";
import {
  supabaseService,
  AccessStatus,
  AdminAccessRequestRow,
  CloudUser,
  CloudProfile,
  HouseholdInfo,
  CloudFullData,
  CloudTablePatch,
  MutationExecutionResult,
} from "@/lib/supabaseService";
import { fetchWithCloudAuth } from "@/lib/aiFetch";
import { revokeProtectedAssetCache } from "@/lib/protectedAssets";
import {
  getRememberCloudEmailPreference,
  saveRememberedCloudEmail,
} from "@/lib/savedCloudEmails";
import { mergeSharedSettingsWithLocal } from "@/lib/supabaseMappers";
import {
  CloudMutation,
  OutboxEntry,
  enqueueOutboxMutation,
  flushOutboxEntriesPure,
  loadOutboxQueue,
  removeOutboxEntryByKey,
  resetAllFailedOutboxEntries,
  resetOutboxEntryForRetry,
  saveOutboxQueue,
  clearOutboxQueue,
} from "@/lib/offlineOutbox";
import {
  clearAllSnagPhotos,
  configureSnagPhotoCloudHousehold,
} from "@/lib/snagPhotoVault";
import {
  clearAllCustomGlbBuffers,
  configureGlbCloudHousehold,
  deleteCustomGlbBuffer,
} from "@/lib/interiorGlbVault";
import {
  buildUnifiedEcosystemAlerts,
  buildUnifiedNotificationInbox,
  UnifiedEcosystemAlert,
  UnifiedInboxSummary,
} from "@/lib/unifiedAlertsEngine";
import {
  parseAppRoute,
  buildAppPath,
  getAppDocumentTitle,
  saveActiveApp,
  getSavedSubAppTabs,
  saveSubAppTab,
} from "@/lib/appRouting";
import {
  BrowserNotificationStatus,
  UnifiedDueReminder,
  buildUnifiedDueReminders,
  findInstallmentReminders,
  findRecurringExpenseReminders,
  getBrowserNotificationPermission,
  isBrowserNotificationOptedIn,
  requestBrowserNotificationAccess,
  setBrowserNotificationOptIn,
  triggerBudgetThresholdNotifications,
  triggerRecurringExpenseNotifications,
} from "@/lib/browserNotifications";
import {
  RecurringHistorySuggestion,
  detectRecurringSuggestionsFromHistory,
  evaluateAutoPostCandidates,
} from "@/lib/recurringAutomation";

export interface AutoPostNotice {
  monthKey: string;
  postedNames: string[];
  skippedNames: string[];
  postedCount: number;
  skippedCount: number;
}

export interface QuickRecordUndoEntry {
  id: string;
  kind: "RECURRING_RULE" | "MORTGAGE_INSTALLMENT";
  label: string;
  amount: number;
  monthKey: string;
  ruleId?: string;
  transactionId?: string;
  previousLastAppliedMonth?: string;
  installmentPeriod?: number;
  createdAt: number;
}

export type NavTab = FinanceTab;

export type PerspectiveMode = "ALL" | "HUSBAND" | "WIFE";

export type AuthGateStage =
  | "LOADING"
  | "UNAUTHENTICATED"
  | "PENDING_APPROVAL"
  | "REJECTED"
  | "SUSPENDED"
  | "NEEDS_HOUSEHOLD"
  | "READY";

export interface TransactionInput {
  amount: number;
  date: string;
  type: TransactionType;
  categoryId: string;
  accountId: string;
  toAccountId?: string;
  memberId: FamilyMember;
  scope: ExpenseScope;
  note?: string;
  tag?: "NORMAL" | "DEBT" | "INVESTMENT" | "RECURRING";
}

interface MonthlyTrendItem {
  month: string;
  label: string;
  income: number;
  expense: number;
}

interface BudgetSummary {
  totalBudget: number;
  totalSpent: number;
  remaining: number;
  daysRemaining: number;
  dailyAllowance: number;
  items: BudgetProgressItem[];
}

export type CreditCardInfo = CreditCardCycleStatus;

interface FinanceContextType {
  isLoaded: boolean;
  activeApp: SubAppId;
  activeTab: NavTab;
  setActiveTab: (tab: NavTab) => void;
  skyoneTab: SkyOneRouteTab;
  setSkyoneTab: (tab: SkyOneRouteTab, highlightPeriod?: number | null) => void;
  skyoneHighlightPeriod: number | null;
  clearSkyoneHighlightPeriod: () => void;
  goldTab: GoldRouteTab;
  setGoldTab: (tab: GoldRouteTab) => void;
  interiorTab: InteriorRouteTab;
  setInteriorTab: (tab: InteriorRouteTab) => void;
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
  openAppLauncher: () => void;
  getSkyOneLinkForTransaction: (txId: string) => SkyOneTransactionLink | undefined;
  systemHubState: {
    isOpen: boolean;
    activeTab: SystemHubTabId;
    targetCollection?: DataAdminCollectionKey;
  };
  openSystemHub: (
    tab?: SystemHubTabId,
    options?: { collection?: DataAdminCollectionKey }
  ) => void;
  closeSystemHub: () => void;
  setSystemHubTab: (
    tab: SystemHubTabId,
    options?: { collection?: DataAdminCollectionKey }
  ) => void;

  // Trạng thái Cloud Database, Phê duyệt RBAC, Tổ ấm & Realtime
  isSupabaseEnvReady: boolean;
  authGateStage: AuthGateStage;
  cloudUser: CloudUser | null;
  cloudProfile: CloudProfile | null;
  household: HouseholdInfo | null;
  accessRequests: AdminAccessRequestRow[];
  isCloudConnected: boolean;
  isSyncing: boolean;
  lastSyncedAt: Date | null;
  pendingOutboxCount: number;
  failedOutboxCount: number;
  outboxEntries: OutboxEntry[];
  lastConflictNotice: string | null;
  dismissConflictNotice: () => void;
  retryOutboxEntry: (key: string) => Promise<void>;
  retryAllFailedOutbox: () => Promise<void>;
  discardOutboxEntry: (key: string) => void;
  cloudError: string | null;
  clearCloudError: () => void;
  syncWithCloud: () => Promise<void>;
  refreshAccessProfile: () => Promise<void>;
  refreshAccessRequests: () => Promise<void>;
  approveUserAccess: (targetUserId: string) => Promise<boolean>;
  rejectOrSuspendUserAccess: (
    targetUserId: string,
    status: Extract<AccessStatus, "REJECTED" | "SUSPENDED">
  ) => Promise<boolean>;
  bootstrapFamilyDataToCloud: () => Promise<boolean>;
  restoreSkyOneFromServerSeed: () => Promise<{ ok: boolean; error?: string }>;
  signInCloud: (email: string, password: string) => Promise<boolean>;
  signUpCloud: (
    email: string,
    password: string,
    profileMeta?: { displayName?: string; memberSlot?: AuthMemberId }
  ) => Promise<{ ok: boolean; needsEmailConfirm?: boolean; alreadyRegistered?: boolean }>;
  resendSignupConfirmationCloud: (email: string) => Promise<boolean>;
  updateCloudProfile: (patch: {
    displayName?: string;
    memberSlot?: AuthMemberId;
  }) => Promise<boolean>;
  sendMagicLinkCloud: (email: string) => Promise<boolean>;
  isPasswordRecoveryMode: boolean;
  requestPasswordResetCloud: (email: string) => Promise<boolean>;
  completePasswordRecoveryCloud: (newPassword: string) => Promise<boolean>;
  cancelPasswordRecoveryCloud: () => Promise<void>;
  signOutCloud: (options?: { purgeLocalDeviceCache?: boolean }) => Promise<void>;
  createCloudHousehold: (name: string, memberSlot: AuthMemberId) => Promise<boolean>;
  joinCloudHousehold: (inviteCode: string, memberSlot: AuthMemberId) => Promise<boolean>;
  rotateHouseholdInviteCode: () => Promise<string | null>;
  leaveCloudHousehold: () => Promise<boolean>;
  pushLocalStateToCloud: () => Promise<boolean>;

  // Góc nhìn thành viên (Cả nhà / Chồng / Vợ)
  activePerspective: PerspectiveMode;
  setActivePerspective: (mode: PerspectiveMode) => void;

  // Chế độ sáng/tối & Riêng tư, /login & Khóa bảo mật đa thành viên
  themeMode: ThemeMode;
  setThemeMode: (mode: ThemeMode, event?: ThemeTransitionTriggerEvent) => void;
  toggleThemeMode: (event?: ThemeTransitionTriggerEvent) => void;
  isPrivacyMode: boolean;
  togglePrivacyMode: () => void;
  isAppLocked: boolean;
  hasPasscodeProtection: boolean;
  hasAuthCredential: boolean;
  unlockedProtectedViews: QuickAuthViewId[];
  isViewProtectedByQuickAuth: (view: QuickAuthViewId) => boolean;
  isViewUnlockedInSession: (view: QuickAuthViewId) => boolean;
  unlockProtectedView: (view: QuickAuthViewId) => void;
  toggleQuickAuthView: (view: QuickAuthViewId, enabled: boolean) => void;
  verifyMemberPasscode: (member: AuthMemberId, code: string) => Promise<boolean>;
  unlockWithPasscode: (member: AuthMemberId, code: string) => Promise<boolean>;
  unlockWithBiometricSuccess: (member: AuthMemberId, switchPerspective?: boolean) => void;
  setMemberPasscode: (
    member: AuthMemberId,
    newCode: string,
    options?: { enableEntryLock?: boolean }
  ) => Promise<void>;
  clearMemberPasscode: (member: AuthMemberId) => void;
  updateMemberAuthConfig: (member: AuthMemberId, patch: Partial<MemberAuthConfig>) => void;
  lockApp: () => void;
  bypassLockForFirstSetup: (member: AuthMemberId) => void;

  categories: Category[];
  accounts: Account[];
  transactions: Transaction[];
  budgets: CategoryBudget[];
  goals: SavingsGoal[];
  debts: DebtItem[];
  investments: InvestmentItem[];
  recurringRules: RecurringRule[];
  savingsChallenges: SavingsChallenge[];
  settings: AppSettings;
  notifications: AppNotification[];
  unifiedDueReminders: UnifiedDueReminder[];
  skyoneReminders: SkyOneReminderItem[];
  floatingToastItems: FloatingToastItem[];
  snoozedToastIds: string[];
  snoozeFloatingToast: (toastId: string) => void;
  restoreSnoozedToasts: () => void;
  quickRecordUndo: QuickRecordUndoEntry | null;
  quickApplyRecurringNotification: (ruleId: string, monthKey?: string) => Transaction | null;
  quickPayInstallmentNotification: (period: number) => boolean;
  undoLastQuickRecord: () => boolean;
  dismissQuickRecordUndo: () => void;
  repayingCreditCardInfo: CreditCardInfo | null;
  openCreditCardRepayment: (accountId: string) => void;
  closeCreditCardRepayment: () => void;

  // Browser Notifications (>80% hạn mức ngân sách tháng)
  browserNotifStatus: BrowserNotificationStatus;
  browserNotifEnabled: boolean;
  enableBrowserNotifications: () => Promise<boolean>;
  disableBrowserNotifications: () => void;

  // Bộ lọc
  selectedMonth: string;
  selectedCategory: string;
  selectedType: "ALL" | TransactionType;
  selectedAccount: string;
  searchQuery: string;

  setSelectedMonth: (month: string) => void;
  setSelectedCategory: (catId: string) => void;
  setSelectedType: (type: "ALL" | TransactionType) => void;
  setSelectedAccount: (accId: string) => void;
  setSearchQuery: (query: string) => void;

  // CRUD Danh mục
  addCategory: (cat: Omit<Category, "id">) => Category;
  updateCategory: (id: string, cat: Partial<Category>) => void;
  deleteCategory: (id: string) => { ok: boolean; error?: string };
  toggleCategoryVisibility: (id: string) => void;
  restoreDefaultCategories: () => number;

  // CRUD Giao dịch
  addTransaction: (data: TransactionInput) => Transaction;
  addTransactionsBatch: (items: TransactionInput[]) => Transaction[];
  updateTransaction: (id: string, data: Partial<TransactionInput>) => void;
  updateTransactionsBatch: (
    ids: string[],
    patch: Partial<Pick<Transaction, "categoryId" | "memberId" | "scope">>
  ) => number;
  deleteTransaction: (id: string) => void;
  deleteTransactionsBatch: (ids: string[]) => void;

  // Quản lý Tài khoản (Ví)
  addAccount: (acc: Omit<Account, "id" | "currentBalance">) => void;
  updateAccount: (id: string, acc: Partial<Account>) => void;
  deleteAccount: (id: string) => { ok: boolean; error?: string };

  // Quản lý Ngân sách & Mục tiêu
  setCategoryBudget: (categoryId: string, limitAmount: number, month?: string) => void;
  deleteBudget: (categoryId: string, month?: string) => void;
  copyBudgetsFromMonth: (fromMonth: string, toMonth: string) => number;
  addGoal: (goal: Omit<SavingsGoal, "id" | "isCompleted">) => void;
  updateGoal: (id: string, goal: Partial<SavingsGoal>) => void;
  deleteGoal: (id: string) => void;
  depositGoal: (id: string, amount: number, sourceAccountId?: string) => void;
  addSavingsChallenge: (
    challenge: Omit<SavingsChallenge, "id" | "createdAt">
  ) => SavingsChallenge;
  updateSavingsChallenge: (id: string, patch: Partial<SavingsChallenge>) => void;
  deleteSavingsChallenge: (id: string) => void;
  contributeSavingsChallenge: (id: string, deltaAmount: number) => void;

  // Quản lý Nợ & Đầu tư
  addDebt: (debt: Omit<DebtItem, "id">) => void;
  updateDebt: (id: string, debt: Partial<DebtItem>) => void;
  payDebt: (id: string, amount: number, sourceAccountId?: string) => void;
  deleteDebt: (id: string) => void;

  addInvestment: (inv: Omit<InvestmentItem, "id">) => void;
  updateInvestment: (id: string, inv: Partial<InvestmentItem>) => void;
  deleteInvestment: (id: string) => void;

  // Quản lý Giao dịch Định kỳ & Tự động ghi sổ
  addRecurringRule: (rule: Omit<RecurringRule, "id">) => void;
  updateRecurringRule: (id: string, rule: Partial<RecurringRule>) => void;
  deleteRecurringRule: (id: string) => void;
  applyRecurringRule: (id: string, targetMonth?: string) => Transaction | null;
  applyAllPendingRecurringRules: (targetMonth?: string) => number;
  autoPostNotice: AutoPostNotice | null;
  dismissAutoPostNotice: () => void;
  runAutoPostForDueRules: () => { postedCount: number; skippedCount: number };
  recurringHistorySuggestions: RecurringHistorySuggestion[];
  acceptRecurringSuggestion: (
    suggestion: RecurringHistorySuggestion,
    options?: { autoPost?: boolean }
  ) => RecurringRule;
  dismissRecurringSuggestion: (signature: string) => void;

  // Quản lý Vay căn hộ Phú Đông SKYONE
  skyoneLoan: MortgageContract;
  skyoneAutoSyncedNotice: string | null;
  dismissSkyoneAutoSyncedNotice: () => void;
  updateSkyOneContract: (patch: Partial<MortgageContract>) => void;
  confirmSkyOnePeriods: (
    periods: number[],
    options?: { linkAccountId?: string; paidAt?: string; note?: string }
  ) => number;
  undoSkyOnePeriod: (period: number) => void;
  addSkyOnePrepayment: (input: {
    amount: number;
    afterPeriod?: number;
    strategy: MortgagePrepayStrategy;
    date: string;
    note?: string;
    linkAccountId?: string;
  }) => void;
  deleteSkyOnePrepayment: (id: string) => void;
  addSkyOneRateAdjustment: (adj: Omit<MortgageRateAdjustment, "id">) => void;
  deleteSkyOneRateAdjustment: (id: string) => void;
  setSkyOneCashflowLocked: (locked: boolean) => void;
  saveAndLockSkyOneCashflow: (input: {
    contractPatch?: Partial<MortgageContract>;
    periodOverrides: MortgagePeriodCashflowOverride[];
  }) => void;
  toggleSkyOnePinkBook5Pct: (enabled?: boolean) => void;
  resetSkyOneLoan: () => void;

  // Quản lý Kho Tích Sản Vàng (GOLD Sub-App)
  goldPortfolio: GoldPortfolioState;
  addGoldLot: (
    lot: Omit<GoldLot, "id" | "remainingChi" | "status" | "createdAt" | "updatedAt">,
    options?: { linkAccountId?: string }
  ) => GoldLot;
  updateGoldLot: (id: string, patch: Partial<GoldLot>) => void;
  deleteGoldLot: (id: string) => void;
  bulkUpdateGoldLots: (
    ids: string[],
    patch: Partial<Pick<GoldLot, "storageLocation">>
  ) => number;
  bulkDeleteGoldLots: (ids: string[]) => number;
  recordGoldSale: (input: {
    saleDate: string;
    category: GoldCategory;
    quantityChi: number;
    unitSellPricePerChi: number;
    mode: GoldSaleAllocationMode;
    specificLotId?: string;
    purpose: GoldSalePurpose;
    note?: string;
    linkAccountId?: string;
  }) => { ok: boolean; saleEvent?: GoldSaleEvent; error?: string };
  recordBatchGoldSale: (input: {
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
  }) => { ok: boolean; saleEvents?: GoldSaleEvent[]; error?: string };
  undoGoldSale: (
    saleId: string,
    options?: { deleteLinkedFinanceTx?: boolean }
  ) => { ok: boolean; error?: string };
  updateGoldPriceQuote: (
    category: GoldCategory,
    patch: Partial<Pick<GoldPriceQuote, "brandLabel" | "buyPricePerChi" | "sellPricePerChi" | "source">>
  ) => void;
  updateGoldMacro: (patch: Partial<Pick<GoldMacroContext, "worldXauUsdPerOz" | "usdVndRate">>) => void;
  updateGoldDcaPlan: (patch: Partial<GoldDcaPlan>) => void;
  toggleGoldIncludeInNetWorth: (include: boolean) => void;
  addGoldAlertRule: (rule: Omit<GoldAlertRule, "id" | "createdAt">) => void;
  toggleGoldAlertRule: (id: string) => void;
  deleteGoldAlertRule: (id: string) => void;
  goldSimulatorPresetTarget: { amountVnd: number; label: string } | null;
  setGoldSimulatorPresetTarget: (preset: { amountVnd: number; label: string } | null) => void;
  fetchReferenceGoldPrices: (
    force?: boolean,
    calibration?: {
      nhanPremiumPct?: number;
      sjcPremiumPct?: number;
      nhanSpreadVnd?: number;
      sjcSpreadVnd?: number;
    }
  ) => Promise<{ ok: boolean; mode?: string; note?: string; error?: string }>;
  reconcileGoldPortfolio: () => {
    fixedLotIds: string[];
    repairedQuoteCategories: GoldCategory[];
    remainingIssuesCount: number;
  };
  resetGoldPortfolio: () => void;

  // Quản lý Thiết kế Nội thất 3D & Dự toán BOQ (INTERIOR Sub-App)
  interiorStudio: InteriorStudioState;
  setActiveInteriorScenario: (scenarioId: string) => void;
  updateInteriorScenarioMeta: (
    scenarioId: string,
    patch: Partial<
      Pick<
        InteriorDesignScenario,
        "name" | "shortLabel" | "description" | "stylePreset" | "targetBudgetMinVnd" | "targetBudgetMaxVnd" | "contingencyPercent" | "lastCameraView"
      >
    >,
    options?: { skipUndoHistory?: boolean }
  ) => void;
  duplicateInteriorScenario: (sourceScenarioId: string, newName?: string) => InteriorDesignScenario | null;
  deleteInteriorScenario: (scenarioId: string) => boolean;
  toggleInteriorScenarioBaselineLock: (scenarioId: string) => void;
  addInteriorCameraBookmark: (
    scenarioId: string,
    bookmark: Omit<InteriorCameraBookmark, "id" | "createdAt">
  ) => InteriorCameraBookmark | null;
  deleteInteriorCameraBookmark: (scenarioId: string, bookmarkId: string) => void;
  addInteriorFurnitureItem: (item: Omit<InteriorFurnitureItem, "id">) => InteriorFurnitureItem;
  updateInteriorFurnitureItem: (
    id: string,
    patch: Partial<InteriorFurnitureItem>,
    options?: { skipUndoHistory?: boolean }
  ) => void;
  relinkCustomGlbItem: (itemId: string, customGlbId: string, customGlbName: string) => void;
  deleteInteriorFurnitureItem: (id: string) => void;
  addInteriorExtraBoqItem: (item: Omit<InteriorExtraBoqItem, "id">) => InteriorExtraBoqItem;
  addInteriorExtraBoqItemsBatch: (
    items: Omit<InteriorExtraBoqItem, "id">[]
  ) => InteriorExtraBoqItem[];
  updateInteriorExtraBoqItem: (id: string, patch: Partial<InteriorExtraBoqItem>) => void;
  deleteInteriorExtraBoqItem: (id: string) => void;
  showAllHiddenInteriorItems: () => void;
  updateBoqItemStatus: (
    origin: "3D_ITEM" | "EXTRA_LINE",
    id: string,
    status: InteriorProcurementStatus
  ) => void;
  bulkUpdateBoqItems: (
    items: Array<{ origin: "3D_ITEM" | "EXTRA_LINE"; id: string }>,
    patch: {
      procurementStatus?: InteriorProcurementStatus;
      executionPhase?: InteriorExecutionPhase;
    }
  ) => number;
  bulkDeleteExtraBoqItems: (ids: string[]) => number;
  recordBoqPaymentToFinance: (input: {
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
  }) => Transaction;
  deleteBoqPaymentRecord: (
    origin: "3D_ITEM" | "EXTRA_LINE",
    itemId: string,
    paymentId: string,
    options?: { deleteLinkedFinanceTx?: boolean }
  ) => { ok: boolean };
  applyInteriorStylePaletteToAllFurniture: (
    scenarioId: string,
    preset: InteriorStylePreset
  ) => void;
  addInteriorMepPoint: (point: Omit<InteriorMepPoint, "id">) => InteriorMepPoint;
  updateInteriorMepPoint: (
    id: string,
    patch: Partial<InteriorMepPoint>,
    options?: { skipUndoHistory?: boolean }
  ) => void;
  deleteInteriorMepPoint: (id: string) => void;
  resetInteriorMepPoints: () => void;
  updateInteriorWallOverride: (wallId: string, patch: Partial<InteriorWallOverride>) => void;
  updateInteriorDoorOverride: (openingId: string, mode: InteriorDoorMode) => void;
  updateInteriorFloorPattern: (roomId: string, pattern: InteriorFloorPattern) => void;
  updateInteriorLightingZones: (patch: Partial<InteriorLightingZones>) => void;
  updateInteriorCurtainOpenRatio: (ratio: number) => void;
  commitInteriorUndoSnapshot: (snapshot: InteriorStudioState) => void;
  toggleHandoverChecklistItem: (id: string) => void;
  updateHandoverChecklistStatus: (id: string, status: HandoverChecklistStatus) => void;
  updateHandoverChecklistNote: (id: string, note: string) => void;
  updateHandoverChecklistPhoto: (id: string, localPhotoKey: string | undefined) => void;
  addHandoverChecklistItem: (input: {
    zoneCode: string;
    zoneName: string;
    title: string;
    specDetail: string;
    status?: HandoverChecklistStatus;
    note?: string;
  }) => HandoverChecklistItem;
  deleteHandoverChecklistItem: (id: string) => void;
  undoInteriorChange: () => void;
  redoInteriorChange: () => void;
  canUndoInterior: boolean;
  canRedoInterior: boolean;
  updateInteriorTargetHandoverDate: (targetHandoverDate: string) => void;
  resetInteriorStudio: () => void;

  // Cài đặt & Sao lưu
  updateSettings: (settings: Partial<AppSettings>) => void;
  markNotificationRead: (id: string, secondaryId?: string) => void;
  resetToMockData: () => void;
  exportBackup: () => void;
  exportCsvReport: () => void;
  importBackup: (file: File) => Promise<{ success: boolean; error?: string }>;
  getSyncBundleJson: () => string;
  previewSyncBundle: (rawText: string) => {
    success: boolean;
    preview?: MergeDiffPreview;
    parsedState?: StoredAppStateV3;
    error?: string;
  };
  importSyncBundle: (
    incoming: StoredAppStateV3,
    options: MergeOptions
  ) => { success: boolean; diff: MergeDiffPreview };

  // Dữ liệu tính toán & Helpers
  availableMonths: string[];
  summary: FinancialSummary;
  budgetSummary: BudgetSummary;
  todaySpentInfo: { amount: number; referenceDate: string; isCurrentDay: boolean };
  coupleSettlement: CoupleSettlementResult;
  filteredTransactions: Transaction[];
  categoryExpenseStats: CategoryExpenseStat[];
  monthlyTrendData: MonthlyTrendItem[];
  getCategoryById: (id: string) => Category | undefined;
  getAccountById: (id: string) => Account | undefined;

  // Thông tin 2 thẻ BIDV Credit
  husbandCreditCard: CreditCardInfo | null;
  wifeCreditCard: CreditCardInfo | null;

  // Hệ sinh thái hợp nhất 4 Sub-App (Wave 4)
  unifiedNetWorth: UnifiedHouseholdNetWorth;
  unifiedEcosystemAlerts: UnifiedEcosystemAlert[];
  unifiedInbox: UnifiedInboxSummary;
  navigateToEcosystemAlert: (alert: UnifiedEcosystemAlert) => void;
}

const FinanceContext = createContext<FinanceContextType | undefined>(undefined);

function createTxId(): string {
  const datePart = new Date().toISOString().slice(2, 10).replace(/-/g, "");
  const randPart = Math.floor(100000 + Math.random() * 900000);
  return `TX${datePart}${randPart}`;
}

function createEntityId(prefix: string): string {
  const rand =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`;
}

function getDefaultDataAdminCollectionForApp(app: SubAppId): DataAdminCollectionKey {
  if (app === "SKYONE") return "skyone";
  if (app === "GOLD") return "gold";
  if (app === "INTERIOR") return "interior";
  return "budgets";
}

export function FinanceProvider({ children }: { children: ReactNode }) {
  const [isLoaded, setIsLoaded] = useState<boolean>(false);
  const [activeApp, setActiveApp] = useState<SubAppId>("LAUNCHER");
  const [activeTab, setActiveTabState] = useState<NavTab>("overview");
  const [skyoneTab, setSkyoneTabState] = useState<SkyOneRouteTab>("OVERVIEW");
  const [skyoneHighlightPeriod, setSkyoneHighlightPeriod] = useState<number | null>(null);
  const [goldTab, setGoldTabState] = useState<GoldRouteTab>("OVERVIEW");
  const [interiorTab, setInteriorTabState] = useState<InteriorRouteTab>("STUDIO");
  const [activePerspective, setActivePerspective] = useState<PerspectiveMode>("ALL");
  const [systemHubState, setSystemHubState] = useState<{
    isOpen: boolean;
    activeTab: SystemHubTabId;
    targetCollection?: DataAdminCollectionKey;
  }>({
    isOpen: false,
    activeTab: "settings",
    targetCollection: undefined,
  });

  // Supabase Cloud, Phê duyệt RBAC, Profile, Household & Outbox State
  const [authInitialized, setAuthInitialized] = useState<boolean>(!isSupabaseConfigured);
  const [accessProfileLoaded, setAccessProfileLoaded] = useState<boolean>(false);
  const [cloudUser, setCloudUser] = useState<CloudUser | null>(null);
  const [cloudProfile, setCloudProfile] = useState<CloudProfile | null>(null);
  const [household, setHousehold] = useState<HouseholdInfo | null>(null);
  const [accessRequests, setAccessRequests] = useState<AdminAccessRequestRow[]>([]);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);
  const [outboxEntries, setOutboxEntries] = useState<OutboxEntry[]>([]);
  const [pendingOutboxCount, setPendingOutboxCount] = useState<number>(0);
  const [lastConflictNotice, setLastConflictNotice] = useState<string | null>(null);
  const [cloudError, setCloudError] = useState<string | null>(null);
  const [isPasswordRecoveryMode, setIsPasswordRecoveryMode] = useState<boolean>(false);
  const [hasCompletedInitialCloudSync, setHasCompletedInitialCloudSync] = useState<boolean>(
    () => !isSupabaseConfigured
  );

  const failedOutboxCount = useMemo(
    () => outboxEntries.filter((e) => e.status === "FAILED").length,
    [outboxEntries]
  );

  const isCloudConnected = Boolean(
    isSupabaseConfigured &&
      cloudUser &&
      cloudProfile?.accessStatus === "APPROVED" &&
      household
  );

  const authGateStage = useMemo<AuthGateStage>(() => {
    if (!isLoaded || !authInitialized) return "LOADING";
    if (!cloudUser) return "UNAUTHENTICATED";
    if (!accessProfileLoaded || !cloudProfile) return "LOADING";
    if (cloudProfile.accessStatus === "REJECTED") return "REJECTED";
    if (cloudProfile.accessStatus === "SUSPENDED") return "SUSPENDED";
    if (cloudProfile.accessStatus !== "APPROVED") return "PENDING_APPROVAL";
    if (!household) return "NEEDS_HOUSEHOLD";
    return "READY";
  }, [isLoaded, authInitialized, cloudUser, accessProfileLoaded, cloudProfile, household]);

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
  const [skyoneLoan, setSkyoneLoan] = useState<MortgageContract>(() => createDefaultSkyOneLoan());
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
  const [goldSimulatorPresetTarget, setGoldSimulatorPresetTarget] = useState<{
    amountVnd: number;
    label: string;
  } | null>(null);
  const [skyoneAutoSyncedNotice, setSkyoneAutoSyncedNotice] = useState<string | null>(null);
  const [readNotifIds, setReadNotifIds] = useState<Set<string>>(new Set());
  const [repayingCreditAccountId, setRepayingCreditAccountId] = useState<string | null>(null);
  const [loginSessionId, setLoginSessionId] = useState<string>(() => getOrCreateLoginSessionId(null));
  const [currentDateKey, setCurrentDateKey] = useState<string>(() => getLocalDateKey());
  const [snoozedToastIds, setSnoozedToastIds] = useState<string[]>([]);
  const [isAppLocked, setIsAppLocked] = useState<boolean>(false);
  const [unlockedProtectedViews, setUnlockedProtectedViews] = useState<QuickAuthViewId[]>([]);
  const [browserNotifStatus, setBrowserNotifStatus] =
    useState<BrowserNotificationStatus>("default");
  const [browserNotifEnabled, setBrowserNotifEnabled] = useState<boolean>(false);

  const activeUserKey = cloudUser?.id ?? null;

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

  const householdRef = useRef<HouseholdInfo | null>(null);
  const ignoreRealtimeTableUntilRef = useRef<Map<string, number>>(new Map());
  const syncDebounceRef = useRef<number | null>(null);
  const pendingRealtimeTablesRef = useRef<Set<string>>(new Set());
  const localSaveTimerRef = useRef<number | null>(null);
  const interiorCloudDebounceRef = useRef<number | null>(null);
  const pendingInteriorCloudStateRef = useRef<InteriorStudioState | null>(null);
  const stateSnapshotRef = useRef<StoredAppStateV3>(createEmptyAppState());

  useEffect(() => {
    householdRef.current = household;
    configureSnagPhotoCloudHousehold(household?.id ?? null);
    configureGlbCloudHousehold(household?.id ?? null);
  }, [household]);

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

  // Bộ lọc
  const [selectedMonth, setSelectedMonth] = useState<string>(() => getCurrentMonthKey());
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [selectedType, setSelectedType] = useState<"ALL" | TransactionType>("ALL");
  const [selectedAccount, setSelectedAccount] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");

  const clearCloudError = useCallback(() => {
    setCloudError(null);
  }, []);

  const clearLocalFinanceMemory = useCallback(() => {
    const empty = createEmptyAppState();
    stateSnapshotRef.current = empty;
    interiorUndoStackRef.current = [];
    interiorRedoStackRef.current = [];
    setHasCompletedInitialCloudSync(!isSupabaseConfigured);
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
    setOutboxEntries([]);
    setPendingOutboxCount(0);
    setLastSyncedAt(null);
    setIsAppLocked(false);
    setUnlockedProtectedViews([]);
    setActiveApp("LAUNCHER");
    setActivePerspective("ALL");
    revokeProtectedAssetCache();
  }, []);

  const applyCloudDataToState = useCallback((cloudData: CloudFullData) => {
    const hasRemotePayload =
      cloudData.accounts.length > 0 ||
      cloudData.transactions.length > 0 ||
      cloudData.budgets.length > 0 ||
      cloudData.goals.length > 0 ||
      cloudData.debts.length > 0 ||
      cloudData.investments.length > 0 ||
      cloudData.recurringRules.length > 0 ||
      cloudData.savingsChallenges.length > 0 ||
      Boolean(cloudData.skyoneLoan) ||
      Boolean(cloudData.goldPortfolio) ||
      Boolean(cloudData.interiorStudio) ||
      Boolean(cloudData.sharedSettings);

    if (!hasRemotePayload) {
      return;
    }

    const prevSnap = stateSnapshotRef.current;
    const nextCategories =
      cloudData.categories.length > 0 ? cloudData.categories : prevSnap.categories;
    const nextSettings = cloudData.sharedSettings
      ? mergeSharedSettingsWithLocal(prevSnap.settings, cloudData.sharedSettings)
      : prevSnap.settings;
    const nextSkyone = cloudData.skyoneLoan ?? prevSnap.skyoneLoan;
    const nextGold = cloudData.goldPortfolio ?? prevSnap.goldPortfolio;
    const nextInterior = cloudData.interiorStudio ?? prevSnap.interiorStudio;
    const recalcAccounts = recalculateAccountBalances(
      cloudData.accounts,
      cloudData.transactions
    );

    stateSnapshotRef.current = {
      categories: nextCategories,
      accounts: recalcAccounts,
      transactions: cloudData.transactions,
      budgets: cloudData.budgets,
      goals: cloudData.goals,
      debts: cloudData.debts,
      investments: cloudData.investments,
      recurringRules: cloudData.recurringRules,
      savingsChallenges: cloudData.savingsChallenges,
      settings: nextSettings,
      skyoneLoan: nextSkyone,
      goldPortfolio: nextGold,
      interiorStudio: nextInterior,
    };

    setCategories(nextCategories);
    setBudgets(cloudData.budgets);
    setGoals(cloudData.goals);
    setDebts(cloudData.debts);
    setInvestments(cloudData.investments);
    setRecurringRules(cloudData.recurringRules);
    setSavingsChallenges(cloudData.savingsChallenges);
    setSkyoneLoan(nextSkyone);
    setGoldPortfolio(nextGold);
    setInteriorStudio(nextInterior);
    setSettings(nextSettings);
    setTransactions(cloudData.transactions);
    setAccounts(recalcAccounts);
  }, []);

  const syncOutboxState = useCallback((entries: OutboxEntry[]) => {
    setOutboxEntries(entries);
    setPendingOutboxCount(entries.length);
  }, []);

  const ALL_DATA_REALTIME_TABLES = useMemo(
    () => [
      "categories",
      "accounts",
      "transactions",
      "category_budgets",
      "savings_goals",
      "debts",
      "investments",
      "recurring_rules",
      "savings_challenges",
      "skyone_loans",
      "gold_portfolios",
      "interior_studios",
      "household_settings",
    ],
    []
  );

  const getTablesForCloudMutation = useCallback((mutation: CloudMutation): string[] => {
    switch (mutation.type) {
      case "UPSERT_CATEGORY":
      case "UPSERT_CATEGORIES_BATCH":
      case "DELETE_CATEGORY":
        return ["categories"];
      case "UPSERT_ACCOUNT":
      case "UPSERT_ACCOUNTS_BATCH":
      case "DELETE_ACCOUNT":
        return ["accounts"];
      case "UPSERT_TRANSACTION":
      case "UPSERT_TRANSACTIONS_BATCH":
      case "DELETE_TRANSACTION":
      case "DELETE_TRANSACTIONS_BATCH":
        return ["transactions"];
      case "UPSERT_BUDGET":
      case "UPSERT_BUDGETS_BATCH":
      case "DELETE_BUDGET":
        return ["category_budgets"];
      case "UPSERT_GOAL":
      case "DELETE_GOAL":
        return ["savings_goals"];
      case "UPSERT_DEBT":
      case "DELETE_DEBT":
        return ["debts"];
      case "UPSERT_INVESTMENT":
      case "DELETE_INVESTMENT":
        return ["investments"];
      case "UPSERT_RECURRING_RULE":
      case "UPSERT_RECURRING_RULES_BATCH":
      case "DELETE_RECURRING_RULE":
        return ["recurring_rules"];
      case "UPSERT_SAVINGS_CHALLENGE":
      case "UPSERT_SAVINGS_CHALLENGES_BATCH":
      case "DELETE_SAVINGS_CHALLENGE":
        return ["savings_challenges"];
      case "UPSERT_SKYONE_LOAN":
        return ["skyone_loans"];
      case "UPSERT_GOLD_PORTFOLIO":
        return ["gold_portfolios"];
      case "UPSERT_INTERIOR_STUDIO":
        return ["interior_studios"];
      case "UPSERT_SETTINGS":
        return ["household_settings"];
    }
  }, []);

  const suppressRealtimeTables = useCallback((tables: string[], durationMs = 2500) => {
    const until = Date.now() + durationMs;
    for (const tbl of tables) {
      const prev = ignoreRealtimeTableUntilRef.current.get(tbl) ?? 0;
      if (until > prev) {
        ignoreRealtimeTableUntilRef.current.set(tbl, until);
      }
    }
  }, []);

  const dismissConflictNotice = useCallback(() => {
    setLastConflictNotice(null);
  }, []);

  const applyMutationConflictResult = useCallback((result: MutationExecutionResult | void) => {
    if (!result || !result.conflictResolved) return;
    const parts: string[] = [];
    if (result.mergedSkyOneLoan) {
      stateSnapshotRef.current = {
        ...stateSnapshotRef.current,
        skyoneLoan: result.mergedSkyOneLoan,
      };
      setSkyoneLoan(result.mergedSkyOneLoan);
      parts.push("Khoản vay SKYONE");
    }
    if (result.mergedGoldPortfolio) {
      stateSnapshotRef.current = {
        ...stateSnapshotRef.current,
        goldPortfolio: result.mergedGoldPortfolio,
      };
      setGoldPortfolio(result.mergedGoldPortfolio);
      parts.push("Kho Vàng");
    }
    if (result.mergedInteriorStudio) {
      stateSnapshotRef.current = {
        ...stateSnapshotRef.current,
        interiorStudio: result.mergedInteriorStudio,
      };
      setInteriorStudio(result.mergedInteriorStudio);
      parts.push("Studio Nội thất 3D");
    }
    if (parts.length > 0) {
      setLastConflictNotice(
        `Đã tự động gộp an toàn dữ liệu đồng thời từ 2 thiết bị cho ${parts.join(", ")} (không mất bản ghi).`
      );
    }
  }, []);

  const applyCloudTablePatchToState = useCallback((patch: CloudTablePatch) => {
    const prevSnap = stateSnapshotRef.current;
    const nextSnap: StoredAppStateV3 = { ...prevSnap };

    if (patch.categories !== undefined) {
      const nextCats = patch.categories.length > 0 ? patch.categories : prevSnap.categories;
      nextSnap.categories = nextCats;
      setCategories(nextCats);
    }
    if (patch.budgets !== undefined) {
      nextSnap.budgets = patch.budgets;
      setBudgets(patch.budgets);
    }
    if (patch.goals !== undefined) {
      nextSnap.goals = patch.goals;
      setGoals(patch.goals);
    }
    if (patch.debts !== undefined) {
      nextSnap.debts = patch.debts;
      setDebts(patch.debts);
    }
    if (patch.investments !== undefined) {
      nextSnap.investments = patch.investments;
      setInvestments(patch.investments);
    }
    if (patch.recurringRules !== undefined) {
      nextSnap.recurringRules = patch.recurringRules;
      setRecurringRules(patch.recurringRules);
    }
    if (patch.savingsChallenges !== undefined) {
      nextSnap.savingsChallenges = patch.savingsChallenges;
      setSavingsChallenges(patch.savingsChallenges);
    }
    if (patch.skyoneLoan) {
      nextSnap.skyoneLoan = patch.skyoneLoan;
      setSkyoneLoan(patch.skyoneLoan);
    }
    if (patch.goldPortfolio) {
      nextSnap.goldPortfolio = patch.goldPortfolio;
      setGoldPortfolio(patch.goldPortfolio);
    }
    if (patch.interiorStudio) {
      nextSnap.interiorStudio = patch.interiorStudio;
      setInteriorStudio(patch.interiorStudio);
    }
    if (patch.sharedSettings) {
      const mergedSettings = mergeSharedSettingsWithLocal(prevSnap.settings, patch.sharedSettings);
      nextSnap.settings = mergedSettings;
      setSettings(mergedSettings);
    }
    if (patch.transactions !== undefined || patch.accounts !== undefined) {
      const nextAccounts =
        patch.accounts !== undefined ? patch.accounts : prevSnap.accounts;
      const nextTransactions =
        patch.transactions !== undefined ? patch.transactions : prevSnap.transactions;
      const recalcAccounts = recalculateAccountBalances(nextAccounts, nextTransactions);
      nextSnap.transactions = nextTransactions;
      nextSnap.accounts = recalcAccounts;
      if (patch.transactions !== undefined) setTransactions(nextTransactions);
      setAccounts(recalcAccounts);
    }
    stateSnapshotRef.current = nextSnap;
  }, []);

  const flushOutboxQueue = useCallback(
    async (targetHouseholdId: string): Promise<boolean> => {
      const queue = loadOutboxQueue();
      if (queue.length === 0) {
        syncOutboxState([]);
        return true;
      }

      if (typeof navigator !== "undefined" && !navigator.onLine) {
        syncOutboxState(queue);
        return false;
      }

      const report = await flushOutboxEntriesPure(queue, async (mutation) => {
        const res = await supabaseService.executeMutation(targetHouseholdId, mutation);
        applyMutationConflictResult(res);
      });

      saveOutboxQueue(report.remainingEntries);
      syncOutboxState(report.remainingEntries);

      if (report.lastError) {
        setCloudError(report.lastError);
      }

      return report.remainingEntries.length === 0;
    },
    [syncOutboxState, applyMutationConflictResult]
  );

  const queueCloudMutation = useCallback(
    (mutation: CloudMutation) => {
      const hh = householdRef.current;
      if (!isSupabaseConfigured || !hh) return;

      const isOffline = typeof navigator !== "undefined" && !navigator.onLine;
      if (isOffline) {
        const next = enqueueOutboxMutation(mutation);
        syncOutboxState(next);
        return;
      }

      suppressRealtimeTables(getTablesForCloudMutation(mutation), 2500);

      void supabaseService
        .executeMutation(hh.id, mutation)
        .then((res) => {
          applyMutationConflictResult(res);
          setLastSyncedAt(new Date());
        })
        .catch((err: unknown) => {
          let mutationToQueue: CloudMutation = mutation;
          if (err instanceof JsonbCasConflictError) {
            if (mutation.type === "UPSERT_SKYONE_LOAN") {
              const merged = err.mergedPayload as MortgageContract;
              stateSnapshotRef.current = { ...stateSnapshotRef.current, skyoneLoan: merged };
              setSkyoneLoan(merged);
              mutationToQueue = { type: "UPSERT_SKYONE_LOAN", payload: merged };
            } else if (mutation.type === "UPSERT_GOLD_PORTFOLIO") {
              const merged = err.mergedPayload as GoldPortfolioState;
              stateSnapshotRef.current = { ...stateSnapshotRef.current, goldPortfolio: merged };
              setGoldPortfolio(merged);
              mutationToQueue = { type: "UPSERT_GOLD_PORTFOLIO", payload: merged };
            } else if (mutation.type === "UPSERT_INTERIOR_STUDIO") {
              const merged = err.mergedPayload as InteriorStudioState;
              stateSnapshotRef.current = { ...stateSnapshotRef.current, interiorStudio: merged };
              setInteriorStudio(merged);
              mutationToQueue = { type: "UPSERT_INTERIOR_STUDIO", payload: merged };
            }
            setLastConflictNotice(err.message);
          }
          const next = enqueueOutboxMutation(mutationToQueue);
          syncOutboxState(next);
        });
    },
    [
      syncOutboxState,
      applyMutationConflictResult,
      getTablesForCloudMutation,
      suppressRealtimeTables,
    ]
  );

  const flushPendingInteriorCloudMutation = useCallback(() => {
    if (interiorCloudDebounceRef.current !== null && typeof window !== "undefined") {
      window.clearTimeout(interiorCloudDebounceRef.current);
      interiorCloudDebounceRef.current = null;
    }
    const pendingInterior = pendingInteriorCloudStateRef.current;
    if (pendingInterior) {
      pendingInteriorCloudStateRef.current = null;
      queueCloudMutation({ type: "UPSERT_INTERIOR_STUDIO", payload: pendingInterior });
    }
  }, [queueCloudMutation]);

  const queueAffectedAccountsMutation = useCallback(
    (
      prevAccounts: Account[],
      nextAccounts: Account[],
      touchedAccountIds?: Iterable<string | undefined>
    ) => {
      const prevById = new Map(prevAccounts.map((a) => [a.id, a]));
      const touchedSet = new Set<string>();
      if (touchedAccountIds) {
        for (const id of touchedAccountIds) {
          if (id) touchedSet.add(id);
        }
      }
      const changed = nextAccounts.filter((acc) => {
        const prev = prevById.get(acc.id);
        if (!prev) return true;
        if (prev.currentBalance !== acc.currentBalance) return true;
        return touchedSet.has(acc.id) && prev !== acc;
      });
      if (changed.length === 0) return;
      if (changed.length === 1) {
        queueCloudMutation({ type: "UPSERT_ACCOUNT", payload: changed[0] });
      } else {
        queueCloudMutation({ type: "UPSERT_ACCOUNTS_BATCH", payload: changed });
      }
    },
    [queueCloudMutation]
  );

  const retryOutboxEntry = useCallback(
    async (key: string) => {
      const current = loadOutboxQueue();
      const reset = resetOutboxEntryForRetry(current, key);
      saveOutboxQueue(reset);
      syncOutboxState(reset);
      const hh = householdRef.current;
      if (hh) {
        await flushOutboxQueue(hh.id);
      }
    },
    [syncOutboxState, flushOutboxQueue]
  );

  const retryAllFailedOutbox = useCallback(async () => {
    const current = loadOutboxQueue();
    const reset = resetAllFailedOutboxEntries(current);
    saveOutboxQueue(reset);
    syncOutboxState(reset);
    const hh = householdRef.current;
    if (hh) {
      await flushOutboxQueue(hh.id);
    }
  }, [syncOutboxState, flushOutboxQueue]);

  const discardOutboxEntry = useCallback(
    (key: string) => {
      const current = loadOutboxQueue();
      const next = removeOutboxEntryByKey(current, key);
      saveOutboxQueue(next);
      syncOutboxState(next);
    },
    [syncOutboxState]
  );

  // Hàm đồng bộ dữ liệu 2 chiều (Xả hàng đợi ngoại tuyến -> Kéo trạng thái Cloud)
  const syncWithCloud = useCallback(async () => {
    const hh = householdRef.current;
    if (!isSupabaseConfigured || !hh) {
      return;
    }

    setIsSyncing(true);
    setCloudError(null);
    try {
      await flushOutboxQueue(hh.id);
      const cloudData = await supabaseService.fetchAllData(hh.id);
      if (cloudData) {
        applyCloudDataToState(cloudData);
        setLastSyncedAt(new Date());
      }
      setHasCompletedInitialCloudSync(true);
    } catch (err) {
      console.warn("Cloud sync warning:", err);
      setCloudError(err instanceof Error ? err.message : "Lỗi đồng bộ với Supabase.");
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        setHasCompletedInitialCloudSync(true);
      }
    } finally {
      setIsSyncing(false);
    }
  }, [flushOutboxQueue, applyCloudDataToState]);

  const signInCloud = useCallback(async (email: string, password: string): Promise<boolean> => {
    setCloudError(null);
    const res = await supabaseService.signInWithPassword(email, password);
    if (res.error || !res.user) {
      setCloudError(res.error || "Đăng nhập thất bại.");
      return false;
    }
    const nextSess = rotateLoginSessionId(res.user.id);
    setLoginSessionId(nextSess);
    setSnoozedToastIds([]);
    setCloudUser(res.user);
    return true;
  }, []);

  const signUpCloud = useCallback(
    async (
      email: string,
      password: string,
      profileMeta?: { displayName?: string; memberSlot?: AuthMemberId }
    ): Promise<{ ok: boolean; needsEmailConfirm?: boolean; alreadyRegistered?: boolean }> => {
      setCloudError(null);
      const res = await supabaseService.signUpWithPassword(email, password, profileMeta);
      if (res.error) {
        setCloudError(res.error);
        return { ok: false };
      }
      if (res.alreadyRegistered) {
        return { ok: false, alreadyRegistered: true };
      }
      if (!res.needsEmailConfirm && res.user) {
        setCloudUser(res.user);
        const profile = await supabaseService.fetchMyProfile(res.user.id);
        if (profile) {
          setCloudProfile(profile);
        }
      }
      return { ok: true, needsEmailConfirm: res.needsEmailConfirm };
    },
    []
  );

  const resendSignupConfirmationCloud = useCallback(async (email: string): Promise<boolean> => {
    setCloudError(null);
    const res = await supabaseService.resendConfirmationEmail(email);
    if (!res.success) {
      setCloudError(res.error || "Không gửi lại được email xác nhận.");
      return false;
    }
    return true;
  }, []);

  const updateCloudProfile = useCallback(
    async (patch: { displayName?: string; memberSlot?: AuthMemberId }): Promise<boolean> => {
      if (!cloudUser) return false;
      setCloudError(null);
      const updated = await supabaseService.updateMyProfile(cloudUser.id, patch);
      if (!updated) {
        setCloudError("Không thể cập nhật hồ sơ cá nhân trên Cloud.");
        return false;
      }
      setCloudProfile(updated);
      return true;
    },
    [cloudUser]
  );

  const sendMagicLinkCloud = useCallback(async (email: string): Promise<boolean> => {
    setCloudError(null);
    const res = await supabaseService.sendMagicLink(email);
    if (!res.success) {
      setCloudError(res.error || "Không gửi được liên kết đăng nhập.");
      return false;
    }
    return true;
  }, []);

  const requestPasswordResetCloud = useCallback(async (email: string): Promise<boolean> => {
    setCloudError(null);
    const res = await supabaseService.requestPasswordReset(email);
    if (!res.success) {
      setCloudError(res.error || "Không gửi được email đặt lại mật khẩu.");
      return false;
    }
    return true;
  }, []);

  const completePasswordRecoveryCloud = useCallback(
    async (newPassword: string): Promise<boolean> => {
      setCloudError(null);
      const res = await supabaseService.updateUserPassword(newPassword);
      if (!res.success) {
        setCloudError(res.error || "Không thể cập nhật mật khẩu mới.");
        return false;
      }
      setIsPasswordRecoveryMode(false);
      if (typeof window !== "undefined") {
        try {
          const cleanUrl = window.location.pathname || "/";
          window.history.replaceState({}, document.title, cleanUrl);
        } catch {
          // ignore history replace errors
        }
      }
      return true;
    },
    []
  );

  const refreshAccessProfile = useCallback(async () => {
    if (!isSupabaseConfigured || !cloudUser) return;
    try {
      await fetchWithCloudAuth("/api/admin/claim-status", { method: "POST" }).catch(() => null);
      await supabaseService.claimInitialAdminIfEligible().catch(() => null);
      const profile = await supabaseService.fetchMyProfile(cloudUser.id);
      setCloudProfile(profile);
      setAccessProfileLoaded(true);
      if (profile?.accessStatus === "APPROVED") {
        const hh = await supabaseService.fetchMyHousehold(cloudUser.id);
        setHousehold(hh);
        setActiveStorageScope({ userId: cloudUser.id, householdId: hh?.id ?? null });
      } else {
        setHousehold(null);
        setActiveStorageScope(null);
      }
    } catch (err) {
      setCloudError(err instanceof Error ? err.message : "Không thể kiểm tra trạng thái phê duyệt.");
    }
  }, [cloudUser]);

  const refreshAccessRequests = useCallback(async () => {
    if (!isSupabaseConfigured || !cloudUser) return;
    const res = await supabaseService.adminListAccessRequests();
    if (res.error) {
      setCloudError(res.error);
      return;
    }
    setAccessRequests(res.rows);
  }, [cloudUser]);

  const approveUserAccess = useCallback(
    async (targetUserId: string): Promise<boolean> => {
      setCloudError(null);
      const res = await supabaseService.adminSetUserAccessStatus(targetUserId, "APPROVED");
      if (!res.success) {
        setCloudError(res.error || "Không thể phê duyệt tài khoản.");
        return false;
      }
      await refreshAccessRequests();
      if (cloudUser?.id === targetUserId) {
        await refreshAccessProfile();
      }
      return true;
    },
    [cloudUser?.id, refreshAccessProfile, refreshAccessRequests]
  );

  const rejectOrSuspendUserAccess = useCallback(
    async (
      targetUserId: string,
      status: Extract<AccessStatus, "REJECTED" | "SUSPENDED">
    ): Promise<boolean> => {
      setCloudError(null);
      const res = await supabaseService.adminSetUserAccessStatus(targetUserId, status);
      if (!res.success) {
        setCloudError(res.error || "Không thể cập nhật quyền truy cập.");
        return false;
      }
      await refreshAccessRequests();
      return true;
    },
    [refreshAccessRequests]
  );

  const bootstrapFamilyDataToCloud = useCallback(async (): Promise<boolean> => {
    const hh = householdRef.current;
    if (!isSupabaseConfigured || !hh || !cloudUser) {
      setCloudError("Cần đăng nhập và tham gia Tổ ấm trước khi nạp dữ liệu gia đình.");
      return false;
    }
    setIsSyncing(true);
    setCloudError(null);
    try {
      const response = await fetchWithCloudAuth("/api/admin/bootstrap-family-seed", {
        method: "GET",
      });
      if (!response.ok) {
        const errBody = await response.json().catch(() => ({}));
        throw new Error(
          errBody?.error || "Chỉ Quản trị viên đã được phê duyệt mới có quyền nạp dữ liệu chuẩn."
        );
      }
      const payload = (await response.json()) as {
        seed?: Partial<StoredAppStateV3> & { settings?: Partial<AppSettings> };
        data?: Partial<StoredAppStateV3> & { settings?: Partial<AppSettings> };
      };
      const seed = payload?.seed ?? payload?.data;
      if (!seed) {
        throw new Error("Không nhận được dữ liệu khởi tạo từ máy chủ.");
      }

      const currentSnapshot = stateSnapshotRef.current;
      const mergedCategories =
        seed.categories && seed.categories.length > 0
          ? seed.categories
          : currentSnapshot.categories;
      const seedAccounts = seed.accounts || [];
      const seedAccountIds = new Set(seedAccounts.map((a) => a.id));
      const mergedRawAccounts = [
        ...seedAccounts,
        ...currentSnapshot.accounts.filter((a) => !seedAccountIds.has(a.id)),
      ];
      const mergedTransactions =
        seed.transactions && seed.transactions.length > 0
          ? seed.transactions
          : currentSnapshot.transactions;
      const mergedBudgets =
        seed.budgets && seed.budgets.length > 0 ? seed.budgets : currentSnapshot.budgets;
      const mergedGoals =
        seed.goals && seed.goals.length > 0 ? seed.goals : currentSnapshot.goals;
      const mergedDebts =
        seed.debts && seed.debts.length > 0 ? seed.debts : currentSnapshot.debts;
      const mergedInvestments =
        seed.investments && seed.investments.length > 0
          ? seed.investments
          : currentSnapshot.investments;
      const mergedRecurringRules =
        seed.recurringRules && seed.recurringRules.length > 0
          ? seed.recurringRules
          : currentSnapshot.recurringRules;
      const mergedChallenges =
        seed.savingsChallenges && seed.savingsChallenges.length > 0
          ? seed.savingsChallenges
          : currentSnapshot.savingsChallenges || [];
      const mergedSettings: AppSettings = {
        ...DEFAULT_SETTINGS,
        ...currentSnapshot.settings,
        ...(seed.settings || {}),
      };
      const normalizedAccounts = recalculateAccountBalances(
        mergedRawAccounts,
        mergedTransactions
      );
      const nextState: StoredAppStateV3 = {
        categories: mergedCategories,
        accounts: normalizedAccounts,
        transactions: mergedTransactions,
        budgets: mergedBudgets,
        goals: mergedGoals,
        debts: mergedDebts,
        investments: mergedInvestments,
        recurringRules: mergedRecurringRules,
        savingsChallenges: mergedChallenges,
        settings: mergedSettings,
        skyoneLoan: seed.skyoneLoan || currentSnapshot.skyoneLoan,
        goldPortfolio: seed.goldPortfolio || currentSnapshot.goldPortfolio,
        interiorStudio: seed.interiorStudio || currentSnapshot.interiorStudio,
      };

      setActiveStorageScope({ userId: cloudUser.id, householdId: hh.id });
      stateSnapshotRef.current = nextState;
      interiorUndoStackRef.current = [];
      interiorRedoStackRef.current = [];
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
      setInteriorUndoStack([]);
      setInteriorRedoStack([]);
      saveStoredDataV3(nextState);

      suppressRealtimeTables(ALL_DATA_REALTIME_TABLES, 3000);
      await supabaseService.pushFullState(hh.id, nextState);
      clearOutboxQueue();
      setOutboxEntries([]);
      setPendingOutboxCount(0);
      setLastSyncedAt(new Date());
      return true;
    } catch (err) {
      setCloudError(err instanceof Error ? err.message : "Lỗi nạp dữ liệu gia đình từ máy chủ.");
      return false;
    } finally {
      setIsSyncing(false);
    }
  }, [cloudUser, ALL_DATA_REALTIME_TABLES, suppressRealtimeTables]);

  const restoreSkyOneFromServerSeed = useCallback(async (): Promise<{
    ok: boolean;
    error?: string;
  }> => {
    setIsSyncing(true);
    setCloudError(null);
    try {
      const response = await fetchWithCloudAuth("/api/admin/bootstrap-family-seed", {
        method: "GET",
      });
      if (!response.ok) {
        const errBody = await response.json().catch(() => ({}));
        const msg =
          errBody?.error ||
          "Chỉ Quản trị viên đã được phê duyệt mới có quyền khôi phục lịch sử SKYONE từ máy chủ.";
        setCloudError(msg);
        return { ok: false, error: msg };
      }
      const payload = (await response.json()) as {
        seed?: Partial<StoredAppStateV3>;
        data?: Partial<StoredAppStateV3>;
      };
      const seed = payload?.seed ?? payload?.data;
      if (!seed?.skyoneLoan) {
        const msg = "Không tìm thấy dữ liệu hợp đồng SKYONE trên máy chủ.";
        setCloudError(msg);
        return { ok: false, error: msg };
      }

      const nextContract: MortgageContract = {
        ...seed.skyoneLoan,
        updatedAt: new Date().toISOString(),
      };
      const nextState: StoredAppStateV3 = {
        ...stateSnapshotRef.current,
        skyoneLoan: nextContract,
      };
      stateSnapshotRef.current = nextState;
      setSkyoneLoan(nextContract);
      if (cloudUser?.id) {
        setActiveStorageScope({
          userId: cloudUser.id,
          householdId: householdRef.current?.id ?? null,
        });
      }
      saveStoredDataV3(nextState);

      const hh = householdRef.current;
      if (isSupabaseConfigured && hh) {
        suppressRealtimeTables(["skyone_loans"], 3000);
        queueCloudMutation({ type: "UPSERT_SKYONE_LOAN", payload: nextContract });
        await flushOutboxQueue(hh.id);
        setLastSyncedAt(new Date());
      }
      return { ok: true };
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Lỗi khôi phục lịch sử khoản vay từ máy chủ.";
      setCloudError(msg);
      return { ok: false, error: msg };
    } finally {
      setIsSyncing(false);
    }
  }, [cloudUser?.id, flushOutboxQueue, queueCloudMutation, suppressRealtimeTables]);

  const signOutCloud = useCallback(
    async (options?: { purgeLocalDeviceCache?: boolean }) => {
      const currentUserId = cloudUser?.id;
      const currentHouseholdId = householdRef.current?.id;
      flushPendingInteriorCloudMutation();
      if (currentHouseholdId) {
        await flushOutboxQueue(currentHouseholdId).catch(() => false);
      }
      if (options?.purgeLocalDeviceCache) {
        purgeUserScopedStorage(currentUserId);
        void clearAllSnagPhotos();
        void clearAllCustomGlbBuffers();
      }
      clearLoginSessionSnooze(currentUserId);
      setSnoozedToastIds([]);
      setActiveStorageScope(null);
      clearLocalFinanceMemory();
      setCloudUser(null);
      setCloudProfile(null);
      setHousehold(null);
      setAccessProfileLoaded(false);
      setAccessRequests([]);
      setCloudError(null);
      setIsPasswordRecoveryMode(false);
      await supabaseService.signOut();
    },
    [
      cloudUser?.id,
      clearLocalFinanceMemory,
      flushOutboxQueue,
      flushPendingInteriorCloudMutation,
    ]
  );

  const cancelPasswordRecoveryCloud = useCallback(async () => {
    setIsPasswordRecoveryMode(false);
    if (typeof window !== "undefined") {
      try {
        const cleanUrl = window.location.pathname || "/";
        window.history.replaceState({}, document.title, cleanUrl);
      } catch {
        // ignore history replace errors
      }
    }
    await signOutCloud({ purgeLocalDeviceCache: false });
  }, [signOutCloud]);

  const pushLocalStateToCloud = useCallback(async (): Promise<boolean> => {
    const hh = householdRef.current;
    if (!isSupabaseConfigured || !hh) return false;

    setIsSyncing(true);
    setCloudError(null);
    suppressRealtimeTables(ALL_DATA_REALTIME_TABLES, 3000);
    try {
      await supabaseService.pushFullState(hh.id, stateSnapshotRef.current);
      clearOutboxQueue();
      setOutboxEntries([]);
      setPendingOutboxCount(0);
      setLastSyncedAt(new Date());
      return true;
    } catch (err) {
      setCloudError(err instanceof Error ? err.message : "Không thể đẩy dữ liệu lên Cloud.");
      return false;
    } finally {
      setIsSyncing(false);
    }
  }, [ALL_DATA_REALTIME_TABLES, suppressRealtimeTables]);

  const createCloudHousehold = useCallback(
    async (name: string, memberSlot: AuthMemberId): Promise<boolean> => {
      if (!cloudUser) return false;
      setIsSyncing(true);
      setCloudError(null);
      try {
        const displayName =
          memberSlot === "HUSBAND"
            ? stateSnapshotRef.current.settings.husbandName
            : stateSnapshotRef.current.settings.wifeName;
        const created = await supabaseService.createHousehold(name, memberSlot, displayName);
        if (created.error || !created.household) {
          setCloudError(created.error || "Không tạo được Tổ ấm Cloud.");
          return false;
        }
        setActiveStorageScope({ userId: cloudUser.id, householdId: created.household.id });
        suppressRealtimeTables(ALL_DATA_REALTIME_TABLES, 3000);
        await supabaseService.pushFullState(created.household.id, stateSnapshotRef.current);
        clearOutboxQueue();
        setOutboxEntries([]);
        setPendingOutboxCount(0);

        const [refreshed, refreshedProfile] = await Promise.all([
          supabaseService.fetchMyHousehold(cloudUser.id),
          supabaseService.fetchMyProfile(cloudUser.id),
        ]);
        setHousehold(refreshed);
        setCloudProfile(refreshedProfile);
        setLastSyncedAt(new Date());
        return true;
      } catch (err) {
        setCloudError(err instanceof Error ? err.message : "Lỗi khi khởi tạo Tổ ấm Cloud.");
        return false;
      } finally {
        setIsSyncing(false);
      }
    },
    [cloudUser, ALL_DATA_REALTIME_TABLES, suppressRealtimeTables]
  );

  const joinCloudHousehold = useCallback(
    async (inviteCode: string, memberSlot: AuthMemberId): Promise<boolean> => {
      if (!cloudUser) return false;
      setIsSyncing(true);
      setCloudError(null);
      try {
        const displayName =
          memberSlot === "HUSBAND"
            ? stateSnapshotRef.current.settings.husbandName
            : stateSnapshotRef.current.settings.wifeName;
        const joined = await supabaseService.joinHouseholdByCode(
          inviteCode,
          memberSlot,
          displayName
        );
        if (joined.error || !joined.household) {
          setCloudError(joined.error || "Mã mời không hợp lệ.");
          return false;
        }
        setActiveStorageScope({ userId: cloudUser.id, householdId: joined.household.id });

        const [refreshed, refreshedProfile] = await Promise.all([
          supabaseService.fetchMyHousehold(cloudUser.id),
          supabaseService.fetchMyProfile(cloudUser.id),
        ]);
        setHousehold(refreshed);
        setCloudProfile(refreshedProfile);

        const remoteData = await supabaseService.fetchAllData(joined.household.id);
        if (remoteData) {
          const hasRemotePayload =
            remoteData.accounts.length > 0 ||
            remoteData.transactions.length > 0 ||
            remoteData.budgets.length > 0 ||
            remoteData.goals.length > 0 ||
            remoteData.debts.length > 0 ||
            remoteData.investments.length > 0 ||
            remoteData.recurringRules.length > 0 ||
            remoteData.savingsChallenges.length > 0 ||
            Boolean(remoteData.skyoneLoan) ||
            Boolean(remoteData.goldPortfolio) ||
            Boolean(remoteData.interiorStudio);

          if (hasRemotePayload) {
            const remoteAsStored: StoredAppStateV3 = {
              categories:
                remoteData.categories.length > 0
                  ? remoteData.categories
                  : stateSnapshotRef.current.categories,
              accounts:
                remoteData.accounts.length > 0
                  ? remoteData.accounts
                  : stateSnapshotRef.current.accounts,
              transactions: remoteData.transactions,
              budgets: remoteData.budgets,
              goals: remoteData.goals,
              debts: remoteData.debts,
              investments: remoteData.investments,
              recurringRules: remoteData.recurringRules,
              savingsChallenges: remoteData.savingsChallenges || [],
              settings: remoteData.sharedSettings
                ? mergeSharedSettingsWithLocal(
                    stateSnapshotRef.current.settings,
                    remoteData.sharedSettings
                  )
                : stateSnapshotRef.current.settings,
              skyoneLoan: remoteData.skyoneLoan || stateSnapshotRef.current.skyoneLoan,
              goldPortfolio: remoteData.goldPortfolio || stateSnapshotRef.current.goldPortfolio,
              interiorStudio: remoteData.interiorStudio || stateSnapshotRef.current.interiorStudio,
            };

            const merged = mergeFinanceData(remoteAsStored, stateSnapshotRef.current, {
              mode: "MERGE",
              keepLocalSecurity: true,
            });

            stateSnapshotRef.current = merged;
            setCategories(merged.categories);
            setAccounts(merged.accounts);
            setTransactions(merged.transactions);
            setBudgets(merged.budgets);
            setGoals(merged.goals);
            setDebts(merged.debts);
            setInvestments(merged.investments);
            setRecurringRules(merged.recurringRules);
            setSavingsChallenges(merged.savingsChallenges || []);
            setSettings(merged.settings);
            setSkyoneLoan(merged.skyoneLoan);
            setGoldPortfolio(merged.goldPortfolio);
            setInteriorStudio(merged.interiorStudio);
            saveStoredDataV3(merged);

            suppressRealtimeTables(ALL_DATA_REALTIME_TABLES, 3000);
            await supabaseService.pushFullState(joined.household.id, merged);
          } else {
            suppressRealtimeTables(ALL_DATA_REALTIME_TABLES, 3000);
            await supabaseService.pushFullState(joined.household.id, stateSnapshotRef.current);
          }
        }

        clearOutboxQueue();
        setOutboxEntries([]);
        setPendingOutboxCount(0);
        setLastSyncedAt(new Date());
        return true;
      } catch (err) {
        setCloudError(err instanceof Error ? err.message : "Lỗi ghép đôi Tổ ấm.");
        return false;
      } finally {
        setIsSyncing(false);
      }
    },
    [cloudUser, ALL_DATA_REALTIME_TABLES, suppressRealtimeTables]
  );

  const rotateHouseholdInviteCode = useCallback(async (): Promise<string | null> => {
    if (!household) return null;
    setCloudError(null);
    const res = await supabaseService.regenerateInviteCode(household.id);
    if (res.error || !res.inviteCode) {
      setCloudError(res.error || "Không thể đổi mã mời.");
      return null;
    }
    setHousehold((prev) => (prev ? { ...prev, inviteCode: res.inviteCode! } : null));
    return res.inviteCode;
  }, [household]);

  const leaveCloudHousehold = useCallback(async (): Promise<boolean> => {
    if (!household) return false;
    setCloudError(null);
    const res = await supabaseService.leaveHousehold(household.id);
    if (!res.success) {
      setCloudError(res.error || "Không thể rời Tổ ấm.");
      return false;
    }
    clearOutboxQueue();
    setOutboxEntries([]);
    setPendingOutboxCount(0);
    setHousehold(null);
    setCloudProfile((prev) =>
      prev ? { ...prev, householdId: null, role: null } : null
    );
    setLastSyncedAt(null);
    return true;
  }, [household]);

  // Khởi tạo tuyến URL & trạng thái tải giao diện ban đầu (KHÔNG đọc dữ liệu trước khi đăng nhập Cloud)
  useEffect(() => {
    const savedTabs = getSavedSubAppTabs();
    const initialRoute =
      typeof window !== "undefined"
        ? parseAppRoute(window.location.pathname, window.location.search)
        : null;

    if (initialRoute) {
      setActiveApp(initialRoute.app);
      setActiveTabState(
        initialRoute.app === "FINANCE"
          ? initialRoute.financeTab
          : savedTabs.FINANCE ?? initialRoute.financeTab
      );
      setSkyoneTabState(
        initialRoute.app === "SKYONE"
          ? initialRoute.skyoneTab
          : savedTabs.SKYONE ?? initialRoute.skyoneTab
      );
      setGoldTabState(
        initialRoute.app === "GOLD"
          ? initialRoute.goldTab
          : savedTabs.GOLD ?? initialRoute.goldTab
      );
      setInteriorTabState(
        initialRoute.app === "INTERIOR"
          ? initialRoute.interiorTab
          : savedTabs.INTERIOR ?? initialRoute.interiorTab
      );
      setSkyoneHighlightPeriod(initialRoute.highlightPeriod);
      if (initialRoute.goldTargetAmount && initialRoute.goldTargetAmount > 0) {
        setGoldSimulatorPresetTarget({
          amountVnd: initialRoute.goldTargetAmount,
          label: "Mục tiêu từ liên kết nhanh",
        });
      }
      saveActiveApp(initialRoute.app);
      if (initialRoute.systemHubTab) {
        setSystemHubState({
          isOpen: true,
          activeTab: initialRoute.systemHubTab,
          targetCollection:
            initialRoute.systemHubTab === "data_admin"
              ? getDefaultDataAdminCollectionForApp(initialRoute.app)
              : undefined,
        });
      }
    }

    setIsLoaded(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Khởi tạo phiên Supabase Auth & theo dõi trạng thái đăng nhập
  useEffect(() => {
    if (!isSupabaseConfigured) {
      setAuthInitialized(true);
      return;
    }

    if (typeof window !== "undefined") {
      const hasRecoveryHint =
        /(?:^|[&#?])type=recovery(?:&|$)/i.test(window.location.hash) ||
        new URLSearchParams(window.location.search).get("type") === "recovery";
      if (hasRecoveryHint) {
        setIsPasswordRecoveryMode(true);
      }
    }

    void supabaseService.getCurrentSessionUser().then((user) => {
      setCloudUser(user);
      setAuthInitialized(true);
    });

    const unsubscribeAuth = supabaseService.onAuthChange((user, event) => {
      if (event === "PASSWORD_RECOVERY") {
        setIsPasswordRecoveryMode(true);
      }
      setCloudUser(user);
      setAuthInitialized(true);
      if (!user) {
        setIsPasswordRecoveryMode(false);
        setActiveStorageScope(null);
        setCloudProfile(null);
        setHousehold(null);
        setAccessProfileLoaded(false);
        setAccessRequests([]);
        clearLocalFinanceMemory();
      }
    });

    return () => {
      unsubscribeAuth();
    };
  }, [clearLocalFinanceMemory]);

  // Nạp trạng thái phê duyệt Admin + Profile + Tổ ấm (fail-closed) khi có Cloud User
  useEffect(() => {
    if (!isSupabaseConfigured || !cloudUser) {
      setActiveStorageScope(null);
      setCloudProfile(null);
      setHousehold(null);
      setAccessProfileLoaded(false);
      return;
    }

    let cancelled = false;
    setAccessProfileLoaded(false);

    const bootstrapAccess = async () => {
      let profile = await supabaseService.fetchMyProfile(cloudUser.id);
      if (cancelled) return;

      // Chỉ gọi claim admin khởi tạo khi chưa có hồ sơ hoặc tài khoản chưa được phê duyệt/admin
      if (!profile || (profile.accessStatus !== "APPROVED" && !profile.isSystemAdmin)) {
        await fetchWithCloudAuth("/api/admin/claim-status", { method: "POST" }).catch(() => null);
        await supabaseService.claimInitialAdminIfEligible().catch(() => null);
        profile = await supabaseService.fetchMyProfile(cloudUser.id);
        if (cancelled) return;
      }

      setCloudProfile(profile);
      setAccessProfileLoaded(true);

      if (!profile || profile.accessStatus !== "APPROVED") {
        setHousehold(null);
        setActiveStorageScope(null);
        clearLocalFinanceMemory();
        return;
      }

      const hh = await supabaseService.fetchMyHousehold(cloudUser.id);
      if (cancelled) return;

      setHousehold(hh);
      const scope = { userId: cloudUser.id, householdId: hh?.id ?? null };
      setActiveStorageScope(scope);

      if (getRememberCloudEmailPreference() && cloudUser.email) {
        saveRememberedCloudEmail({
          email: cloudUser.email,
          displayName: profile.displayName || cloudUser.email,
          householdName: hh?.name,
        });
      }

      // Nạp bộ nhớ đệm phân vùng riêng của đúng { userId, householdId } này
      const scopedData = loadStoredDataV3();
      const recalcScopedAccounts = recalculateAccountBalances(
        scopedData.accounts,
        scopedData.transactions
      );
      const nextScopedSnap: StoredAppStateV3 = {
        ...scopedData,
        accounts: recalcScopedAccounts,
        recurringRules: scopedData.recurringRules || [],
        savingsChallenges: scopedData.savingsChallenges || [],
        goldPortfolio: scopedData.goldPortfolio || createDefaultGoldPortfolio(),
        interiorStudio: scopedData.interiorStudio || createDefaultInteriorStudio(),
      };
      stateSnapshotRef.current = nextScopedSnap;
      setCategories(nextScopedSnap.categories);
      setTransactions(nextScopedSnap.transactions);
      setBudgets(nextScopedSnap.budgets);
      setGoals(nextScopedSnap.goals);
      setDebts(nextScopedSnap.debts);
      setInvestments(nextScopedSnap.investments);
      setRecurringRules(nextScopedSnap.recurringRules);
      setSavingsChallenges(nextScopedSnap.savingsChallenges || []);
      setSettings(nextScopedSnap.settings);
      setSkyoneLoan(nextScopedSnap.skyoneLoan);
      setGoldPortfolio(nextScopedSnap.goldPortfolio);
      setInteriorStudio(nextScopedSnap.interiorStudio);
      setAccounts(recalcScopedAccounts);

      const currentKey = getCurrentMonthKey();
      const hasCurrentData =
        scopedData.transactions.some((tx) => tx.date.startsWith(currentKey)) ||
        scopedData.budgets.some((b) => b.month === currentKey);
      if (hasCurrentData) {
        setSelectedMonth(currentKey);
      } else if (scopedData.transactions.length > 0) {
        const sortedMonths = scopedData.transactions
          .map((tx) => tx.date.slice(0, 7))
          .filter((m) => /^\d{4}-\d{2}$/.test(m))
          .sort((a, b) => b.localeCompare(a));
        if (sortedMonths[0]) {
          setSelectedMonth(sortedMonths[0]);
        }
      }

      const currentRoute =
        typeof window !== "undefined"
          ? parseAppRoute(window.location.pathname, window.location.search)
          : null;
      const isDirectLoginRoute = Boolean(currentRoute?.isLoginRoute);
      const hasConfiguredCredential = hasAnyAuthCredential(scopedData.settings);
      const shouldLockOnStartup =
        scopedData.settings.requireAuthOnOpen !== undefined
          ? Boolean(scopedData.settings.requireAuthOnOpen) && hasConfiguredCredential
          : hasAnyAppPasscode(scopedData.settings);
      setIsAppLocked(shouldLockOnStartup || isDirectLoginRoute);

      const initialOutbox = loadOutboxQueue();
      setOutboxEntries(initialOutbox);
      setPendingOutboxCount(initialOutbox.length);
    };

    void bootstrapAccess();

    const handleProfileSnapshot = (latestProfile: CloudProfile | null) => {
      if (cancelled) return;
      setCloudProfile(latestProfile);
      if (!latestProfile || latestProfile.accessStatus !== "APPROVED") {
        setHousehold(null);
        setActiveStorageScope(null);
        clearLocalFinanceMemory();
      } else {
        void supabaseService.fetchMyHousehold(cloudUser.id).then((hh) => {
          if (cancelled) return;
          setHousehold(hh);
          setActiveStorageScope({ userId: cloudUser.id, householdId: hh?.id ?? null });
        });
      }
    };

    const unsubscribeProfile = supabaseService.subscribeMyProfileChanges(
      cloudUser.id,
      handleProfileSnapshot,
      {
        onReconnectRecover: () => {
          void supabaseService.fetchMyProfile(cloudUser.id).then(handleProfileSnapshot);
        },
      }
    );

    return () => {
      cancelled = true;
      unsubscribeProfile();
    };
  }, [cloudUser, clearLocalFinanceMemory]);

  // Đăng ký Supabase Realtime & tự động xả hàng đợi CHỈ KHI đã được phê duyệt & thuộc Tổ ấm
  useEffect(() => {
    if (
      !isSupabaseConfigured ||
      !cloudUser ||
      !household ||
      cloudProfile?.accessStatus !== "APPROVED"
    ) {
      setHasCompletedInitialCloudSync(!isSupabaseConfigured);
      return;
    }

    setHasCompletedInitialCloudSync(false);
    setActiveStorageScope({ userId: cloudUser.id, householdId: household.id });
    void syncWithCloud();

    const unsubscribeRealtime = supabaseService.subscribeHouseholdRealtime(
      household.id,
      (changedTable) => {
        if (changedTable === "household_members" || changedTable === "households") {
          void Promise.all([
            supabaseService.fetchMyHousehold(cloudUser.id),
            supabaseService.fetchMyProfile(cloudUser.id),
          ]).then(([hh, profile]) => {
            setHousehold(hh);
            if (profile) {
              setCloudProfile(profile);
              if (profile.accessStatus !== "APPROVED") {
                setActiveStorageScope(null);
                clearLocalFinanceMemory();
              }
            }
          });
          return;
        }

        const ignoreUntil = ignoreRealtimeTableUntilRef.current.get(changedTable) ?? 0;
        if (Date.now() < ignoreUntil) {
          return;
        }

        pendingRealtimeTablesRef.current.add(changedTable);
        if (syncDebounceRef.current) {
          window.clearTimeout(syncDebounceRef.current);
        }
        syncDebounceRef.current = window.setTimeout(() => {
          const tablesToPull = Array.from(pendingRealtimeTablesRef.current);
          pendingRealtimeTablesRef.current.clear();

          if (tablesToPull.length === 0) return;
          if (tablesToPull.length > 3) {
            void syncWithCloud();
            return;
          }

          void (async () => {
            try {
              const patches = await Promise.all(
                tablesToPull.map((tbl) =>
                  supabaseService.fetchSingleTablePatch(household.id, tbl)
                )
              );
              let appliedAny = false;
              for (const patch of patches) {
                if (patch) {
                  applyCloudTablePatchToState(patch);
                  appliedAny = true;
                }
              }
              if (appliedAny) {
                setLastSyncedAt(new Date());
              }
            } catch (err) {
              console.warn("Incremental Realtime pull failed, falling back to full sync:", err);
              void syncWithCloud();
            }
          })();
        }, 450);
      },
      {
        onReconnectRecover: () => {
          void syncWithCloud();
        },
      }
    );

    const handleOnline = () => {
      void syncWithCloud();
    };
    window.addEventListener("online", handleOnline);

    return () => {
      unsubscribeRealtime();
      window.removeEventListener("online", handleOnline);
      if (syncDebounceRef.current) {
        window.clearTimeout(syncDebounceRef.current);
      }
      pendingRealtimeTablesRef.current.clear();
    };
  }, [
    cloudUser,
    household?.id,
    cloudProfile?.accessStatus,
    syncWithCloud,
    applyCloudTablePatchToState,
    clearLocalFinanceMemory,
  ]);

  // Đồng bộ URL route, document.title và nút Back/Forward của trình duyệt (gồm cả tuyến /login)
  useEffect(() => {
    if (!isLoaded || typeof window === "undefined") return;

    const handlePopState = () => {
      const parsed = parseAppRoute(window.location.pathname, window.location.search);
      if (parsed.isLoginRoute) {
        setUnlockedProtectedViews([]);
        setIsAppLocked(true);
        return;
      }
      const latestSettings = stateSnapshotRef.current.settings;
      if (!hasAnyAuthCredential(latestSettings) || !latestSettings.requireAuthOnOpen) {
        setIsAppLocked(false);
      }
      setActiveApp(parsed.app);
      setActiveTabState(parsed.financeTab);
      setSkyoneTabState(parsed.skyoneTab);
      setGoldTabState(parsed.goldTab);
      setInteriorTabState(parsed.interiorTab);
      setSkyoneHighlightPeriod(parsed.highlightPeriod);
      if (parsed.goldTargetAmount && parsed.goldTargetAmount > 0) {
        setGoldSimulatorPresetTarget({
          amountVnd: parsed.goldTargetAmount,
          label: "Mục tiêu từ liên kết nhanh",
        });
      }
      if (parsed.interiorScenarioId) {
        setInteriorStudio((prev) =>
          prev.scenarios.some((sc) => sc.id === parsed.interiorScenarioId)
            ? { ...prev, activeScenarioId: parsed.interiorScenarioId! }
            : prev
        );
      }
      saveActiveApp(parsed.app);
      if (parsed.systemHubTab) {
        setSystemHubState({
          isOpen: true,
          activeTab: parsed.systemHubTab,
          targetCollection:
            parsed.systemHubTab === "data_admin"
              ? getDefaultDataAdminCollectionForApp(parsed.app)
              : undefined,
        });
      } else {
        setSystemHubState((prev) => (prev.isOpen ? { ...prev, isOpen: false } : prev));
      }
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [isLoaded]);

  useEffect(() => {
    if (!isLoaded || typeof document === "undefined") return;
    document.title = getAppDocumentTitle(activeApp, activeTab, skyoneTab, goldTab, interiorTab);
  }, [isLoaded, activeApp, activeTab, skyoneTab, goldTab, interiorTab]);

  const switchSubApp = useCallback(
    (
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
    ) => {
      const savedTabs = options?.restoreLastTab ? getSavedSubAppTabs() : {};
      const nextFinanceTab = options?.financeTab ?? savedTabs.FINANCE ?? activeTab;
      const nextSkyoneTab = options?.skyoneTab ?? savedTabs.SKYONE ?? skyoneTab;
      const nextGoldTab = options?.goldTab ?? savedTabs.GOLD ?? goldTab;
      const nextInteriorTab = options?.interiorTab ?? savedTabs.INTERIOR ?? interiorTab;
      const nextHighlight =
        options?.highlightPeriod !== undefined ? options.highlightPeriod : null;

      if (options?.goldTargetAmount && options.goldTargetAmount > 0) {
        setGoldSimulatorPresetTarget({
          amountVnd: options.goldTargetAmount,
          label: "Mục tiêu từ liên kết nhanh",
        });
      }

      if (options?.interiorScenarioId) {
        setInteriorStudio((prev) =>
          prev.scenarios.some((sc) => sc.id === options.interiorScenarioId)
            ? { ...prev, activeScenarioId: options.interiorScenarioId! }
            : prev
        );
      }

      setActiveApp(app);
      setSystemHubState((prev) => (prev.isOpen ? { ...prev, isOpen: false } : prev));

      if (options?.financeTab || (options?.restoreLastTab && app === "FINANCE" && savedTabs.FINANCE)) {
        const sanitizedFinance =
          nextFinanceTab === "data_admin" ||
          nextFinanceTab === "guide" ||
          nextFinanceTab === "settings"
            ? "overview"
            : nextFinanceTab;
        setActiveTabState(sanitizedFinance);
      }
      if (options?.skyoneTab || (options?.restoreLastTab && app === "SKYONE" && savedTabs.SKYONE)) {
        const sanitizedSkyone =
          nextSkyoneTab === "DATA_ADMIN" || nextSkyoneTab === "SETTINGS"
            ? "OVERVIEW"
            : nextSkyoneTab;
        setSkyoneTabState(sanitizedSkyone);
      }
      if (options?.goldTab || (options?.restoreLastTab && app === "GOLD" && savedTabs.GOLD)) {
        setGoldTabState(nextGoldTab);
      }
      if (options?.interiorTab || (options?.restoreLastTab && app === "INTERIOR" && savedTabs.INTERIOR)) {
        setInteriorTabState(nextInteriorTab);
      }

      const safeFinanceTabToSave =
        nextFinanceTab === "data_admin" ||
        nextFinanceTab === "guide" ||
        nextFinanceTab === "settings"
          ? "overview"
          : nextFinanceTab;
      const safeSkyoneTabToSave =
        nextSkyoneTab === "DATA_ADMIN" || nextSkyoneTab === "SETTINGS"
          ? "OVERVIEW"
          : nextSkyoneTab;

      if (app === "FINANCE") saveSubAppTab("FINANCE", safeFinanceTabToSave);
      if (app === "SKYONE") saveSubAppTab("SKYONE", safeSkyoneTabToSave);
      if (app === "GOLD") saveSubAppTab("GOLD", nextGoldTab);
      if (app === "INTERIOR") saveSubAppTab("INTERIOR", nextInteriorTab);

      setSkyoneHighlightPeriod(nextHighlight);
      saveActiveApp(app);

      if (typeof window !== "undefined") {
        const targetPath = buildAppPath(
          app,
          safeFinanceTabToSave,
          safeSkyoneTabToSave,
          nextHighlight,
          nextGoldTab,
          nextInteriorTab,
          {
            goldTargetAmount: options?.goldTargetAmount,
            interiorScenarioId: options?.interiorScenarioId,
          }
        );
        const currentFull = `${window.location.pathname}${window.location.search}`;
        if (currentFull !== targetPath) {
          window.history.pushState(null, "", targetPath);
        }
      }
    },
    [activeTab, skyoneTab, goldTab, interiorTab]
  );

  const openSystemHub = useCallback(
    (
      tab: SystemHubTabId = "settings",
      options?: { collection?: DataAdminCollectionKey }
    ) => {
      setSystemHubState({
        isOpen: true,
        activeTab: tab,
        targetCollection:
          options?.collection ??
          (tab === "data_admin" ? getDefaultDataAdminCollectionForApp(activeApp) : undefined),
      });
    },
    [activeApp]
  );

  const closeSystemHub = useCallback(() => {
    setSystemHubState((prev) => ({ ...prev, isOpen: false }));
  }, []);

  const setSystemHubTab = useCallback(
    (
      tab: SystemHubTabId,
      options?: { collection?: DataAdminCollectionKey }
    ) => {
      setSystemHubState((prev) => ({
        ...prev,
        activeTab: tab,
        targetCollection:
          options?.collection ??
          (tab === "data_admin" ? getDefaultDataAdminCollectionForApp(activeApp) : prev.targetCollection),
      }));
    },
    [activeApp]
  );

  const setActiveTab = useCallback(
    (tab: NavTab) => {
      if (tab === "settings" || tab === "data_admin" || tab === "guide") {
        openSystemHub(tab);
        return;
      }
      switchSubApp("FINANCE", { financeTab: tab, highlightPeriod: null });
    },
    [openSystemHub, switchSubApp]
  );

  const setSkyoneTab = useCallback(
    (tab: SkyOneRouteTab, highlightPeriod?: number | null) => {
      if (tab === "SETTINGS") {
        openSystemHub("settings");
        return;
      }
      if (tab === "DATA_ADMIN") {
        openSystemHub("data_admin", { collection: "skyone" });
        return;
      }
      switchSubApp("SKYONE", {
        skyoneTab: tab,
        highlightPeriod: highlightPeriod ?? null,
      });
    },
    [openSystemHub, switchSubApp]
  );

  const setGoldTab = useCallback(
    (tab: GoldRouteTab) => {
      switchSubApp("GOLD", { goldTab: tab });
    },
    [switchSubApp]
  );

  const setInteriorTab = useCallback(
    (tab: InteriorRouteTab) => {
      switchSubApp("INTERIOR", { interiorTab: tab });
    },
    [switchSubApp]
  );

  const openAppLauncher = useCallback(() => {
    switchSubApp("LAUNCHER");
  }, [switchSubApp]);

  const clearSkyoneHighlightPeriod = useCallback(() => {
    setSkyoneHighlightPeriod(null);
  }, []);

  const dismissSkyoneAutoSyncedNotice = useCallback(() => {
    setSkyoneAutoSyncedNotice(null);
  }, []);

  // Tự động lưu vào LocalStorage phân vùng (debounce 350ms + flush khi đóng/ẩn tab)
  useEffect(() => {
    if (!isLoaded || authGateStage !== "READY") return;
    if (localSaveTimerRef.current !== null) {
      window.clearTimeout(localSaveTimerRef.current);
    }
    localSaveTimerRef.current = window.setTimeout(() => {
      localSaveTimerRef.current = null;
      const ok = saveStoredDataV3({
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
      if (!ok) {
        setCloudError(
          "Bộ nhớ trình duyệt (localStorage) sắp đầy — không thể lưu đệm cục bộ mới nhất. Hãy xuất sao lưu hoặc dọn bớt dữ liệu cũ."
        );
      }
    }, 350);

    return () => {
      if (localSaveTimerRef.current !== null) {
        window.clearTimeout(localSaveTimerRef.current);
        localSaveTimerRef.current = null;
      }
    };
  }, [
    authGateStage,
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
    isLoaded,
  ]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const flushOnLeave = () => {
      if (isLoaded && authGateStage === "READY" && localSaveTimerRef.current !== null) {
        window.clearTimeout(localSaveTimerRef.current);
        localSaveTimerRef.current = null;
        saveStoredDataV3(stateSnapshotRef.current);
      }
      flushPendingInteriorCloudMutation();
    };
    const handleVisibility = () => {
      if (document.visibilityState === "hidden") {
        flushOnLeave();
      }
    };
    window.addEventListener("pagehide", flushOnLeave);
    window.addEventListener("beforeunload", flushOnLeave);
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      window.removeEventListener("pagehide", flushOnLeave);
      window.removeEventListener("beforeunload", flushOnLeave);
      document.removeEventListener("visibilitychange", handleVisibility);
      flushOnLeave();
    };
  }, [isLoaded, authGateStage, flushPendingInteriorCloudMutation]);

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

  // Light / Dark Mode synchronization (mặc định Light Mode)
  const themeMode: ThemeMode = settings.themeMode === "dark" ? "dark" : "light";

  const syncThemeDocumentState = useCallback(
    (mode: ThemeMode, locked: boolean) => {
      if (typeof document === "undefined") return;
      const isDark = mode === "dark";
      document.documentElement.classList.toggle("dark", isDark);
      let metaTheme = document.querySelector('meta[name="theme-color"]');
      if (!metaTheme) {
        metaTheme = document.createElement("meta");
        metaTheme.setAttribute("name", "theme-color");
        document.head.appendChild(metaTheme);
      }
      metaTheme.setAttribute("content", isDark || locked ? "#0f172a" : "#ffffff");
    },
    []
  );

  useEffect(() => {
    syncThemeDocumentState(themeMode, isAppLocked);
  }, [themeMode, isAppLocked, syncThemeDocumentState]);

  const setThemeMode = useCallback(
    (mode: ThemeMode, event?: ThemeTransitionTriggerEvent) => {
      if (mode === themeMode) return;
      runThemeCircularReveal({
        event,
        commitTheme: () => {
          syncThemeDocumentState(mode, isAppLocked);
          flushSync(() => {
            setSettings((prev) => ({ ...prev, themeMode: mode }));
          });
        },
      });
    },
    [themeMode, isAppLocked, syncThemeDocumentState]
  );

  const toggleThemeMode = useCallback(
    (event?: ThemeTransitionTriggerEvent) => {
      const nextMode: ThemeMode = themeMode === "dark" ? "light" : "dark";
      runThemeCircularReveal({
        event,
        commitTheme: () => {
          syncThemeDocumentState(nextMode, isAppLocked);
          flushSync(() => {
            setSettings((prev) => ({ ...prev, themeMode: nextMode }));
          });
        },
      });
    },
    [themeMode, isAppLocked, syncThemeDocumentState]
  );

  // Privacy, /login Route & Multi-Member Security Lock
  const isPrivacyMode = Boolean(settings.privacyMode);
  const hasPasscodeProtection = useMemo(() => hasAnyAppPasscode(settings), [settings]);
  const hasAuthCredential = useMemo(() => hasAnyAuthCredential(settings), [settings]);

  const isViewProtectedByQuickAuth = useCallback(
    (view: QuickAuthViewId) => isQuickAuthViewProtected(settings, view),
    [settings]
  );

  const isViewUnlockedInSession = useCallback(
    (view: QuickAuthViewId) => unlockedProtectedViews.includes(view),
    [unlockedProtectedViews]
  );

  const unlockProtectedView = useCallback((view: QuickAuthViewId) => {
    setUnlockedProtectedViews((prev) => (prev.includes(view) ? prev : [...prev, view]));
  }, []);

  const toggleQuickAuthView = useCallback((view: QuickAuthViewId, enabled: boolean) => {
    setSettings((prev) => {
      const currentViews = prev.quickAuth?.protectedViews || [];
      const nextViews = enabled
        ? Array.from(new Set([...currentViews, view]))
        : currentViews.filter((v) => v !== view);
      return {
        ...prev,
        quickAuth: {
          enabled: nextViews.length > 0,
          protectedViews: nextViews,
        },
      };
    });
    if (!enabled) {
      setUnlockedProtectedViews((prev) => prev.filter((v) => v !== view));
    }
  }, []);

  const togglePrivacyMode = useCallback(() => {
    setSettings((prev) => ({ ...prev, privacyMode: !prev.privacyMode }));
  }, []);

  const verifyMemberPasscode = useCallback(
    async (member: AuthMemberId, code: string): Promise<boolean> => {
      const cleaned = code.trim();
      const memberCfg = getMemberAuthConfig(settings, member);
      const otherMember: AuthMemberId = member === "HUSBAND" ? "WIFE" : "HUSBAND";
      const otherCfg = getMemberAuthConfig(settings, otherMember);

      let isValid = false;
      if (memberCfg.passcodeHash && memberCfg.passcodeSalt) {
        isValid = await verifyPasscode(cleaned, memberCfg.passcodeHash, memberCfg.passcodeSalt);
        if (isValid && isLegacyPasscodeHash(memberCfg.passcodeHash)) {
          const upgraded = await hashPasscode(cleaned);
          setSettings((prev) => ({
            ...prev,
            [member === "HUSBAND" ? "husbandAuth" : "wifeAuth"]: {
              ...getMemberAuthConfig(prev, member),
              passcodeHash: upgraded.hash,
              passcodeSalt: upgraded.salt,
              updatedAt: new Date().toISOString(),
            },
          }));
        }
      } else if (otherCfg.passcodeHash && otherCfg.passcodeSalt) {
        // Cho phép dùng mã gia đình của thành viên còn lại nếu thành viên này chưa đặt mã riêng
        isValid = await verifyPasscode(cleaned, otherCfg.passcodeHash, otherCfg.passcodeSalt);
        if (isValid && isLegacyPasscodeHash(otherCfg.passcodeHash)) {
          const upgraded = await hashPasscode(cleaned);
          setSettings((prev) => ({
            ...prev,
            [otherMember === "HUSBAND" ? "husbandAuth" : "wifeAuth"]: {
              ...getMemberAuthConfig(prev, otherMember),
              passcodeHash: upgraded.hash,
              passcodeSalt: upgraded.salt,
              updatedAt: new Date().toISOString(),
            },
          }));
        }
      } else if (settings.pinCode && cleaned === settings.pinCode) {
        isValid = true;
        // Tự động nâng cấp PIN thuần văn bản cũ sang băm PBKDF2-HMAC-SHA256 + salt
        const upgraded = await hashPasscode(cleaned);
        setSettings((prev) => ({
          ...prev,
          pinCode: "",
          authActiveProfile: member,
          [member === "HUSBAND" ? "husbandAuth" : "wifeAuth"]: {
            ...getMemberAuthConfig(prev, member),
            passcodeHash: upgraded.hash,
            passcodeSalt: upgraded.salt,
            updatedAt: new Date().toISOString(),
          },
        }));
      }

      return isValid;
    },
    [settings]
  );

  const unlockWithPasscode = useCallback(
    async (member: AuthMemberId, code: string): Promise<boolean> => {
      const isValid = await verifyMemberPasscode(member, code);
      if (isValid) {
        const nextSess = rotateLoginSessionId(activeUserKey);
        setLoginSessionId(nextSess);
        setSnoozedToastIds([]);
        setIsAppLocked(false);
        setActiveApp("LAUNCHER");
        saveActiveApp("LAUNCHER");
        setSettings((prev) => ({ ...prev, authActiveProfile: member }));
        if (typeof window !== "undefined") {
          window.history.replaceState(null, "", "/launcher");
        }
        return true;
      }
      return false;
    },
    [verifyMemberPasscode, activeUserKey]
  );

  const unlockWithBiometricSuccess = useCallback(
    (member: AuthMemberId, switchPerspective = false) => {
      const nextSess = rotateLoginSessionId(activeUserKey);
      setLoginSessionId(nextSess);
      setSnoozedToastIds([]);
      setIsAppLocked(false);
      setActiveApp("LAUNCHER");
      saveActiveApp("LAUNCHER");
      setSettings((prev) => ({ ...prev, authActiveProfile: member }));
      if (switchPerspective) {
        setActivePerspective(member);
      }
      if (typeof window !== "undefined") {
        window.history.replaceState(null, "", "/launcher");
      }
    },
    [activeUserKey]
  );

  const setMemberPasscode = useCallback(
    async (member: AuthMemberId, newCode: string, options?: { enableEntryLock?: boolean }) => {
      const { hash, salt } = await hashPasscode(newCode);
      setSettings((prev) => {
        const hasQuickAuthViews = Boolean(
          prev.quickAuth?.enabled && (prev.quickAuth?.protectedViews?.length ?? 0) > 0
        );
        const nextRequireOnOpen =
          options?.enableEntryLock !== undefined
            ? options.enableEntryLock
            : prev.requireAuthOnOpen !== undefined
            ? prev.requireAuthOnOpen
            : !hasQuickAuthViews;
        return {
          ...prev,
          pinCode: "",
          requireAuthOnOpen: nextRequireOnOpen,
          authActiveProfile: member,
          [member === "HUSBAND" ? "husbandAuth" : "wifeAuth"]: {
            ...getMemberAuthConfig(prev, member),
            passcodeHash: hash,
            passcodeSalt: salt,
            updatedAt: new Date().toISOString(),
          },
        };
      });
    },
    []
  );

  const clearMemberPasscode = useCallback((member: AuthMemberId) => {
    setSettings((prev) => {
      const targetKey = member === "HUSBAND" ? "husbandAuth" : "wifeAuth";
      const currentTarget = getMemberAuthConfig(prev, member);
      const updatedTarget: MemberAuthConfig = {
        ...currentTarget,
        passcodeHash: undefined,
        passcodeSalt: undefined,
        updatedAt: new Date().toISOString(),
      };
      const nextSettings: AppSettings = {
        ...prev,
        pinCode: "",
        [targetKey]: updatedTarget,
      };
      if (!hasAnyAuthCredential(nextSettings)) {
        nextSettings.requireAuthOnOpen = false;
      }
      return nextSettings;
    });
  }, []);

  const updateMemberAuthConfig = useCallback(
    (member: AuthMemberId, patch: Partial<MemberAuthConfig>) => {
      setSettings((prev) => {
        const key = member === "HUSBAND" ? "husbandAuth" : "wifeAuth";
        const current = getMemberAuthConfig(prev, member);
        return {
          ...prev,
          [key]: {
            ...current,
            ...patch,
            updatedAt: new Date().toISOString(),
          },
        };
      });
    },
    []
  );

  const lockApp = useCallback(() => {
    setUnlockedProtectedViews([]);
    setIsAppLocked(true);
    if (typeof window !== "undefined" && window.location.pathname !== "/login") {
      window.history.pushState(null, "", "/login");
    }
  }, []);

  const bypassLockForFirstSetup = useCallback(
    (member: AuthMemberId) => {
      if (hasAnyAuthCredential(settings)) {
        return;
      }
      setIsAppLocked(false);
      setActiveApp("LAUNCHER");
      saveActiveApp("LAUNCHER");
      setSettings((prev) => ({ ...prev, authActiveProfile: member }));
      if (typeof window !== "undefined") {
        window.history.replaceState(null, "", "/launcher");
      }
    },
    [settings]
  );

  // Tự động khóa theo thời gian không thao tác (autoLockMinutes) & khi ẩn ứng dụng (lockOnBackground)
  useEffect(() => {
    const hasQuickAuthActive = Boolean(
      settings.quickAuth?.enabled && (settings.quickAuth?.protectedViews?.length ?? 0) > 0
    );
    if (
      !isLoaded ||
      isAppLocked ||
      !hasAuthCredential ||
      (!settings.requireAuthOnOpen && !hasQuickAuthActive)
    ) {
      return;
    }

    const triggerLock = () => {
      setUnlockedProtectedViews([]);
      if (settings.requireAuthOnOpen) {
        lockApp();
      }
    };

    const timeoutMinutes = settings.autoLockMinutes ?? 0;
    let inactivityTimer: number | undefined;

    const resetTimer = () => {
      if (inactivityTimer) window.clearTimeout(inactivityTimer);
      if (timeoutMinutes > 0) {
        inactivityTimer = window.setTimeout(() => {
          triggerLock();
        }, timeoutMinutes * 60 * 1000);
      }
    };

    const events: (keyof WindowEventMap)[] = ["pointerdown", "keydown", "touchstart"];
    if (timeoutMinutes > 0) {
      resetTimer();
      events.forEach((ev) => window.addEventListener(ev, resetTimer, { passive: true }));
    }

    const handleVisibility = () => {
      if (document.visibilityState === "hidden" && settings.lockOnBackground) {
        triggerLock();
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      if (inactivityTimer) window.clearTimeout(inactivityTimer);
      events.forEach((ev) => window.removeEventListener(ev, resetTimer));
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [
    isLoaded,
    isAppLocked,
    hasAuthCredential,
    settings.requireAuthOnOpen,
    settings.quickAuth,
    settings.autoLockMinutes,
    settings.lockOnBackground,
    lockApp,
  ]);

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
    [queueCloudMutation]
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
    [queueCloudMutation]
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
    [queueCloudMutation]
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
    [queueCloudMutation]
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
  }, [queueCloudMutation]);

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
        createdAt: now,
        updatedAt: now,
      };

      const prevAccounts = stateSnapshotRef.current.accounts;
      const nextTransactions = [newTx, ...stateSnapshotRef.current.transactions];
      const recalcAccounts = recalculateAccountBalances(
        prevAccounts,
        nextTransactions
      );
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
    [queueCloudMutation, queueAffectedAccountsMutation]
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
        createdAt: now,
        updatedAt: now,
      }));

      const prevAccounts = stateSnapshotRef.current.accounts;
      const nextTransactions = [...created, ...stateSnapshotRef.current.transactions];
      const recalcAccounts = recalculateAccountBalances(
        prevAccounts,
        nextTransactions
      );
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
    [queueCloudMutation, queueAffectedAccountsMutation]
  );

  const updateTransaction = useCallback(
    (id: string, input: Partial<TransactionInput>) => {
      let oldTx: Transaction | undefined;
      let updatedTx: Transaction | undefined;
      const nextTransactions = stateSnapshotRef.current.transactions.map((tx) => {
        if (tx.id !== id) return tx;
        oldTx = tx;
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
          updatedAt: new Date().toISOString(),
        };
        return updatedTx;
      });
      if (!updatedTx) return;

      const prevAccounts = stateSnapshotRef.current.accounts;
      const recalcAccounts = recalculateAccountBalances(
        prevAccounts,
        nextTransactions
      );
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
    [queueCloudMutation, queueAffectedAccountsMutation]
  );

  const deleteTransaction = useCallback(
    (id: string) => {
      const targetTx = stateSnapshotRef.current.transactions.find((tx) => tx.id === id);
      const prevAccounts = stateSnapshotRef.current.accounts;
      const nextTransactions = stateSnapshotRef.current.transactions.filter((tx) => tx.id !== id);
      const recalcAccounts = recalculateAccountBalances(
        prevAccounts,
        nextTransactions
      );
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
    [queueCloudMutation, queueAffectedAccountsMutation]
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
      const recalcAccounts = recalculateAccountBalances(
        prevAccounts,
        nextTransactions
      );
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
    [queueCloudMutation, queueAffectedAccountsMutation]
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
    [queueCloudMutation]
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
    [queueCloudMutation]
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
    [queueCloudMutation]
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
    [queueCloudMutation]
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
    [selectedMonth, queueCloudMutation]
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
    [selectedMonth, queueCloudMutation]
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
    [queueCloudMutation]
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
    [queueCloudMutation]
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
    [queueCloudMutation]
  );

  const deleteGoal = useCallback(
    (id: string) => {
      const nextGoals = stateSnapshotRef.current.goals.filter((g) => g.id !== id);
      stateSnapshotRef.current = { ...stateSnapshotRef.current, goals: nextGoals };
      setGoals(nextGoals);
      queueCloudMutation({ type: "DELETE_GOAL", id });
    },
    [queueCloudMutation]
  );

  // Event-sourced goal deposit: deducts from sourceAccountId via TRANSFER transaction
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
    [addTransaction, queueCloudMutation]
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
    [queueCloudMutation]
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
    [queueCloudMutation]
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
    [queueCloudMutation]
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
    [queueCloudMutation]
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
    [queueCloudMutation]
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
    [queueCloudMutation]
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
    [addTransaction, queueCloudMutation]
  );

  const deleteDebt = useCallback(
    (id: string) => {
      const nextDebts = stateSnapshotRef.current.debts.filter((d) => d.id !== id);
      stateSnapshotRef.current = { ...stateSnapshotRef.current, debts: nextDebts };
      setDebts(nextDebts);
      queueCloudMutation({ type: "DELETE_DEBT", id });
    },
    [queueCloudMutation]
  );

  const addInvestment = useCallback(
    (inv: Omit<InvestmentItem, "id">) => {
      const newInv: InvestmentItem = { ...inv, id: createEntityId("inv") };
      const nextInvestments = [...stateSnapshotRef.current.investments, newInv];
      stateSnapshotRef.current = { ...stateSnapshotRef.current, investments: nextInvestments };
      setInvestments(nextInvestments);
      queueCloudMutation({ type: "UPSERT_INVESTMENT", payload: newInv });
    },
    [queueCloudMutation]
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
    [queueCloudMutation]
  );

  const deleteInvestment = useCallback(
    (id: string) => {
      const nextInvestments = stateSnapshotRef.current.investments.filter((i) => i.id !== id);
      stateSnapshotRef.current = { ...stateSnapshotRef.current, investments: nextInvestments };
      setInvestments(nextInvestments);
      queueCloudMutation({ type: "DELETE_INVESTMENT", id });
    },
    [queueCloudMutation]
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
    [queueCloudMutation]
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
    [queueCloudMutation]
  );

  const deleteRecurringRule = useCallback(
    (id: string) => {
      const nextRules = stateSnapshotRef.current.recurringRules.filter((r) => r.id !== id);
      stateSnapshotRef.current = { ...stateSnapshotRef.current, recurringRules: nextRules };
      setRecurringRules(nextRules);
      queueCloudMutation({ type: "DELETE_RECURRING_RULE", id });
    },
    [queueCloudMutation]
  );

  const applyRecurringRule = useCallback(
    (id: string, targetMonth?: string): Transaction | null => {
      const rule = stateSnapshotRef.current.recurringRules.find((r) => r.id === id);
      if (!rule) return null;

      const month =
        targetMonth ||
        (selectedMonth !== "ALL" ? selectedMonth : getCurrentMonthKey());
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
    [selectedMonth, addTransaction, queueCloudMutation]
  );

  const applyAllPendingRecurringRules = useCallback(
    (targetMonth?: string): number => {
      const month =
        targetMonth ||
        (selectedMonth !== "ALL" ? selectedMonth : getCurrentMonthKey());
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
    [selectedMonth, addTransactionsBatch, queueCloudMutation]
  );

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
    [selectedMonth, applyRecurringRule, scheduleUndoAutoDismiss]
  );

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
    [queueCloudMutation]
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
    [queueCloudMutation]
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

      // Sync linked HOME MONI transactions if any paid record changed principal/interest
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
    [updateTransaction, queueCloudMutation]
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
      // Tái lập lịch với Ngày trả thực tế để đảm bảo tiền lãi Actual/365 khớp tuyệt đối 100%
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

      // Làm sạch override paidAt/interest thừa trên các kỳ vừa chốt (vì đã lưu cứng vào paidRecords)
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
    [addTransactionsBatch, queueCloudMutation]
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
    [deleteTransaction, queueCloudMutation]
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
    [addTransaction, queueCloudMutation]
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
    [deleteTransaction, queueCloudMutation]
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
    [queueCloudMutation]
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
    [queueCloudMutation]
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
    [queueCloudMutation]
  );

  const resetSkyOneLoan = useCallback(() => {
    const next = createDefaultSkyOneLoan();
    stateSnapshotRef.current = { ...stateSnapshotRef.current, skyoneLoan: next };
    setSkyoneLoan(next);
    queueCloudMutation({ type: "UPSERT_SKYONE_LOAN", payload: next });
  }, [queueCloudMutation]);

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
    [queueCloudMutation]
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
  }, [
    transactions,
    recurringRules,
    categories,
    settings.dismissedRecurringSuggestionKeys,
  ]);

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
        lastAppliedMonth: suggestion.alreadyLoggedCurrentMonth
          ? currentMonth
          : undefined,
        note: `Tạo từ lịch sử (${suggestion.confidenceLabel})`,
      };
      const nextRules = [...stateSnapshotRef.current.recurringRules, newRule];
      stateSnapshotRef.current = { ...stateSnapshotRef.current, recurringRules: nextRules };
      setRecurringRules(nextRules);
      queueCloudMutation({ type: "UPSERT_RECURRING_RULE", payload: newRule });
      return newRule;
    },
    [queueCloudMutation]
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

  // =========================================================================
  // KHO TÍCH SẢN VÀNG (GOLD SUB-APP) ACTIONS
  // =========================================================================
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
    [queueCloudMutation]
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

      // Group allocations by GoldCategory so each GoldSaleEvent retains exact category & Bid unit price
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
        let nextBid =
          patch.buyPricePerChi !== undefined && Number.isFinite(patch.buyPricePerChi) && patch.buyPricePerChi > 0
            ? patch.buyPricePerChi
            : current.buyPricePerChi;
        let nextAsk =
          patch.sellPricePerChi !== undefined && Number.isFinite(patch.sellPricePerChi) && patch.sellPricePerChi > 0
            ? patch.sellPricePerChi
            : current.sellPricePerChi;

        // Chặn tuyệt đối trạng thái nghịch lý Bid > Ask khi nhập mới
        if (nextBid > nextAsk) {
          if (patch.buyPricePerChi !== undefined && patch.sellPricePerChi === undefined) {
            nextAsk = nextBid;
          } else if (patch.sellPricePerChi !== undefined && patch.buyPricePerChi === undefined) {
            nextAsk = nextBid;
          } else {
            nextAsk = nextBid;
          }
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
  }, [queueCloudMutation]);

  // =========================================================================
  // SKYONE 3D INTERIOR STUDIO ACTIONS (WITH UNDO / REDO)
  // =========================================================================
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
    [queueCloudMutation]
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
          "name" | "shortLabel" | "description" | "stylePreset" | "targetBudgetMinVnd" | "targetBudgetMaxVnd" | "contingencyPercent" | "lastCameraView"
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
    [updateInteriorState, cleanupUnusedGlbIds]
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

  const commitInteriorUndoSnapshot = useCallback((snapshot: InteriorStudioState) => {
    const nextUndo = [...interiorUndoStackRef.current.slice(-24), snapshot];
    interiorUndoStackRef.current = nextUndo;
    interiorRedoStackRef.current = [];
    setInteriorUndoStack(nextUndo);
    setInteriorRedoStack([]);
  }, []);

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
  }, [queueCloudMutation]);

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
  }, [queueCloudMutation]);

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
  }, [queueCloudMutation, cleanupUnusedGlbIds]);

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
      void supabaseService.pushFullState(householdRef.current.id, empty).catch((err) => {
        setCloudError(err instanceof Error ? err.message : "Không thể đồng bộ dữ liệu lên Cloud.");
      });
    }
  }, [ALL_DATA_REALTIME_TABLES, suppressRealtimeTables]);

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
  }, [transactions, categories, accounts, selectedMonth, settings.husbandName, settings.wifeName]);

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

        if (isSupabaseConfigured && householdRef.current) {
          suppressRealtimeTables(ALL_DATA_REALTIME_TABLES, 3000);
          void supabaseService.pushFullState(householdRef.current.id, res.data).catch((err) => {
            setCloudError(err instanceof Error ? err.message : "Không thể đồng bộ bản sao lưu lên Cloud.");
          });
        }

        return { success: true };
      }
      return { success: false, error: res.error || "Nhập file thất bại" };
    },
    [ALL_DATA_REALTIME_TABLES, suppressRealtimeTables]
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

      if (isSupabaseConfigured && householdRef.current) {
        suppressRealtimeTables(ALL_DATA_REALTIME_TABLES, 3000);
        void supabaseService.pushFullState(householdRef.current.id, nextState).catch((err) => {
          setCloudError(err instanceof Error ? err.message : "Không thể đồng bộ gói dữ liệu lên Cloud.");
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
    ]
  );

  // Thông tin 2 thẻ BIDV Credit (chuẩn hóa theo 30% guardrail & ngày sao kê/đáo hạn cấu hình)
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
  const summary = useMemo<FinancialSummary>(() => {
    const filteredAccounts = accounts.filter((a) => {
      if (activePerspective === "ALL") return true;
      if (activePerspective === "HUSBAND") return a.owner === "HUSBAND" || a.owner === "SHARED";
      if (activePerspective === "WIFE") return a.owner === "WIFE" || a.owner === "SHARED";
      return true;
    });

    const currentBalance = filteredAccounts
      .filter((a) => a.type !== "CREDIT_CARD")
      .reduce((sum, a) => sum + a.currentBalance, 0);

    const totalCreditDebt = filteredAccounts
      .filter((a) => a.type === "CREDIT_CARD")
      .reduce((sum, a) => sum + Math.max(0, a.currentBalance), 0);

    // Chỉ trừ nợ BORROW (mình đi vay), không trừ LEND (cho vay)
    const totalDebt = debts
      .filter((d) => d.status === "ACTIVE" && d.type !== "LEND")
      .filter((d) => {
        if (activePerspective === "ALL") return true;
        if (activePerspective === "HUSBAND") return d.memberId === "HUSBAND" || d.memberId === "SHARED";
        if (activePerspective === "WIFE") return d.memberId === "WIFE" || d.memberId === "SHARED";
        return true;
      })
      .reduce((sum, d) => sum + Math.max(0, d.totalAmount - d.paidAmount), 0);

    const goldMetrics = goldPortfolio.includeInNetWorth
      ? computeGoldPortfolioMetrics(goldPortfolio)
      : null;
    const goldBidValuation = !goldMetrics
      ? 0
      : activePerspective === "HUSBAND"
        ? goldMetrics.byMember.HUSBAND.liquidationValue +
          goldMetrics.byMember.SHARED.liquidationValue
        : activePerspective === "WIFE"
          ? goldMetrics.byMember.WIFE.liquidationValue +
            goldMetrics.byMember.SHARED.liquidationValue
          : goldMetrics.totalLiquidationValueBid;
    const hasGoldVaultHoldings = Boolean(goldMetrics && goldMetrics.totalRemainingChi > 0.0001);

    const totalInvested =
      investments
        .filter((i) => i.status === "ACTIVE" && (!hasGoldVaultHoldings || i.type !== "GOLD"))
        .filter((i) => {
          if (activePerspective === "ALL") return true;
          if (activePerspective === "HUSBAND") return i.memberId === "HUSBAND" || i.memberId === "SHARED";
          if (activePerspective === "WIFE") return i.memberId === "WIFE" || i.memberId === "SHARED";
          return true;
        })
        .reduce((sum, i) => sum + (i.currentValue ?? i.amount), 0) +
      goldBidValuation;

    const netWorth = currentBalance + totalInvested - totalDebt - totalCreditDebt;

    let monthlyIncome = 0;
    let monthlyExpense = 0;
    let husbandIncome = 0;
    let wifeIncome = 0;
    let husbandExpense = 0;
    let wifeExpense = 0;
    let familySharedExpense = 0;

    for (const tx of transactions) {
      const matchMonth = selectedMonth === "ALL" || tx.date.startsWith(selectedMonth);
      if (!matchMonth) continue;

      if (tx.type === "INCOME") {
        if (tx.memberId === "HUSBAND") husbandIncome += tx.amount;
        if (tx.memberId === "WIFE") wifeIncome += tx.amount;

        if (matchesPerspectiveMember(tx.memberId, activePerspective)) {
          monthlyIncome += tx.amount;
        }
      } else if (tx.type === "EXPENSE") {
        if (tx.memberId === "HUSBAND") husbandExpense += tx.amount;
        if (tx.memberId === "WIFE") wifeExpense += tx.amount;
        if (tx.scope === "FAMILY") familySharedExpense += tx.amount;

        if (matchesPerspectiveMember(tx.memberId, activePerspective)) {
          monthlyExpense += tx.amount;
        }
      }
    }

    const savingsAmount = monthlyIncome - monthlyExpense;
    const savingsRate =
      monthlyIncome > 0 ? Math.round((savingsAmount / monthlyIncome) * 100) : 0;

    return {
      currentBalance,
      netWorth,
      monthlyIncome,
      monthlyExpense,
      savingsAmount,
      savingsRate,
      totalDebt,
      totalInvested,
      husbandIncome,
      wifeIncome,
      husbandExpense,
      wifeExpense,
      familySharedExpense,
      totalCreditDebt,
    };
  }, [accounts, debts, investments, transactions, selectedMonth, activePerspective, goldPortfolio]);

  // Ngân sách tháng (Dynamic daysRemaining)
  const budgetSummary = useMemo<BudgetSummary>(() => {
    const monthKey = selectedMonth === "ALL" ? getCurrentMonthKey() : selectedMonth;
    const currentMonthBudgets = budgets.filter((b) => b.month === monthKey);

    const categorySpentMap = new Map<string, number>();
    for (const tx of transactions) {
      if (tx.type === "EXPENSE" && tx.date.startsWith(monthKey)) {
        if (!matchesPerspectiveMember(tx.memberId, activePerspective)) continue;

        const cur = categorySpentMap.get(tx.categoryId) || 0;
        categorySpentMap.set(tx.categoryId, cur + tx.amount);
      }
    }

    let totalBudget = 0;
    let totalSpent = 0;

    const items: BudgetProgressItem[] = currentMonthBudgets.map((b) => {
      const cat = getCategoryById(b.categoryId);
      const spent = categorySpentMap.get(b.categoryId) || 0;
      totalBudget += b.limitAmount;
      totalSpent += spent;

      const remaining = Math.max(0, b.limitAmount - spent);
      const percentage = b.limitAmount > 0 ? Math.round((spent / b.limitAmount) * 100) : 0;

      return {
        categoryId: b.categoryId,
        categoryName: cat?.name || "Danh mục",
        categoryColor: cat?.color || "#94A3B8",
        limitAmount: b.limitAmount,
        spentAmount: spent,
        remainingAmount: remaining,
        percentage,
      };
    });

    const remaining = Math.max(0, totalBudget - totalSpent);
    const daysRemaining = calculateDaysRemainingInMonth(monthKey, transactions);
    const dailyAllowance = daysRemaining > 0 ? Math.round(remaining / daysRemaining) : 0;

    return {
      totalBudget,
      totalSpent,
      remaining,
      daysRemaining,
      dailyAllowance,
      items,
    };
  }, [budgets, transactions, selectedMonth, activePerspective, getCategoryById]);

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

  // Danh sách giao dịch được lọc
  const filteredTransactions = useMemo(() => {
    return transactions
      .filter((tx) => {
        if (selectedMonth !== "ALL" && !tx.date.startsWith(selectedMonth)) return false;
        if (selectedType !== "ALL" && tx.type !== selectedType) return false;
        if (selectedCategory !== "ALL" && tx.categoryId !== selectedCategory) return false;
        if (
          selectedAccount !== "ALL" &&
          tx.accountId !== selectedAccount &&
          tx.toAccountId !== selectedAccount
        )
          return false;

        if (!matchesPerspectiveMember(tx.memberId, activePerspective)) return false;

        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase().trim();
          const category = getCategoryById(tx.categoryId);
          const account = getAccountById(tx.accountId);
          const matchNote = tx.note?.toLowerCase().includes(q);
          const matchCat = category?.name.toLowerCase().includes(q);
          const matchAcc = account?.name.toLowerCase().includes(q);
          const matchAmount = tx.amount.toString().includes(q);
          if (!matchNote && !matchCat && !matchAcc && !matchAmount) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const dateCompare = b.date.localeCompare(a.date);
        if (dateCompare !== 0) return dateCompare;
        return (b.createdAt || "").localeCompare(a.createdAt || "");
      });
  }, [
    transactions,
    selectedMonth,
    selectedType,
    selectedCategory,
    selectedAccount,
    activePerspective,
    searchQuery,
    getCategoryById,
    getAccountById,
  ]);

  // Thống kê Donut chi tiêu
  const categoryExpenseStats = useMemo<CategoryExpenseStat[]>(() => {
    const expenseMap = new Map<string, number>();
    let totalExpense = 0;

    for (const tx of transactions) {
      if (tx.type !== "EXPENSE") continue;
      if (selectedMonth !== "ALL" && !tx.date.startsWith(selectedMonth)) continue;
      if (!matchesPerspectiveMember(tx.memberId, activePerspective)) continue;

      const current = expenseMap.get(tx.categoryId) || 0;
      expenseMap.set(tx.categoryId, current + tx.amount);
      totalExpense += tx.amount;
    }

    if (totalExpense === 0) return [];

    const stats: CategoryExpenseStat[] = [];
    expenseMap.forEach((amount, catId) => {
      const cat = getCategoryById(catId);
      stats.push({
        categoryId: catId,
        categoryName: cat?.name || "Chi khác",
        categoryColor: cat?.color || "#94A3B8",
        totalAmount: amount,
        percentage: Math.round((amount / totalExpense) * 100),
      });
    });

    return stats.sort((a, b) => b.totalAmount - a.totalAmount);
  }, [transactions, selectedMonth, activePerspective, getCategoryById]);

  // Xu hướng thu chi 6 tháng gần nhất (trượt động theo tháng đang xem / hiện tại)
  const monthlyTrendData = useMemo<MonthlyTrendItem[]>(() => {
    const anchorMonth =
      selectedMonth !== "ALL"
        ? selectedMonth
        : availableMonths[0] || getCurrentMonthKey();

    const months = [-5, -4, -3, -2, -1, 0].map((offset) => shiftMonthKey(anchorMonth, offset));
    const map = new Map<string, { income: number; expense: number }>();

    months.forEach((m) => map.set(m, { income: 0, expense: 0 }));

    for (const tx of transactions) {
      const m = tx.date.substring(0, 7);
      if (map.has(m)) {
        if (!matchesPerspectiveMember(tx.memberId, activePerspective)) continue;

        const item = map.get(m)!;
        if (tx.type === "INCOME") item.income += tx.amount;
        if (tx.type === "EXPENSE") item.expense += tx.amount;
      }
    }

    return months.map((m) => {
      const item = map.get(m)!;
      const monthNum = parseInt(m.split("-")[1], 10);
      return {
        month: m,
        label: `Tháng ${monthNum}`,
        income: item.income,
        expense: item.expense,
      };
    });
  }, [transactions, activePerspective, selectedMonth, availableMonths]);

  // Thông báo động theo 30% Credit Guardrail, Ngân sách & Định kỳ
  const notifications = useMemo<AppNotification[]>(() => {
    const list: AppNotification[] = [];
    const today = new Date().toISOString().slice(0, 10);
    const activeMonth = selectedMonth === "ALL" ? getCurrentMonthKey() : selectedMonth;

    if (husbandCreditCard) {
      if (husbandCreditCard.usagePercentage >= 70) {
        list.push({
          id: "warn_husband_credit_high",
          title: `Cảnh báo hạn mức thẻ ${settings.husbandName}`,
          message: `Thẻ tín dụng (${settings.husbandName}) đã dùng ${husbandCreditCard.usagePercentage}% hạn mức (vượt 70%). Nên trả bớt trước sao kê ngày ${husbandCreditCard.statementDay}.`,
          type: "danger",
          date: today,
          read: readNotifIds.has("warn_husband_credit_high"),
        });
      } else if (husbandCreditCard.usagePercentage > 30) {
        list.push({
          id: "watch_husband_credit_30",
          title: `Thẻ ${settings.husbandName} vượt ngưỡng an toàn 30%`,
          message: `Thẻ tín dụng (${settings.husbandName}) đang ở mức ${husbandCreditCard.usagePercentage}% (mốc an toàn ≤ 30%). Hạn trả: ${husbandCreditCard.dueDateDisplay}.`,
          type: "warning",
          date: today,
          read: readNotifIds.has("watch_husband_credit_30"),
        });
      } else {
        list.push({
          id: "info_husband_credit_cycle",
          title: `Chu kỳ thẻ tín dụng ${settings.husbandName}`,
          message: `Sao kê ngày ${husbandCreditCard.statementDay}, hạn trả ${husbandCreditCard.dueDateDisplay}. Tỷ lệ dùng ${husbandCreditCard.usagePercentage}% (An toàn ≤ 30%).`,
          type: "info",
          date: today,
          read: readNotifIds.has("info_husband_credit_cycle"),
        });
      }
    }

    if (wifeCreditCard) {
      if (wifeCreditCard.usagePercentage >= 70) {
        list.push({
          id: "warn_wife_credit_high",
          title: `Cảnh báo hạn mức thẻ ${settings.wifeName}`,
          message: `Thẻ tín dụng (${settings.wifeName}) đã dùng ${wifeCreditCard.usagePercentage}% hạn mức (vượt 70%).`,
          type: "danger",
          date: today,
          read: readNotifIds.has("warn_wife_credit_high"),
        });
      } else if (wifeCreditCard.usagePercentage > 30) {
        list.push({
          id: "watch_wife_credit_30",
          title: `Thẻ ${settings.wifeName} vượt ngưỡng an toàn 30%`,
          message: `Thẻ tín dụng (${settings.wifeName}) đang dùng ${wifeCreditCard.usagePercentage}%. Hạn trả: ${wifeCreditCard.dueDateDisplay}.`,
          type: "warning",
          date: today,
          read: readNotifIds.has("watch_wife_credit_30"),
        });
      }
    }

    budgetSummary.items.forEach((b) => {
      const ratio = b.limitAmount > 0 ? b.spentAmount / b.limitAmount : 0;
      if (ratio > 0.8) {
        const nid = `budget_warn_${b.categoryId}_${activeMonth}`;
        list.push({
          id: nid,
          title:
            b.percentage >= 100
              ? `Ngân sách "${b.categoryName}" đạt ${b.percentage}%`
              : `Cảnh báo "${b.categoryName}" vượt 80% (${b.percentage}%)`,
          message:
            b.percentage >= 100
              ? `Danh mục ${b.categoryName} đã vượt ngân sách tháng ${activeMonth}.`
              : `Danh mục ${b.categoryName} đã dùng ${b.percentage}% hạn mức tháng ${activeMonth}.`,
          type: b.percentage >= 100 ? "danger" : "warning",
          date: today,
          read: readNotifIds.has(nid),
        });
      }
    });

    const reminderMonth = getCurrentMonthKey();
    const dueRecurringReminders = findRecurringExpenseReminders(recurringRules, reminderMonth);
    const remindedRuleIds = new Set<string>();

    dueRecurringReminders.forEach(({ rule, dueDay, daysUntilDue, status, monthKey }) => {
      remindedRuleIds.add(rule.id);
      const nid = `rec_due_${rule.id}_${monthKey}`;
      const monthPart = monthKey.split("-")[1] || monthKey;
      const amountText = formatVNDMasked(rule.amount, Boolean(settings.privacyMode));

      const title =
        status === "OVERDUE"
          ? `Quá hạn định kỳ: ${rule.name}`
          : status === "DUE_TODAY"
          ? `Đến hạn hôm nay: ${rule.name}`
          : `Sắp đến hạn (${daysUntilDue} ngày): ${rule.name}`;

      const timingDetail =
        status === "OVERDUE"
          ? `Đã quá hạn ${Math.abs(daysUntilDue)} ngày (ngày ${dueDay}/${monthPart})`
          : status === "DUE_TODAY"
          ? `Đến hạn thanh toán hôm nay (ngày ${dueDay}/${monthPart})`
          : `Còn ${daysUntilDue} ngày đến hạn (ngày ${dueDay}/${monthPart})`;

      list.push({
        id: nid,
        title,
        message: `${timingDetail} · ${amountText}. Bấm Ghi sổ nhanh để hạch toán ngay kỳ ${monthKey}.`,
        type: status === "OVERDUE" ? "danger" : "warning",
        date: today,
        read: readNotifIds.has(nid),
        actionType: "APPLY_RECURRING",
        recurringRuleId: rule.id,
        monthKey,
      });
    });

    const dueInstallments = findInstallmentReminders(skyoneLoan);
    dueInstallments.forEach((inst) => {
      const nid = `inst_due_${inst.period}`;
      const amountText = formatVNDMasked(inst.amount, Boolean(settings.privacyMode));
      const [, mPart, dPart] = inst.dueDate.split("-");
      const dateDisp = `${dPart || inst.dueDay}/${mPart || ""}`;
      const title =
        inst.status === "OVERDUE"
          ? `Quá hạn trả góp: ${inst.projectName} · Kỳ #${inst.period}`
          : inst.status === "DUE_TODAY"
          ? `Đến hạn trả góp hôm nay: Kỳ #${inst.period}`
          : `Sắp đến hạn trả góp (${inst.daysUntilDue} ngày): Kỳ #${inst.period}`;

      const timingDetail =
        inst.status === "OVERDUE"
          ? `Đã quá hạn ${Math.abs(inst.daysUntilDue)} ngày (${dateDisp})`
          : inst.status === "DUE_TODAY"
          ? `Đến hạn thanh toán hôm nay (${dateDisp})`
          : `Còn ${inst.daysUntilDue} ngày đến hạn (${dateDisp})`;

      list.push({
        id: nid,
        title,
        message: `${timingDetail} · ${amountText}. Bấm Ghi sổ nhanh để hạch toán kỳ trả góp.`,
        type: inst.status === "OVERDUE" ? "danger" : "warning",
        date: today,
        read: readNotifIds.has(nid),
        actionType: "PAY_INSTALLMENT",
        installmentPeriod: inst.period,
        installmentDueDate: inst.dueDate,
        installmentAmount: inst.amount,
        monthKey: inst.monthKey,
      });
    });

    const otherPendingRecurring = recurringRules.filter(
      (r) => r.isActive && r.lastAppliedMonth !== activeMonth && !remindedRuleIds.has(r.id)
    );
    if (otherPendingRecurring.length > 0) {
      list.push({
        id: `rec_pending_${activeMonth}`,
        title: `${otherPendingRecurring.length} khoản định kỳ khác chờ ghi sổ`,
        message: `Còn ${otherPendingRecurring.length} khoản thu/chi định kỳ chưa áp dụng cho kỳ ${activeMonth}. Vào Kế hoạch để ghi sổ 1 chạm.`,
        type: "info",
        date: today,
        read: readNotifIds.has(`rec_pending_${activeMonth}`),
      });
    }

    return list.filter((n) => !n.read);
  }, [
    husbandCreditCard,
    wifeCreditCard,
    settings.husbandName,
    settings.wifeName,
    settings.privacyMode,
    budgetSummary.items,
    recurringRules,
    skyoneLoan,
    selectedMonth,
    readNotifIds,
  ]);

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
    [unifiedDueReminders, skyoneReminders, skyoneLoan, skyoneToastSchedule, accounts, settings, currentDateKey]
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
    [activeUserKey, loginSessionId, currentDateKey]
  );

  const restoreSnoozedToasts = useCallback(() => {
    clearSnoozedToastIds({
      userId: activeUserKey,
      loginSessionId,
      dateKey: currentDateKey,
    });
    setSnoozedToastIds([]);
  }, [activeUserKey, loginSessionId, currentDateKey]);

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
    deleteTransaction,
    queueCloudMutation,
    undoSkyOnePeriod,
    dismissQuickRecordUndo,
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

  const value: FinanceContextType = {
    isLoaded,
    activeApp,
    activeTab,
    setActiveTab,
    skyoneTab,
    setSkyoneTab,
    skyoneHighlightPeriod,
    clearSkyoneHighlightPeriod,
    goldTab,
    setGoldTab,
    interiorTab,
    setInteriorTab,
    switchSubApp,
    openAppLauncher,
    getSkyOneLinkForTransaction,
    systemHubState,
    openSystemHub,
    closeSystemHub,
    setSystemHubTab,
    isSupabaseEnvReady: isSupabaseConfigured,
    authGateStage,
    cloudUser,
    cloudProfile,
    household,
    accessRequests,
    isCloudConnected,
    isSyncing,
    lastSyncedAt,
    pendingOutboxCount,
    failedOutboxCount,
    outboxEntries,
    lastConflictNotice,
    dismissConflictNotice,
    retryOutboxEntry,
    retryAllFailedOutbox,
    discardOutboxEntry,
    cloudError,
    clearCloudError,
    syncWithCloud,
    refreshAccessProfile,
    refreshAccessRequests,
    approveUserAccess,
    rejectOrSuspendUserAccess,
    bootstrapFamilyDataToCloud,
    restoreSkyOneFromServerSeed,
    signInCloud,
    signUpCloud,
    resendSignupConfirmationCloud,
    updateCloudProfile,
    sendMagicLinkCloud,
    isPasswordRecoveryMode,
    requestPasswordResetCloud,
    completePasswordRecoveryCloud,
    cancelPasswordRecoveryCloud,
    signOutCloud,
    createCloudHousehold,
    joinCloudHousehold,
    rotateHouseholdInviteCode,
    leaveCloudHousehold,
    pushLocalStateToCloud,
    activePerspective,
    setActivePerspective,
    themeMode,
    setThemeMode,
    toggleThemeMode,
    isPrivacyMode,
    togglePrivacyMode,
    isAppLocked,
    hasPasscodeProtection,
    hasAuthCredential,
    unlockedProtectedViews,
    isViewProtectedByQuickAuth,
    isViewUnlockedInSession,
    unlockProtectedView,
    toggleQuickAuthView,
    verifyMemberPasscode,
    unlockWithPasscode,
    unlockWithBiometricSuccess,
    setMemberPasscode,
    clearMemberPasscode,
    updateMemberAuthConfig,
    lockApp,
    bypassLockForFirstSetup,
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
    notifications,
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
    addCategory,
    updateCategory,
    deleteCategory,
    toggleCategoryVisibility,
    restoreDefaultCategories,
    addTransaction,
    addTransactionsBatch,
    updateTransaction,
    updateTransactionsBatch,
    deleteTransaction,
    deleteTransactionsBatch,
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
    skyoneLoan,
    skyoneAutoSyncedNotice,
    dismissSkyoneAutoSyncedNotice,
    updateSkyOneContract,
    confirmSkyOnePeriods,
    undoSkyOnePeriod,
    addSkyOnePrepayment,
    deleteSkyOnePrepayment,
    addSkyOneRateAdjustment,
    deleteSkyOneRateAdjustment,
    setSkyOneCashflowLocked,
    saveAndLockSkyOneCashflow,
    toggleSkyOnePinkBook5Pct,
    resetSkyOneLoan,
    goldPortfolio,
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
    goldSimulatorPresetTarget,
    setGoldSimulatorPresetTarget,
    fetchReferenceGoldPrices,
    reconcileGoldPortfolio,
    resetGoldPortfolio,
    interiorStudio,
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
    canUndoInterior: interiorUndoStack.length > 0,
    canRedoInterior: interiorRedoStack.length > 0,
    updateInteriorTargetHandoverDate,
    resetInteriorStudio,
    updateSettings,
    markNotificationRead,
    unifiedDueReminders,
    skyoneReminders,
    floatingToastItems,
    snoozedToastIds,
    snoozeFloatingToast,
    restoreSnoozedToasts,
    quickRecordUndo,
    quickApplyRecurringNotification,
    quickPayInstallmentNotification,
    undoLastQuickRecord,
    dismissQuickRecordUndo,
    repayingCreditCardInfo,
    openCreditCardRepayment,
    closeCreditCardRepayment,
    browserNotifStatus,
    browserNotifEnabled,
    enableBrowserNotifications,
    disableBrowserNotifications,
    resetToMockData,
    exportBackup,
    exportCsvReport,
    importBackup,
    getSyncBundleJson,
    previewSyncBundle,
    importSyncBundle,
    availableMonths,
    summary,
    budgetSummary,
    todaySpentInfo,
    coupleSettlement,
    filteredTransactions,
    categoryExpenseStats,
    monthlyTrendData,
    getCategoryById,
    getAccountById,
    husbandCreditCard,
    wifeCreditCard,
    unifiedNetWorth,
    unifiedEcosystemAlerts,
    unifiedInbox,
    navigateToEcosystemAlert,
  };

  return <FinanceContext.Provider value={value}>{children}</FinanceContext.Provider>;
}

export function useFinance() {
  const context = useContext(FinanceContext);
  if (!context) {
    throw new Error("useFinance phải được sử dụng bên trong FinanceProvider");
  }
  return context;
}

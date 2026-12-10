import type {
  Account,
  AppNotification,
  AppSettings,
  AuthMemberId,
  BudgetProgressItem,
  Category,
  CategoryBudget,
  CategoryExpenseStat,
  DataAdminCollectionKey,
  DebtItem,
  ExpenseScope,
  FamilyMember,
  FinanceTab,
  FinancialSummary,
  GoldAlertRule,
  GoldCategory,
  GoldDcaPlan,
  GoldLot,
  GoldMacroContext,
  GoldPortfolioState,
  GoldPriceQuote,
  GoldRouteTab,
  GoldSaleAllocationMode,
  GoldSaleEvent,
  GoldSalePurpose,
  HandoverChecklistItem,
  HandoverChecklistStatus,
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
  InteriorRouteTab,
  InteriorStudioState,
  InteriorStylePreset,
  InteriorWallOverride,
  InvestmentItem,
  MemberAuthConfig,
  MortgageContract,
  MortgagePeriodCashflowOverride,
  MortgagePrepayStrategy,
  MortgageRateAdjustment,
  QuickAuthViewId,
  RecurringRule,
  SavingsChallenge,
  SavingsGoal,
  SkyOneRouteTab,
  SkyOneTransactionLink,
  SubAppId,
  SystemHubTabId,
  ThemeMode,
  Transaction,
  TransactionType,
} from "@/types/finance";
import type { MergeDiffPreview, MergeOptions, StoredAppStateV3 } from "@/lib/storage";
import type {
  CoupleSettlementResult,
  CreditCardCycleStatus,
  UnifiedHouseholdNetWorth,
} from "@/lib/financeEngine";
import type { SkyOneReminderItem } from "@/lib/mortgageEngine";
import type { FloatingToastItem } from "@/lib/toastSnooze";
import type {
  AccessStatus,
  AdminAccessRequestRow,
  CloudProfile,
  CloudUser,
  HouseholdInfo,
} from "@/lib/supabaseService";
import type { OutboxEntry } from "@/lib/offlineOutbox";
import type { UnifiedEcosystemAlert, UnifiedInboxSummary } from "@/lib/unifiedAlertsEngine";
import type { BrowserNotificationStatus, UnifiedDueReminder } from "@/lib/browserNotifications";
import type { RecurringHistorySuggestion } from "@/lib/recurringAutomation";
import type { ThemeTransitionTriggerEvent } from "@/lib/themeTransition";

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

export type OverviewSubTab = "CASHFLOW" | "ANALYTICS" | "ASSETS";

export type PerspectiveMode = "ALL" | "HUSBAND" | "WIFE";

export type AuthGateStage =
  | "LOADING"
  | "LOCAL_ONLY_MODE"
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

export interface MonthlyTrendItem {
  month: string;
  label: string;
  income: number;
  expense: number;
}

export interface BudgetSummary {
  totalBudget: number;
  totalSpent: number;
  remaining: number;
  daysRemaining: number;
  dailyAllowance: number;
  items: BudgetProgressItem[];
}

export type CreditCardInfo = CreditCardCycleStatus;

export interface FinanceContextType {
  isLoaded: boolean;
  activeApp: SubAppId;
  activeTab: NavTab;
  setActiveTab: (tab: NavTab) => void;
  overviewTab: OverviewSubTab;
  setOverviewTab: (tab: OverviewSubTab) => void;
  transactionModalState: {
    isOpen: boolean;
    defaultType: TransactionType;
    editTransaction: Transaction | null;
  };
  openAddTransactionModal: (defaultType?: TransactionType) => void;
  openEditTransactionModal: (tx: Transaction) => void;
  closeTransactionModal: () => void;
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

export function createEntityId(prefix: string): string {
  const rand =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`;
}

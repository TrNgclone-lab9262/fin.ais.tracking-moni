import {
  Account,
  Transaction,
  CategoryBudget,
  SavingsGoal,
  DebtItem,
  InvestmentItem,
  AppSettings,
  AppNotification,
  RecurringRule,
  SavingsChallenge,
} from "@/types/finance";

export const DEFAULT_ACCOUNTS: Account[] = [];

export const DEFAULT_DEBTS: DebtItem[] = [];

export const DEFAULT_INVESTMENTS: InvestmentItem[] = [];

export const DEFAULT_SAVINGS_GOALS: SavingsGoal[] = [];

export const DEFAULT_BUDGETS: CategoryBudget[] = [];

export const DEFAULT_SAVINGS_CHALLENGES: SavingsChallenge[] = [];

export const DEFAULT_SETTINGS: AppSettings = {
  themeColor: "blue",
  themeMode: "light",
  currency: "VND",
  notificationsEnabled: true,
  husbandName: "Thành viên 1",
  wifeName: "Thành viên 2",
  sharedSplitRatioHusband: 50,
  privacyMode: false,
  pinCode: "",
  requireAuthOnOpen: false,
  autoLockMinutes: 5,
  lockOnBackground: false,
  authActiveProfile: "HUSBAND",
  requireAuthForDangerActions: false,
  detailPeekMode: "CENTER",
  quickAuth: {
    enabled: false,
    protectedViews: [],
  },
};

export const DEFAULT_RECURRING_RULES: RecurringRule[] = [];

export const DEFAULT_NOTIFICATIONS: AppNotification[] = [];

export const DEFAULT_TRANSACTIONS: Transaction[] = [];

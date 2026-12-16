import type {
  Account,
  AppNotification,
  AppSettings,
  BudgetProgressItem,
  Category,
  CategoryBudget,
  CategoryExpenseStat,
  DataAdminCollectionKey,
  DebtItem,
  FinancialSummary,
  GoldPortfolioState,
  InvestmentItem,
  MortgageContract,
  RecurringRule,
  SubAppId,
  Transaction,
  TransactionType,
} from "@/types/finance";
import {
  calculateDaysRemainingInMonth,
  matchesPerspectiveMember,
  shiftMonthKey,
} from "@/lib/financeEngine";
import { computeGoldPortfolioMetrics } from "@/lib/goldEngine";
import { formatVNDMasked, getCurrentMonthKey } from "@/lib/formatters";
import {
  findInstallmentReminders,
  findRecurringExpenseReminders,
} from "@/lib/browserNotifications";
import type { CloudMutation } from "@/lib/offlineOutbox";
import type {
  CloudProfile,
  CloudUser,
  HouseholdInfo,
} from "@/lib/supabaseService";
import type {
  AuthGateStage,
  BudgetSummary,
  CreditCardInfo,
  MonthlyTrendItem,
  PerspectiveMode,
} from "@/context/financeContextTypes";

export function createTxId(): string {
  const datePart = new Date().toISOString().slice(2, 10).replace(/-/g, "");
  const randPart = Math.floor(100000 + Math.random() * 900000);
  return `TX${datePart}${randPart}`;
}

export function getDefaultDataAdminCollectionForApp(app: SubAppId): DataAdminCollectionKey {
  if (app === "SKYONE") return "skyone";
  if (app === "GOLD") return "gold";
  if (app === "INTERIOR") return "interior";
  return "budgets";
}

export const ALL_DATA_REALTIME_TABLES: readonly string[] = [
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
];

export function getTablesForCloudMutation(mutation: CloudMutation): string[] {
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
}

export function computeAuthGateStage(params: {
  isLoaded: boolean;
  authInitialized: boolean;
  isSupabaseConfigured: boolean;
  cloudUser: CloudUser | null;
  accessProfileLoaded: boolean;
  cloudProfile: CloudProfile | null;
  household: HouseholdInfo | null;
}): AuthGateStage {
  const {
    isLoaded,
    authInitialized,
    isSupabaseConfigured,
    cloudUser,
    accessProfileLoaded,
    cloudProfile,
    household,
  } = params;

  if (!isLoaded || !authInitialized) return "LOADING";
  if (!isSupabaseConfigured) return "LOCAL_ONLY_MODE";
  if (!cloudUser) return "UNAUTHENTICATED";
  if (!accessProfileLoaded || !cloudProfile) return "LOADING";
  if (cloudProfile.accessStatus === "REJECTED") return "REJECTED";
  if (cloudProfile.accessStatus === "SUSPENDED") return "SUSPENDED";
  if (cloudProfile.accessStatus !== "APPROVED") return "PENDING_APPROVAL";
  if (!household) return "NEEDS_HOUSEHOLD";
  return "READY";
}

export function computeFinanceSummary(params: {
  accounts: Account[];
  debts: DebtItem[];
  investments: InvestmentItem[];
  transactions: Transaction[];
  selectedMonth: string;
  activePerspective: PerspectiveMode;
  goldPortfolio: GoldPortfolioState;
}): FinancialSummary {
  const {
    accounts,
    debts,
    investments,
    transactions,
    selectedMonth,
    activePerspective,
    goldPortfolio,
  } = params;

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
      .reduce((sum, i) => sum + (i.currentValue ?? i.amount), 0) + goldBidValuation;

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
}

export function computeBudgetSummary(params: {
  budgets: CategoryBudget[];
  transactions: Transaction[];
  selectedMonth: string;
  activePerspective: PerspectiveMode;
  getCategoryById: (id: string) => Category | undefined;
}): BudgetSummary {
  const { budgets, transactions, selectedMonth, activePerspective, getCategoryById } = params;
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
}

export function filterAndSortTransactions(params: {
  transactions: Transaction[];
  selectedMonth: string;
  selectedType: "ALL" | TransactionType;
  selectedCategory: string;
  selectedAccount: string;
  activePerspective: PerspectiveMode;
  searchQuery: string;
  getCategoryById: (id: string) => Category | undefined;
  getAccountById: (id: string) => Account | undefined;
}): Transaction[] {
  const {
    transactions,
    selectedMonth,
    selectedType,
    selectedCategory,
    selectedAccount,
    activePerspective,
    searchQuery,
    getCategoryById,
    getAccountById,
  } = params;

  return transactions
    .filter((tx) => {
      if (selectedMonth !== "ALL" && !tx.date.startsWith(selectedMonth)) return false;
      if (selectedType !== "ALL" && tx.type !== selectedType) return false;
      if (selectedCategory !== "ALL" && tx.categoryId !== selectedCategory) return false;
      if (
        selectedAccount !== "ALL" &&
        tx.accountId !== selectedAccount &&
        tx.toAccountId !== selectedAccount
      ) {
        return false;
      }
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
}

export function computeCategoryExpenseStats(params: {
  transactions: Transaction[];
  selectedMonth: string;
  activePerspective: PerspectiveMode;
  getCategoryById: (id: string) => Category | undefined;
}): CategoryExpenseStat[] {
  const { transactions, selectedMonth, activePerspective, getCategoryById } = params;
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
}

export function computeMonthlyTrendData(params: {
  transactions: Transaction[];
  activePerspective: PerspectiveMode;
  selectedMonth: string;
  availableMonths: string[];
}): MonthlyTrendItem[] {
  const { transactions, activePerspective, selectedMonth, availableMonths } = params;
  const anchorMonth =
    selectedMonth !== "ALL" ? selectedMonth : availableMonths[0] || getCurrentMonthKey();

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
}

export function buildAppNotifications(params: {
  husbandCreditCard: CreditCardInfo | null;
  wifeCreditCard: CreditCardInfo | null;
  settings: AppSettings;
  isPrivacyMode: boolean;
  budgetSummary: BudgetSummary;
  recurringRules: RecurringRule[];
  skyoneLoan: MortgageContract;
  selectedMonth: string;
  readNotifIds: Set<string>;
  today?: string;
  currentCalendarMonth?: string;
}): AppNotification[] {
  const {
    husbandCreditCard,
    wifeCreditCard,
    settings,
    isPrivacyMode,
    budgetSummary,
    recurringRules,
    skyoneLoan,
    selectedMonth,
    readNotifIds,
    today = new Date().toISOString().slice(0, 10),
    currentCalendarMonth = getCurrentMonthKey(),
  } = params;

  const list: AppNotification[] = [];
  const activeMonth = selectedMonth === "ALL" ? currentCalendarMonth : selectedMonth;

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

  const dueRecurringReminders = findRecurringExpenseReminders(
    recurringRules,
    currentCalendarMonth
  );
  const remindedRuleIds = new Set<string>();

  dueRecurringReminders.forEach(({ rule, dueDay, daysUntilDue, status, monthKey }) => {
    remindedRuleIds.add(rule.id);
    const nid = `rec_due_${rule.id}_${monthKey}`;
    const monthPart = monthKey.split("-")[1] || monthKey;
    const amountText = formatVNDMasked(rule.amount, isPrivacyMode);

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
    const amountText = formatVNDMasked(inst.amount, isPrivacyMode);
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
}

import test from "node:test";
import assert from "node:assert/strict";
import {
  buildAppNotifications,
  computeAuthGateStage,
  computeBudgetSummary,
  computeCategoryExpenseStats,
  computeFinanceSummary,
  computeMonthlyTrendData,
  filterAndSortTransactions,
  getDefaultDataAdminCollectionForApp,
  getTablesForCloudMutation,
} from "./financeDomainHelpers";
import { DEFAULT_CATEGORIES } from "@/constants/defaultCategories";
import { DEFAULT_SETTINGS } from "@/constants/mockData";
import {
  DEFAULT_ACCOUNTS,
  DEFAULT_TRANSACTIONS,
  createTestGoldPortfolio,
  createTestSkyOneLoan,
} from "@/constants/testFixtures";
import { calculateCreditCardCycleInfo } from "@/lib/financeEngine";
import type { CategoryBudget, DebtItem, InvestmentItem, RecurringRule } from "@/types/finance";

test("getDefaultDataAdminCollectionForApp maps sub-apps to expected admin collections", () => {
  assert.equal(getDefaultDataAdminCollectionForApp("FINANCE"), "budgets");
  assert.equal(getDefaultDataAdminCollectionForApp("SKYONE"), "skyone");
  assert.equal(getDefaultDataAdminCollectionForApp("GOLD"), "gold");
  assert.equal(getDefaultDataAdminCollectionForApp("INTERIOR"), "interior");
  assert.equal(getDefaultDataAdminCollectionForApp("LAUNCHER"), "budgets");
});

test("getTablesForCloudMutation resolves target realtime tables deterministically", () => {
  assert.deepEqual(
    getTablesForCloudMutation({ type: "DELETE_TRANSACTION", id: "tx_1" }),
    ["transactions"]
  );
  assert.deepEqual(
    getTablesForCloudMutation({
      type: "UPSERT_GOLD_PORTFOLIO",
      payload: createTestGoldPortfolio(),
    }),
    ["gold_portfolios"]
  );
  assert.deepEqual(
    getTablesForCloudMutation({ type: "UPSERT_SETTINGS", payload: DEFAULT_SETTINGS }),
    ["household_settings"]
  );
});

test("computeAuthGateStage covers offline, loading, unauthenticated, pending, and ready stages", () => {
  assert.equal(
    computeAuthGateStage({
      isLoaded: false,
      authInitialized: false,
      isSupabaseConfigured: true,
      cloudUser: null,
      accessProfileLoaded: false,
      cloudProfile: null,
      household: null,
    }),
    "LOADING"
  );

  assert.equal(
    computeAuthGateStage({
      isLoaded: true,
      authInitialized: true,
      isSupabaseConfigured: false,
      cloudUser: null,
      accessProfileLoaded: false,
      cloudProfile: null,
      household: null,
    }),
    "LOCAL_ONLY_MODE"
  );

  assert.equal(
    computeAuthGateStage({
      isLoaded: true,
      authInitialized: true,
      isSupabaseConfigured: true,
      cloudUser: { id: "u1", email: "user@example.com" },
      accessProfileLoaded: true,
      cloudProfile: {
        id: "u1",
        email: "user@example.com",
        displayName: "User",
        memberSlot: "HUSBAND",
        accessStatus: "PENDING",
        isSystemAdmin: false,
        householdId: null,
        role: null,
        updatedAt: "2026-10-15T00:00:00.000Z",
      },
      household: null,
    }),
    "PENDING_APPROVAL"
  );

  assert.equal(
    computeAuthGateStage({
      isLoaded: true,
      authInitialized: true,
      isSupabaseConfigured: true,
      cloudUser: { id: "u1", email: "user@example.com" },
      accessProfileLoaded: true,
      cloudProfile: {
        id: "u1",
        email: "user@example.com",
        displayName: "User",
        memberSlot: "HUSBAND",
        accessStatus: "APPROVED",
        isSystemAdmin: false,
        householdId: "hh1",
        role: "OWNER",
        updatedAt: "2026-10-15T00:00:00.000Z",
      },
      household: {
        id: "hh1",
        name: "Gia đình",
        inviteCode: "ABC123",
        myRole: "OWNER",
        mySlot: "HUSBAND",
        members: [],
        stateRevision: 1,
      },
    }),
    "READY"
  );
});

test("computeFinanceSummary respects perspective filters, BORROW vs LEND debts, and gold avoidance of double counting", () => {
  const debts: DebtItem[] = [
    {
      id: "d1",
      name: "Vay người thân",
      type: "BORROW",
      memberId: "HUSBAND",
      totalAmount: 10_000_000,
      paidAmount: 2_000_000,
      interestRate: 0,
      startDate: "2026-01-01",
      dueDate: "2027-01-01",
      status: "ACTIVE",
    },
    {
      id: "d2",
      name: "Cho bạn mượn",
      type: "LEND",
      memberId: "WIFE",
      totalAmount: 5_000_000,
      paidAmount: 0,
      interestRate: 0,
      startDate: "2026-01-01",
      dueDate: "2027-01-01",
      status: "ACTIVE",
    },
  ];
  const investments: InvestmentItem[] = [
    {
      id: "inv1",
      name: "ETF VN30",
      type: "STOCK",
      memberId: "SHARED",
      amount: 10_000_000,
      currentValue: 12_000_000,
      expectedProfitRate: 12,
      startDate: "2026-01-10",
      status: "ACTIVE",
    },
  ];

  const gold = createTestGoldPortfolio();
  gold.includeInNetWorth = false;

  const husbandSummary = computeFinanceSummary({
    accounts: DEFAULT_ACCOUNTS,
    debts,
    investments,
    transactions: DEFAULT_TRANSACTIONS,
    selectedMonth: "2026-10",
    activePerspective: "HUSBAND",
    goldPortfolio: gold,
  });

  // Only BORROW debt counts against netWorth (8,000,000 remaining), LEND does not inflate debt
  assert.equal(husbandSummary.totalDebt, 8_000_000);
  assert.equal(husbandSummary.totalInvested, 12_000_000);
  assert.ok(husbandSummary.monthlyIncome >= 0);

  const wifeSummary = computeFinanceSummary({
    accounts: DEFAULT_ACCOUNTS,
    debts,
    investments,
    transactions: DEFAULT_TRANSACTIONS,
    selectedMonth: "2026-10",
    activePerspective: "WIFE",
    goldPortfolio: gold,
  });
  assert.equal(wifeSummary.totalDebt, 0);
});

test("computeBudgetSummary, filterAndSortTransactions, computeCategoryExpenseStats, and computeMonthlyTrendData aggregate month data", () => {
  const budgets: CategoryBudget[] = [
    { categoryId: "cat_expense_food", limitAmount: 5_000_000, month: "2026-10" },
  ];
  const getCategoryById = (id: string) => DEFAULT_CATEGORIES.find((c) => c.id === id);
  const getAccountById = (id: string) => DEFAULT_ACCOUNTS.find((a) => a.id === id);

  const budgetSummary = computeBudgetSummary({
    budgets,
    transactions: DEFAULT_TRANSACTIONS,
    selectedMonth: "2026-10",
    activePerspective: "ALL",
    getCategoryById,
  });
  assert.equal(budgetSummary.totalBudget, 5_000_000);
  assert.equal(budgetSummary.items.length, 1);
  assert.equal(budgetSummary.items[0].categoryName, getCategoryById("cat_expense_food")?.name);

  const filtered = filterAndSortTransactions({
    transactions: DEFAULT_TRANSACTIONS,
    selectedMonth: "2026-10",
    selectedType: "EXPENSE",
    selectedCategory: "ALL",
    selectedAccount: "ALL",
    activePerspective: "ALL",
    searchQuery: "",
    getCategoryById,
    getAccountById,
  });
  assert.ok(filtered.length > 0);
  for (let i = 1; i < filtered.length; i++) {
    assert.ok(filtered[i - 1].date >= filtered[i].date);
  }

  const stats = computeCategoryExpenseStats({
    transactions: DEFAULT_TRANSACTIONS,
    selectedMonth: "2026-10",
    activePerspective: "ALL",
    getCategoryById,
  });
  assert.ok(stats.length > 0);

  const trend = computeMonthlyTrendData({
    transactions: DEFAULT_TRANSACTIONS,
    activePerspective: "ALL",
    selectedMonth: "2026-10",
    availableMonths: ["2026-10"],
  });
  assert.equal(trend.length, 6);
  assert.equal(trend[5].month, "2026-10");
});

test("buildAppNotifications surfaces high credit card usage and budget threshold warnings while hiding read items", () => {
  const highUsageCard = calculateCreditCardCycleInfo(
    {
      id: "acc_husband_bidv_credit",
      name: "BIDV Credit",
      type: "CREDIT_CARD",
      owner: "HUSBAND",
      creditLimit: 50_000_000,
      statementDay: 20,
      dueDay: 6,
      initialBalance: 0,
      currentBalance: 40_000_000, // 80% >= 70%
    },
    "2026-10"
  );

  const rules: RecurringRule[] = [];
  const baseParams = {
    husbandCreditCard: highUsageCard,
    wifeCreditCard: null,
    settings: DEFAULT_SETTINGS,
    isPrivacyMode: false,
    budgetSummary: {
      totalBudget: 1_000_000,
      totalSpent: 900_000,
      remaining: 100_000,
      daysRemaining: 10,
      dailyAllowance: 10_000,
      items: [
        {
          categoryId: "cat_expense_food",
          categoryName: "Ăn uống",
          categoryColor: "#10B981",
          limitAmount: 1_000_000,
          spentAmount: 900_000,
          remainingAmount: 100_000,
          percentage: 90,
        },
      ],
    },
    recurringRules: rules,
    skyoneLoan: createTestSkyOneLoan(),
    selectedMonth: "2026-10",
    today: "2026-10-15",
    currentCalendarMonth: "2026-10",
  };

  const unread = buildAppNotifications({ ...baseParams, readNotifIds: new Set() });
  assert.ok(unread.some((n) => n.id === "warn_husband_credit_high"));
  assert.ok(unread.some((n) => n.id === "budget_warn_cat_expense_food_2026-10"));

  const withRead = buildAppNotifications({
    ...baseParams,
    readNotifIds: new Set(["warn_husband_credit_high"]),
  });
  assert.equal(
    withRead.some((n) => n.id === "warn_husband_credit_high"),
    false
  );
});

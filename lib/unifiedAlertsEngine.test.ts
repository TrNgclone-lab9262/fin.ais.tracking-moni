import test from "node:test";
import assert from "node:assert/strict";
import {
  buildUnifiedEcosystemAlerts,
  buildUnifiedNotificationInbox,
} from "./unifiedAlertsEngine";
import { createTestGoldPortfolio, createTestSkyOneLoan } from "@/constants/testFixtures";
import { createDefaultInteriorStudio } from "./interiorFloorplan";
import { Account, AppNotification, BudgetProgressItem, RecurringRule } from "@/types/finance";

test("buildUnifiedEcosystemAlerts aggregates alerts across all 4 Sub-Apps and Outbox DLQ sorted by severity", () => {
  const now = new Date("2026-11-22T09:00:00");

  const accounts: Account[] = [
    {
      id: "acc_card_1",
      name: "BIDV JCB TV1",
      type: "CREDIT_CARD",
      owner: "HUSBAND",
      initialBalance: 0,
      currentBalance: 42_000_000, // 84% of 50M limit -> critical!
      creditLimit: 50_000_000,
      statementDay: 20,
      dueDay: 25, // due in 3 days!
      color: "#2563EB",
    },
  ];

  const budgetItems: BudgetProgressItem[] = [
    {
      categoryId: "cat_expense_food",
      categoryName: "Ăn uống",
      categoryColor: "#EF4444",
      limitAmount: 10_000_000,
      spentAmount: 11_500_000,
      remainingAmount: -1_500_000,
      percentage: 115,
    },
  ];

  const recurringRules: RecurringRule[] = [
    {
      id: "rec_1",
      name: "Tiền điện nước",
      amount: 1_500_000,
      type: "EXPENSE",
      categoryId: "cat_expense_bills",
      accountId: "acc_husband_bidv",
      memberId: "SHARED",
      scope: "FAMILY",
      dayOfMonth: 25,
      isActive: true,
      lastAppliedMonth: "2026-10",
    },
  ];

  const skyoneLoan = createTestSkyOneLoan();
  const goldPortfolio = createTestGoldPortfolio();
  // Trigger a gold price alert rule: set Bid above rule threshold
  goldPortfolio.quotes.NHAN_9999.buyPricePerChi = 10_500_000;
  goldPortfolio.quotes.NHAN_9999.sellPricePerChi = 10_700_000;
  goldPortfolio.alerts = [
    {
      id: "alert_test_gold",
      label: "Chốt lời Nhẫn 9999",
      category: "NHAN_9999",
      condition: "TARGET_BID_ABOVE",
      threshold: 9_800_000,
      enabled: true,
      createdAt: "2026-11-01T00:00:00Z",
    },
  ];

  const interiorStudio = createDefaultInteriorStudio();
  // Force a critical Snag List defect
  interiorStudio.handoverChecklist[0] = {
    ...interiorStudio.handoverChecklist[0],
    checked: false,
    status: "DEFECT_CRITICAL",
  };

  const alerts = buildUnifiedEcosystemAlerts({
    accounts,
    budgetItems,
    recurringRules,
    currentMonthKey: "2026-11",
    skyoneLoan,
    goldPortfolio,
    interiorStudio,
    failedOutboxCount: 2,
    now,
  });

  // Must include Outbox DLQ, FINANCE card & budget, GOLD price alert, INTERIOR snag defect
  assert.ok(alerts.some((a) => a.id === "sys-outbox-failed" && a.targetTab === "data_admin"));
  assert.ok(alerts.some((a) => a.app === "FINANCE" && a.targetTab === "accounts"));
  assert.ok(alerts.some((a) => a.app === "FINANCE" && a.targetTab === "planning"));
  assert.ok(alerts.some((a) => a.app === "GOLD" && a.targetTab === "PRICES"));
  assert.ok(alerts.some((a) => a.app === "INTERIOR" && a.targetTab === "CHECKLIST"));

  // Verify strict severity ordering: critical (0) <= warning (1) <= info (2)
  const rank = { critical: 0, warning: 1, info: 2 };
  for (let i = 1; i < alerts.length; i++) {
    assert.ok(
      rank[alerts[i - 1].severity] <= rank[alerts[i].severity],
      `Expected ${alerts[i - 1].severity} before ${alerts[i].severity}`
    );
  }
});

test("buildUnifiedNotificationInbox deduplicates overlapping alerts and excludes safe info items from badge count", () => {
  const now = new Date("2026-12-03T09:00:00");
  const accounts: Account[] = [
    {
      id: "acc_husband_bidv_credit",
      name: "BIDV JCB Thành viên 1",
      type: "CREDIT_CARD",
      owner: "HUSBAND",
      initialBalance: 0,
      currentBalance: 2_100_000, // 4% -> safe <= 30%, due day 6 (in 3 days)
      creditLimit: 50_000_000,
      statementDay: 20,
      dueDay: 6,
      color: "#2563EB",
    },
  ];

  const budgetItems: BudgetProgressItem[] = [
    {
      categoryId: "cat_house",
      categoryName: "Tiền nhà",
      categoryColor: "#F59E0B",
      limitAmount: 7_000_000,
      spentAmount: 6_500_000,
      remainingAmount: 500_000,
      percentage: 93,
    },
  ];

  const recurringRules: RecurringRule[] = [
    {
      id: "rule_rent",
      name: "Tiền thuê chung cư & dịch vụ",
      amount: 6_500_000,
      type: "EXPENSE",
      categoryId: "cat_house",
      accountId: "acc_1",
      memberId: "HUSBAND",
      scope: "FAMILY",
      dayOfMonth: 6,
      isActive: true,
      lastAppliedMonth: "2026-11",
    },
  ];

  const skyoneLoan = createTestSkyOneLoan();
  const goldPortfolio = createTestGoldPortfolio();
  const interiorStudio = createDefaultInteriorStudio();

  const ecosystemAlerts = buildUnifiedEcosystemAlerts({
    accounts,
    budgetItems,
    recurringRules,
    currentMonthKey: "2026-12",
    skyoneLoan,
    goldPortfolio,
    interiorStudio,
    now,
  });

  const notifications: AppNotification[] = [
    {
      id: "info_husband_credit_cycle",
      title: "Chu kỳ thẻ tín dụng Thành viên 1",
      message: "Sao kê ngày 20, hạn trả 06/12. Tỷ lệ dùng 4% (An toàn ≤ 30%).",
      type: "info",
      date: "2026-12-03",
      read: false,
    },
    {
      id: "budget_warn_cat_house_2026-12",
      title: 'Cảnh báo "Tiền nhà" vượt 80% (93%)',
      message: "Danh mục Tiền nhà đã dùng 93% hạn mức tháng 2026-12.",
      type: "warning",
      date: "2026-12-03",
      read: false,
    },
    {
      id: "rec_due_rule_rent_2026-12",
      title: "Sắp đến hạn (3 ngày): Tiền thuê chung cư & dịch vụ",
      message: "Còn 3 ngày đến hạn · 6.500.000 đ.",
      type: "warning",
      date: "2026-12-03",
      read: false,
      actionType: "APPLY_RECURRING",
      recurringRuleId: "rule_rent",
      monthKey: "2026-12",
    },
  ];

  const inbox = buildUnifiedNotificationInbox({
    ecosystemAlerts,
    notifications,
    accounts,
    recurringRules,
    currentMonthKey: "2026-12",
    readIds: new Set(),
  });

  // Budget warning appeared in both sources -> must merge into 1 row
  const budgetRows = inbox.items.filter((i) => i.title.includes("Tiền nhà"));
  assert.equal(budgetRows.length, 1);

  // Recurring rule already shown individually with APPLY_RECURRING -> redundant summary skipped
  const recRows = inbox.items.filter((i) => i.action?.kind === "APPLY_RECURRING");
  assert.equal(recRows.length, 1);
  assert.equal(
    inbox.items.some((i) => i.id === "fin-recurring-pending-2026-12"),
    false
  );

  // Safe credit cycle info item is still viewable, but NOT counted in actionableCount
  const infoRow = inbox.items.find((i) => i.id === "info_husband_credit_cycle");
  assert.ok(infoRow);
  assert.equal(infoRow.countsTowardBadge, false);

  // Actionable count excludes infoRow
  assert.equal(inbox.infoCount, 1);
  assert.equal(inbox.actionableCount, inbox.items.length - 1);
  // Credit card due alert has OPEN_CREDIT_REPAYMENT action
  assert.ok(
    inbox.items.some(
      (i) =>
        i.id === "fin-card-due-acc_husband_bidv_credit" &&
        i.action?.kind === "OPEN_CREDIT_REPAYMENT"
    )
  );
});

import test from "node:test";
import assert from "node:assert/strict";
import { computeMidMonthSpendVelocity } from "./spendVelocity";
import type { Category, CategoryBudget, Transaction } from "@/types/finance";

const CATEGORIES: Category[] = [
  { id: "cat_food", name: "Ăn uống", type: "EXPENSE", color: "#10b981", isDefault: true },
  { id: "cat_shop", name: "Mua sắm", type: "EXPENSE", color: "#f59e0b", isDefault: true },
];

function makeTx(id: string, date: string, amount: number, categoryId = "cat_food"): Transaction {
  return {
    id,
    date,
    amount,
    type: "EXPENSE",
    categoryId,
    accountId: "acc_1",
    memberId: "HUSBAND",
    scope: "FAMILY",
    createdAt: `${date}T10:00:00.000Z`,
    updatedAt: `${date}T10:00:00.000Z`,
  };
}

test("computeMidMonthSpendVelocity detects FAST_BURN and hot categories", () => {
  const budgets: CategoryBudget[] = [
    { categoryId: "cat_food", month: "2026-11", limitAmount: 6_000_000 },
    { categoryId: "cat_shop", month: "2026-11", limitAmount: 4_000_000 },
  ];
  const txs: Transaction[] = [
    makeTx("t1", "2026-11-03", 3_500_000, "cat_food"),
    makeTx("t2", "2026-11-08", 3_200_000, "cat_shop"),
  ];

  // Day 10/30 (33% elapsed), spent 6.7M / 10M (67% -> paceRatio ~ 2.01)
  const report = computeMidMonthSpendVelocity({
    transactions: txs,
    budgets,
    categories: CATEGORIES,
    monthKey: "2026-11",
    today: new Date(2026, 10, 10),
  });

  assert.equal(report.status, "FAST_BURN");
  assert.equal(report.baselineSource, "BUDGET");
  assert.equal(report.spentToDate, 6_700_000);
  assert.equal(report.spentPctOfBaseline, 67);
  assert.ok(report.paceRatio >= 1.8);
  assert.ok(report.hotCategories.length >= 2);
  assert.equal(report.hotCategories[0].categoryId, "cat_shop");
});

test("computeMidMonthSpendVelocity falls back to 3-month historical average when no budgets", () => {
  const txs: Transaction[] = [
    makeTx("h1", "2026-08-12", 10_000_000),
    makeTx("h2", "2026-09-12", 12_000_000),
    makeTx("h3", "2026-10-12", 14_000_000),
    makeTx("c1", "2026-11-15", 4_500_000),
  ];

  // Historical avg = 12M. On day 15/30 (50% elapsed), spent 4.5M -> ON_TRACK
  const report = computeMidMonthSpendVelocity({
    transactions: txs,
    budgets: [],
    categories: CATEGORIES,
    monthKey: "2026-11",
    today: new Date(2026, 10, 15),
  });

  assert.equal(report.baselineSource, "HISTORICAL_AVG");
  assert.equal(report.baselineTarget, 12_000_000);
  assert.equal(report.status, "ON_TRACK");
  assert.ok(report.safeDailyBudgetRemaining > 0);
});

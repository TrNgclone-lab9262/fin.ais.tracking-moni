import test from "node:test";
import assert from "node:assert/strict";
import {
  buildCoupleActivityEvents,
  coupleActivityToEcosystemAlerts,
} from "@/lib/coupleActivityAlerts";
import { DEFAULT_SETTINGS } from "@/constants/mockData";
import type { Account, Transaction } from "@/types/finance";

const REF_NOW = new Date(2026, 3, 18); // 2026-04-18

const TEST_ACCOUNTS: Account[] = [
  {
    id: "acc_bank_main",
    name: "VietinBank Chi tiêu",
    type: "BANK",
    owner: "SHARED",
    initialBalance: 20_000_000,
    currentBalance: 20_000_000,
  },
  {
    id: "acc_bidv_cc",
    name: "Thẻ tín dụng BIDV",
    type: "CREDIT_CARD",
    owner: "HUSBAND",
    creditLimit: 50_000_000,
    initialBalance: 0,
    currentBalance: 4_200_000,
  },
];

const sampleTxs: Transaction[] = [
  {
    id: "tx_big_wife",
    amount: 2_400_000,
    date: "2026-04-17",
    type: "EXPENSE",
    categoryId: "cat_shopping",
    accountId: TEST_ACCOUNTS[0].id,
    memberId: "WIFE",
    scope: "FAMILY",
    note: "Mua sắm đồ gia dụng",
    createdAt: "2026-04-17T08:00:00.000Z",
    updatedAt: "2026-04-17T08:00:00.000Z",
  },
  {
    id: "tx_repay_husband",
    amount: 4_200_000,
    date: "2026-04-18",
    type: "TRANSFER",
    categoryId: "cat_expense_other",
    accountId: TEST_ACCOUNTS[0].id,
    toAccountId: TEST_ACCOUNTS[1].id,
    memberId: "HUSBAND",
    scope: "FAMILY",
    note: "Thanh toán thẻ tín dụng BIDV",
    createdAt: "2026-04-18T09:00:00.000Z",
    updatedAt: "2026-04-18T09:00:00.000Z",
  },
  {
    id: "tx_small_wife",
    amount: 120_000,
    date: "2026-04-18",
    type: "EXPENSE",
    categoryId: "cat_food",
    accountId: TEST_ACCOUNTS[0].id,
    memberId: "WIFE",
    scope: "PERSONAL",
    note: "Ăn trưa",
    createdAt: "2026-04-18T11:30:00.000Z",
    updatedAt: "2026-04-18T11:30:00.000Z",
  },
  {
    id: "tx_old_wife",
    amount: 3_000_000,
    date: "2026-04-01",
    type: "EXPENSE",
    categoryId: "cat_shopping",
    accountId: TEST_ACCOUNTS[0].id,
    memberId: "WIFE",
    scope: "FAMILY",
    note: "Chi tiêu cũ hơn 7 ngày",
    createdAt: "2026-04-01T10:00:00.000Z",
    updatedAt: "2026-04-01T10:00:00.000Z",
  },
];

test("buildCoupleActivityEvents filters recent big expenses and debt repayments within 7 days", () => {
  const events = buildCoupleActivityEvents({
    transactions: sampleTxs,
    accounts: TEST_ACCOUNTS,
    settings: DEFAULT_SETTINGS,
    activePerspective: "ALL",
    now: REF_NOW,
  });

  assert.equal(events.length, 2);
  assert.equal(events[0].transactionId, "tx_repay_husband");
  assert.equal(events[0].kind, "DEBT_REPAYMENT");
  assert.equal(events[1].transactionId, "tx_big_wife");
  assert.equal(events[1].kind, "BIG_EXPENSE");
});

test("buildCoupleActivityEvents shows only partner activity when perspective is HUSBAND or WIFE", () => {
  const forHusband = buildCoupleActivityEvents({
    transactions: sampleTxs,
    accounts: TEST_ACCOUNTS,
    settings: DEFAULT_SETTINGS,
    activePerspective: "HUSBAND",
    now: REF_NOW,
  });
  assert.equal(forHusband.length, 1);
  assert.equal(forHusband[0].actorMember, "WIFE");

  const forWife = buildCoupleActivityEvents({
    transactions: sampleTxs,
    accounts: TEST_ACCOUNTS,
    settings: DEFAULT_SETTINGS,
    activePerspective: "WIFE",
    now: REF_NOW,
  });
  assert.equal(forWife.length, 1);
  assert.equal(forWife[0].actorMember, "HUSBAND");
});

test("coupleActivityToEcosystemAlerts outputs warning alerts with dedupeKey for bell badge visibility", () => {
  const events = buildCoupleActivityEvents({
    transactions: sampleTxs,
    accounts: TEST_ACCOUNTS,
    settings: DEFAULT_SETTINGS,
    activePerspective: "ALL",
    now: REF_NOW,
  });
  const alerts = coupleActivityToEcosystemAlerts(events);
  assert.equal(alerts.length, 2);
  assert.equal(alerts[0].severity, "warning");
  assert.equal(alerts[0].dedupeKey, "couple_act:tx_repay_husband");
});

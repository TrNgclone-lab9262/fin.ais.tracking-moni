import test from "node:test";
import assert from "node:assert/strict";
import {
  buildFloatingToastQueue,
  clearLoginSessionSnooze,
  clearSnoozedToastIds,
  getLocalDateKey,
  getOrCreateLoginSessionId,
  getSnoozedToastIds,
  rotateLoginSessionId,
  snoozeToastIdInSession,
} from "./toastSnooze";
import { createDefaultSkyOneLoan, generateMortgageSchedule } from "./mortgageEngine";
import { DEFAULT_ACCOUNTS, DEFAULT_SETTINGS } from "@/constants/mockData";
import { UnifiedDueReminder } from "./browserNotifications";

function installMockWindowStorage() {
  const store = new Map<string, string>();
  const mockStorage: Storage = {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };

  (globalThis as unknown as { window: { sessionStorage: Storage } }).window = {
    sessionStorage: mockStorage,
  };
}

test("getLocalDateKey formats YYYY-MM-DD in local time", () => {
  const d = new Date(2026, 11, 3, 9, 30, 0);
  assert.equal(getLocalDateKey(d), "2026-12-03");
});

test("persists snoozed IDs per user/session, resets on new day or re-login", () => {
  installMockWindowStorage();

  const sessHusband = getOrCreateLoginSessionId("user_husband");
  const sessWife = getOrCreateLoginSessionId("user_wife");

  snoozeToastIdInSession({
    userId: "user_husband",
    loginSessionId: sessHusband,
    dateKey: "2026-12-03",
    toastId: "rec_rent_2026-12",
  });

  // Same session + same date -> still snoozed (F5 safe)
  assert.deepEqual(
    getSnoozedToastIds({
      userId: "user_husband",
      loginSessionId: sessHusband,
      dateKey: "2026-12-03",
    }),
    ["rec_rent_2026-12"]
  );

  // Spouse account is completely independent
  assert.deepEqual(
    getSnoozedToastIds({
      userId: "user_wife",
      loginSessionId: sessWife,
      dateKey: "2026-12-03",
    }),
    []
  );

  // Next calendar day -> resets automatically to re-prompt unpaid bills
  assert.deepEqual(
    getSnoozedToastIds({
      userId: "user_husband",
      loginSessionId: sessHusband,
      dateKey: "2026-12-04",
    }),
    []
  );

  // Re-snooze then simulate logout + re-login
  snoozeToastIdInSession({
    userId: "user_husband",
    loginSessionId: sessHusband,
    dateKey: "2026-12-04",
    toastId: "skyone_due_soon_16",
  });
  const nextSession = rotateLoginSessionId("user_husband");
  assert.notEqual(nextSession, sessHusband);
  assert.deepEqual(
    getSnoozedToastIds({
      userId: "user_husband",
      loginSessionId: nextSession,
      dateKey: "2026-12-04",
    }),
    []
  );

  // Explicit clear
  snoozeToastIdInSession({
    userId: "user_husband",
    loginSessionId: nextSession,
    dateKey: "2026-12-04",
    toastId: "a",
  });
  clearSnoozedToastIds({
    userId: "user_husband",
    loginSessionId: nextSession,
    dateKey: "2026-12-04",
  });
  assert.deepEqual(
    getSnoozedToastIds({
      userId: "user_husband",
      loginSessionId: nextSession,
      dateKey: "2026-12-04",
    }),
    []
  );

  clearLoginSessionSnooze();
});

test("buildFloatingToastQueue prioritizes urgency, deduplicates SKYONE periods, and caps desktop=2 / mobile=1", () => {
  const loan = createDefaultSkyOneLoan();
  const schedule = generateMortgageSchedule(loan, "2026-12-03");

  const dueReminders: UnifiedDueReminder[] = [
    {
      id: "rec_internet_2026-12",
      source: "RECURRING_RULE",
      title: "Internet FPT",
      amount: 250000,
      dueDay: 5,
      dueDateLabel: "05/12",
      daysUntilDue: 2,
      status: "DUE_SOON",
      monthKey: "2026-12",
      accountId: DEFAULT_ACCOUNTS[0]?.id,
      rule: {
        id: "rule_net",
        name: "Internet FPT",
        amount: 250000,
        type: "EXPENSE",
        categoryId: "cat_expense_bill",
        accountId: DEFAULT_ACCOUNTS[0]?.id || "acc_1",
        memberId: "HUSBAND",
        scope: "FAMILY",
        dayOfMonth: 5,
        isActive: true,
      },
    },
    {
      id: "rec_rent_2026-12",
      source: "RECURRING_RULE",
      title: "Tiền thuê chung cư",
      amount: 6500000,
      dueDay: 1,
      dueDateLabel: "01/12",
      daysUntilDue: -2,
      status: "OVERDUE",
      monthKey: "2026-12",
      accountId: DEFAULT_ACCOUNTS[0]?.id,
      rule: {
        id: "rule_rent",
        name: "Tiền thuê chung cư",
        amount: 6500000,
        type: "EXPENSE",
        categoryId: "cat_expense_house",
        accountId: DEFAULT_ACCOUNTS[0]?.id || "acc_1",
        memberId: "HUSBAND",
        scope: "FAMILY",
        dayOfMonth: 1,
        isActive: true,
      },
    },
  ];

  const skyoneReminders = [
    {
      id: "skyone_due_soon_16",
      severity: "warning" as const,
      title: "Còn 7 ngày đến hạn kỳ #16 (2026-12-10)",
      message: "Chuẩn bị nguồn tiền thanh toán BIDV.",
      targetPeriod: 16,
    },
  ];

  const desktopRes = buildFloatingToastQueue({
    unifiedDueReminders: dueReminders,
    skyoneReminders,
    skyoneLoan: loan,
    skyoneSchedule: schedule,
    accounts: DEFAULT_ACCOUNTS,
    settings: DEFAULT_SETTINGS,
    snoozedIds: [],
    maxVisible: 2,
  });

  assert.equal(desktopRes.visible.length, 2);
  assert.equal(desktopRes.overflowCount, 1);
  assert.equal(desktopRes.visible[0].id, "rec_rent_2026-12"); // Overdue first
  assert.equal(desktopRes.visible[1].id, "rec_internet_2026-12"); // +2 days before +7 days

  const mobileRes = buildFloatingToastQueue({
    unifiedDueReminders: dueReminders,
    skyoneReminders,
    skyoneLoan: loan,
    skyoneSchedule: schedule,
    accounts: DEFAULT_ACCOUNTS,
    settings: DEFAULT_SETTINGS,
    snoozedIds: ["rec_rent_2026-12"],
    maxVisible: 1,
  });

  assert.equal(mobileRes.visible.length, 1);
  assert.equal(mobileRes.visible[0].id, "rec_internet_2026-12");
  assert.equal(mobileRes.overflowCount, 1);
  assert.equal(mobileRes.snoozedActiveCount, 1);
});

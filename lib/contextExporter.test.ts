import test from "node:test";
import assert from "node:assert/strict";
import { generateAiContextMarkdown, maskAccountNumber } from "./contextExporter";
import {
  DEFAULT_ACCOUNTS,
  DEFAULT_BUDGETS,
  DEFAULT_DEBTS,
  DEFAULT_INVESTMENTS,
  DEFAULT_RECURRING_RULES,
  DEFAULT_SAVINGS_CHALLENGES,
  DEFAULT_SAVINGS_GOALS,
  DEFAULT_SETTINGS,
  DEFAULT_TRANSACTIONS,
  TEST_SKYONE_UNIT_LABEL,
  createTestSkyOneLoan,
} from "@/constants/testFixtures";
import { DEFAULT_CATEGORIES } from "@/constants/defaultCategories";

test("maskAccountNumber masks sensitive digits and keeps last 4 characters", () => {
  assert.equal(maskAccountNumber("0000112233", true), "****2233");
  assert.equal(maskAccountNumber("383.988.999.999", true), "****9999");
  assert.equal(maskAccountNumber("0000112233", false), "0000112233");
  assert.equal(maskAccountNumber(undefined, true), "Chưa khai báo");
});

test("generateAiContextMarkdown includes verified test loan facts and masks sensitive account numbers by default", () => {
  const skyoneLoan = createTestSkyOneLoan("2026-11-18");
  const md = generateAiContextMarkdown(
    {
      accounts: DEFAULT_ACCOUNTS,
      categories: DEFAULT_CATEGORIES,
      transactions: DEFAULT_TRANSACTIONS,
      budgets: DEFAULT_BUDGETS,
      goals: DEFAULT_SAVINGS_GOALS,
      savingsChallenges: DEFAULT_SAVINGS_CHALLENGES,
      debts: DEFAULT_DEBTS,
      investments: DEFAULT_INVESTMENTS,
      recurringRules: DEFAULT_RECURRING_RULES,
      skyoneLoan,
      settings: DEFAULT_SETTINGS,
      selectedMonth: "2026-11",
      generatedAt: new Date(2026, 10, 18, 9, 0, 0),
    },
    { maskSensitiveInfo: true }
  );

  // Keeps unit code and exact test loan numbers
  assert.ok(md.includes(TEST_SKYONE_UNIT_LABEL));
  assert.ok(md.includes("1.573.480.430 đ"));
  assert.ok(md.includes("323.655.950 đ"));
  assert.ok(md.includes("1.101.436.304 đ"));
  assert.ok(md.includes("393.370.110 đ"));
  assert.ok(md.includes("28.924.273 đ"));
  assert.ok(md.includes("72.310.682 đ"));
  assert.ok(md.includes("662.226.194 đ"));

  // Masks account number (must not expose full 0000112233 when masked)
  assert.ok(md.includes("****2233"));
  assert.equal(md.includes("0000112233"), false);

  // Includes core financial sections
  assert.ok(md.includes("## 3. Tài Sản, Ví Ngân Hàng & Thẻ Tín Dụng"));
  assert.ok(md.includes("## 5. Khoản Cố Định Tự Động, Mục Tiêu, Nợ Ngoài & Đầu Tư"));
  assert.ok(md.includes("system_context.ts"));
});

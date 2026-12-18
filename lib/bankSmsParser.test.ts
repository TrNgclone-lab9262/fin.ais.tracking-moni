import test from "node:test";
import assert from "node:assert/strict";
import { parseBankSmsMessages } from "@/lib/bankSmsParser";
import { DEFAULT_CATEGORIES } from "@/constants/defaultCategories";
import type { Account } from "@/types/finance";

const TEST_ACCOUNTS: Account[] = [
  {
    id: "acc_vietin_husband",
    name: "VietinBank Lương Chồng",
    type: "BANK",
    owner: "HUSBAND",
    accountNumber: "101xxx888",
    initialBalance: 10_000_000,
    currentBalance: 12_350_000,
  },
  {
    id: "acc_tcb_wife",
    name: "Techcombank Vợ",
    type: "BANK",
    owner: "WIFE",
    accountNumber: "19034567890",
    initialBalance: 5_000_000,
    currentBalance: 35_000_000,
  },
  {
    id: "acc_bidv_bank",
    name: "BIDV Thanh toán",
    type: "BANK",
    owner: "HUSBAND",
    accountNumber: "314100012345",
    initialBalance: 8_000_000,
    currentBalance: 8_000_000,
  },
  {
    id: "acc_bidv_cc",
    name: "Thẻ tín dụng BIDV",
    type: "CREDIT_CARD",
    owner: "HUSBAND",
    accountNumber: "4321",
    creditLimit: 50_000_000,
    initialBalance: 0,
    currentBalance: 4_500_000,
  },
];

test("parseBankSmsMessages parses VietinBank expense SMS with date, account, category and clean note", () => {
  const sms =
    "VietinBank:03/11/2025 14:25|TK:101xxx888|GD:-450,000VND|SDC:12,350,000VND|ND:GRAB*GrabFood Q7";
  const result = parseBankSmsMessages(
    sms,
    TEST_ACCOUNTS,
    DEFAULT_CATEGORIES,
    "HUSBAND",
    "2025-11-20"
  );

  assert.equal(result.length, 1);
  assert.equal(result[0].amount, 450000);
  assert.equal(result[0].type, "EXPENSE");
  assert.equal(result[0].date, "2025-11-03");
  assert.equal(result[0].bankName, "VietinBank");
  assert.ok(result[0].note.includes("GRAB"));
  assert.equal(result[0].confidence, "HIGH");
});

test("parseBankSmsMessages detects income salary SMS", () => {
  const sms =
    "Techcombank TK 19034567890 GD:+28,500,000 VND luc 05/11/2025. So du: 35,000,000 VND. Noi dung: THANH TOAN LUONG THANG 11";
  const result = parseBankSmsMessages(
    sms,
    TEST_ACCOUNTS,
    DEFAULT_CATEGORIES,
    "WIFE",
    "2025-11-20"
  );

  assert.equal(result.length, 1);
  assert.equal(result[0].amount, 28500000);
  assert.equal(result[0].type, "INCOME");
  assert.equal(result[0].date, "2025-11-05");
  assert.equal(result[0].bankName, "Techcombank");
});

test("parseBankSmsMessages matches BIDV credit card expense to credit card account", () => {
  const sms =
    "BIDV The tin dung *4321 GD: -1,850,000 VND tai UNIQLO VINCOM luc 19:20 12/11/2025.";
  const result = parseBankSmsMessages(
    sms,
    TEST_ACCOUNTS,
    DEFAULT_CATEGORIES,
    "HUSBAND",
    "2025-11-20"
  );

  assert.equal(result.length, 1);
  assert.equal(result[0].amount, 1850000);
  assert.equal(result[0].type, "EXPENSE");
  const matchedAcc = TEST_ACCOUNTS.find((a) => a.id === result[0].accountId);
  assert.equal(matchedAcc?.type, "CREDIT_CARD");
});

test("parseBankSmsMessages detects credit card repayment as TRANSFER when credit card exists", () => {
  const sms =
    "BIDV: TK 314100012345 GD: -4,500,000VND ngay 18/11/2025. ND: Thanh toan the tin dung BIDV";
  const result = parseBankSmsMessages(
    sms,
    TEST_ACCOUNTS,
    DEFAULT_CATEGORIES,
    "HUSBAND",
    "2025-11-20"
  );

  assert.equal(result.length, 1);
  assert.equal(result[0].type, "TRANSFER");
  assert.equal(result[0].amount, 4500000);
  assert.ok(result[0].toAccountId);
});

test("parseBankSmsMessages parses multi-SMS batch paste and ignores noise", () => {
  const batch = [
    "SD TK 0071000999 -380,000VND luc 15-11-2025 12:05:11. SD 14,200,000VND. Ref MBVCB.88912.Highlands Coffee",
    "MoMo: Ban vua thanh toan 165.000đ cho BACH HOA XANH luc 16/11/2025",
    "Tin nhan quang cao khong co so tien",
  ].join("\n\n");

  const result = parseBankSmsMessages(
    batch,
    TEST_ACCOUNTS,
    DEFAULT_CATEGORIES,
    "WIFE",
    "2025-11-20"
  );

  assert.equal(result.length, 2);
  assert.equal(result[0].amount, 380000);
  assert.equal(result[0].date, "2025-11-15");
  assert.equal(result[1].amount, 165000);
  assert.equal(result[1].date, "2025-11-16");
});

test("parseBankSmsMessages keeps single multi-line SMS together as one transaction", () => {
  const multiLine = [
    "VietinBank",
    "TK 101xxxx888 -520,000 VND lúc 14/11/2025",
    "Số dư: 9,100,000 VND",
    "Nội dung: Thanh toán tiền điện lực EVN",
  ].join("\n");

  const result = parseBankSmsMessages(
    multiLine,
    TEST_ACCOUNTS,
    DEFAULT_CATEGORIES,
    "HUSBAND",
    "2025-11-20"
  );

  assert.equal(result.length, 1);
  assert.equal(result[0].amount, 520000);
  assert.equal(result[0].date, "2025-11-14");
  assert.ok(result[0].note.toLowerCase().includes("evn"));
});

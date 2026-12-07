import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { splitHighlightedSegments } from "./HighlightText";
import {
  DEFAULT_TABLE_DENSITY,
  TABLE_DENSITY_META,
  isValidTableDensity,
} from "./tableDensity";
import { sortTransactionsList } from "@/components/dashboard/TransactionList";
import {
  createDefaultSchedulePreferences,
  loadSchedulePreferences,
} from "@/components/skyone/schedule/scheduleTableConfig";
import { Category, Transaction } from "@/types/finance";

describe("HighlightText Vietnamese matching", () => {
  it("matches Vietnamese diacritics and đ/Đ insensitively while preserving original slices", () => {
    const segs = splitHighlightedSegments(
      "Đóng tiền điện căn A.12A.07",
      "dong tien dien"
    );
    assert.deepEqual(segs, [
      { text: "Đóng tiền điện", highlighted: true },
      { text: " căn A.12A.07", highlighted: false },
    ]);
  });

  it("highlights multiple occurrences and returns plain segment for empty query", () => {
    const empty = splitHighlightedSegments("Vàng nhẫn 9999", "   ");
    assert.deepEqual(empty, [{ text: "Vàng nhẫn 9999", highlighted: false }]);

    const multi = splitHighlightedSegments("SJC 1L - Bảo Tín SJC", "sjc");
    assert.deepEqual(multi, [
      { text: "SJC", highlighted: true },
      { text: " 1L - Bảo Tín ", highlighted: false },
      { text: "SJC", highlighted: true },
    ]);
  });
});

describe("TableDensity invariants", () => {
  it("maps 40px / 48px / 56px heights and validates stored density tokens", () => {
    assert.equal(DEFAULT_TABLE_DENSITY, "REGULAR");
    assert.equal(TABLE_DENSITY_META.CONDENSED.rowHeightPx, 40);
    assert.equal(TABLE_DENSITY_META.REGULAR.rowHeightPx, 48);
    assert.equal(TABLE_DENSITY_META.RELAXED.rowHeightPx, 56);
    assert.equal(isValidTableDensity("CONDENSED"), true);
    assert.equal(isValidTableDensity("RELAXED"), true);
    assert.equal(isValidTableDensity("INVALID"), false);
  });
});

describe("sortTransactionsList full-dataset sorting", () => {
  const categories: Category[] = [
    { id: "cat_food", name: "Ăn uống", type: "EXPENSE", icon: "Utensils", color: "#ef4444" },
    { id: "cat_salary", name: "Lương", type: "INCOME", icon: "Wallet", color: "#10b981" },
  ];
  const getCat = (id: string) => categories.find((c) => c.id === id);

  const sampleTxs: Transaction[] = [
    {
      id: "tx_1",
      type: "EXPENSE",
      amount: 150000,
      categoryId: "cat_food",
      accountId: "acc_1",
      memberId: "HUSBAND",
      scope: "PERSONAL",
      date: "2026-12-01",
      note: "Bún bò",
      createdAt: "2026-12-01T08:00:00Z",
      updatedAt: "2026-12-01T08:00:00Z",
    },
    {
      id: "tx_2",
      type: "INCOME",
      amount: 25000000,
      categoryId: "cat_salary",
      accountId: "acc_1",
      memberId: "HUSBAND",
      scope: "FAMILY",
      date: "2026-12-05",
      note: "Lương tháng 12",
      createdAt: "2026-12-05T09:00:00Z",
      updatedAt: "2026-12-05T09:00:00Z",
    },
    {
      id: "tx_3",
      type: "EXPENSE",
      amount: 450000,
      categoryId: "cat_food",
      accountId: "acc_1",
      memberId: "WIFE",
      scope: "FAMILY",
      date: "2026-12-03",
      note: "Siêu thị",
      createdAt: "2026-12-03T18:00:00Z",
      updatedAt: "2026-12-03T18:00:00Z",
    },
  ];

  it("sorts by amount descending and ascending without mutating input", () => {
    const desc = sortTransactionsList(sampleTxs, "amount", "desc", getCat);
    assert.deepEqual(
      desc.map((t) => t.id),
      ["tx_2", "tx_3", "tx_1"]
    );

    const asc = sortTransactionsList(sampleTxs, "amount", "asc", getCat);
    assert.deepEqual(
      asc.map((t) => t.id),
      ["tx_1", "tx_3", "tx_2"]
    );
    assert.deepEqual(
      sampleTxs.map((t) => t.id),
      ["tx_1", "tx_2", "tx_3"]
    );
  });

  it("sorts by Vietnamese category and note labels", () => {
    const byCatAsc = sortTransactionsList(sampleTxs, "category", "asc", getCat);
    assert.equal(byCatAsc[0].categoryId, "cat_food");
    assert.equal(byCatAsc[2].categoryId, "cat_salary");
  });
});

describe("SkyOne schedule preferences backward compatibility", () => {
  it("defaults density to REGULAR and preserves fallback in non-browser context", () => {
    const defaults = createDefaultSchedulePreferences();
    assert.equal(defaults.density, "REGULAR");

    const loaded = loadSchedulePreferences("test_contract");
    assert.equal(loaded.density, "REGULAR");
  });
});

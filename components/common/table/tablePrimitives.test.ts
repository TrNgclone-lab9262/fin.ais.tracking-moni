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
  DEFAULT_SAVED_FLASH_DURATION_MS,
  createSavedFlashKey,
} from "./useSavedCellFlash";
import {
  computeRangeSelection,
  computeToggleAllSelection,
} from "./useRowSelection";
import {
  applyQuickStatusTab,
  buildMonthlyScheduleCsvData,
  buildYearlyScheduleCsvData,
  ColumnPreference,
  computeScheduleStatusCounts,
  createDefaultSchedulePreferences,
  findPageForSchedulePeriod,
  getActiveQuickStatusTab,
  loadSchedulePreferences,
  loadScheduleViews,
  sanitizeColumns,
  SCHEDULE_COLUMN_METAS,
} from "@/components/skyone/schedule/scheduleTableConfig";
import {
  buildPaginationPages,
  computePaginationSlice,
  isValidTablePageSize,
} from "./tablePagination";
import { nextKeyboardRowIndex } from "./tableKeyboard";
import { buildUtf8CsvContent, escapeCsvCellSafe } from "@/lib/tableCsv";
import type { MortgageScheduleRow } from "@/lib/mortgageEngine";
import { Category, Transaction } from "@/types/finance";

describe("HighlightText Vietnamese matching", () => {
  it("matches Vietnamese diacritics and đ/Đ insensitively while preserving original slices", () => {
    const segs = splitHighlightedSegments(
      "Đóng tiền điện căn B.08.02",
      "dong tien dien"
    );
    assert.deepEqual(segs, [
      { text: "Đóng tiền điện", highlighted: true },
      { text: " căn B.08.02", highlighted: false },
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

describe("Inline confirmation flash keys", () => {
  it("creates deterministic cell/row flash keys and exposes sensible duration", () => {
    assert.equal(createSavedFlashKey(16, "principal"), "16:principal");
    assert.equal(createSavedFlashKey("tx_99"), "tx_99");
    assert.ok(DEFAULT_SAVED_FLASH_DURATION_MS >= 1200);
  });
});

describe("Multi-select range and toggle-all helpers", () => {
  const ordered = ["r1", "r2", "r3", "r4", "r5"];

  it("selects and deselects contiguous ranges with Shift+Click", () => {
    const first = computeRangeSelection({
      currentSelectedIds: [],
      orderedVisibleIds: ordered,
      targetId: "r2",
      anchorId: null,
      shiftKey: false,
    });
    assert.deepEqual(first.nextSelectedIds, ["r2"]);
    assert.equal(first.nextAnchorId, "r2");

    const rangeSelect = computeRangeSelection({
      currentSelectedIds: first.nextSelectedIds,
      orderedVisibleIds: ordered,
      targetId: "r4",
      anchorId: first.nextAnchorId,
      shiftKey: true,
    });
    assert.deepEqual(rangeSelect.nextSelectedIds, ["r2", "r3", "r4"]);

    const rangeDeselect = computeRangeSelection({
      currentSelectedIds: ["r1", "r2", "r3", "r4", "r5"],
      orderedVisibleIds: ordered,
      targetId: "r2",
      anchorId: "r4",
      shiftKey: true,
    });
    assert.deepEqual(rangeDeselect.nextSelectedIds, ["r1", "r5"]);
  });

  it("toggles all visible IDs without clobbering selections from other pages", () => {
    const page1 = ["r1", "r2"];
    const withPage2Selected = ["r9"];
    const selectedAll = computeToggleAllSelection(withPage2Selected, page1);
    assert.deepEqual(selectedAll, ["r9", "r1", "r2"]);

    const clearedPage1 = computeToggleAllSelection(selectedAll, page1);
    assert.deepEqual(clearedPage1, ["r9"]);
  });
});

describe("TablePagination helpers", () => {
  it("validates supported page sizes and clamps out-of-range slices", () => {
    assert.equal(isValidTablePageSize(10), true);
    assert.equal(isValidTablePageSize(25), true);
    assert.equal(isValidTablePageSize(50), true);
    assert.equal(isValidTablePageSize(100), true);
    assert.equal(isValidTablePageSize(15), false);

    const clamped = computePaginationSlice(42, 99, 25);
    assert.deepEqual(clamped, {
      safePage: 2,
      totalPages: 2,
      startIndex: 25,
      endIndex: 42,
      displayStart: 26,
      displayEnd: 42,
    });

    const empty = computePaginationSlice(0, 3, 25);
    assert.equal(empty.safePage, 1);
    assert.equal(empty.totalPages, 1);
    assert.equal(empty.displayStart, 0);
    assert.equal(empty.displayEnd, 0);
  });

  it("builds windowed pagination items with ellipsis for large page counts", () => {
    assert.deepEqual(buildPaginationPages(1, 5), [1, 2, 3, 4, 5]);
    assert.deepEqual(buildPaginationPages(1, 12), [1, 2, "ellipsis", 12]);
    assert.deepEqual(buildPaginationPages(6, 12), [1, "ellipsis", 5, 6, 7, "ellipsis", 12]);
    assert.deepEqual(buildPaginationPages(12, 12), [1, "ellipsis", 11, 12]);
  });
});

describe("Power-user keyboard row navigation", () => {
  it("handles empty lists, initial stepping, wrapping, and out-of-range fallback", () => {
    assert.equal(nextKeyboardRowIndex(0, "next", 0), -1);
    assert.equal(nextKeyboardRowIndex(-1, "next", 4), 0);
    assert.equal(nextKeyboardRowIndex(-1, "prev", 4), 3);
    assert.equal(nextKeyboardRowIndex(0, "prev", 4), 3);
    assert.equal(nextKeyboardRowIndex(3, "next", 4), 0);
    assert.equal(nextKeyboardRowIndex(1, "next", 4), 2);
    assert.equal(nextKeyboardRowIndex(99, "next", 4), 0);
  });
});

describe("UTF-8 BOM CSV builder and CWE-1236 defense", () => {
  it("prefixes formula characters and quotes commas/quotes properly", () => {
    assert.equal(escapeCsvCellSafe("=SUM(A1:A2)"), "'=SUM(A1:A2)");
    assert.equal(escapeCsvCellSafe("+cmd|' /C calc'!A0"), "'+cmd|' /C calc'!A0");
    assert.equal(escapeCsvCellSafe("-123"), "'-123");
    assert.equal(escapeCsvCellSafe("@malicious"), "'@malicious");
    assert.equal(escapeCsvCellSafe('Ghi chú "VIP", tầng 8'), '"Ghi chú ""VIP"", tầng 8"');
    assert.equal(escapeCsvCellSafe(null), "");
  });

  it("prepends UTF-8 BOM and joins CRLF lines cleanly", () => {
    const csv = buildUtf8CsvContent(
      ["Ngày", "Số tiền", "Ghi chú"],
      [["2026-12-11", 500000, "=1+1"]]
    );
    assert.ok(csv.startsWith("\uFEFF"));
    assert.equal(csv, "\uFEFFNgày,Số tiền,Ghi chú\r\n2026-12-11,500000,'=1+1");
  });
});

function makeScheduleRow(
  overrides: Partial<MortgageScheduleRow> & { period: number }
): MortgageScheduleRow {
  return {
    dueDate: "2025-10-10",
    monthKey: "2025-10",
    yearIndex: 1,
    stage: "FIXED",
    appliedRate: 5.5,
    isCustomRateAdjusted: false,
    openingBalance: 700000000,
    principal: 3056000,
    interest: 3187032,
    totalPayment: 6243032,
    prepaidInPeriod: 0,
    disbursedInPeriod: 0,
    closingBalance: 696944000,
    cumulativePrincipalPaid: 3056000,
    cumulativeInterestPaid: 3187032,
    status: "UPCOMING",
    daysUntilDue: 15,
    dayCountUsed: 30,
    interestStartDate: "2025-09-10",
    isDateOrderInvalid: false,
    isVerified: false,
    ...overrides,
  };
}

describe("SkyOne schedule v3 defaults, 2-status quick tabs, jump & CSV builders", () => {
  it("uses 56px actions column default, sanitizes columns, and returns 0 default saved views", () => {
    assert.equal(SCHEDULE_COLUMN_METAS.actions.defaultWidth, 56);
    assert.deepEqual(loadScheduleViews("test_contract"), []);

    const rawCols: ColumnPreference[] = [
      { id: "period", visible: true, width: 92, pin: "left" },
      { id: "principal", visible: true, width: 120, pin: "none" },
      { id: "status", visible: true, width: 118, pin: "none" },
      { id: "actions", visible: true, width: 56, pin: "none" },
    ];
    const sanitized = sanitizeColumns(rawCols);
    assert.equal(sanitized[0].id, "period");
    assert.equal(sanitized[0].pin, "left");
    assert.equal(sanitized.find((c) => c.id === "actions")?.width, 56);
  });

  it("computes 2-status tab counts and toggles quick tabs while preserving non-status filters", () => {
    const rows: MortgageScheduleRow[] = [
      makeScheduleRow({ period: 1, status: "PAID", isVerified: true, isCashflowOverridden: true }),
      makeScheduleRow({ period: 2, status: "PAID", isVerified: false }),
      makeScheduleRow({ period: 3, status: "OVERDUE", daysUntilDue: -3 }),
      makeScheduleRow({ period: 4, status: "DUE_SOON", daysUntilDue: 2 }),
      makeScheduleRow({ period: 5, status: "UPCOMING" }),
    ];
    const counts = computeScheduleStatusCounts(rows, { 5: "Ghi chú riêng" });
    assert.deepEqual(counts, {
      ALL: 5,
      PAID: 2,
      UPCOMING: 3,
    });

    const baseFilters = [{ id: "f_yr", field: "year" as const, value: "1" }];
    const withPaid = applyQuickStatusTab(baseFilters, "PAID");
    assert.equal(getActiveQuickStatusTab(withPaid), "PAID");
    assert.equal(withPaid.some((f) => f.field === "year" && f.value === "1"), true);

    const withUpcoming = applyQuickStatusTab(withPaid, "UPCOMING");
    assert.equal(getActiveQuickStatusTab(withUpcoming), "UPCOMING");
    assert.equal(
      withUpcoming.some((f) => f.field === "status" && f.value === "UPCOMING"),
      true
    );

    const resetAll = applyQuickStatusTab(withUpcoming, "ALL");
    assert.deepEqual(resetAll, baseFilters);
    assert.equal(getActiveQuickStatusTab(resetAll), "ALL");
  });

  it("finds target page and index for period jump or returns null when missing", () => {
    const rows = Array.from({ length: 60 }, (_, idx) =>
      makeScheduleRow({ period: idx + 1 })
    );
    assert.deepEqual(findPageForSchedulePeriod(rows, 26, 25), {
      page: 2,
      index: 25,
    });
    assert.equal(findPageForSchedulePeriod(rows, 999, 25), null);
  });

  it("builds 13-column monthly and yearly CSV matrices with 2-status labels and privacy masking", () => {
    const rows = [
      makeScheduleRow({
        period: 1,
        dueDate: "2025-10-10",
        status: "PAID",
        isVerified: true,
        isCashflowOverridden: true,
        overrideNote: "=formula_note",
      }),
      makeScheduleRow({
        period: 2,
        dueDate: "2025-11-10",
        status: "OVERDUE",
      }),
    ];
    const unmasked = buildMonthlyScheduleCsvData(rows, {}, false);
    assert.equal(unmasked.headers.length, 13);
    assert.equal(unmasked.headers[0], "Kỳ");
    assert.equal(unmasked.rows[0][0], "#1");
    assert.equal(unmasked.rows[0][7], 3056000);
    assert.equal(unmasked.rows[0][11], "Đã đóng");
    assert.equal(unmasked.rows[0][12], "=formula_note");
    assert.equal(unmasked.rows[1][11], "Chưa đến kỳ");

    const masked = buildMonthlyScheduleCsvData(rows, {}, true);
    assert.equal(masked.rows[0][7], "******");
    assert.equal(masked.rows[0][12], "[Đã ẩn]");

    const yearly = buildYearlyScheduleCsvData(
      [
        {
          label: "Năm 1",
          openingBalance: 700000000,
          principalPaid: 36000000,
          interestPaid: 38000000,
          totalPaid: 74000000,
          endingBalance: 664000000,
          equityPercent: 32.45,
        },
      ],
      false
    );
    assert.equal(yearly.headers[0], "Năm vay");
    assert.deepEqual(yearly.rows[0], [
      "Năm 1",
      700000000,
      36000000,
      38000000,
      74000000,
      664000000,
      32.5,
    ]);
  });
});




"use client";

import React, { useMemo, useRef, useState } from "react";
import { Plus, Trash2, Pencil, X, Copy, ClipboardCopy, Search, Download } from "lucide-react";
import { DebtItem } from "@/types/finance";
import { formatVNDMasked, formatDateVN } from "@/lib/formatters";
import { downloadUtf8Csv } from "@/lib/tableCsv";
import { HorizontalCardCarousel } from "@/components/common/MotionPrimitives";
import {
  ActiveFilterChipItem,
  ActiveFilterChips,
  HighlightText,
  QuickStatusTabs,
  RowActionMenu,
  SortableHeaderCell,
  SortDirection,
  TableColumnToggleItem,
  TableDisplayOptionsPopover,
  TableEmptyState,
  TablePagination,
  TableStickyFooter,
  ToolbarIconButton,
  TableDensity,
  useTableKeyboardNavigation,
  useTablePagination,
} from "@/components/common/table";
import {
  DebtColumnId,
  DebtSortField,
  DEFAULT_DEBT_COLUMNS,
  DEFAULT_DEBT_COL_VISIBILITY,
} from "./debtsInvestConfig";

function getDueUrgencyInfo(dueDate?: string): { label: string; className: string } | null {
  if (!dueDate) return null;
  const due = new Date(`${dueDate}T00:00:00`);
  if (Number.isNaN(due.getTime())) return null;
  const now = new Date();
  const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffDays = Math.round((due.getTime() - todayMidnight.getTime()) / 86_400_000);
  if (diffDays < 0) {
    return {
      label: `Quá hạn ${Math.abs(diffDays)} ngày`,
      className: "text-rose-600 dark:text-rose-400 font-bold",
    };
  }
  if (diffDays === 0) {
    return {
      label: "Đến hạn hôm nay",
      className: "text-amber-700 dark:text-amber-300 font-bold",
    };
  }
  if (diffDays <= 14) {
    return {
      label: `Còn ${diffDays} ngày`,
      className: "text-amber-700 dark:text-amber-300 font-semibold",
    };
  }
  return null;
}

interface DebtsSectionProps {
  debts: DebtItem[];
  isPrivacyMode: boolean;
  density: TableDensity;
  onDensityChange: (density: TableDensity) => void;
  densityConfig: {
    textSizeClass: string;
    headerPaddingClass: string;
    cellPaddingClass: string;
  };
  debtColVisibility: Record<DebtColumnId, boolean>;
  onToggleDebtCol: (colId: string) => void;
  onResetDebtCols: () => void;
  onOpenAddDebt: () => void;
  onOpenEditDebt: (debt: DebtItem) => void;
  onDuplicateDebt: (debt: DebtItem) => void;
  onCopyDebtSummary: (debt: DebtItem) => void;
  onOpenPayDebt: (debt: DebtItem) => void;
  onRequestDeleteDebt: (id: string) => void;
  onFlashNotice: (msg: string) => void;
}

export function DebtsSection({
  debts,
  isPrivacyMode,
  density,
  onDensityChange,
  densityConfig,
  debtColVisibility,
  onToggleDebtCol,
  onResetDebtCols,
  onOpenAddDebt,
  onOpenEditDebt,
  onDuplicateDebt,
  onCopyDebtSummary,
  onOpenPayDebt,
  onRequestDeleteDebt,
  onFlashNotice,
}: DebtsSectionProps) {
  const [debtQuickTab, setDebtQuickTab] = useState<"ALL" | "BORROW" | "LEND" | "PAID">("ALL");
  const [debtSearch, setDebtSearch] = useState("");
  const [debtSortField, setDebtSortField] = useState<DebtSortField>("dueDate");
  const [debtSortDir, setDebtSortDir] = useState<SortDirection>("asc");
  const [isDebtShortcutsOpen, setIsDebtShortcutsOpen] = useState(false);
  const debtSearchInputRef = useRef<HTMLInputElement>(null);

  const debtTotals = useMemo(() => {
    const borrowRemaining = debts
      .filter((d) => d.type !== "LEND" && d.status === "ACTIVE")
      .reduce((s, d) => s + Math.max(0, d.totalAmount - d.paidAmount), 0);
    const lendRemaining = debts
      .filter((d) => d.type === "LEND" && d.status === "ACTIVE")
      .reduce((s, d) => s + Math.max(0, d.totalAmount - d.paidAmount), 0);
    const totalPaid = debts.reduce((sum, d) => sum + d.paidAmount, 0);
    return { borrowRemaining, lendRemaining, totalPaid };
  }, [debts]);

  const debtColumnToggleItems = useMemo<TableColumnToggleItem[]>(
    () =>
      DEFAULT_DEBT_COLUMNS.map((c) => ({
        ...c,
        visible: debtColVisibility[c.id as DebtColumnId] ?? DEFAULT_DEBT_COL_VISIBILITY[c.id as DebtColumnId],
      })),
    [debtColVisibility]
  );

  const debtTotalCols =
    (["type", "name", "totalAmount", "remaining", "dueDate", "interestRate", "status"] as DebtColumnId[]).filter(
      (c) => debtColVisibility[c]
    ).length + 1;
  const debtLeadingColSpan = (debtColVisibility.type ? 1 : 0) + 1;
  const debtTrailingColSpan =
    (debtColVisibility.dueDate ? 1 : 0) +
    (debtColVisibility.interestRate ? 1 : 0) +
    (debtColVisibility.status ? 1 : 0) +
    1;

  const debtTabCounts = useMemo(() => {
    const q = debtSearch.trim().toLowerCase();
    const counts = { ALL: 0, BORROW: 0, LEND: 0, PAID: 0 };
    for (const d of debts) {
      if (q) {
        const hay = `${d.name} ${d.type === "LEND" ? "cho vay" : "đi vay"}`.toLowerCase();
        if (!hay.includes(q)) continue;
      }
      counts.ALL += 1;
      const remaining = Math.max(0, d.totalAmount - d.paidAmount);
      const isPaid = d.status === "PAID" || remaining === 0;
      if (isPaid) {
        counts.PAID += 1;
      } else if (d.type === "LEND") {
        counts.LEND += 1;
      } else {
        counts.BORROW += 1;
      }
    }
    return counts;
  }, [debts, debtSearch]);

  const sortedDebts = useMemo(() => {
    const q = debtSearch.trim().toLowerCase();
    const filtered = debts.filter((d) => {
      const remaining = Math.max(0, d.totalAmount - d.paidAmount);
      const isPaid = d.status === "PAID" || remaining === 0;
      if (debtQuickTab === "PAID" && !isPaid) return false;
      if (debtQuickTab === "BORROW" && (isPaid || d.type === "LEND")) return false;
      if (debtQuickTab === "LEND" && (isPaid || d.type !== "LEND")) return false;
      if (q) {
        const hay = `${d.name} ${d.type === "LEND" ? "cho vay" : "đi vay"}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const dir = debtSortDir === "asc" ? 1 : -1;
    return [...filtered].sort((a, b) => {
      let cmp = 0;
      if (debtSortField === "name") {
        cmp = a.name.localeCompare(b.name, "vi");
      } else if (debtSortField === "totalAmount") {
        cmp = a.totalAmount - b.totalAmount;
      } else if (debtSortField === "remaining") {
        cmp = Math.max(0, a.totalAmount - a.paidAmount) - Math.max(0, b.totalAmount - b.paidAmount);
      } else if (debtSortField === "interestRate") {
        cmp = a.interestRate - b.interestRate;
      } else {
        cmp = (a.dueDate || "").localeCompare(b.dueDate || "");
      }
      if (cmp !== 0) return cmp * dir;
      return a.name.localeCompare(b.name, "vi");
    });
  }, [debts, debtQuickTab, debtSearch, debtSortField, debtSortDir]);

  const {
    currentPage: debtPage,
    setCurrentPage: setDebtPage,
    pageSize: debtPageSize,
    setPageSize: setDebtPageSize,
    totalPages: debtTotalPages,
    startIndex: debtStartIndex,
    endIndex: debtEndIndex,
  } = useTablePagination("debts", sortedDebts.length, 25);

  const paginatedDebts = useMemo(
    () => sortedDebts.slice(debtStartIndex, debtEndIndex),
    [sortedDebts, debtStartIndex, debtEndIndex]
  );

  const handleSortDebts = (field: DebtSortField) => {
    if (debtSortField === field) {
      setDebtSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setDebtSortField(field);
      setDebtSortDir(field === "name" || field === "dueDate" ? "asc" : "desc");
    }
    setDebtPage(1);
  };

  const debtActiveChips = useMemo<ActiveFilterChipItem[]>(() => {
    const chips: ActiveFilterChipItem[] = [];
    const tabLabels: Record<typeof debtQuickTab, string> = {
      ALL: "Tất cả",
      BORROW: "Đi vay",
      LEND: "Cho vay",
      PAID: "Đã tất toán",
    };
    if (debtQuickTab !== "ALL") {
      chips.push({
        id: "tab",
        label: "Nhóm",
        value: tabLabels[debtQuickTab],
        onRemove: () => {
          setDebtQuickTab("ALL");
          setDebtPage(1);
        },
      });
    }
    if (debtSearch.trim()) {
      chips.push({
        id: "search",
        label: "Từ khóa",
        value: debtSearch.trim(),
        onRemove: () => {
          setDebtSearch("");
          setDebtPage(1);
        },
      });
    }
    return chips;
  }, [debtQuickTab, debtSearch, setDebtPage]);

  const handleResetDebtFilters = () => {
    setDebtQuickTab("ALL");
    setDebtSearch("");
    setDebtPage(1);
  };

  const allDebtSummary = useMemo(() => {
    const totalOriginal = sortedDebts.reduce((s, d) => s + d.totalAmount, 0);
    const totalRemaining = sortedDebts.reduce(
      (s, d) => s + Math.max(0, d.totalAmount - d.paidAmount),
      0
    );
    const totalPaid = sortedDebts.reduce((s, d) => s + d.paidAmount, 0);
    return { totalOriginal, totalRemaining, totalPaid };
  }, [sortedDebts]);

  const visibleDebtIds = useMemo(() => paginatedDebts.map((d) => d.id), [paginatedDebts]);

  const { focusedRowId: focusedDebtId } = useTableKeyboardNavigation({
    rowIds: visibleDebtIds,
    searchInputRef: debtSearchInputRef,
    onOpenRow: (id) => {
      const target = paginatedDebts.find((d) => d.id === id);
      if (target) onOpenEditDebt(target);
    },
    onToggleShortcutsHelp: () => setIsDebtShortcutsOpen((prev) => !prev),
  });

  const handleExportDebtsCsv = () => {
    if (sortedDebts.length === 0) return;
    const headers = [
      "Mã khoản nợ",
      "Phân loại",
      "Tên khoản nợ",
      "Tổng giá trị (VND)",
      "Đã trả/thu (VND)",
      "Còn lại (VND)",
      "Lãi suất (%/năm)",
      "Ngày đáo hạn",
      "Trạng thái",
    ];
    const rows = sortedDebts.map((d) => {
      const remaining = Math.max(0, d.totalAmount - d.paidAmount);
      const isPaid = d.status === "PAID" || remaining === 0;
      return [
        d.id,
        d.type === "LEND" ? "Cho vay" : "Đi vay",
        d.name,
        isPrivacyMode ? "***" : d.totalAmount,
        isPrivacyMode ? "***" : d.paidAmount,
        isPrivacyMode ? "***" : remaining,
        d.interestRate,
        d.dueDate || "",
        isPaid ? "Hoàn tất" : "Đang hiệu lực",
      ];
    });
    downloadUtf8Csv(
      `home_moni_so_no_${new Date().toISOString().slice(0, 10)}.csv`,
      headers,
      rows
    );
    onFlashNotice(`Đã xuất CSV ${sortedDebts.length} khoản nợ ✓`);
  };

  return (
    <section className="space-y-4">
      {/* Mobile KPI Carousel (< md) */}
      <div className="md:hidden space-y-2.5">
        <HorizontalCardCarousel
          itemCount={3}
          ariaLabel="Tóm tắt công nợ"
          slideLabels={["Đi vay", "Cho vay", "Đã xử lý"]}
        >
          <div className="w-[78%] shrink-0 snap-center rounded-xl p-3.5 bg-white dark:bg-slate-900 border border-[#DCE4EE] dark:border-slate-800 shadow-xs">
            <span className="text-[11px] font-bold text-rose-600 dark:text-rose-400 uppercase tracking-wider block">
              Đi vay còn phải trả
            </span>
            <span className="text-lg font-black text-rose-600 dark:text-rose-400 mt-1 block tabular-nums">
              {formatVNDMasked(debtTotals.borrowRemaining, isPrivacyMode)}
            </span>
          </div>
          <div className="w-[78%] shrink-0 snap-center rounded-xl p-3.5 bg-white dark:bg-slate-900 border border-[#DCE4EE] dark:border-slate-800 shadow-xs">
            <span className="text-[11px] font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider block">
              Cho vay chờ thu hồi
            </span>
            <span className="text-lg font-black text-blue-600 dark:text-blue-400 mt-1 block tabular-nums">
              {formatVNDMasked(debtTotals.lendRemaining, isPrivacyMode)}
            </span>
          </div>
          <div className="w-[78%] shrink-0 snap-center rounded-xl p-3.5 bg-white dark:bg-slate-900 border border-[#DCE4EE] dark:border-slate-800 shadow-xs">
            <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider block">
              Đã thanh toán / thu hồi
            </span>
            <span className="text-lg font-black text-emerald-600 dark:text-emerald-400 mt-1 block tabular-nums">
              {formatVNDMasked(debtTotals.totalPaid, isPrivacyMode)}
            </span>
          </div>
        </HorizontalCardCarousel>

        <button
          type="button"
          onClick={onOpenAddDebt}
          className="w-full min-h-[44px] flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-xs tap-spring transition-all cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Thêm khoản nợ</span>
        </button>
      </div>

      {/* Desktop KPI Bar (md+) */}
      <div className="hidden md:flex bg-white dark:bg-slate-900 rounded-xl p-6 border border-[#DCE4EE] dark:border-slate-800 shadow-xs items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-10">
          <div>
            <span className="text-xs font-bold text-rose-600 dark:text-rose-400 uppercase tracking-wider block">
              Đi vay còn phải trả
            </span>
            <span className="text-2xl font-black text-rose-600 dark:text-rose-400 mt-0.5 block tabular-nums">
              {formatVNDMasked(debtTotals.borrowRemaining, isPrivacyMode)}
            </span>
          </div>
          <div>
            <span className="text-xs font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider block">
              Cho vay chờ thu hồi
            </span>
            <span className="text-2xl font-black text-blue-600 dark:text-blue-400 mt-0.5 block tabular-nums">
              {formatVNDMasked(debtTotals.lendRemaining, isPrivacyMode)}
            </span>
          </div>
          <div>
            <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider block">
              Đã thanh toán / thu hồi
            </span>
            <span className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-0.5 block tabular-nums">
              {formatVNDMasked(debtTotals.totalPaid, isPrivacyMode)}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenAddDebt}
          className="flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-md text-sm font-bold shadow-xs tap-spring transition-all cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Thêm khoản nợ</span>
        </button>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-xl border border-[#DCE4EE] dark:border-slate-800 shadow-xs overflow-hidden">
        <div className="px-4 pt-2 pb-3 border-b border-slate-100 dark:border-slate-800 space-y-2.5 bg-slate-50/40 dark:bg-slate-900">
          <QuickStatusTabs
            accentTone="blue"
            ariaLabel="Lọc nhanh khoản vay và cho vay"
            activeId={debtQuickTab}
            onChange={(id) => {
              setDebtQuickTab(id as "ALL" | "BORROW" | "LEND" | "PAID");
              setDebtPage(1);
            }}
            items={[
              { id: "ALL", label: "Tất cả", count: debtTabCounts.ALL },
              { id: "BORROW", label: "Đi vay", count: debtTabCounts.BORROW },
              { id: "LEND", label: "Cho vay", count: debtTabCounts.LEND },
              { id: "PAID", label: "Đã tất toán", count: debtTabCounts.PAID },
            ]}
          />
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[200px]">
              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  ref={debtSearchInputRef}
                  type="text"
                  value={debtSearch}
                  onChange={(e) => {
                    setDebtSearch(e.target.value);
                    setDebtPage(1);
                  }}
                  placeholder="Tìm tên khoản nợ... (/)"
                  aria-label="Tìm tên khoản nợ"
                  className="w-full min-h-[44px] sm:min-h-0 sm:h-8 pl-8 pr-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-base sm:text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 outline-none focus:border-blue-500"
                />
                {debtSearch && (
                  <button
                    type="button"
                    onClick={() => {
                      setDebtSearch("");
                      setDebtPage(1);
                    }}
                    aria-label="Xóa từ khóa tìm khoản nợ"
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                {sortedDebts.length}/{debts.length} khoản
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              {sortedDebts.length > 0 && (
                <ToolbarIconButton
                  icon={Download}
                  tooltip={isPrivacyMode ? "Xuất CSV (Đang ẩn số tiền)" : "Xuất CSV sổ công nợ"}
                  accentTone="blue"
                  onClick={handleExportDebtsCsv}
                />
              )}
              <div className="hidden md:inline-flex">
                <TableDisplayOptionsPopover
                  accentTone="blue"
                  density={density}
                  onDensityChange={onDensityChange}
                  columns={debtColumnToggleItems}
                  onToggleColumn={onToggleDebtCol}
                  onResetColumns={onResetDebtCols}
                  isOpen={isDebtShortcutsOpen ? true : undefined}
                  onOpenChange={setIsDebtShortcutsOpen}
                />
              </div>
            </div>
          </div>
          {/* Mobile Quick Sort Strip (< md) */}
          <div className="md:hidden flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-0.5">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 shrink-0">
              Sắp xếp:
            </span>
            {(
              [
                { field: "dueDate", dir: "asc", label: "Đáo hạn gần nhất" },
                { field: "remaining", dir: "desc", label: "Còn nợ nhiều" },
                { field: "interestRate", dir: "desc", label: "Lãi cao" },
                { field: "name", dir: "asc", label: "Tên A-Z" },
              ] as const
            ).map((opt) => {
              const active = debtSortField === opt.field && debtSortDir === opt.dir;
              return (
                <button
                  key={opt.field}
                  type="button"
                  onClick={() => {
                    setDebtSortField(opt.field);
                    setDebtSortDir(opt.dir);
                    setDebtPage(1);
                  }}
                  className={`shrink-0 min-h-[34px] px-2.5 py-1 rounded-lg border text-[11px] font-bold whitespace-nowrap cursor-pointer ${
                    active
                      ? "bg-blue-600 border-blue-600 text-white"
                      : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
          <ActiveFilterChips
            chips={debtActiveChips}
            onClearAll={handleResetDebtFilters}
            accentTone="blue"
          />
        </div>

        {/* Mobile Debts Dual-View Card List (< md) */}
        <div className="md:hidden p-3 space-y-2.5">
          {sortedDebts.length === 0 ? (
            <TableEmptyState
              compact
              accentTone="blue"
              mode={debtActiveChips.length > 0 ? "filtered" : "empty"}
              title={
                debtActiveChips.length > 0
                  ? "Không tìm thấy khoản nợ nào khớp bộ lọc"
                  : "Chưa có khoản vay hoặc cho vay nào"
              }
              description={
                debtActiveChips.length > 0
                  ? "Thử đặt lại bộ lọc trạng thái hoặc xóa từ khóa tìm kiếm."
                  : "Thêm khoản vay hoặc cho vay đầu tiên để theo dõi dư nợ và lịch đáo hạn."
              }
              onResetFilters={debtActiveChips.length > 0 ? handleResetDebtFilters : undefined}
              primaryAction={{
                label: "Thêm khoản nợ",
                onClick: onOpenAddDebt,
              }}
            />
          ) : (
            <>
              {paginatedDebts.map((d) => {
                const remaining = Math.max(0, d.totalAmount - d.paidAmount);
                const isPaid = d.status === "PAID" || remaining === 0;
                const isLend = d.type === "LEND";
                const progressPct =
                  d.totalAmount > 0
                    ? Math.min(100, Math.round((d.paidAmount / d.totalAmount) * 100))
                    : 0;
                const urgency = !isPaid ? getDueUrgencyInfo(d.dueDate) : null;

                return (
                  <article
                    key={`mobile-debt-${d.id}`}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="min-w-0 space-y-0.5">
                        <h4 className="text-sm font-extrabold text-slate-900 dark:text-white leading-snug">
                          <HighlightText text={d.name} query={debtSearch} />
                        </h4>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                          <span
                            className={
                              isLend
                                ? "font-bold text-blue-600 dark:text-blue-400"
                                : "font-bold text-rose-600 dark:text-rose-400"
                            }
                          >
                            {isLend ? "Cho vay" : "Đi vay"}
                          </span>
                          {" · "}Đáo hạn {formatDateVN(d.dueDate)}
                          {d.interestRate > 0 ? ` · ${d.interestRate}%/năm` : ""}
                          {" · "}
                          {urgency ? (
                            <span className={urgency.className}>{urgency.label}</span>
                          ) : (
                            <span
                              className={
                                isPaid
                                  ? "text-emerald-600 dark:text-emerald-400 font-semibold"
                                  : "text-amber-700 dark:text-amber-400 font-semibold"
                              }
                            >
                              {isPaid ? "Hoàn tất" : "Đang hiệu lực"}
                            </span>
                          )}
                        </p>
                      </div>

                      <div className="text-right shrink-0 tabular-nums space-y-0.5">
                        <p
                          className={`text-sm font-black ${
                            isPaid
                              ? "text-emerald-600 dark:text-emerald-400"
                              : isLend
                              ? "text-blue-600 dark:text-blue-400"
                              : "text-rose-600 dark:text-rose-400"
                          }`}
                        >
                          {isPaid ? "0 ₫" : formatVNDMasked(remaining, isPrivacyMode)}
                        </p>
                        <p className="text-[10.5px] text-slate-500 dark:text-slate-400">
                          Tổng {formatVNDMasked(d.totalAmount, isPrivacyMode)}
                        </p>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            isPaid ? "bg-emerald-500" : isLend ? "bg-blue-600" : "bg-rose-500"
                          }`}
                          style={{ width: `${progressPct}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[10.5px] text-slate-500 dark:text-slate-400 tabular-nums">
                        <span>Đã xử lý {progressPct}%</span>
                        <span>{formatVNDMasked(d.paidAmount, isPrivacyMode)}</span>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-end gap-1.5">
                      <RowActionMenu
                        primaryAction={
                          !isPaid
                            ? {
                                label: isLend ? "Thu nợ" : "Trả nợ",
                                tone: "emerald",
                                onClick: () => onOpenPayDebt(d),
                              }
                            : {
                                label: "Sửa",
                                icon: Pencil,
                                onClick: () => onOpenEditDebt(d),
                              }
                        }
                        menuAriaLabel={`Thao tác khác cho ${d.name}`}
                        menuItems={[
                          ...(!isPaid
                            ? [
                                {
                                  id: "edit",
                                  label: "Chỉnh sửa khoản nợ",
                                  icon: Pencil,
                                  onClick: () => onOpenEditDebt(d),
                                },
                              ]
                            : []),
                          {
                            id: "duplicate",
                            label: "Nhân bản khoản nợ",
                            icon: Copy,
                            onClick: () => onDuplicateDebt(d),
                          },
                          {
                            id: "copy-summary",
                            label: "Sao chép tóm tắt",
                            icon: ClipboardCopy,
                            separatorBefore: true,
                            groupLabel: "Tiện ích",
                            onClick: () => onCopyDebtSummary(d),
                          },
                          {
                            id: "delete",
                            label: "Xóa khoản nợ",
                            icon: Trash2,
                            tone: "danger" as const,
                            separatorBefore: true,
                            onClick: () => onRequestDeleteDebt(d.id),
                          },
                        ]}
                      />
                    </div>
                  </article>
                );
              })}

              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 p-3 flex items-center justify-between gap-2 text-xs tabular-nums">
                <div className="space-y-0.5">
                  <p className="font-extrabold text-slate-900 dark:text-white">
                    Tổng bộ lọc ({sortedDebts.length} khoản)
                  </p>
                  <p className="text-[11px] text-emerald-700 dark:text-emerald-400">
                    Đã thanh toán: {formatVNDMasked(allDebtSummary.totalPaid, isPrivacyMode)}
                  </p>
                </div>
                <div className="text-right space-y-0.5">
                  <p className="font-black text-rose-600 dark:text-rose-400">
                    Còn: {formatVNDMasked(allDebtSummary.totalRemaining, isPrivacyMode)}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Gốc: {formatVNDMasked(allDebtSummary.totalOriginal, isPrivacyMode)}
                  </p>
                </div>
              </div>
            </>
          )}
        </div>

        <div className="hidden md:block overflow-x-auto max-h-[480px] overflow-y-auto">
          <table className={`w-full text-left border-collapse ${densityConfig.textSizeClass}`}>
            <thead className="sticky top-0 z-10 bg-slate-50/95 dark:bg-slate-800/95 backdrop-blur-xs text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider border-b border-slate-200 dark:border-slate-700 shadow-[0_1px_0_rgba(15,23,42,0.06)] dark:shadow-[0_1px_0_rgba(255,255,255,0.06)]">
              <tr>
                {debtColVisibility.type && (
                  <th className={`${densityConfig.headerPaddingClass} text-left whitespace-nowrap`}>
                    Phân loại
                  </th>
                )}
                <SortableHeaderCell
                  label="Tên khoản nợ"
                  align="left"
                  active={debtSortField === "name"}
                  direction={debtSortDir}
                  onSort={() => handleSortDebts("name")}
                  paddingClassName={densityConfig.headerPaddingClass}
                />
                {debtColVisibility.totalAmount && (
                  <SortableHeaderCell
                    label="Tổng giá trị"
                    unitLabel="(VNĐ)"
                    align="right"
                    active={debtSortField === "totalAmount"}
                    direction={debtSortDir}
                    onSort={() => handleSortDebts("totalAmount")}
                    paddingClassName={densityConfig.headerPaddingClass}
                  />
                )}
                {debtColVisibility.remaining && (
                  <SortableHeaderCell
                    label="Còn lại & Tiến độ"
                    align="right"
                    active={debtSortField === "remaining"}
                    direction={debtSortDir}
                    onSort={() => handleSortDebts("remaining")}
                    paddingClassName={densityConfig.headerPaddingClass}
                  />
                )}
                {debtColVisibility.dueDate && (
                  <SortableHeaderCell
                    label="Đáo hạn"
                    align="left"
                    active={debtSortField === "dueDate"}
                    direction={debtSortDir}
                    onSort={() => handleSortDebts("dueDate")}
                    paddingClassName={densityConfig.headerPaddingClass}
                  />
                )}
                {debtColVisibility.interestRate && (
                  <SortableHeaderCell
                    label="Lãi suất"
                    unitLabel="(%/năm)"
                    align="right"
                    active={debtSortField === "interestRate"}
                    direction={debtSortDir}
                    onSort={() => handleSortDebts("interestRate")}
                    paddingClassName={densityConfig.headerPaddingClass}
                  />
                )}
                {debtColVisibility.status && (
                  <th className={`${densityConfig.headerPaddingClass} text-left whitespace-nowrap`}>
                    Trạng thái
                  </th>
                )}
                <th className={`${densityConfig.headerPaddingClass} text-right whitespace-nowrap`}>
                  Thao tác
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {sortedDebts.length === 0 ? (
                <tr>
                  <td colSpan={debtTotalCols} className="p-0">
                    <TableEmptyState
                      compact
                      accentTone="blue"
                      mode={debtActiveChips.length > 0 ? "filtered" : "empty"}
                      title={
                        debtActiveChips.length > 0
                          ? "Không tìm thấy khoản nợ nào khớp bộ lọc"
                          : "Chưa có khoản vay hoặc cho vay nào"
                      }
                      description={
                        debtActiveChips.length > 0
                          ? "Thử đặt lại bộ lọc trạng thái hoặc xóa từ khóa tìm kiếm."
                          : "Thêm khoản vay hoặc cho vay đầu tiên để theo dõi dư nợ và lịch đáo hạn."
                      }
                      onResetFilters={
                        debtActiveChips.length > 0 ? handleResetDebtFilters : undefined
                      }
                      primaryAction={{
                        label: "Thêm khoản nợ",
                        onClick: onOpenAddDebt,
                      }}
                    />
                  </td>
                </tr>
              ) : (
                paginatedDebts.map((d) => {
                  const remaining = Math.max(0, d.totalAmount - d.paidAmount);
                  const isPaid = d.status === "PAID" || remaining === 0;
                  const isLend = d.type === "LEND";
                  const isKeyboardFocused = focusedDebtId === d.id;

                  return (
                    <tr
                      key={d.id}
                      className={`group transition-colors ${
                        isKeyboardFocused
                          ? "bg-blue-50/70 dark:bg-blue-950/30 ring-2 ring-inset ring-blue-500/60"
                          : "hover:bg-slate-50 dark:hover:bg-slate-800/60"
                      }`}
                    >
                      {debtColVisibility.type && (
                        <td className={`${densityConfig.cellPaddingClass} whitespace-nowrap`}>
                          <span
                            className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-bold ${
                              isLend
                                ? "bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-500/30"
                                : "bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-500/30"
                            }`}
                          >
                            {isLend ? "Cho vay" : "Đi vay"}
                          </span>
                        </td>
                      )}
                      <td
                        className={`${densityConfig.cellPaddingClass} font-bold text-slate-800 dark:text-slate-100`}
                      >
                        <HighlightText text={d.name} query={debtSearch} />
                      </td>
                      {debtColVisibility.totalAmount && (
                        <td
                          className={`${densityConfig.cellPaddingClass} text-right font-black text-slate-800 dark:text-slate-100 tabular-nums whitespace-nowrap`}
                        >
                          {formatVNDMasked(d.totalAmount, isPrivacyMode)}
                        </td>
                      )}
                      {debtColVisibility.remaining && (
                        <td className={`${densityConfig.cellPaddingClass} min-w-[160px]`}>
                          <div className="space-y-1">
                            <span className="text-[11px] text-slate-600 dark:text-slate-300 font-semibold tabular-nums block text-right">
                              {isPaid ? "0 ₫" : formatVNDMasked(remaining, isPrivacyMode)}
                            </span>
                            <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full ${
                                  isPaid ? "bg-emerald-500" : isLend ? "bg-blue-600" : "bg-rose-500"
                                }`}
                                style={{
                                  width: `${Math.min(
                                    100,
                                    d.totalAmount > 0
                                      ? Math.round((d.paidAmount / d.totalAmount) * 100)
                                      : 0
                                  )}%`,
                                }}
                              />
                            </div>
                          </div>
                        </td>
                      )}
                      {debtColVisibility.dueDate && (
                        <td
                          className={`${densityConfig.cellPaddingClass} text-slate-600 dark:text-slate-300 font-medium tabular-nums whitespace-nowrap`}
                        >
                          {formatDateVN(d.dueDate)}
                        </td>
                      )}
                      {debtColVisibility.interestRate && (
                        <td
                          className={`${densityConfig.cellPaddingClass} text-right font-bold text-slate-700 dark:text-slate-200 tabular-nums whitespace-nowrap`}
                        >
                          {d.interestRate}%
                        </td>
                      )}
                      {debtColVisibility.status && (
                        <td
                          className={`${densityConfig.cellPaddingClass} text-left whitespace-nowrap`}
                        >
                          <span
                            className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                              isPaid
                                ? "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30"
                                : "bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30"
                            }`}
                          >
                            {isPaid ? "Hoàn tất" : "Đang hiệu lực"}
                          </span>
                        </td>
                      )}
                      <td
                        className={`${densityConfig.cellPaddingClass} text-right whitespace-nowrap`}
                      >
                        <RowActionMenu
                          primaryAction={
                            !isPaid
                              ? {
                                  label: isLend ? "Thu nợ" : "Trả nợ",
                                  tone: "emerald",
                                  onClick: () => onOpenPayDebt(d),
                                }
                              : {
                                  label: "Sửa",
                                  icon: Pencil,
                                  onClick: () => onOpenEditDebt(d),
                                }
                          }
                          menuAriaLabel={`Thao tác khác cho ${d.name}`}
                          menuItems={[
                            ...(!isPaid
                              ? [
                                  {
                                    id: "edit",
                                    label: "Chỉnh sửa khoản nợ",
                                    icon: Pencil,
                                    onClick: () => onOpenEditDebt(d),
                                  },
                                ]
                              : []),
                            {
                              id: "duplicate",
                              label: "Nhân bản khoản nợ",
                              icon: Copy,
                              onClick: () => onDuplicateDebt(d),
                            },
                            {
                              id: "copy-summary",
                              label: "Sao chép tóm tắt",
                              icon: ClipboardCopy,
                              separatorBefore: true,
                              groupLabel: "Tiện ích",
                              onClick: () => onCopyDebtSummary(d),
                            },
                            {
                              id: "delete",
                              label: "Xóa khoản nợ",
                              icon: Trash2,
                              tone: "danger" as const,
                              separatorBefore: true,
                              onClick: () => onRequestDeleteDebt(d.id),
                            },
                          ]}
                        />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
            {sortedDebts.length > 0 && (
              <TableStickyFooter>
                <tr>
                  <td
                    colSpan={debtLeadingColSpan}
                    className="py-2.5 px-4 text-left text-slate-600 dark:text-slate-300"
                  >
                    Tổng bộ lọc ({sortedDebts.length} khoản)
                  </td>
                  {debtColVisibility.totalAmount && (
                    <td className="py-2.5 px-4 text-right font-black text-slate-900 dark:text-white whitespace-nowrap">
                      {formatVNDMasked(allDebtSummary.totalOriginal, isPrivacyMode)}
                    </td>
                  )}
                  {debtColVisibility.remaining && (
                    <td className="py-2.5 px-4 text-right font-black text-rose-600 dark:text-rose-400 whitespace-nowrap">
                      Còn: {formatVNDMasked(allDebtSummary.totalRemaining, isPrivacyMode)}
                    </td>
                  )}
                  <td
                    colSpan={debtTrailingColSpan}
                    className="py-2.5 px-4 text-right text-emerald-700 dark:text-emerald-400 whitespace-nowrap"
                  >
                    Đã thanh toán: {formatVNDMasked(allDebtSummary.totalPaid, isPrivacyMode)}
                  </td>
                </tr>
              </TableStickyFooter>
            )}
          </table>
        </div>
        <div className="px-4 py-2 border-t border-slate-100 dark:border-slate-800 empty:hidden">
          <TablePagination
            currentPage={debtPage}
            totalPages={debtTotalPages}
            totalItems={sortedDebts.length}
            pageSize={debtPageSize}
            onPageChange={setDebtPage}
            onPageSizeChange={setDebtPageSize}
            accentTone="blue"
            itemLabel="khoản nợ"
          />
        </div>
      </div>
    </section>
  );
}

"use client";

import React, { useMemo, useState } from "react";
import { Plus, Trash2, Pencil, X, Copy, ClipboardCopy, Search, Download, Check } from "lucide-react";
import { InvestmentItem } from "@/types/finance";
import { formatVNDMasked, formatDateVN } from "@/lib/formatters";
import { downloadUtf8Csv } from "@/lib/tableCsv";
import { HorizontalCardCarousel } from "@/components/common/MotionPrimitives";
import {
  ActiveFilterChipItem,
  ActiveFilterChips,
  createSavedFlashKey,
  HighlightText,
  InlineEditableCell,
  QuickStatusTabs,
  RowActionMenu,
  SortableHeaderCell,
  SortDirection,
  TableColumnToggleItem,
  TableDensity,
  TableDisplayOptionsPopover,
  TableEmptyState,
  TablePagination,
  TableStickyFooter,
  ToolbarIconButton,
  useSavedCellFlash,
  useTablePagination,
} from "@/components/common/table";
import {
  DEFAULT_INVEST_COLUMNS,
  DEFAULT_INVEST_COL_VISIBILITY,
  getInvestmentTypeLabel,
  InvestColumnId,
  InvestSortField,
} from "./debtsInvestConfig";

interface InvestmentsSectionProps {
  investments: InvestmentItem[];
  isPrivacyMode: boolean;
  density: TableDensity;
  onDensityChange: (density: TableDensity) => void;
  densityConfig: {
    textSizeClass: string;
    headerPaddingClass: string;
    cellPaddingClass: string;
  };
  investColVisibility: Record<InvestColumnId, boolean>;
  onToggleInvestCol: (colId: string) => void;
  onResetInvestCols: () => void;
  onOpenAddInvest: () => void;
  onOpenEditInvest: (inv: InvestmentItem) => void;
  onDuplicateInvest: (inv: InvestmentItem) => void;
  onCopyInvestSummary: (inv: InvestmentItem) => void;
  onUpdateInvestment: (id: string, patch: Partial<InvestmentItem>) => void;
  onRequestDeleteInvest: (id: string) => void;
  onFlashNotice: (msg: string) => void;
}

export function InvestmentsSection({
  investments,
  isPrivacyMode,
  density,
  onDensityChange,
  densityConfig,
  investColVisibility,
  onToggleInvestCol,
  onResetInvestCols,
  onOpenAddInvest,
  onOpenEditInvest,
  onDuplicateInvest,
  onCopyInvestSummary,
  onUpdateInvestment,
  onRequestDeleteInvest,
  onFlashNotice,
}: InvestmentsSectionProps) {
  const { triggerFlash: triggerInvestFlash, isFlashed: isInvestFlashed } = useSavedCellFlash();
  const [investQuickTab, setInvestQuickTab] = useState<"ALL" | "ACTIVE" | "CLOSED">("ALL");
  const [investSearch, setInvestSearch] = useState("");
  const [investSortField, setInvestSortField] = useState<InvestSortField>("startDate");
  const [investSortDir, setInvestSortDir] = useState<SortDirection>("desc");
  const [editingMobileValueId, setEditingMobileValueId] = useState<string | null>(null);
  const [mobileValueInput, setMobileValueInput] = useState("");

  const investTotals = useMemo(() => {
    const active = investments.filter((i) => i.status === "ACTIVE");
    const totalInvested = active.reduce((sum, i) => sum + i.amount, 0);
    const totalMarketValue = active.reduce((sum, i) => sum + (i.currentValue ?? i.amount), 0);
    const totalGain = totalMarketValue - totalInvested;
    const roiPct = totalInvested > 0 ? Math.round((totalGain / totalInvested) * 1000) / 10 : 0;
    return { totalInvested, totalMarketValue, totalGain, roiPct };
  }, [investments]);

  const investColumnToggleItems = useMemo<TableColumnToggleItem[]>(
    () =>
      DEFAULT_INVEST_COLUMNS.map((c) => ({
        ...c,
        visible:
          investColVisibility[c.id as InvestColumnId] ??
          DEFAULT_INVEST_COL_VISIBILITY[c.id as InvestColumnId],
      })),
    [investColVisibility]
  );

  const investTotalCols =
    (["name", "type", "amount", "currentValue", "roi", "startDate", "status"] as InvestColumnId[]).filter(
      (c) => investColVisibility[c]
    ).length + 1;
  const investLeadingColSpan = 1 + (investColVisibility.type ? 1 : 0);
  const investTrailingColSpan =
    (investColVisibility.startDate ? 1 : 0) + (investColVisibility.status ? 1 : 0) + 1;

  const investTabCounts = useMemo(() => {
    const q = investSearch.trim().toLowerCase();
    const counts = { ALL: 0, ACTIVE: 0, CLOSED: 0 };
    for (const i of investments) {
      if (q) {
        const typeLabel = getInvestmentTypeLabel(i.type).toLowerCase();
        if (!`${i.name} ${typeLabel}`.toLowerCase().includes(q)) continue;
      }
      counts.ALL += 1;
      if (i.status === "ACTIVE") counts.ACTIVE += 1;
      else counts.CLOSED += 1;
    }
    return counts;
  }, [investments, investSearch]);

  const sortedInvestments = useMemo(() => {
    const q = investSearch.trim().toLowerCase();
    const filtered = investments.filter((i) => {
      if (investQuickTab === "ACTIVE" && i.status !== "ACTIVE") return false;
      if (investQuickTab === "CLOSED" && i.status === "ACTIVE") return false;
      if (q) {
        const typeLabel = getInvestmentTypeLabel(i.type).toLowerCase();
        if (!`${i.name} ${typeLabel}`.toLowerCase().includes(q)) return false;
      }
      return true;
    });

    const dir = investSortDir === "asc" ? 1 : -1;
    return [...filtered].sort((a, b) => {
      let cmp = 0;
      const curA = a.currentValue ?? a.amount;
      const curB = b.currentValue ?? b.amount;
      const roiA = a.amount > 0 ? (curA - a.amount) / a.amount : 0;
      const roiB = b.amount > 0 ? (curB - b.amount) / b.amount : 0;

      if (investSortField === "name") {
        cmp = a.name.localeCompare(b.name, "vi");
      } else if (investSortField === "amount") {
        cmp = a.amount - b.amount;
      } else if (investSortField === "currentValue") {
        cmp = curA - curB;
      } else if (investSortField === "roi") {
        cmp = roiA - roiB;
      } else {
        cmp = (a.startDate || "").localeCompare(b.startDate || "");
      }
      if (cmp !== 0) return cmp * dir;
      return a.name.localeCompare(b.name, "vi");
    });
  }, [investments, investQuickTab, investSearch, investSortField, investSortDir]);

  const {
    currentPage: investPage,
    setCurrentPage: setInvestPage,
    pageSize: investPageSize,
    setPageSize: setInvestPageSize,
    totalPages: investTotalPages,
    startIndex: investStartIndex,
    endIndex: investEndIndex,
  } = useTablePagination("investments", sortedInvestments.length, 25);

  const paginatedInvestments = useMemo(
    () => sortedInvestments.slice(investStartIndex, investEndIndex),
    [sortedInvestments, investStartIndex, investEndIndex]
  );

  const handleSortInvestments = (field: InvestSortField) => {
    if (investSortField === field) {
      setInvestSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setInvestSortField(field);
      setInvestSortDir(field === "name" ? "asc" : "desc");
    }
    setInvestPage(1);
  };

  const investActiveChips = useMemo<ActiveFilterChipItem[]>(() => {
    const chips: ActiveFilterChipItem[] = [];
    if (investQuickTab !== "ALL") {
      chips.push({
        id: "tab",
        label: "Trạng thái",
        value: investQuickTab === "ACTIVE" ? "Đang đầu tư" : "Đã tất toán",
        onRemove: () => {
          setInvestQuickTab("ALL");
          setInvestPage(1);
        },
      });
    }
    if (investSearch.trim()) {
      chips.push({
        id: "search",
        label: "Từ khóa",
        value: investSearch.trim(),
        onRemove: () => {
          setInvestSearch("");
          setInvestPage(1);
        },
      });
    }
    return chips;
  }, [investQuickTab, investSearch, setInvestPage]);

  const handleResetInvestFilters = () => {
    setInvestQuickTab("ALL");
    setInvestSearch("");
    setInvestPage(1);
  };

  const allInvestSummary = useMemo(() => {
    const totalPrincipal = sortedInvestments.reduce((s, i) => s + i.amount, 0);
    const totalCurrent = sortedInvestments.reduce((s, i) => s + (i.currentValue ?? i.amount), 0);
    const totalGain = totalCurrent - totalPrincipal;
    const totalRoiPct =
      totalPrincipal > 0 ? Math.round((totalGain / totalPrincipal) * 1000) / 10 : 0;
    return { totalPrincipal, totalCurrent, totalGain, totalRoiPct };
  }, [sortedInvestments]);

  const handleExportInvestmentsCsv = () => {
    if (sortedInvestments.length === 0) return;
    const headers = [
      "Mã đầu tư",
      "Tên khoản đầu tư",
      "Loại hình",
      "Vốn gốc (VND)",
      "Giá trị hiện tại (VND)",
      "ROI (%)",
      "Ngày bắt đầu",
      "Trạng thái",
    ];
    const rows = sortedInvestments.map((i) => {
      const curVal = i.currentValue ?? i.amount;
      const roi = i.amount > 0 ? Math.round(((curVal - i.amount) / i.amount) * 1000) / 10 : 0;
      return [
        i.id,
        i.name,
        getInvestmentTypeLabel(i.type),
        isPrivacyMode ? "***" : i.amount,
        isPrivacyMode ? "***" : curVal,
        `${roi}%`,
        i.startDate || "",
        i.status === "ACTIVE" ? "Đang đầu tư" : "Đã tất toán",
      ];
    });
    downloadUtf8Csv(
      `home_moni_dau_tu_${new Date().toISOString().slice(0, 10)}.csv`,
      headers,
      rows
    );
    onFlashNotice(`Đã xuất CSV ${sortedInvestments.length} khoản đầu tư ✓`);
  };

  return (
    <section className="space-y-4">
      {/* Mobile KPI Carousel (< md) */}
      <div className="md:hidden space-y-2.5">
        <HorizontalCardCarousel
          itemCount={3}
          ariaLabel="Tóm tắt danh mục đầu tư"
          slideLabels={["Giá trị hiện tại", "Vốn nắm giữ", "Lãi/Lỗ ROI"]}
        >
          <div className="w-[78%] shrink-0 snap-center rounded-xl p-3.5 bg-white dark:bg-slate-900 border border-[#DCE4EE] dark:border-slate-800 shadow-xs">
            <span className="text-[11px] font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider block">
              Giá trị hiện tại
            </span>
            <span className="text-lg font-black text-blue-600 dark:text-blue-400 mt-1 block tabular-nums">
              {formatVNDMasked(investTotals.totalMarketValue, isPrivacyMode)}
            </span>
          </div>
          <div className="w-[78%] shrink-0 snap-center rounded-xl p-3.5 bg-white dark:bg-slate-900 border border-[#DCE4EE] dark:border-slate-800 shadow-xs">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
              Vốn đang nắm giữ
            </span>
            <span className="text-lg font-black text-slate-700 dark:text-slate-100 mt-1 block tabular-nums">
              {formatVNDMasked(investTotals.totalInvested, isPrivacyMode)}
            </span>
          </div>
          <div className="w-[78%] shrink-0 snap-center rounded-xl p-3.5 bg-white dark:bg-slate-900 border border-[#DCE4EE] dark:border-slate-800 shadow-xs">
            <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider block">
              Lãi/Lỗ tạm tính (ROI)
            </span>
            <span
              className={`text-lg font-black mt-1 block tabular-nums ${
                investTotals.totalGain >= 0
                  ? "text-emerald-600 dark:text-emerald-400"
                  : "text-rose-600 dark:text-rose-400"
              }`}
            >
              {investTotals.totalGain >= 0 ? "+" : ""}
              {formatVNDMasked(investTotals.totalGain, isPrivacyMode)} ({investTotals.roiPct}%)
            </span>
          </div>
        </HorizontalCardCarousel>

        <button
          type="button"
          onClick={onOpenAddInvest}
          className="w-full min-h-[44px] flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-xs tap-spring transition-all cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Thêm khoản đầu tư</span>
        </button>
      </div>

      {/* Desktop KPI Bar (md+) */}
      <div className="hidden md:flex bg-white dark:bg-slate-900 rounded-xl p-6 border border-[#DCE4EE] dark:border-slate-800 shadow-xs items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-10">
          <div>
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block">
              Vốn đang nắm giữ
            </span>
            <span className="text-2xl font-black text-slate-700 dark:text-slate-100 mt-0.5 block tabular-nums">
              {formatVNDMasked(investTotals.totalInvested, isPrivacyMode)}
            </span>
          </div>
          <div>
            <span className="text-xs font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider block">
              Giá trị hiện tại
            </span>
            <span className="text-2xl font-black text-blue-600 dark:text-blue-400 mt-0.5 block tabular-nums">
              {formatVNDMasked(investTotals.totalMarketValue, isPrivacyMode)}
            </span>
          </div>
          <div>
            <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider block">
              Lãi/Lỗ tạm tính (ROI)
            </span>
            <span
              className={`text-2xl font-black mt-0.5 block tabular-nums ${
                investTotals.totalGain >= 0
                  ? "text-emerald-600 dark:text-emerald-400"
                  : "text-rose-600 dark:text-rose-400"
              }`}
            >
              {investTotals.totalGain >= 0 ? "+" : ""}
              {formatVNDMasked(investTotals.totalGain, isPrivacyMode)} ({investTotals.roiPct}%)
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenAddInvest}
          className="flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-md text-sm font-bold shadow-xs tap-spring transition-all cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Thêm khoản đầu tư</span>
        </button>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-xl border border-[#DCE4EE] dark:border-slate-800 shadow-xs overflow-hidden">
        <div className="px-4 pt-2 pb-3 border-b border-slate-100 dark:border-slate-800 space-y-2.5 bg-slate-50/40 dark:bg-slate-900">
          <QuickStatusTabs
            accentTone="blue"
            ariaLabel="Lọc nhanh danh mục đầu tư"
            activeId={investQuickTab}
            onChange={(id) => {
              setInvestQuickTab(id as "ALL" | "ACTIVE" | "CLOSED");
              setInvestPage(1);
            }}
            items={[
              { id: "ALL", label: "Tất cả", count: investTabCounts.ALL },
              { id: "ACTIVE", label: "Đang đầu tư", count: investTabCounts.ACTIVE },
              { id: "CLOSED", label: "Đã tất toán", count: investTabCounts.CLOSED },
            ]}
          />
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[200px]">
              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={investSearch}
                  onChange={(e) => {
                    setInvestSearch(e.target.value);
                    setInvestPage(1);
                  }}
                  placeholder="Tìm tên hoặc loại hình đầu tư..."
                  aria-label="Tìm khoản đầu tư"
                  className="w-full min-h-[44px] sm:min-h-0 sm:h-8 pl-8 pr-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-base sm:text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 outline-none focus:border-blue-500"
                />
                {investSearch && (
                  <button
                    type="button"
                    onClick={() => {
                      setInvestSearch("");
                      setInvestPage(1);
                    }}
                    aria-label="Xóa từ khóa tìm khoản đầu tư"
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                {sortedInvestments.length}/{investments.length} khoản
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              {sortedInvestments.length > 0 && (
                <ToolbarIconButton
                  icon={Download}
                  tooltip={isPrivacyMode ? "Xuất CSV (Đang ẩn số tiền)" : "Xuất CSV danh mục đầu tư"}
                  accentTone="blue"
                  onClick={handleExportInvestmentsCsv}
                />
              )}
              <div className="hidden md:inline-flex">
                <TableDisplayOptionsPopover
                  accentTone="blue"
                  density={density}
                  onDensityChange={onDensityChange}
                  columns={investColumnToggleItems}
                  onToggleColumn={onToggleInvestCol}
                  onResetColumns={onResetInvestCols}
                  showShortcutsSection={false}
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
                { field: "startDate", dir: "desc", label: "Mới nhất" },
                { field: "roi", dir: "desc", label: "ROI cao nhất" },
                { field: "currentValue", dir: "desc", label: "Giá trị lớn" },
                { field: "name", dir: "asc", label: "Tên A-Z" },
              ] as const
            ).map((opt) => {
              const active = investSortField === opt.field && investSortDir === opt.dir;
              return (
                <button
                  key={opt.field}
                  type="button"
                  onClick={() => {
                    setInvestSortField(opt.field);
                    setInvestSortDir(opt.dir);
                    setInvestPage(1);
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
            chips={investActiveChips}
            onClearAll={handleResetInvestFilters}
            accentTone="blue"
          />
        </div>

        {/* Mobile Investments Dual-View Card List (< md) */}
        <div className="md:hidden p-3 space-y-2.5">
          {sortedInvestments.length === 0 ? (
            <TableEmptyState
              compact
              accentTone="blue"
              mode={investActiveChips.length > 0 ? "filtered" : "empty"}
              title={
                investActiveChips.length > 0
                  ? "Không tìm thấy khoản đầu tư nào khớp bộ lọc"
                  : "Danh mục đầu tư chưa có khoản nào"
              }
              description={
                investActiveChips.length > 0
                  ? "Thử đặt lại bộ lọc trạng thái hoặc xóa từ khóa tìm kiếm."
                  : "Thêm khoản gửi tiết kiệm, chứng khoán hoặc tài sản đầu tư đầu tiên để theo dõi ROI."
              }
              onResetFilters={
                investActiveChips.length > 0 ? handleResetInvestFilters : undefined
              }
              primaryAction={{
                label: "Thêm khoản đầu tư",
                onClick: onOpenAddInvest,
              }}
            />
          ) : (
            <>
              {paginatedInvestments.map((i) => {
                const isActive = i.status === "ACTIVE";
                const curVal = i.currentValue ?? i.amount;
                const roi =
                  i.amount > 0 ? Math.round(((curVal - i.amount) / i.amount) * 1000) / 10 : 0;
                const typeLabel = getInvestmentTypeLabel(i.type);
                const isEditingValue = editingMobileValueId === i.id;

                return (
                  <article
                    key={`mobile-invest-${i.id}`}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="min-w-0 space-y-0.5">
                        <h4 className="text-sm font-extrabold text-slate-900 dark:text-white leading-snug">
                          <HighlightText text={i.name} query={investSearch} />
                        </h4>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                          <HighlightText text={typeLabel} query={investSearch} />
                          {" · "}Bắt đầu {formatDateVN(i.startDate)}
                          {" · "}
                          <span
                            className={
                              isActive
                                ? "text-emerald-600 dark:text-emerald-400 font-semibold"
                                : "text-slate-500 font-semibold"
                            }
                          >
                            {isActive ? "Đang đầu tư" : "Đã tất toán"}
                          </span>
                        </p>
                      </div>

                      <div className="text-right shrink-0 tabular-nums space-y-0.5">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingMobileValueId(i.id);
                            setMobileValueInput(new Intl.NumberFormat("vi-VN").format(curVal));
                          }}
                          title="Chạm để cập nhật nhanh giá trị hiện tại"
                          className="text-sm font-black text-blue-700 dark:text-blue-400 underline decoration-dotted underline-offset-2 cursor-pointer"
                        >
                          {formatVNDMasked(curVal, isPrivacyMode)}
                        </button>
                        <p
                          className={`text-[11px] font-extrabold ${
                            roi >= 0
                              ? "text-emerald-600 dark:text-emerald-400"
                              : "text-rose-600 dark:text-rose-400"
                          }`}
                        >
                          ROI {roi >= 0 ? "+" : ""}
                          {roi}%
                        </p>
                      </div>
                    </div>

                    {isEditingValue && (
                      <div className="flex items-center gap-1.5 pt-1">
                        <input
                          type="text"
                          inputMode="numeric"
                          value={mobileValueInput}
                          onChange={(e) => {
                            const raw = e.target.value.replace(/[^0-9]/g, "");
                            setMobileValueInput(
                              raw ? new Intl.NumberFormat("vi-VN").format(parseInt(raw, 10)) : ""
                            );
                          }}
                          placeholder="Giá trị hiện tại (VND)"
                          className="flex-1 min-h-[40px] px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-blue-400 dark:border-blue-500 text-base font-bold text-slate-900 dark:text-white tabular-nums outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const parsed = parseInt(mobileValueInput.replace(/[^0-9]/g, ""), 10);
                            if (Number.isFinite(parsed) && parsed >= 0) {
                              onUpdateInvestment(i.id, { currentValue: parsed });
                              onFlashNotice(`Đã cập nhật giá trị "${i.name}" ✓`);
                            }
                            setEditingMobileValueId(null);
                          }}
                          aria-label="Lưu giá trị mới"
                          className="min-w-[40px] min-h-[40px] rounded-lg bg-emerald-600 text-white flex items-center justify-center cursor-pointer"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingMobileValueId(null)}
                          aria-label="Hủy cập nhật"
                          className="min-w-[40px] min-h-[40px] rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 flex items-center justify-center cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    )}

                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2 text-xs tabular-nums">
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        Vốn gốc:{" "}
                        <strong className="text-slate-700 dark:text-slate-200">
                          {formatVNDMasked(i.amount, isPrivacyMode)}
                        </strong>
                      </span>
                      <RowActionMenu
                        primaryAction={{
                          label: isActive ? "Tất toán" : "Kích hoạt lại",
                          tone: isActive ? "default" : "blue",
                          onClick: () => {
                            onUpdateInvestment(i.id, { status: isActive ? "CLOSED" : "ACTIVE" });
                            onFlashNotice(
                              isActive
                                ? `Đã đánh dấu tất toán "${i.name}" ✓`
                                : `Đã kích hoạt lại khoản đầu tư "${i.name}" ✓`
                            );
                          },
                        }}
                        menuAriaLabel={`Thao tác khác cho ${i.name}`}
                        menuItems={[
                          {
                            id: "quick-val",
                            label: "Cập nhật giá trị hiện tại",
                            icon: Check,
                            onClick: () => {
                              setEditingMobileValueId(i.id);
                              setMobileValueInput(new Intl.NumberFormat("vi-VN").format(curVal));
                            },
                          },
                          {
                            id: "edit",
                            label: "Chỉnh sửa khoản đầu tư",
                            icon: Pencil,
                            onClick: () => onOpenEditInvest(i),
                          },
                          {
                            id: "duplicate",
                            label: "Nhân bản khoản đầu tư",
                            icon: Copy,
                            onClick: () => onDuplicateInvest(i),
                          },
                          {
                            id: "copy-summary",
                            label: "Sao chép tóm tắt",
                            icon: ClipboardCopy,
                            separatorBefore: true,
                            groupLabel: "Tiện ích",
                            onClick: () => onCopyInvestSummary(i),
                          },
                          {
                            id: "delete",
                            label: "Xóa khoản đầu tư",
                            icon: Trash2,
                            tone: "danger",
                            separatorBefore: true,
                            onClick: () => onRequestDeleteInvest(i.id),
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
                    Tổng danh mục ({sortedInvestments.length} khoản)
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Vốn: {formatVNDMasked(allInvestSummary.totalPrincipal, isPrivacyMode)}
                  </p>
                </div>
                <div className="text-right space-y-0.5">
                  <p className="font-black text-blue-700 dark:text-blue-400">
                    {formatVNDMasked(allInvestSummary.totalCurrent, isPrivacyMode)}
                  </p>
                  <p
                    className={`text-[11px] font-extrabold ${
                      allInvestSummary.totalGain >= 0
                        ? "text-emerald-700 dark:text-emerald-400"
                        : "text-rose-600 dark:text-rose-400"
                    }`}
                  >
                    ROI {allInvestSummary.totalGain >= 0 ? "+" : ""}
                    {allInvestSummary.totalRoiPct}%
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
                <SortableHeaderCell
                  label="Tên khoản đầu tư"
                  align="left"
                  active={investSortField === "name"}
                  direction={investSortDir}
                  onSort={() => handleSortInvestments("name")}
                  paddingClassName={densityConfig.headerPaddingClass}
                />
                {investColVisibility.type && (
                  <th className={`${densityConfig.headerPaddingClass} text-left whitespace-nowrap`}>
                    Loại
                  </th>
                )}
                {investColVisibility.amount && (
                  <SortableHeaderCell
                    label="Số vốn gốc"
                    unitLabel="(VNĐ)"
                    align="right"
                    active={investSortField === "amount"}
                    direction={investSortDir}
                    onSort={() => handleSortInvestments("amount")}
                    paddingClassName={densityConfig.headerPaddingClass}
                  />
                )}
                {investColVisibility.currentValue && (
                  <SortableHeaderCell
                    label="Giá trị hiện tại"
                    unitLabel="(VNĐ)"
                    align="right"
                    active={investSortField === "currentValue"}
                    direction={investSortDir}
                    onSort={() => handleSortInvestments("currentValue")}
                    paddingClassName={densityConfig.headerPaddingClass}
                  />
                )}
                {investColVisibility.roi && (
                  <SortableHeaderCell
                    label="ROI thực tế"
                    align="right"
                    active={investSortField === "roi"}
                    direction={investSortDir}
                    onSort={() => handleSortInvestments("roi")}
                    paddingClassName={densityConfig.headerPaddingClass}
                  />
                )}
                {investColVisibility.startDate && (
                  <SortableHeaderCell
                    label="Ngày bắt đầu"
                    align="left"
                    active={investSortField === "startDate"}
                    direction={investSortDir}
                    onSort={() => handleSortInvestments("startDate")}
                    paddingClassName={densityConfig.headerPaddingClass}
                  />
                )}
                {investColVisibility.status && (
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
              {sortedInvestments.length === 0 ? (
                <tr>
                  <td colSpan={investTotalCols} className="p-0">
                    <TableEmptyState
                      compact
                      accentTone="blue"
                      mode={investActiveChips.length > 0 ? "filtered" : "empty"}
                      title={
                        investActiveChips.length > 0
                          ? "Không tìm thấy khoản đầu tư nào khớp bộ lọc"
                          : "Danh mục đầu tư chưa có khoản nào"
                      }
                      description={
                        investActiveChips.length > 0
                          ? "Thử đặt lại bộ lọc trạng thái hoặc xóa từ khóa tìm kiếm."
                          : "Thêm khoản gửi tiết kiệm, chứng khoán hoặc tài sản đầu tư đầu tiên để theo dõi ROI."
                      }
                      onResetFilters={
                        investActiveChips.length > 0 ? handleResetInvestFilters : undefined
                      }
                      primaryAction={{
                        label: "Thêm khoản đầu tư",
                        onClick: onOpenAddInvest,
                      }}
                    />
                  </td>
                </tr>
              ) : (
                paginatedInvestments.map((i) => {
                  const isActive = i.status === "ACTIVE";
                  const curVal = i.currentValue ?? i.amount;
                  const roi =
                    i.amount > 0 ? Math.round(((curVal - i.amount) / i.amount) * 1000) / 10 : 0;
                  const typeLabel = getInvestmentTypeLabel(i.type);

                  return (
                    <tr
                      key={i.id}
                      className="group hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
                    >
                      <td
                        className={`${densityConfig.cellPaddingClass} font-bold text-slate-800 dark:text-slate-100`}
                      >
                        <HighlightText text={i.name} query={investSearch} />
                      </td>
                      {investColVisibility.type && (
                        <td
                          className={`${densityConfig.cellPaddingClass} font-medium text-slate-600 dark:text-slate-300 whitespace-nowrap`}
                        >
                          <HighlightText text={typeLabel} query={investSearch} />
                        </td>
                      )}
                      {investColVisibility.amount && (
                        <td
                          className={`${densityConfig.cellPaddingClass} text-right font-bold text-slate-700 dark:text-slate-200 tabular-nums whitespace-nowrap`}
                        >
                          {formatVNDMasked(i.amount, isPrivacyMode)}
                        </td>
                      )}
                      {investColVisibility.currentValue && (
                        <td
                          className={`${densityConfig.cellPaddingClass} text-right tabular-nums whitespace-nowrap`}
                        >
                          <InlineEditableCell
                            value={curVal}
                            displayContent={
                              <span className="font-black text-blue-700 dark:text-blue-400 tabular-nums">
                                {formatVNDMasked(curVal, isPrivacyMode)}
                              </span>
                            }
                            onCommit={(nextRaw) => {
                              const parsed = Math.round(Number(nextRaw));
                              if (!Number.isFinite(parsed) || parsed < 0 || parsed === curVal) {
                                return false;
                              }
                              onUpdateInvestment(i.id, { currentValue: parsed });
                              triggerInvestFlash(createSavedFlashKey(i.id, "currentValue"));
                              onFlashNotice(`Đã cập nhật giá trị "${i.name}" ✓`);
                              return true;
                            }}
                            inputType="number"
                            min={0}
                            step={100000}
                            align="right"
                            isSavedFlash={isInvestFlashed(createSavedFlashKey(i.id, "currentValue"))}
                            ariaLabel={`Sửa giá trị hiện tại cho ${i.name}`}
                            inputWidthClassName="w-32"
                          />
                        </td>
                      )}
                      {investColVisibility.roi && (
                        <td
                          className={`${densityConfig.cellPaddingClass} text-right font-bold tabular-nums whitespace-nowrap ${
                            roi >= 0
                              ? "text-emerald-600 dark:text-emerald-400"
                              : "text-rose-600 dark:text-rose-400"
                          }`}
                        >
                          {roi >= 0 ? "+" : ""}
                          {roi}%
                        </td>
                      )}
                      {investColVisibility.startDate && (
                        <td
                          className={`${densityConfig.cellPaddingClass} text-slate-600 dark:text-slate-300 font-medium tabular-nums whitespace-nowrap`}
                        >
                          {formatDateVN(i.startDate)}
                        </td>
                      )}
                      {investColVisibility.status && (
                        <td
                          className={`${densityConfig.cellPaddingClass} text-left whitespace-nowrap`}
                        >
                          <span
                            className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                              isActive
                                ? "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30"
                                : "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700"
                            }`}
                          >
                            {isActive ? "Đang đầu tư" : "Đã tất toán"}
                          </span>
                        </td>
                      )}
                      <td
                        className={`${densityConfig.cellPaddingClass} text-right whitespace-nowrap`}
                      >
                        <RowActionMenu
                          primaryAction={{
                            label: isActive ? "Tất toán" : "Kích hoạt lại",
                            tone: isActive ? "default" : "blue",
                            onClick: () => {
                              onUpdateInvestment(i.id, { status: isActive ? "CLOSED" : "ACTIVE" });
                              onFlashNotice(
                                isActive
                                  ? `Đã đánh dấu tất toán "${i.name}" ✓`
                                  : `Đã kích hoạt lại khoản đầu tư "${i.name}" ✓`
                              );
                            },
                          }}
                          menuAriaLabel={`Thao tác khác cho ${i.name}`}
                          menuItems={[
                            {
                              id: "edit",
                              label: "Chỉnh sửa khoản đầu tư",
                              icon: Pencil,
                              onClick: () => onOpenEditInvest(i),
                            },
                            {
                              id: "duplicate",
                              label: "Nhân bản khoản đầu tư",
                              icon: Copy,
                              onClick: () => onDuplicateInvest(i),
                            },
                            {
                              id: "copy-summary",
                              label: "Sao chép tóm tắt",
                              icon: ClipboardCopy,
                              separatorBefore: true,
                              groupLabel: "Tiện ích",
                              onClick: () => onCopyInvestSummary(i),
                            },
                            {
                              id: "delete",
                              label: "Xóa khoản đầu tư",
                              icon: Trash2,
                              tone: "danger",
                              separatorBefore: true,
                              onClick: () => onRequestDeleteInvest(i.id),
                            },
                          ]}
                        />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
            {sortedInvestments.length > 0 && (
              <TableStickyFooter>
                <tr>
                  <td
                    colSpan={investLeadingColSpan}
                    className="py-2.5 px-4 text-left text-slate-600 dark:text-slate-300"
                  >
                    Tổng danh mục ({sortedInvestments.length} khoản)
                  </td>
                  {investColVisibility.amount && (
                    <td className="py-2.5 px-4 text-right font-bold text-slate-800 dark:text-slate-100 whitespace-nowrap">
                      {formatVNDMasked(allInvestSummary.totalPrincipal, isPrivacyMode)}
                    </td>
                  )}
                  {investColVisibility.currentValue && (
                    <td className="py-2.5 px-4 text-right font-black text-blue-700 dark:text-blue-400 whitespace-nowrap">
                      {formatVNDMasked(allInvestSummary.totalCurrent, isPrivacyMode)}
                    </td>
                  )}
                  {investColVisibility.roi && (
                    <td
                      className={`py-2.5 px-4 text-right font-black whitespace-nowrap ${
                        allInvestSummary.totalGain >= 0
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-rose-600 dark:text-rose-400"
                      }`}
                    >
                      {allInvestSummary.totalGain >= 0 ? "+" : ""}
                      {allInvestSummary.totalRoiPct}%
                    </td>
                  )}
                  <td
                    colSpan={investTrailingColSpan}
                    className="py-2.5 px-4 text-right text-slate-500 dark:text-slate-400 whitespace-nowrap"
                  >
                    Lãi/Lỗ:{" "}
                    <span
                      className={
                        allInvestSummary.totalGain >= 0
                          ? "text-emerald-600 dark:text-emerald-400 font-black"
                          : "text-rose-600 dark:text-rose-400 font-black"
                      }
                    >
                      {allInvestSummary.totalGain >= 0 ? "+" : ""}
                      {formatVNDMasked(allInvestSummary.totalGain, isPrivacyMode)}
                    </span>
                  </td>
                </tr>
              </TableStickyFooter>
            )}
          </table>
        </div>
        <div className="px-4 py-2 border-t border-slate-100 dark:border-slate-800 empty:hidden">
          <TablePagination
            currentPage={investPage}
            totalPages={investTotalPages}
            totalItems={sortedInvestments.length}
            pageSize={investPageSize}
            onPageChange={setInvestPage}
            onPageSizeChange={setInvestPageSize}
            accentTone="blue"
            itemLabel="khoản đầu tư"
          />
        </div>
      </div>
    </section>
  );
}

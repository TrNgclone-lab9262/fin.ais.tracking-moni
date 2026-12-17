"use client";

import React from "react";
import { CheckCircle2, FileText, PanelRightOpen, Undo2 } from "lucide-react";
import {
  formatDateVN,
  formatShortVNDMasked,
  formatVNDMasked,
} from "@/lib/formatters";
import { MortgageScheduleRow } from "@/lib/mortgageEngine";
import {
  HighlightText,
  RowActionMenu,
  TableEmptyState,
  TablePageSize,
  TablePagination,
} from "@/components/common/table";

interface ScheduleMobileCardListProps {
  filteredCount: number;
  allOrderedFilteredCount: number;
  paginatedOrderedRows: MortgageScheduleRow[];
  calculateTargetRows: MortgageScheduleRow[];
  selectedPeriods: number[];
  highlightedPeriod: number | null;
  periodNotes: Record<number, string>;
  searchQuery: string;
  hasActiveFilters: boolean;
  isPrivacyMode: boolean;
  currentPage: number;
  totalPages: number;
  pageSize: TablePageSize;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: TablePageSize) => void;
  onClearAllFilters: () => void;
  onRowRef: (period: number, el: HTMLElement | null) => void;
  onRowClickForPeek: (e: React.MouseEvent, period: number) => void;
  onTogglePeriodSelection: (period: number) => void;
  onOpenPeekForPeriod: (period: number, focusSection?: "note" | null) => void;
  onOpenConfirmPeriods: (periods: number[]) => void;
  onUndoPeriod: (period: number) => void;
  buildInterestFormulaTooltip: (row: MortgageScheduleRow) => string;
  renderStatusLabel: (row: MortgageScheduleRow) => React.ReactNode;
}

export function ScheduleMobileCardList({
  filteredCount,
  allOrderedFilteredCount,
  paginatedOrderedRows,
  calculateTargetRows,
  selectedPeriods,
  highlightedPeriod,
  periodNotes,
  searchQuery,
  hasActiveFilters,
  isPrivacyMode,
  currentPage,
  totalPages,
  pageSize,
  onPageChange,
  onPageSizeChange,
  onClearAllFilters,
  onRowRef,
  onRowClickForPeek,
  onTogglePeriodSelection,
  onOpenPeekForPeriod,
  onOpenConfirmPeriods,
  onUndoPeriod,
  buildInterestFormulaTooltip,
  renderStatusLabel,
}: ScheduleMobileCardListProps) {
  return (
    <div className="md:hidden space-y-2.5 overflow-y-auto pb-16">
      {filteredCount > 0 && (
        <div className="rounded-xl border border-[#DCE4EE] dark:border-slate-800 bg-slate-50 dark:bg-slate-800/70 px-3.5 py-2.5 text-[11px] tabular-nums flex flex-wrap items-center justify-between gap-2">
          <span className="font-bold text-slate-700 dark:text-slate-200">
            {selectedPeriods.length > 0
              ? `Đang chọn ${calculateTargetRows.length} kỳ`
              : `Tổng ${calculateTargetRows.length} kỳ lọc`}
          </span>
          <span className="font-extrabold text-slate-900 dark:text-slate-100">
            {formatVNDMasked(
              calculateTargetRows.reduce((s, r) => s + r.totalPayment, 0),
              isPrivacyMode
            )}
          </span>
        </div>
      )}

      {allOrderedFilteredCount === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-[#DCE4EE] dark:border-slate-800">
          <TableEmptyState
            mode={hasActiveFilters ? "filtered" : "empty"}
            searchQuery={searchQuery}
            title={
              hasActiveFilters
                ? "Không tìm thấy kỳ trả nợ phù hợp"
                : "Chưa có dữ liệu lịch trả nợ"
            }
            onResetFilters={hasActiveFilters ? onClearAllFilters : undefined}
            accentTone="blue"
            compact
          />
        </div>
      ) : (
        paginatedOrderedRows.map((row) => {
          const isChecked = selectedPeriods.includes(row.period);
          const isHighlighted = highlightedPeriod === row.period;
          const hasPersonalNote = Boolean(periodNotes[row.period]?.trim());
          return (
            <div
              key={row.period}
              ref={(el) => onRowRef(row.period, el)}
              onClick={(e) => onRowClickForPeek(e, row.period)}
              className={`rounded-xl border p-3.5 space-y-2.5 bg-white dark:bg-slate-900 cursor-pointer ${
                isHighlighted
                  ? "border-blue-500 ring-2 ring-blue-200 dark:ring-blue-800"
                  : "border-[#DCE4EE] dark:border-slate-800"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  {row.status !== "PAID" && (
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => onTogglePeriodSelection(row.period)}
                      aria-label={`Chọn kỳ ${row.period}`}
                      className="w-4 h-4 accent-blue-600"
                    />
                  )}
                  <div>
                    <span className="text-sm font-black text-slate-900 dark:text-slate-100 tabular-nums">
                      Kỳ <HighlightText text={`#${row.period}`} query={searchQuery} /> ·{" "}
                      <HighlightText text={formatDateVN(row.dueDate)} query={searchQuery} />
                    </span>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                      <HighlightText
                        text={row.stage === "FIXED" ? "Lãi cố định" : "Lãi thả nổi"}
                        query={searchQuery}
                      />{" "}
                      · {row.appliedRate.toFixed(2)}%/năm
                    </p>
                  </div>
                </div>
                {renderStatusLabel(row)}
              </div>

              {row.disbursedInPeriod > 0 && (
                <div className="text-[11px] font-bold text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 rounded-lg px-2.5 py-1.5 tabular-nums">
                  +Giải ngân trong kỳ: {formatVNDMasked(row.disbursedInPeriod, isPrivacyMode)}
                </div>
              )}

              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                <div>
                  <span className="text-[10px] text-slate-400 block">Trả Gốc</span>
                  <span className="font-bold text-blue-700 dark:text-blue-400 tabular-nums">
                    {formatVNDMasked(row.principal, isPrivacyMode)}
                  </span>
                </div>
                <div title={buildInterestFormulaTooltip(row)}>
                  <span className="text-[10px] text-slate-400 block">Trả Lãi</span>
                  <span className="font-bold text-amber-700 dark:text-amber-300 tabular-nums">
                    {formatVNDMasked(row.interest, isPrivacyMode)}
                  </span>
                  <span className="block text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
                    {row.dayCountUsed} ngày
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-[10px] text-slate-400 block">Tổng đóng</span>
                  <span className="font-black text-slate-900 dark:text-slate-100 tabular-nums">
                    {formatVNDMasked(row.totalPayment, isPrivacyMode)}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => onOpenPeekForPeriod(row.period)}
                  className="text-[11px] font-semibold text-blue-700 dark:text-blue-400 inline-flex items-center gap-1 cursor-pointer"
                >
                  <PanelRightOpen className="w-3.5 h-3.5" />
                  <span>
                    Chi tiết · Dư cuối {formatShortVNDMasked(row.closingBalance, isPrivacyMode)}
                  </span>
                </button>
                <RowActionMenu
                  autoInlineThreshold={0}
                  menuAriaLabel={`Thao tác cho kỳ #${row.period}`}
                  menuItems={[
                    row.status === "PAID"
                      ? {
                          id: "mobile-undo-period",
                          label: `Hoàn tác đóng kỳ #${row.period}`,
                          icon: Undo2,
                          tone: "default",
                          onClick: () => onUndoPeriod(row.period),
                        }
                      : {
                          id: "mobile-confirm-period",
                          label: `Xác nhận đóng kỳ #${row.period}`,
                          icon: CheckCircle2,
                          tone: "blue",
                          onClick: () => onOpenConfirmPeriods([row.period]),
                        },
                    {
                      id: "mobile-edit-note",
                      label: hasPersonalNote
                        ? "Sửa ghi chú cá nhân"
                        : "Thêm ghi chú cá nhân",
                      icon: FileText,
                      separatorBefore: true,
                      onClick: () => onOpenPeekForPeriod(row.period, "note"),
                    },
                  ]}
                />
              </div>
            </div>
          );
        })
      )}
      {allOrderedFilteredCount > 0 && (
        <div className="rounded-xl border border-[#DCE4EE] dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <TablePagination
            totalItems={allOrderedFilteredCount}
            currentPage={currentPage}
            totalPages={totalPages}
            pageSize={pageSize}
            onPageChange={onPageChange}
            onPageSizeChange={onPageSizeChange}
            itemLabel="kỳ"
            accentTone="blue"
            ariaLabel="Phân trang lịch trả nợ di động"
          />
        </div>
      )}
    </div>
  );
}

"use client";

import React from "react";
import { CheckSquare, History, Square } from "lucide-react";
import { MobileBottomPicker, MobilePickerOption } from "@/components/common/MobileBottomPicker";
import { HighlightText, TableEmptyState, createSavedFlashKey } from "@/components/common/table";
import {
  BOQ_GROUP_META,
  BOQ_PAYMENT_STAGE_META,
  BoqUnifiedRow,
  EXECUTION_PHASE_META,
  ScenarioBoqSummary,
} from "@/lib/interiorBoqEngine";
import { formatShortVNDMasked } from "@/lib/formatters";
import { InteriorDesignScenario, InteriorProcurementStatus } from "@/types/finance";

const PROCUREMENT_STATUS_META: Record<
  InteriorProcurementStatus,
  { label: string; colorClass: string }
> = {
  PLANNED: { label: "Dự kiến", colorClass: "text-slate-600 dark:text-slate-300" },
  QUOTED: { label: "Đã báo giá", colorClass: "text-amber-700 dark:text-amber-300" },
  DEPOSITED: { label: "Đã đặt cọc", colorClass: "text-blue-700 dark:text-blue-300" },
  INSTALLED: { label: "Đã nghiệm thu", colorClass: "text-emerald-700 dark:text-emerald-300" },
};

const PROCUREMENT_PICKER_OPTIONS: MobilePickerOption[] = [
  { value: "PLANNED", label: "Dự kiến" },
  { value: "QUOTED", label: "Đã báo giá" },
  { value: "DEPOSITED", label: "Đã đặt cọc" },
  { value: "INSTALLED", label: "Đã nghiệm thu" },
];

interface BoqMobileCardListProps {
  compactMode?: boolean;
  isMobileSelectMode: boolean;
  isScenarioLocked: boolean;
  isFilteredBoq: boolean;
  isPrivacyMode: boolean;
  boqSearch: string;
  activeScenario: InteriorDesignScenario;
  activeBoq: ScenarioBoqSummary;
  filteredRowsCount: number;
  paginatedBoqRows: BoqUnifiedRow[];
  validSelectedCount: number;
  allBoqSelected: boolean;
  selectedBoqKeys: Set<string>;
  activePeekRowKey: string | null;
  expandedPaymentsRowKey: string | null;
  filteredBoqSummary: {
    totalPriceVnd: number;
    paidAmountVnd: number;
    remainingAmountVnd: number;
  };
  isBoqCellFlashed: (key: string) => boolean;
  onToggleAllBoqVisible: () => void;
  onResetAllBoqFilters: () => void;
  onOpenAddExtraModal: () => void;
  onToggleBoqRow: (rowKey: string, shiftKey: boolean) => void;
  onRowStatusChange: (row: BoqUnifiedRow, status: InteriorProcurementStatus) => void;
  onToggleExpandedPayments: (rowKey: string | null) => void;
  onOpenPeek: (rowKey: string) => void;
  onOpenPayModal: (row: BoqUnifiedRow) => void;
}

export function BoqMobileCardList({
  compactMode = false,
  isMobileSelectMode,
  isScenarioLocked,
  isFilteredBoq,
  isPrivacyMode,
  boqSearch,
  activeScenario,
  activeBoq,
  filteredRowsCount,
  paginatedBoqRows,
  validSelectedCount,
  allBoqSelected,
  selectedBoqKeys,
  activePeekRowKey,
  expandedPaymentsRowKey,
  filteredBoqSummary,
  isBoqCellFlashed,
  onToggleAllBoqVisible,
  onResetAllBoqFilters,
  onOpenAddExtraModal,
  onToggleBoqRow,
  onRowStatusChange,
  onToggleExpandedPayments,
  onOpenPeek,
  onOpenPayModal,
}: BoqMobileCardListProps) {
  return (
    <div className="md:hidden space-y-2.5">
      {isMobileSelectMode && paginatedBoqRows.length > 0 && (
        <div className="rounded-xl bg-teal-50/90 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
          <span className="font-bold text-teal-900 dark:text-teal-200 tabular-nums">
            Đã chọn {validSelectedCount}/{filteredRowsCount} mục
          </span>
          <button
            type="button"
            onClick={onToggleAllBoqVisible}
            className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-teal-300 dark:border-teal-700 font-bold text-teal-800 dark:text-teal-200 cursor-pointer"
          >
            {allBoqSelected ? "Bỏ chọn trang" : "Chọn trang này"}
          </button>
        </div>
      )}

      {filteredRowsCount === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <TableEmptyState
            compact
            accentTone="teal"
            mode={isFilteredBoq ? "filtered" : "empty"}
            title={
              isFilteredBoq
                ? "Không có hạng mục BOQ nào khớp bộ lọc"
                : "Phương án này chưa có hạng mục BOQ nào"
            }
            description={
              isFilteredBoq
                ? "Thử đổi nhóm hạng mục, giai đoạn thi công, trạng thái hoặc xóa từ khóa tìm kiếm."
                : "Thêm hạng mục nội thất hoặc gói hoàn thiện để bắt đầu lập dự toán chi tiết."
            }
            onResetFilters={isFilteredBoq ? onResetAllBoqFilters : undefined}
            primaryAction={
              !isScenarioLocked
                ? {
                    label: "Thêm hạng mục BOQ",
                    onClick: onOpenAddExtraModal,
                  }
                : undefined
            }
          />
        </div>
      ) : (
        <>
          {compactMode ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
              {paginatedBoqRows.map((row) => {
                const rowKey = `${row.origin}_${row.id}`;
                const isRowSelected = selectedBoqKeys.has(rowKey);
                const isRowPeeking = activePeekRowKey === rowKey;
                const isRowFlashed = isBoqCellFlashed(createSavedFlashKey(rowKey, "peek"));
                const statusMeta = PROCUREMENT_STATUS_META[row.procurementStatus];

                return (
                  <div
                    key={`mobile-boq-compact-${rowKey}`}
                    onClick={() => onOpenPeek(rowKey)}
                    className={`px-3 py-2.5 flex items-center justify-between gap-2.5 cursor-pointer transition-colors ${
                      isRowFlashed
                        ? "bg-emerald-50/70 dark:bg-emerald-950/30"
                        : isRowPeeking || isRowSelected
                          ? "bg-teal-50/70 dark:bg-teal-950/35"
                          : "hover:bg-slate-50 dark:hover:bg-slate-800/40"
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      {isMobileSelectMode && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleBoqRow(rowKey, e.shiftKey);
                          }}
                          aria-label={`Chọn hạng mục ${row.name}`}
                          aria-pressed={isRowSelected}
                          className="w-8 h-8 -ml-1 rounded-lg flex items-center justify-center text-teal-600 dark:text-teal-400 cursor-pointer shrink-0"
                        >
                          {isRowSelected ? (
                            <CheckSquare className="w-4 h-4" />
                          ) : (
                            <Square className="w-4 h-4 text-slate-400" />
                          )}
                        </button>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="text-[13px] font-bold text-slate-900 dark:text-white truncate leading-snug">
                          <HighlightText text={row.name} query={boqSearch} />
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate tabular-nums mt-0.5">
                          <span>{BOQ_GROUP_META[row.boqGroup].shortLabel}</span>
                          {" · "}
                          <span className={`font-semibold ${statusMeta.colorClass}`}>
                            {statusMeta.label}
                          </span>
                          {row.source !== "DEVELOPER_INCLUDED" && (
                            <> · {EXECUTION_PHASE_META[row.executionPhase].shortLabel}</>
                          )}
                          {row.paidAmountVnd > 0 && (
                            <>
                              {" · "}
                              <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                                Đã chi {formatShortVNDMasked(row.paidAmountVnd, isPrivacyMode)}
                              </span>
                            </>
                          )}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <div className="text-right tabular-nums">
                        <p className="text-[13px] font-black text-slate-900 dark:text-white">
                          {row.totalPriceVnd === 0
                            ? "0 đ"
                            : formatShortVNDMasked(row.totalPriceVnd, isPrivacyMode)}
                        </p>
                        {row.paidAmountVnd > 0 && row.remainingAmountVnd > 0 && (
                          <p className="text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                            Còn {formatShortVNDMasked(row.remainingAmountVnd, isPrivacyMode)}
                          </p>
                        )}
                      </div>
                      {row.totalPriceVnd > 0 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenPayModal(row);
                          }}
                          className="min-h-[34px] px-2.5 py-1 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-[11px] font-bold tap-spring cursor-pointer"
                        >
                          {row.payments.length > 0 ? "+ Đợt" : "Chi"}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            paginatedBoqRows.map((row) => {
              const rowKey = `${row.origin}_${row.id}`;
            const isRowSelected = selectedBoqKeys.has(rowKey);
            const isRowPeeking = activePeekRowKey === rowKey;
            const isRowFlashed = isBoqCellFlashed(createSavedFlashKey(rowKey, "peek"));
            const isPaymentsOpen = expandedPaymentsRowKey === rowKey;
            const paidPct =
              row.totalPriceVnd > 0
                ? Math.min(100, Math.round((row.paidAmountVnd / row.totalPriceVnd) * 100))
                : 0;

            return (
              <article
                key={`mobile-boq-${rowKey}`}
                className={`rounded-xl border p-3.5 space-y-2.5 transition-colors ${
                  isRowFlashed
                    ? "bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-700"
                    : isRowPeeking || isRowSelected
                      ? "bg-teal-50/70 dark:bg-teal-950/35 border-teal-400 dark:border-teal-600"
                      : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800"
                }`}
              >
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex items-start gap-2 min-w-0">
                    {isMobileSelectMode && (
                      <button
                        type="button"
                        onClick={(e) => onToggleBoqRow(rowKey, e.shiftKey)}
                        aria-label={`Chọn hạng mục ${row.name}`}
                        aria-pressed={isRowSelected}
                        className="w-9 h-9 min-w-[36px] min-h-[36px] -ml-1 rounded-lg flex items-center justify-center text-teal-600 dark:text-teal-400 cursor-pointer shrink-0"
                      >
                        {isRowSelected ? (
                          <CheckSquare className="w-5 h-5" />
                        ) : (
                          <Square className="w-5 h-5 text-slate-400" />
                        )}
                      </button>
                    )}
                    <div className="min-w-0 space-y-0.5">
                      <h4 className="text-sm font-extrabold text-slate-900 dark:text-white leading-snug">
                        <HighlightText text={row.name} query={boqSearch} />
                      </h4>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                        <HighlightText
                          text={BOQ_GROUP_META[row.boqGroup].shortLabel}
                          query={boqSearch}
                        />
                        {row.specLabel ? (
                          <>
                            {" · "}
                            <HighlightText text={row.specLabel} query={boqSearch} />
                          </>
                        ) : null}
                        {row.source !== "DEVELOPER_INCLUDED"
                          ? ` · ${EXECUTION_PHASE_META[row.executionPhase].shortLabel}`
                          : ""}
                      </p>
                      {row.vendorName && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          NCC: <HighlightText text={row.vendorName} query={boqSearch} />
                          {row.leadTimeDays ? ` · ${row.leadTimeDays} ngày` : ""}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="text-right shrink-0 tabular-nums space-y-0.5">
                    <p className="text-sm font-black text-slate-900 dark:text-white">
                      {row.totalPriceVnd === 0
                        ? "0 đ"
                        : formatShortVNDMasked(row.totalPriceVnd, isPrivacyMode)}
                    </p>
                    {row.source !== "DEVELOPER_INCLUDED" && (
                      <p className="text-[10.5px] text-slate-500 dark:text-slate-400">
                        Đơn giá {formatShortVNDMasked(row.unitPriceVnd, isPrivacyMode)}
                      </p>
                    )}
                  </div>
                </div>

                {row.totalPriceVnd > 0 && (
                  <div className="space-y-1 pt-1">
                    <div className="flex items-center justify-between text-[11px] tabular-nums">
                      <span className="font-bold text-emerald-700 dark:text-emerald-400">
                        Đã chi {formatShortVNDMasked(row.paidAmountVnd, isPrivacyMode)} ({paidPct}%)
                      </span>
                      <span className="text-slate-500 dark:text-slate-400">
                        Còn {formatShortVNDMasked(row.remainingAmountVnd, isPrivacyMode)}
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-teal-600 transition-all"
                        style={{ width: `${paidPct}%` }}
                      />
                    </div>
                  </div>
                )}

                <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <div className="min-w-[126px]">
                      <MobileBottomPicker
                        title={`Trạng thái · ${row.name}`}
                        ariaLabel={`Trạng thái mua sắm ${row.name}`}
                        value={row.procurementStatus}
                        disabled={row.source === "DEVELOPER_INCLUDED"}
                        options={PROCUREMENT_PICKER_OPTIONS}
                        onChange={(val) =>
                          onRowStatusChange(row, val as InteriorProcurementStatus)
                        }
                        triggerClassName="!min-h-[40px] !px-2.5 !py-1 !rounded-lg text-xs"
                      />
                    </div>
                    {row.payments.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          onToggleExpandedPayments(isPaymentsOpen ? null : rowKey)
                        }
                        className={`min-h-[40px] inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold tap-spring cursor-pointer shrink-0 ${
                          isPaymentsOpen
                            ? "bg-teal-600 text-white"
                            : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                        }`}
                      >
                        <History className="w-3 h-3" />
                        <span>{row.payments.length} đợt</span>
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 ml-auto">
                    <button
                      type="button"
                      onClick={() => onOpenPeek(rowKey)}
                      className="min-h-[40px] px-3 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 tap-spring cursor-pointer"
                    >
                      Chi tiết
                    </button>
                    {row.totalPriceVnd > 0 && (
                      <button
                        type="button"
                        onClick={() => onOpenPayModal(row)}
                        className="min-h-[40px] px-3 py-1 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold tap-spring cursor-pointer"
                      >
                        {row.payments.length > 0 ? "+ Đợt tiếp" : "Ghi chi"}
                      </button>
                    )}
                  </div>
                </div>

                {isPaymentsOpen && row.payments.length > 0 && (
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
                    {row.payments.map((pm) => (
                      <div
                        key={`mobile-pm-${pm.id}`}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800/70 flex items-center justify-between gap-2 text-[11px] tabular-nums"
                      >
                        <span className="text-slate-600 dark:text-slate-300 truncate">
                          {pm.date} · {BOQ_PAYMENT_STAGE_META[pm.stage].label}
                        </span>
                        <span className="font-black text-slate-900 dark:text-white shrink-0">
                          {formatShortVNDMasked(pm.amountVnd, isPrivacyMode)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </article>
            );
          })
          )}

          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 p-3.5 flex items-center justify-between gap-3 text-xs tabular-nums">
            <div className="space-y-0.5">
              <p className="font-extrabold text-slate-900 dark:text-white">
                {isFilteredBoq
                  ? `Tổng đang lọc (${filteredRowsCount} mục)`
                  : `Tổng BOQ (${activeBoq.rows.length} mục)`}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Gồm dự phòng {activeScenario.contingencyPercent}%:{" "}
                {formatShortVNDMasked(activeBoq.grandTotalWithContingency, isPrivacyMode)}
              </p>
            </div>
            <div className="text-right space-y-0.5">
              <p className="font-black text-slate-900 dark:text-white">
                {formatShortVNDMasked(filteredBoqSummary.totalPriceVnd, isPrivacyMode)}
              </p>
              <p className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                Đã chi {formatShortVNDMasked(filteredBoqSummary.paidAmountVnd, isPrivacyMode)} · Còn{" "}
                {formatShortVNDMasked(filteredBoqSummary.remainingAmountVnd, isPrivacyMode)}
              </p>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

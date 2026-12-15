"use client";

import React, { useEffect, useState } from "react";
import {
  Calculator,
  CheckCircle2,
  Crosshair,
  FileText,
  Undo2,
} from "lucide-react";
import {
  formatDateVN,
  formatShortVNDMasked,
  formatVNDMasked,
} from "@/lib/formatters";
import { MortgageScheduleRow } from "@/lib/mortgageEngine";
import { DetailPeekMode } from "@/types/finance";
import { TableSidePeekDrawer } from "@/components/common/table";

interface ScheduleSidePeekProps {
  row: MortgageScheduleRow | null;
  isPrivacyMode: boolean;
  peekMode?: DetailPeekMode;
  focusSection?: "note" | null;
  isSplitEmbedded: boolean;
  canGoPrev: boolean;
  canGoNext: boolean;
  personalNote: string;
  onSavePersonalNote: (period: number, note: string) => void;
  onGoPrev: () => void;
  onGoNext: () => void;
  onJumpToRow: (period: number) => void;
  onConfirmPeriod: (period: number) => void;
  onUndoPeriod: (period: number) => void;
  onClose: () => void;
}

export function ScheduleSidePeek({
  row,
  isPrivacyMode,
  peekMode = "CENTER",
  focusSection = null,
  isSplitEmbedded,
  canGoPrev,
  canGoNext,
  personalNote,
  onSavePersonalNote,
  onGoPrev,
  onGoNext,
  onJumpToRow,
  onConfirmPeriod,
  onUndoPeriod,
  onClose,
}: ScheduleSidePeekProps) {
  const [noteDraft, setNoteDraft] = useState(personalNote);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setNoteDraft(personalNote);
    setSavedNotice(false);
  }, [row?.period, personalNote]);

  useEffect(() => {
    if (!row || focusSection !== "note" || typeof document === "undefined") return;
    const timer = window.setTimeout(() => {
      const noteEl = document.getElementById(
        `side-peek-note-${row.period}`
      ) as HTMLTextAreaElement | null;
      if (noteEl) {
        noteEl.scrollIntoView({ behavior: "smooth", block: "center" });
        noteEl.focus();
      }
    }, 120);
    return () => window.clearTimeout(timer);
  }, [row?.period, focusSection]);

  const handleNoteChange = (val: string) => {
    if (!row) return;
    setNoteDraft(val);
    onSavePersonalNote(row.period, val);
    setSavedNotice(true);
  };

  useEffect(() => {
    if (!savedNotice) return;
    const t = setTimeout(() => setSavedNotice(false), 1600);
    return () => clearTimeout(t);
  }, [savedNotice]);

  const renderStatusText = (targetRow: MortgageScheduleRow) => {
    if (targetRow.status === "PAID") {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 dark:text-emerald-300">
          <CheckCircle2 className="w-4 h-4" />
          Đã đóng
        </span>
      );
    }
    return (
      <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
        Chưa đến kỳ
      </span>
    );
  };

  const expectedInterest =
    !row || row.isDateOrderInvalid || row.dayCountUsed <= 0
      ? 0
      : Math.round(
          (row.openingBalance * (row.appliedRate / 100) * row.dayCountUsed) / 365
        );

  const interestDiff = row ? row.interest - expectedInterest : 0;

  return (
    <TableSidePeekDrawer
      isOpen={Boolean(row)}
      peekMode={peekMode}
      title={row ? `Chi tiết Kỳ #${row.period} · ${formatDateVN(row.dueDate)}` : ""}
      subtitle={
        row ? (
          <>
            <span>Năm thứ {row.yearIndex}</span>
            <span aria-hidden="true">·</span>
            <span>{row.stage === "FIXED" ? "Lãi cố định" : "Lãi thả nổi"}</span>
          </>
        ) : undefined
      }
      isSplitEmbedded={isSplitEmbedded}
      canGoPrev={canGoPrev}
      canGoNext={canGoNext}
      onGoPrev={onGoPrev}
      onGoNext={onGoNext}
      prevAriaLabel="Kỳ trước"
      nextAriaLabel="Kỳ sau"
      closeAriaLabel="Đóng chi tiết kỳ"
      closeTestId="schedule-side-peek-close-btn"
      testId="schedule-side-peek"
      ariaLabel={row ? `Chi tiết kỳ ${row.period}` : "Chi tiết kỳ trả nợ"}
      onClose={onClose}
      footerLeft={
        row ? (
          <span>
            Kỳ #{row.period} · {row.dayCountUsed} ngày lãi
          </span>
        ) : undefined
      }
      footerRight={
        row ? (
          row.status === "PAID" ? (
            <button
              type="button"
              onClick={() => onUndoPeriod(row.period)}
              className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-slate-200/80 dark:bg-slate-800 hover:bg-slate-300/80 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Undo2 className="w-3.5 h-3.5" />
              <span>Hoàn tác kỳ #{row.period}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onConfirmPeriod(row.period)}
              className="min-h-[36px] px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Xác nhận đóng kỳ #{row.period}</span>
            </button>
          )
        ) : undefined
      }
    >
      {row && (
        <>
          {/* Status & Read-Only Financial Summary */}
          <div className="space-y-2 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center justify-between gap-2">
              {renderStatusText(row)}
              <button
                type="button"
                onClick={() => onJumpToRow(row.period)}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer whitespace-nowrap"
              >
                <Crosshair className="w-3.5 h-3.5" />
                <span>Định vị trên bảng</span>
              </button>
            </div>
            <div className="flex items-baseline justify-between gap-2 pt-1">
              <span className="text-slate-500 dark:text-slate-400 font-medium">
                Tổng số tiền đóng
              </span>
              <span className="text-xl font-black text-slate-900 dark:text-slate-100 tabular-nums">
                {formatVNDMasked(row.totalPayment, isPrivacyMode)}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-x-4 gap-y-2 pt-2 tabular-nums">
              <div className="flex items-center justify-between py-1.5 border-b border-slate-100 dark:border-slate-800/80">
                <span className="text-slate-500 dark:text-slate-400">Trả Gốc</span>
                <span className="font-bold text-blue-700 dark:text-blue-400">
                  {formatVNDMasked(row.principal, isPrivacyMode)}
                </span>
              </div>
              <div className="flex items-center justify-between py-1.5 border-b border-slate-100 dark:border-slate-800/80">
                <span className="text-slate-500 dark:text-slate-400">Trả Lãi</span>
                <span className="font-bold text-amber-700 dark:text-amber-300">
                  {formatVNDMasked(row.interest, isPrivacyMode)}
                </span>
              </div>
              <div className="flex items-center justify-between py-1.5 border-b border-slate-100 dark:border-slate-800/80">
                <span className="text-slate-500 dark:text-slate-400">Dư đầu kỳ</span>
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  {formatVNDMasked(row.openingBalance, isPrivacyMode)}
                </span>
              </div>
              <div className="flex items-center justify-between py-1.5 border-b border-slate-100 dark:border-slate-800/80">
                <span className="text-slate-500 dark:text-slate-400">Dư cuối kỳ</span>
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  {formatVNDMasked(row.closingBalance, isPrivacyMode)}
                </span>
              </div>
            </div>
          </div>

          {/* Formula Audit Breakdown */}
          <div className="space-y-2 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-1.5 font-bold text-slate-900 dark:text-slate-100">
              <Calculator className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              <span>Diễn giải công thức tính lãi Actual/365</span>
            </div>

            {row.isDateOrderInvalid ? (
              <div className="rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 p-2.5 text-rose-800 dark:text-rose-200">
                Ngày trả ({formatDateVN(row.dueDate)}) phải lớn hơn mốc bắt đầu tính lãi (
                {formatDateVN(row.interestStartDate)}).
              </div>
            ) : (
              <div className="rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 p-3 space-y-1.5 tabular-nums">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Chu kỳ tính lãi: {formatDateVN(row.interestStartDate)} →{" "}
                  {formatDateVN(row.dueDate)} ({row.dayCountUsed} ngày)
                </div>
                <div className="font-mono text-[11px] text-slate-800 dark:text-slate-200 leading-relaxed">
                  {formatVNDMasked(row.openingBalance, isPrivacyMode, false)} ×{" "}
                  {row.appliedRate.toFixed(2)}% × {row.dayCountUsed} / 365 ={" "}
                  <strong className="text-amber-700 dark:text-amber-300">
                    {formatVNDMasked(expectedInterest, isPrivacyMode)}
                  </strong>
                </div>
                {Math.abs(interestDiff) > 5 && (
                  <div className="text-[11px] text-slate-600 dark:text-slate-300 font-semibold pt-1">
                    Chênh lệch làm tròn / sao kê ({interestDiff > 0 ? "+" : "-"}
                    {formatVNDMasked(Math.abs(interestDiff), isPrivacyMode)}).
                  </div>
                )}
              </div>
            )}

            {(row.prepaidInPeriod > 0 || row.disbursedInPeriod > 0) && (
              <div className="space-y-1 pt-1 tabular-nums">
                {row.prepaidInPeriod > 0 && (
                  <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                    · Trả gốc trước hạn trong kỳ: +
                    {formatVNDMasked(row.prepaidInPeriod, isPrivacyMode)}
                  </div>
                )}
                {row.disbursedInPeriod > 0 && (
                  <div className="text-[11px] font-semibold text-blue-700 dark:text-blue-300">
                    · Giải ngân bổ sung trong kỳ: +
                    {formatVNDMasked(row.disbursedInPeriod, isPrivacyMode)}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Cumulative Progress */}
          <div className="space-y-2 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div className="font-bold text-slate-900 dark:text-slate-100">
              Tiến độ lũy kế
            </div>
            <dl className="space-y-1.5 tabular-nums">
              {row.paidRecord?.paidAt && (
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-slate-500 dark:text-slate-400">Ngày ghi nhận đóng</dt>
                  <dd className="font-semibold text-slate-800 dark:text-slate-200">
                    {formatDateVN(row.paidRecord.paidAt)}
                  </dd>
                </div>
              )}
              <div className="flex items-center justify-between gap-3">
                <dt className="text-slate-500 dark:text-slate-400">Gốc đã trả lũy kế</dt>
                <dd className="font-semibold text-blue-700 dark:text-blue-400">
                  {formatShortVNDMasked(row.cumulativePrincipalPaid, isPrivacyMode)} (
                  {formatVNDMasked(row.cumulativePrincipalPaid, isPrivacyMode)})
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-slate-500 dark:text-slate-400">Lãi đã trả lũy kế</dt>
                <dd className="font-semibold text-amber-700 dark:text-amber-300">
                  {formatShortVNDMasked(row.cumulativeInterestPaid, isPrivacyMode)} (
                  {formatVNDMasked(row.cumulativeInterestPaid, isPrivacyMode)})
                </dd>
              </div>
              {(row.rateNote || row.overrideNote || row.paidRecord?.note) && (
                <div className="flex items-start justify-between gap-3 pt-1">
                  <dt className="text-slate-500 dark:text-slate-400 shrink-0">
                    Ghi chú hợp đồng
                  </dt>
                  <dd className="text-right font-medium text-slate-700 dark:text-slate-200">
                    {row.overrideNote || row.paidRecord?.note || row.rateNote}
                  </dd>
                </div>
              )}
            </dl>
          </div>

          {/* Personal Period Note (Local Browser Persistence) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor={`side-peek-note-${row.period}`}
                className="inline-flex items-center gap-1.5 font-bold text-slate-900 dark:text-slate-100"
              >
                <FileText className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                <span>Ghi chú cá nhân kỳ #{row.period}</span>
              </label>
              <span className="text-[11px] text-slate-400 dark:text-slate-500">
                {savedNotice ? "Đã lưu trên trình duyệt" : "Tự động lưu cục bộ"}
              </span>
            </div>
            <textarea
              id={`side-peek-note-${row.period}`}
              rows={3}
              value={noteDraft}
              onChange={(e) => handleNoteChange(e.target.value)}
              placeholder="Nhập mã giao dịch BIDV, kế hoạch trả trước hạn hoặc nhắc nhở cho riêng kỳ này..."
              className="w-full rounded-lg border border-[#DCE4EE] dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/70 px-3 py-2 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 outline-none focus:border-blue-600 resize-y"
            />
          </div>
        </>
      )}
    </TableSidePeekDrawer>
  );
}

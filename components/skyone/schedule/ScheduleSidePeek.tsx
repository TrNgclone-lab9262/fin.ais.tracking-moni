"use client";

import React, { useEffect, useState } from "react";
import { motion } from "motion/react";
import {
  AlertTriangle,
  BadgeCheck,
  Calculator,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Crosshair,
  FileText,
  Lock,
  Undo2,
  Unlock,
  X,
} from "lucide-react";
import {
  formatDateVN,
  formatShortVNDMasked,
  formatVNDMasked,
} from "@/lib/formatters";
import { MortgageScheduleRow } from "@/lib/mortgageEngine";

interface ScheduleSidePeekProps {
  row: MortgageScheduleRow;
  isPrivacyMode: boolean;
  isCashflowLocked: boolean;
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
  onUnlockToEdit: () => void;
  onClose: () => void;
}

export function ScheduleSidePeek({
  row,
  isPrivacyMode,
  isCashflowLocked,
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
  onUnlockToEdit,
  onClose,
}: ScheduleSidePeekProps) {
  const [noteDraft, setNoteDraft] = useState(personalNote);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setNoteDraft(personalNote);
    setSavedNotice(false);
  }, [row.period, personalNote]);

  const handleNoteChange = (val: string) => {
    setNoteDraft(val);
    onSavePersonalNote(row.period, val);
    setSavedNotice(true);
  };

  useEffect(() => {
    if (!savedNotice) return;
    const t = setTimeout(() => setSavedNotice(false), 1600);
    return () => clearTimeout(t);
  }, [savedNotice]);

  const expectedInterest =
    row.isDateOrderInvalid || row.dayCountUsed <= 0
      ? 0
      : Math.round(
          (row.openingBalance * (row.appliedRate / 100) * row.dayCountUsed) / 365
        );

  const interestDiff = row.interest - expectedInterest;

  const renderStatusText = () => {
    if (row.status === "PAID") {
      if (row.isVerified) {
        return (
          <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 dark:text-emerald-300">
            <BadgeCheck className="w-4 h-4" />
            Đã xác thực sao kê BIDV
          </span>
        );
      }
      return (
        <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 dark:text-emerald-300">
          <CheckCircle2 className="w-4 h-4" />
          Đã đóng
        </span>
      );
    }
    if (row.status === "OVERDUE") {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-bold text-rose-700 dark:text-rose-300">
          <AlertTriangle className="w-4 h-4" />
          Quá hạn {Math.abs(row.daysUntilDue)} ngày
        </span>
      );
    }
    if (row.status === "DUE_SOON") {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-700 dark:text-amber-300">
          <Clock className="w-4 h-4" />
          {row.daysUntilDue === 0
            ? "Đến hạn hôm nay"
            : `Sắp đến hạn (còn ${row.daysUntilDue} ngày)`}
        </span>
      );
    }
    return (
      <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
        Chưa đến kỳ
      </span>
    );
  };

  const panelBody = (
    <div
      data-testid="schedule-side-peek"
      className="flex flex-col h-full bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100"
    >
      {/* Header */}
      <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 bg-slate-50/70 dark:bg-slate-800/50 shrink-0">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            <span>Năm thứ {row.yearIndex}</span>
            <span aria-hidden="true">·</span>
            <span>{row.stage === "FIXED" ? "Lãi cố định" : "Lãi thả nổi"}</span>
          </div>
          <h3 className="text-base font-black text-slate-900 dark:text-slate-100 tabular-nums truncate">
            Chi tiết Kỳ #{row.period} · {formatDateVN(row.dueDate)}
          </h3>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            disabled={!canGoPrev}
            onClick={onGoPrev}
            title="Kỳ trước trong danh sách"
            aria-label="Kỳ trước"
            className="p-1.5 rounded-lg border border-[#DCE4EE] dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={!canGoNext}
            onClick={onGoNext}
            title="Kỳ tiếp theo trong danh sách"
            aria-label="Kỳ sau"
            className="p-1.5 rounded-lg border border-[#DCE4EE] dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onClose}
            title="Đóng ngăn kéo (Esc)"
            aria-label="Đóng chi tiết kỳ"
            data-testid="schedule-side-peek-close-btn"
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-700/70 cursor-pointer ml-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Scrollable Content */}
      <div className="flex-1 overflow-y-auto p-4 space-y-5 text-xs">
        {/* Status & Total Summary */}
        <div className="space-y-2 pb-4 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center justify-between gap-2">
            {renderStatusText()}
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
              Tổng số tiền phải đóng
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
                <div className="text-[11px] text-indigo-700 dark:text-indigo-300 font-semibold pt-1">
                  Chênh lệch so với công thức ({interestDiff > 0 ? "+" : "-"}
                  {formatVNDMasked(Math.abs(interestDiff), isPrivacyMode)}): theo{" "}
                  {row.isCashflowOverridden ? "số chỉnh tay" : "sao kê thực tế"}.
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
                <div className="text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
                  · Giải ngân bổ sung trong kỳ: +
                  {formatVNDMasked(row.disbursedInPeriod, isPrivacyMode)}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Reconciliation & Cumulative Progress */}
        <div className="space-y-2 pb-4 border-b border-slate-100 dark:border-slate-800">
          <div className="font-bold text-slate-900 dark:text-slate-100">
            Đối soát &amp; Tiến độ lũy kế
          </div>
          <dl className="space-y-1.5 tabular-nums">
            <div className="flex items-start justify-between gap-3">
              <dt className="text-slate-500 dark:text-slate-400">Nguồn đối soát</dt>
              <dd className="text-right font-semibold text-slate-800 dark:text-slate-200">
                {row.verifiedSource ||
                  (row.isVerified ? "Sao kê BIDV SmartBanking" : "Dự phóng theo lịch hợp đồng")}
              </dd>
            </div>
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
                <dd className="text-right font-medium text-indigo-700 dark:text-indigo-300">
                  {row.overrideNote || row.paidRecord?.note || row.rateNote}
                </dd>
              </div>
            )}
          </dl>
        </div>

        {/* Personal Period Note (Local Browser Persistence - Safe Even When Locked) */}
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
          {isCashflowLocked && (
            <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400 pt-0.5">
              <span className="inline-flex items-center gap-1">
                <Lock className="w-3 h-3 shrink-0" />
                Số liệu gốc đang khóa bảo vệ sao kê.
              </span>
              <button
                type="button"
                onClick={onUnlockToEdit}
                className="inline-flex items-center gap-1 font-bold text-amber-700 dark:text-amber-300 hover:underline cursor-pointer whitespace-nowrap"
              >
                <Unlock className="w-3 h-3" />
                Mở khóa sửa số liệu
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Footer Primary Action */}
      <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 flex items-center justify-between gap-2 shrink-0">
        <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
          Kỳ #{row.period} · {row.dayCountUsed} ngày lãi
        </span>

        {row.status === "PAID" ? (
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
        )}
      </div>
    </div>
  );

  if (isSplitEmbedded) {
    return (
      <motion.aside
        key="side-peek-split"
        initial={{ opacity: 0, x: 24 }}
        animate={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, x: 24 }}
        transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
        aria-label={`Chi tiết kỳ ${row.period}`}
        className="w-full lg:w-[390px] xl:w-[420px] shrink-0 rounded-xl border border-[#DCE4EE] dark:border-slate-800 overflow-hidden h-full shadow-xs"
      >
        {panelBody}
      </motion.aside>
    );
  }

  return (
    <motion.div
      key="side-peek-overlay"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.15 }}
      className="fixed inset-0 z-[45] flex justify-end bg-black/35 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <motion.aside
        initial={{ opacity: 0, x: 40 }}
        animate={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, x: 40 }}
        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
        aria-label={`Chi tiết kỳ ${row.period}`}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md h-full border-l border-[#DCE4EE] dark:border-slate-800 shadow-2xl"
      >
        {panelBody}
      </motion.aside>
    </motion.div>
  );
}

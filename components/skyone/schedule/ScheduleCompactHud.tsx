"use client";

import React from "react";
import {
  ArrowRight,
  CheckCircle2,
  Lock,
  Minimize2,
  Redo2,
  Save,
  Undo2,
  Unlock,
  X,
} from "lucide-react";
import { formatDateVN, formatVNDMasked } from "@/lib/formatters";
import { MortgageScheduleSummary } from "@/lib/mortgageEngine";

interface ScheduleCompactHudProps {
  schedule: MortgageScheduleSummary;
  isPrivacyMode: boolean;
  isCashflowLocked: boolean;
  invalidDateCount: number;
  canUndo?: boolean;
  canRedo?: boolean;
  onUndoEdit?: () => void;
  onRedoEdit?: () => void;
  onJumpToReference: () => void;
  onConfirmNextPeriod: (period: number) => void;
  onUnlockCashflow: () => void;
  onCancelUnlock: () => void;
  onSaveAndLock: () => void;
  onCollapseExpand: () => void;
}

export function ScheduleCompactHud({
  schedule,
  isPrivacyMode,
  isCashflowLocked,
  invalidDateCount,
  canUndo = false,
  canRedo = false,
  onUndoEdit,
  onRedoEdit,
  onJumpToReference,
  onConfirmNextPeriod,
  onUnlockCashflow,
  onCancelUnlock,
  onSaveAndLock,
  onCollapseExpand,
}: ScheduleCompactHudProps) {
  const nextInst = schedule.nextUnpaidInstallment;
  const totalActualPaid = schedule.totalPrincipalPaid + schedule.totalInterestPaid;

  return (
    <div
      data-testid="schedule-compact-hud"
      className="bg-white dark:bg-slate-900 rounded-xl border border-[#DCE4EE] dark:border-slate-800 px-3.5 py-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-xs shrink-0"
    >
      {/* Left: Single-line compact financial telemetry */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 min-w-0 tabular-nums">
        <span className="font-extrabold text-[#0F172A] dark:text-slate-100 whitespace-nowrap">
          Lịch trả nợ &amp; Dòng tiền
        </span>
        <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
          ·
        </span>
        <span className="text-slate-600 dark:text-slate-300 whitespace-nowrap">
          Tiến độ{" "}
          <strong className="text-slate-900 dark:text-slate-100">
            {schedule.paidCount}/{schedule.totalScheduledMonths} kỳ
          </strong>{" "}
          <span className="text-indigo-700 dark:text-indigo-300 font-semibold">
            ({schedule.verifiedCount} xác thực)
          </span>
        </span>
        <span aria-hidden="true" className="hidden sm:inline text-slate-300 dark:text-slate-700">
          ·
        </span>
        <span className="hidden sm:inline text-slate-600 dark:text-slate-300 whitespace-nowrap">
          Đã trả{" "}
          <strong className="text-emerald-700 dark:text-emerald-400">
            {formatVNDMasked(totalActualPaid, isPrivacyMode)}
          </strong>
        </span>
        {nextInst && (
          <>
            <span aria-hidden="true" className="hidden lg:inline text-slate-300 dark:text-slate-700">
              ·
            </span>
            <span className="hidden lg:inline text-slate-600 dark:text-slate-300 whitespace-nowrap">
              Kỳ tiếp #{nextInst.period} ({formatDateVN(nextInst.dueDate)}){" "}
              <strong className="text-slate-900 dark:text-slate-100">
                {formatVNDMasked(nextInst.totalPayment, isPrivacyMode)}
              </strong>
            </span>
          </>
        )}
      </div>

      {/* Right: Quick focus actions + Undo/Redo + Exit Expand */}
      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
        {nextInst && (
          <button
            type="button"
            onClick={() => onConfirmNextPeriod(nextInst.period)}
            className="min-h-[32px] px-2.5 py-1 rounded-lg bg-[#1E3A8A] hover:bg-blue-900 dark:bg-blue-600 dark:hover:bg-blue-700 text-white text-[11px] font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Đóng kỳ #{nextInst.period}</span>
          </button>
        )}

        <button
          type="button"
          onClick={onJumpToReference}
          className="min-h-[32px] px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 border border-blue-200 dark:border-blue-800 text-blue-800 dark:text-blue-200 text-[11px] font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
        >
          <ArrowRight className="w-3.5 h-3.5" />
          <span>Kỳ #{schedule.currentReferencePeriod}</span>
        </button>

        {isCashflowLocked ? (
          <button
            type="button"
            onClick={onUnlockCashflow}
            title="Đang khóa bảo vệ đối soát BIDV — Bấm để mở khóa sửa từng kỳ"
            className="min-h-[32px] px-2.5 py-1 rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/50 hover:bg-amber-100 dark:hover:bg-amber-900/60 text-amber-800 dark:text-amber-200 text-[11px] font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            <Lock className="w-3 h-3" />
            <Unlock className="w-3 h-3 hidden sm:inline" />
            <span>Mở khóa sửa</span>
          </button>
        ) : (
          <>
            {onUndoEdit && (
              <button
                type="button"
                disabled={!canUndo}
                onClick={onUndoEdit}
                title="Hoàn tác bước sửa (Ctrl+Z)"
                aria-label="Hoàn tác bước sửa"
                className="min-h-[32px] px-2 py-1 rounded-lg border border-[#DCE4EE] dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed text-[11px] font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Undo2 className="w-3.5 h-3.5" />
              </button>
            )}
            {onRedoEdit && (
              <button
                type="button"
                disabled={!canRedo}
                onClick={onRedoEdit}
                title="Làm lại bước sửa (Ctrl+Y)"
                aria-label="Làm lại bước sửa"
                className="min-h-[32px] px-2 py-1 rounded-lg border border-[#DCE4EE] dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed text-[11px] font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Redo2 className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={onCancelUnlock}
              className="min-h-[32px] px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-[11px] font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>Hủy</span>
            </button>
            <button
              type="button"
              disabled={invalidDateCount > 0}
              onClick={onSaveAndLock}
              className="min-h-[32px] px-2.5 py-1 rounded-lg bg-[#1E3A8A] hover:bg-blue-900 dark:bg-blue-600 dark:hover:bg-blue-700 disabled:opacity-50 text-white text-[11px] font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Lưu &amp; Khóa</span>
            </button>
          </>
        )}

        <button
          type="button"
          onClick={onCollapseExpand}
          data-testid="schedule-collapse-expand-btn"
          title="Thoát chế độ tập trung toàn màn hình (Esc)"
          className="min-h-[32px] px-2.5 py-1 rounded-lg border border-[#DCE4EE] dark:border-slate-700 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-[11px] font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
        >
          <Minimize2 className="w-3.5 h-3.5" />
          <span>Thu gọn</span>
        </button>
      </div>
    </div>
  );
}

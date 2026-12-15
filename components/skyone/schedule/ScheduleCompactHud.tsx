"use client";

import React from "react";
import { CheckCircle2, Minimize2 } from "lucide-react";
import { formatDateVN, formatVNDMasked } from "@/lib/formatters";
import { MortgageScheduleSummary } from "@/lib/mortgageEngine";

interface ScheduleCompactHudProps {
  schedule: MortgageScheduleSummary;
  isPrivacyMode: boolean;
  onConfirmNextPeriod: (period: number) => void;
  onCollapseExpand: () => void;
}

export function ScheduleCompactHud({
  schedule,
  isPrivacyMode,
  onConfirmNextPeriod,
  onCollapseExpand,
}: ScheduleCompactHudProps) {
  const nextInst = schedule.nextUnpaidInstallment;
  const totalActualPaid = schedule.totalPrincipalPaid + schedule.totalInterestPaid;

  return (
    <div
      data-testid="schedule-compact-hud"
      className="bg-white dark:bg-slate-900 rounded-xl border border-[#DCE4EE] dark:border-slate-800 px-3.5 py-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-xs shrink-0"
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 min-w-0 tabular-nums">
        <span className="font-extrabold text-[#0F172A] dark:text-slate-100 whitespace-nowrap">
          Lịch trả nợ &amp; Dòng tiền
        </span>
        <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
          ·
        </span>
        <span className="text-slate-600 dark:text-slate-300 whitespace-nowrap">
          Đã đóng{" "}
          <strong className="text-emerald-700 dark:text-emerald-400">
            {schedule.paidCount}/{schedule.totalScheduledMonths} kỳ
          </strong>
        </span>
        <span
          aria-hidden="true"
          className="hidden sm:inline text-slate-300 dark:text-slate-700"
        >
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
            <span
              aria-hidden="true"
              className="hidden lg:inline text-slate-300 dark:text-slate-700"
            >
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
          onClick={onCollapseExpand}
          data-testid="schedule-collapse-expand-btn"
          title="Thu gọn (Esc)"
          className="min-h-[32px] px-2.5 py-1 rounded-lg border border-[#DCE4EE] dark:border-slate-700 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-[11px] font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
        >
          <Minimize2 className="w-3.5 h-3.5" />
          <span>Thu gọn</span>
        </button>
      </div>
    </div>
  );
}

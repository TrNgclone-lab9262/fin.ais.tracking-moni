"use client";

import React from "react";
import { CheckCircle2 } from "lucide-react";
import { HorizontalCardCarousel } from "@/components/common/MotionPrimitives";
import { formatDateVN, formatShortVNDMasked, formatVNDMasked } from "@/lib/formatters";
import { MortgageScheduleSummary, SkyOneTabSpecificMetrics } from "@/lib/mortgageEngine";

interface ScheduleKpiStripProps {
  schedule: MortgageScheduleSummary;
  tabMetrics: SkyOneTabSpecificMetrics;
  isPrivacyMode: boolean;
  onOpenConfirmPeriods: (periods: number[]) => void;
}

export function ScheduleKpiStrip({
  schedule,
  tabMetrics,
  isPrivacyMode,
  onOpenConfirmPeriods,
}: ScheduleKpiStripProps) {
  return (
    <HorizontalCardCarousel
      itemCount={4}
      ariaLabel="Chỉ số tiến độ lịch trả nợ"
      slideLabels={["Tiến độ kỳ", "Đã trả", "Chi phí lãi", "Kỳ tiếp theo"]}
      trackClassName="sm:grid sm:grid-cols-2 xl:grid-cols-4 sm:gap-3.5 sm:overflow-visible sm:pb-0"
      dotsClassName="sm:hidden"
    >
      <div className="w-[84%] sm:w-auto shrink-0 snap-center bg-white dark:bg-slate-900 rounded-xl border border-[#DCE4EE] dark:border-slate-800 shadow-xs p-4 space-y-1.5">
        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-semibold">
          <span>Tiến độ thanh toán</span>
          <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
            {schedule.paidCount} Đã đóng
          </span>
        </div>
        <p className="text-lg sm:text-xl font-black text-[#0F172A] dark:text-slate-100 tabular-nums">
          {schedule.paidCount}/{schedule.totalScheduledMonths} kỳ
        </p>
        <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
          {schedule.paidCount} Đã đóng · Còn {schedule.unpaidCount} Chưa đến kỳ
        </p>
      </div>

      <div className="w-[84%] sm:w-auto shrink-0 snap-center bg-white dark:bg-slate-900 rounded-xl border border-[#DCE4EE] dark:border-slate-800 shadow-xs p-4 space-y-1.5">
        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-semibold">
          <span>Tổng gốc &amp; lãi đã trả</span>
          <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
            Thực tế
          </span>
        </div>
        <p className="text-lg sm:text-xl font-black text-emerald-700 dark:text-emerald-400 tabular-nums">
          {formatVNDMasked(
            schedule.totalPrincipalPaid + schedule.totalInterestPaid,
            isPrivacyMode
          )}
        </p>
        <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
          Gốc {formatShortVNDMasked(schedule.totalPrincipalPaid, isPrivacyMode)} · Lãi{" "}
          {formatShortVNDMasked(schedule.totalInterestPaid, isPrivacyMode)}
        </p>
      </div>

      <div className="w-[84%] sm:w-auto shrink-0 snap-center bg-white dark:bg-slate-900 rounded-xl border border-[#DCE4EE] dark:border-slate-800 shadow-xs p-4 space-y-1.5">
        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-semibold">
          <span>Chi phí lãi toàn vòng đời</span>
          <span className="text-[11px] font-bold text-blue-700 dark:text-blue-400 tabular-nums">
            {tabMetrics.interestToPrincipalRatioPct}% / gốc
          </span>
        </div>
        <p className="text-lg sm:text-xl font-black text-[#1E3A8A] dark:text-blue-300 tabular-nums">
          {formatVNDMasked(schedule.totalProjectedInterest, isPrivacyMode)}
        </p>
        <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
          {tabMetrics.principalExceedsInterestPeriod
            ? `Gốc vượt lãi từ kỳ #${tabMetrics.principalExceedsInterestPeriod.period}`
            : "Lãi lớn hơn gốc hàng kỳ"}
        </p>
      </div>

      <div className="w-[84%] sm:w-auto shrink-0 snap-center bg-white dark:bg-slate-900 rounded-xl border border-[#DCE4EE] dark:border-slate-800 shadow-xs p-4 space-y-1.5">
        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-semibold">
          <span>
            {schedule.nextUnpaidInstallment
              ? `Kỳ đóng tiếp theo #${schedule.nextUnpaidInstallment.period}`
              : "Trạng thái thanh toán"}
          </span>
          {schedule.nextUnpaidInstallment && (
            <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300 tabular-nums">
              {formatDateVN(schedule.nextUnpaidInstallment.dueDate)}
            </span>
          )}
        </div>
        <div className="flex items-center justify-between gap-2">
          <p className="text-lg sm:text-xl font-black text-[#0F172A] dark:text-slate-100 tabular-nums">
            {schedule.nextUnpaidInstallment
              ? formatVNDMasked(
                  schedule.nextUnpaidInstallment.totalPayment,
                  isPrivacyMode
                )
              : "Hoàn tất 100%"}
          </p>
          {schedule.nextUnpaidInstallment && (
            <button
              type="button"
              onClick={() =>
                onOpenConfirmPeriods([schedule.nextUnpaidInstallment!.period])
              }
              className="min-h-[40px] sm:min-h-[30px] px-3 sm:px-2.5 py-1 rounded-lg bg-[#1E3A8A] hover:bg-blue-900 dark:bg-blue-600 dark:hover:bg-blue-700 text-white text-[11px] font-bold inline-flex items-center gap-1 shrink-0 transition-colors whitespace-nowrap cursor-pointer tap-spring"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Đóng kỳ #{schedule.nextUnpaidInstallment.period}</span>
            </button>
          )}
        </div>
        <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
          {schedule.nextUnpaidInstallment
            ? `Gốc ${formatShortVNDMasked(
                schedule.nextUnpaidInstallment.principal,
                isPrivacyMode
              )} + Lãi ${formatShortVNDMasked(
                schedule.nextUnpaidInstallment.interest,
                isPrivacyMode
              )}`
            : "Toàn bộ các kỳ đã được thanh toán hoàn chỉnh"}
        </p>
      </div>
    </HorizontalCardCarousel>
  );
}

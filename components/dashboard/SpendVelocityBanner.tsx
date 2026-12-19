"use client";

import React, { useMemo } from "react";
import { AlertTriangle, CheckCircle2, Flame, Gauge, TrendingUp } from "lucide-react";
import { useFinance } from "@/context/FinanceContext";
import { getCurrentMonthKey } from "@/lib/formatters";
import { formatVNDMasked } from "@/lib/formatters";
import { computeMidMonthSpendVelocity } from "@/lib/spendVelocity";

interface SpendVelocityBannerProps {
  compact?: boolean;
}

export function SpendVelocityBanner({ compact = false }: SpendVelocityBannerProps) {
  const {
    transactions,
    budgets,
    categories,
    selectedMonth,
    isPrivacyMode,
    setActiveTab,
  } = useFinance();

  const activeMonthKey = selectedMonth === "ALL" ? getCurrentMonthKey() : selectedMonth;

  const report = useMemo(
    () =>
      computeMidMonthSpendVelocity({
        transactions,
        budgets,
        categories,
        monthKey: activeMonthKey,
      }),
    [transactions, budgets, categories, activeMonthKey]
  );

  if (report.baselineTarget <= 0 && report.hotCategories.length === 0) {
    return null;
  }

  const isFastBurn = report.status === "FAST_BURN";
  const isWatch = report.status === "WATCH";

  const toneContainer = isFastBurn
    ? "bg-rose-50/80 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800/70"
    : isWatch
      ? "bg-amber-50/80 dark:bg-amber-950/25 border-amber-200 dark:border-amber-800/60"
      : "bg-white dark:bg-slate-900 border-[#DCE4EE] dark:border-slate-800";

  const toneIconBox = isFastBurn
    ? "bg-rose-100 dark:bg-rose-500/20 text-rose-700 dark:text-rose-300"
    : isWatch
      ? "bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300"
      : "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300";

  const toneBar = isFastBurn
    ? "bg-rose-500"
    : isWatch
      ? "bg-amber-500"
      : "bg-emerald-500";

  const statusTextClass = isFastBurn
    ? "text-rose-700 dark:text-rose-300"
    : isWatch
      ? "text-amber-800 dark:text-amber-300"
      : "text-emerald-700 dark:text-emerald-300";

  const StatusIcon = isFastBurn ? Flame : isWatch ? AlertTriangle : CheckCircle2;

  return (
    <div
      data-testid={compact ? "mobile-spend-velocity-banner" : "desktop-spend-velocity-banner"}
      className={`rounded-xl border shadow-xs ${
        compact ? "p-3.5 space-y-2.5" : "p-5 space-y-3.5"
      } ${toneContainer}`}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex items-start gap-2.5 min-w-0">
          <div
            className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${toneIconBox}`}
          >
            <StatusIcon className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Nhịp chi tiêu tháng ({report.currentDay}/{report.daysInMonth})
              </span>
              <span className={`text-[11px] font-extrabold tabular-nums ${statusTextClass}`}>
                · {isFastBurn ? "Vượt tốc độ" : isWatch ? "Cần chú ý" : "Đúng nhịp"} (
                {report.paceRatio.toFixed(2)}x)
              </span>
            </div>
            <p className="text-xs sm:text-sm font-extrabold text-[#172B4D] dark:text-slate-100 leading-snug mt-0.5">
              {report.headline}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setActiveTab("planning")}
          className="text-[11px] font-bold text-blue-600 dark:text-blue-400 hover:underline shrink-0 cursor-pointer whitespace-nowrap"
        >
          Ngân sách →
        </button>
      </div>

      {/* Dual Progress Gauge: % Spent vs % Time Elapsed */}
      {report.baselineTarget > 0 && (
        <div className="space-y-1.5">
          <div className="relative h-2 rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${toneBar}`}
              style={{ width: `${Math.min(100, report.spentPctOfBaseline)}%` }}
            />
            <div
              className="absolute top-0 bottom-0 w-0.5 bg-slate-900/75 dark:bg-white/90"
              style={{ left: `${Math.min(99, report.timeElapsedPct)}%` }}
              title={`Mốc thời gian tháng: ${report.timeElapsedPct}%`}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] tabular-nums">
            <span className="text-slate-600 dark:text-slate-300 font-semibold">
              Đã chi{" "}
              <strong className="text-slate-900 dark:text-white">
                {formatVNDMasked(report.spentToDate, isPrivacyMode)}
              </strong>{" "}
              / {formatVNDMasked(report.baselineTarget, isPrivacyMode)} (
              {report.spentPctOfBaseline}%)
            </span>
            <span className="text-slate-500 dark:text-slate-400 font-semibold">
              Thời gian đã qua: {report.timeElapsedPct}%
            </span>
          </div>
        </div>
      )}

      {/* Key Velocity Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-700/70 text-[11px]">
        <div className="min-w-0">
          <span className="text-slate-500 dark:text-slate-400 font-medium flex items-center gap-1">
            <TrendingUp className="w-3 h-3 shrink-0" />
            <span>Dự phóng cuối tháng</span>
          </span>
          <span
            className={`font-extrabold tabular-nums block truncate mt-0.5 ${
              report.overrunRiskAmount > 0
                ? "text-rose-700 dark:text-rose-300"
                : "text-slate-900 dark:text-slate-100"
            }`}
          >
            {formatVNDMasked(report.projectedMonthExpense, isPrivacyMode)}
          </span>
        </div>

        <div className="min-w-0">
          <span className="text-slate-500 dark:text-slate-400 font-medium flex items-center gap-1">
            <Gauge className="w-3 h-3 shrink-0" />
            <span>Mức chi an toàn / ngày</span>
          </span>
          <span className="font-extrabold text-emerald-700 dark:text-emerald-300 tabular-nums block truncate mt-0.5">
            {report.safeDailyBudgetRemaining > 0
              ? `${formatVNDMasked(report.safeDailyBudgetRemaining, isPrivacyMode)}/ngày`
              : "Đã chạm trần"}
          </span>
        </div>

        <div className="col-span-2 sm:col-span-1 min-w-0">
          <span className="text-slate-500 dark:text-slate-400 font-medium block">
            Nguồn đối chiếu
          </span>
          <span className="font-bold text-slate-700 dark:text-slate-200 block truncate mt-0.5">
            {report.baselineSource === "BUDGET"
              ? "Ngân sách tháng đã cài"
              : "Trung bình 3 tháng trước"}
          </span>
        </div>
      </div>

      {/* Hot Categories */}
      {report.hotCategories.length > 0 && (
        <div className="pt-2 border-t border-slate-200/70 dark:border-slate-700/70 space-y-1 text-[11px]">
          <span className="font-bold text-slate-600 dark:text-slate-300 block">
            Danh mục tăng tốc nhanh:
          </span>
          <div className="flex flex-wrap gap-x-3 gap-y-1 text-slate-700 dark:text-slate-200 tabular-nums">
            {report.hotCategories.map((cat) => (
              <span key={cat.categoryId} className="font-semibold">
                {cat.categoryName}{" "}
                <strong
                  className={
                    cat.spentPct >= 100
                      ? "text-rose-600 dark:text-rose-400"
                      : "text-amber-700 dark:text-amber-300"
                  }
                >
                  {cat.spentPct}%
                </strong>
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Actionable Tip */}
      <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300 leading-relaxed tabular-nums">
        {isPrivacyMode
          ? "Theo dõi tốc độ chi tiêu hàng ngày để bảo vệ mục tiêu tích lũy tháng."
          : report.tip}
      </p>
    </div>
  );
}

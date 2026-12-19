"use client";

import React from "react";
import { formatShortVNDMasked, formatVNDMasked } from "@/lib/formatters";
import { MortgageYearlyAggregate } from "@/lib/mortgageEngine";

interface ScheduleYearlyTableProps {
  yearlySummary: MortgageYearlyAggregate[];
  isExpanded: boolean;
  isPrivacyMode: boolean;
  milestones: {
    currentYearIndex?: number | null;
    fixedEndYearIndex?: number | null;
    equity50YearIndex?: number | null;
  };
  disbursementByYear: Map<number, number>;
  yearlyTotals: {
    principalPaid: number;
    interestPaid: number;
    totalPaid: number;
    endingBalance: number;
  };
  onDrillDownYear: (yearIndex: number) => void;
}

export function ScheduleYearlyTable({
  yearlySummary,
  isExpanded,
  isPrivacyMode,
  milestones,
  disbursementByYear,
  yearlyTotals,
  onDrillDownYear,
}: ScheduleYearlyTableProps) {
  return (
    <div
      className={`bg-white dark:bg-slate-900 rounded-xl border border-[#DCE4EE] dark:border-slate-800 shadow-xs overflow-hidden ${
        isExpanded ? "flex-1 min-h-0 flex flex-col" : ""
      }`}
    >
      {/* Mobile Yearly Cards (< md) */}
      <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800">
        {yearlySummary.map((yr) => {
          const isCurrentYear = milestones.currentYearIndex === yr.yearIndex;
          const isFixedEndYear = milestones.fixedEndYearIndex === yr.yearIndex;
          const isEquity50Year = milestones.equity50YearIndex === yr.yearIndex;
          const disbursedAmt = disbursementByYear.get(yr.yearIndex) || 0;

          const markers: string[] = [];
          if (isCurrentYear) markers.push("Hiện tại");
          if (disbursedAmt > 0) {
            markers.push(`+Giải ngân ${formatShortVNDMasked(disbursedAmt, isPrivacyMode)}`);
          }
          if (isFixedEndYear) markers.push("Hết ưu đãi 5,5%");
          if (isEquity50Year) markers.push("Equity ≥50%");

          return (
            <button
              key={`mobile-yr-${yr.yearIndex}`}
              type="button"
              onClick={() => onDrillDownYear(yr.yearIndex)}
              className={`w-full text-left p-3.5 space-y-2 transition-colors cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50 ${
                isCurrentYear ? "bg-blue-50/45 dark:bg-blue-950/30" : ""
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-extrabold text-[#172B4D] dark:text-slate-100">
                    {yr.label}
                  </p>
                  {markers.length > 0 && (
                    <p className="text-[11px] font-semibold text-blue-700 dark:text-blue-300 mt-0.5">
                      {markers.join(" · ")}
                    </p>
                  )}
                </div>
                <div className="text-right shrink-0 tabular-nums">
                  <span className="text-[10px] text-slate-400 block">Tổng đóng</span>
                  <span className="text-sm font-black text-[#172B4D] dark:text-slate-100">
                    {formatShortVNDMasked(yr.totalPaid, isPrivacyMode)}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-1.5 border-t border-slate-100 dark:border-slate-800/70 text-[11px] tabular-nums">
                <div>
                  <span className="text-[10px] text-slate-400 block">Gốc trả</span>
                  <span className="font-bold text-[#2563EB] dark:text-blue-400">
                    {formatShortVNDMasked(yr.principalPaid, isPrivacyMode)}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block">Lãi trả</span>
                  <span className="font-bold text-amber-700 dark:text-amber-300">
                    {formatShortVNDMasked(yr.interestPaid, isPrivacyMode)}
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-[10px] text-slate-400 block">Dư cuối · Eq</span>
                  <span className="font-bold text-[#A21CAF] dark:text-fuchsia-300">
                    {formatShortVNDMasked(yr.endingBalance, isPrivacyMode)} · {yr.equityPercent.toFixed(0)}%
                  </span>
                </div>
              </div>
            </button>
          );
        })}

        <div className="bg-slate-50 dark:bg-slate-800/80 p-3.5 space-y-1.5 text-[11px] tabular-nums">
          <div className="flex items-center justify-between font-extrabold text-[#172B4D] dark:text-slate-100">
            <span>Tổng cộng ({yearlySummary.length} năm)</span>
            <span>{formatShortVNDMasked(yearlyTotals.totalPaid, isPrivacyMode)}</span>
          </div>
          <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
            <span>Gốc {formatShortVNDMasked(yearlyTotals.principalPaid, isPrivacyMode)}</span>
            <span>Lãi {formatShortVNDMasked(yearlyTotals.interestPaid, isPrivacyMode)}</span>
          </div>
        </div>
      </div>

      {/* Desktop Yearly Table (>= md) */}
      <div className="hidden md:block overflow-auto flex-1">
        <table className="w-full min-w-[760px] text-left border-collapse text-xs">
          <thead className="sticky top-0 z-10">
            <tr className="bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-bold">
              <th className="py-3 px-4">Năm vay</th>
              <th className="py-3 px-3 text-right">Dư nợ đầu kỳ</th>
              <th className="py-3 px-3 text-right">Gốc trả</th>
              <th className="py-3 px-3 text-right">Lãi trả nợ</th>
              <th className="py-3 px-3 text-right">Tổng đóng</th>
              <th className="py-3 px-4 text-right">Dư nợ cuối kỳ &amp; Equity</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {yearlySummary.map((yr) => {
              const isCurrentYear = milestones.currentYearIndex === yr.yearIndex;
              const isFixedEndYear = milestones.fixedEndYearIndex === yr.yearIndex;
              const isEquity50Year = milestones.equity50YearIndex === yr.yearIndex;
              const disbursedAmt = disbursementByYear.get(yr.yearIndex) || 0;

              const markers: string[] = [];
              if (isCurrentYear) markers.push("Hiện tại");
              if (disbursedAmt > 0) {
                markers.push(
                  `+Giải ngân ${formatShortVNDMasked(disbursedAmt, isPrivacyMode)}`
                );
              }
              if (isFixedEndYear) markers.push("Hết ưu đãi 5,5%");
              if (isEquity50Year) markers.push("Equity ≥50%");

              return (
                <tr
                  key={yr.yearIndex}
                  onClick={() => onDrillDownYear(yr.yearIndex)}
                  title={`Xem chi tiết các tháng của ${yr.label}`}
                  className={`transition-colors cursor-pointer hover:bg-slate-50/90 dark:hover:bg-slate-800/50 ${
                    isCurrentYear ? "bg-blue-50/45 dark:bg-blue-950/30" : ""
                  }`}
                >
                  <td className="py-3 px-4 align-middle">
                    <div className="font-bold text-[#172B4D] dark:text-slate-100 whitespace-nowrap">
                      {yr.label}
                    </div>
                    {markers.length > 0 && (
                      <div className="text-[10px] font-semibold text-blue-700 dark:text-blue-300 mt-0.5 whitespace-nowrap">
                        {markers.join(" · ")}
                      </div>
                    )}
                  </td>
                  <td className="py-3 px-3 text-right font-medium text-slate-700 dark:text-slate-300 tabular-nums whitespace-nowrap">
                    {formatVNDMasked(yr.openingBalance, isPrivacyMode)}
                  </td>
                  <td className="py-3 px-3 text-right font-semibold text-[#2563EB] dark:text-blue-400 tabular-nums whitespace-nowrap">
                    {formatVNDMasked(yr.principalPaid, isPrivacyMode)}
                  </td>
                  <td className="py-3 px-3 text-right font-semibold text-amber-700 dark:text-amber-300 tabular-nums whitespace-nowrap">
                    {formatVNDMasked(yr.interestPaid, isPrivacyMode)}
                  </td>
                  <td className="py-3 px-3 text-right font-bold text-[#172B4D] dark:text-slate-100 tabular-nums whitespace-nowrap">
                    {formatVNDMasked(yr.totalPaid, isPrivacyMode)}
                  </td>
                  <td className="py-3 px-4 text-right tabular-nums whitespace-nowrap">
                    <div className="font-semibold text-[#A21CAF] dark:text-fuchsia-300">
                      {formatVNDMasked(yr.endingBalance, isPrivacyMode)}
                    </div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">
                      Equity {yr.equityPercent.toFixed(1)}%
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot className="sticky bottom-0 z-10">
            <tr className="bg-slate-50 dark:bg-slate-800 border-t border-slate-200 dark:border-slate-700 font-bold text-xs tabular-nums">
              <td className="py-3 px-4 text-[#172B4D] dark:text-slate-100 whitespace-nowrap">
                Tổng cộng ({yearlySummary.length} năm)
              </td>
              <td className="py-3 px-3 text-right text-slate-400">—</td>
              <td className="py-3 px-3 text-right text-[#2563EB] dark:text-blue-400 whitespace-nowrap">
                {formatVNDMasked(yearlyTotals.principalPaid, isPrivacyMode)}
              </td>
              <td className="py-3 px-3 text-right text-amber-700 dark:text-amber-300 whitespace-nowrap">
                {formatVNDMasked(yearlyTotals.interestPaid, isPrivacyMode)}
              </td>
              <td className="py-3 px-3 text-right text-[#172B4D] dark:text-slate-100 whitespace-nowrap">
                {formatVNDMasked(yearlyTotals.totalPaid, isPrivacyMode)}
              </td>
              <td className="py-3 px-4 text-right text-[#A21CAF] dark:text-fuchsia-300 whitespace-nowrap">
                {formatVNDMasked(yearlyTotals.endingBalance, isPrivacyMode)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}

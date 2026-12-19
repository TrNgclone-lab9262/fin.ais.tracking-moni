"use client";

import React from "react";
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  formatDateVN,
  formatShortVNDMasked,
  formatVNDMasked,
} from "@/lib/formatters";
import { SkyOneStrategyAnalysis } from "@/lib/mortgageEngine";
import { computeResponsiveXAxisInterval } from "@/lib/viewport";

const FLOATING_RATE_PRESETS = [8.5, 9.5, 10.0, 11.0];

interface SkyOneStrategyChartPanelProps {
  strategy: SkyOneStrategyAnalysis;
  isDark: boolean;
  isMobile: boolean;
  isPrivacyMode: boolean;
  nextTrancheAmount: number;
  setNextTrancheAmount: (val: number) => void;
  tranchePresets: { label: string; amount: number }[];
  nextTranchePeriod: number;
  setNextTranchePeriod: (val: number) => void;
  minTranchePeriod: number;
  maxTranchePeriod: number;
  trancheTargetDateLabel: string;
  projectedFloatingRate: number;
  setProjectedFloatingRate: (val: number) => void;
  contractFloatingRate: number;
  monthlyBufferContribution: number;
  setMonthlyBufferContribution: (val: number) => void;
  monthlySurplus: number;
  surplusSharePct: number | null;
  safeYieldRate: number;
  setSafeYieldRate: (val: number) => void;
  expectedMonthlyRent: number;
  setExpectedMonthlyRent: (val: number) => void;
  effectiveMonthlyIncome: number;
}

export function SkyOneStrategyChartPanel({
  strategy,
  isDark,
  isMobile,
  isPrivacyMode,
  nextTrancheAmount,
  setNextTrancheAmount,
  tranchePresets,
  nextTranchePeriod,
  setNextTranchePeriod,
  minTranchePeriod,
  maxTranchePeriod,
  trancheTargetDateLabel,
  projectedFloatingRate,
  setProjectedFloatingRate,
  contractFloatingRate,
  monthlyBufferContribution,
  setMonthlyBufferContribution,
  monthlySurplus,
  surplusSharePct,
  safeYieldRate,
  setSafeYieldRate,
  expectedMonthlyRent,
  setExpectedMonthlyRent,
  effectiveMonthlyIncome,
}: SkyOneStrategyChartPanelProps) {
  return (
    <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
      {/* Controls Column */}
      <div className="lg:col-span-5 bg-white dark:bg-slate-900 rounded-xl border border-[#DCE4EE] dark:border-slate-800 p-5 space-y-5">
        <div>
          <h3 className="text-base font-extrabold text-[#0F172A] dark:text-slate-100">
            01. Tham số 2 Điểm gãy &amp; Quỹ Đệm
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Điều chỉnh tiến độ giải ngân tiếp theo và mức tích lũy hàng tháng để tìm điểm cân bằng an toàn.
          </p>
        </div>

        {/* Planned Tranche Amount */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <label htmlFor="advisor-tranche-range" className="font-bold text-slate-700 dark:text-slate-200">
              Đợt giải ngân tiếp theo (theo tiến độ)
            </label>
            <span className="font-black text-indigo-700 dark:text-indigo-300 tabular-nums">
              {formatShortVNDMasked(nextTrancheAmount, isPrivacyMode)}
            </span>
          </div>
          <input
            id="advisor-tranche-range"
            type="range"
            min={0}
            max={800_000_000}
            step={25_000_000}
            value={nextTrancheAmount}
            onChange={(e) => setNextTrancheAmount(Number(e.target.value))}
            className="w-full accent-indigo-600 cursor-pointer"
          />
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
            {tranchePresets.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => setNextTrancheAmount(preset.amount)}
                className={`min-h-[34px] px-2 py-1 rounded-lg text-[11px] font-bold transition-colors whitespace-nowrap truncate cursor-pointer ${
                  Math.abs(nextTrancheAmount - preset.amount) < 1_000_000
                    ? "bg-indigo-600 text-white"
                    : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        {/* Tranche Timing + Floating Rate */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="advisor-tranche-period" className="font-bold text-slate-700 dark:text-slate-200">
                Thời điểm giải ngân
              </label>
              <span className="font-bold text-slate-600 dark:text-slate-300 tabular-nums">
                {trancheTargetDateLabel}
              </span>
            </div>
            <input
              id="advisor-tranche-period"
              type="range"
              min={minTranchePeriod}
              max={maxTranchePeriod}
              step={1}
              value={nextTranchePeriod}
              onChange={(e) => setNextTranchePeriod(Number(e.target.value))}
              className="w-full accent-indigo-600 cursor-pointer"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-700 dark:text-slate-200">
                Lãi thả nổi sau 08/2028
              </span>
              <span className="font-black text-amber-600 dark:text-amber-400 tabular-nums">
                {projectedFloatingRate.toFixed(1)}%/năm
              </span>
            </div>
            <div className="grid grid-cols-4 gap-1">
              {FLOATING_RATE_PRESETS.map((rate) => (
                <button
                  key={rate}
                  type="button"
                  onClick={() => setProjectedFloatingRate(rate)}
                  className={`min-h-[38px] sm:min-h-[34px] rounded-lg text-[11px] font-bold tabular-nums transition-colors whitespace-nowrap cursor-pointer ${
                    Math.abs(projectedFloatingRate - rate) < 0.05
                      ? "bg-amber-500 text-slate-950"
                      : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
                  }`}
                >
                  {rate}%
                </button>
              ))}
            </div>
            {contractFloatingRate > 0 && (
              <button
                type="button"
                data-testid="advisor-contract-floating-rate-btn"
                onClick={() => setProjectedFloatingRate(contractFloatingRate)}
                className={`w-full min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-bold tabular-nums transition-colors text-left flex items-center justify-between cursor-pointer ${
                  Math.abs(projectedFloatingRate - contractFloatingRate) < 0.05
                    ? "bg-amber-500/20 border border-amber-500 text-amber-800 dark:text-amber-200"
                    : "bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                }`}
              >
                <span>Thử theo trần Hợp đồng</span>
                <span>{contractFloatingRate.toFixed(2)}%/năm</span>
              </button>
            )}
          </div>
        </div>

        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-4">
          {/* Buffer Monthly Contribution */}
          <div className="space-y-1.5 text-xs">
            <div className="flex items-center justify-between">
              <label htmlFor="advisor-buffer-contrib" className="font-bold text-slate-700 dark:text-slate-200">
                Trích Quỹ Đệm SKYONE mỗi tháng
              </label>
              <span className="font-black text-emerald-600 dark:text-emerald-400 tabular-nums">
                {formatShortVNDMasked(monthlyBufferContribution, isPrivacyMode)}/th
              </span>
            </div>
            <input
              id="advisor-buffer-contrib"
              type="range"
              min={0}
              max={Math.max(30_000_000, monthlyBufferContribution)}
              step={500_000}
              value={monthlyBufferContribution}
              onChange={(e) => setMonthlyBufferContribution(Number(e.target.value))}
              className="w-full accent-emerald-600 cursor-pointer"
            />
            <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
              Thặng dư thu chi HOME MONI hiện tại:{" "}
              <strong className="text-slate-700 dark:text-slate-200">
                {formatShortVNDMasked(Math.max(0, monthlySurplus), isPrivacyMode)}/th
              </strong>
              {surplusSharePct !== null && (
                <span> · Tương đương {surplusSharePct}% tiền dư hàng tháng</span>
              )}
            </p>
          </div>

          {/* Safe Yield + Rental Income */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="advisor-yield-rate" className="font-bold text-slate-700 dark:text-slate-200">
                  Lãi suất gửi Quỹ Đệm
                </label>
                <span className="font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums">
                  {safeYieldRate.toFixed(1)}%/năm
                </span>
              </div>
              <input
                id="advisor-yield-rate"
                type="range"
                min={4.0}
                max={8.5}
                step={0.1}
                value={safeYieldRate}
                onChange={(e) => setSafeYieldRate(Number(e.target.value))}
                className="w-full accent-emerald-600 cursor-pointer"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="advisor-rent-slider" className="font-bold text-slate-700 dark:text-slate-200">
                  Giá thuê dự kiến (Dĩ An)
                </label>
                <span className="font-extrabold text-blue-700 dark:text-blue-400 tabular-nums">
                  {expectedMonthlyRent === 0
                    ? "Ở thực (0đ)"
                    : `${formatShortVNDMasked(expectedMonthlyRent, isPrivacyMode)}/th`}
                </span>
              </div>
              <input
                id="advisor-rent-slider"
                type="range"
                min={0}
                max={15_000_000}
                step={500_000}
                value={expectedMonthlyRent}
                onChange={(e) => setExpectedMonthlyRent(Number(e.target.value))}
                className="w-full accent-blue-600 cursor-pointer"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Chart Column */}
      <div className="lg:col-span-7 bg-white dark:bg-slate-900 rounded-xl border border-[#DCE4EE] dark:border-slate-800 p-5 flex flex-col justify-between space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-extrabold text-[#0F172A] dark:text-slate-100">
              02. Quỹ đạo Dòng tiền 48 tháng tới &amp; Cú đánh chặn 08/2028
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
              So sánh tiền trả ngân hàng nếu giữ nguyên vs sau khi tất toán bằng Quỹ Đệm{" "}
              {formatShortVNDMasked(strategy.totalBufferAtReset, isPrivacyMode)} tại kỳ #
              {strategy.fixedEndPeriod}.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold shrink-0">
            <span className="inline-flex items-center gap-1.5 text-rose-600 dark:text-rose-400">
              <span className="w-2.5 h-2.5 rounded-xs bg-rose-500 inline-block" />
              Không có Quỹ Đệm
            </span>
            <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
              <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500 inline-block" />
              Đánh chặn 08/2028
            </span>
          </div>
        </div>

        <div className="h-[300px] sm:h-[330px] w-full min-w-0">
          <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
            <ComposedChart
              data={strategy.timelinePoints}
              margin={{ top: 10, right: 12, left: 0, bottom: 0 }}
            >
              <defs>
                <linearGradient id="skyoneNoStrikeFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#F43F5E" stopOpacity={0.22} />
                  <stop offset="95%" stopColor="#F43F5E" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke={isDark ? "#1E293B" : "#E2E8F0"}
              />
              <XAxis
                dataKey="label"
                interval={computeResponsiveXAxisInterval(
                  strategy.timelinePoints.length,
                  isMobile,
                  5
                )}
                tick={{ fontSize: isMobile ? 10 : 11, fill: isDark ? "#94A3B8" : "#64748B" }}
                tickLine={false}
                axisLine={{ stroke: isDark ? "#334155" : "#CBD5E1" }}
                minTickGap={isMobile ? 34 : 20}
              />
              <YAxis
                tickCount={isMobile ? 4 : 6}
                tick={{ fontSize: isMobile ? 10 : 11, fill: isDark ? "#94A3B8" : "#64748B" }}
                tickLine={false}
                axisLine={false}
                width={isMobile ? 44 : 56}
                tickFormatter={(val: number) =>
                  isPrivacyMode ? "•••" : `${(val / 1_000_000).toFixed(1)}tr`
                }
              />
              <Tooltip
                content={({ active, payload }) => {
                  if (!active || !payload || payload.length === 0) return null;
                  const pt = payload[0].payload as (typeof strategy.timelinePoints)[number];
                  return (
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg shadow-lg p-3 text-xs space-y-1.5 min-w-[215px]">
                      <div className="font-extrabold text-slate-900 dark:text-slate-100 flex items-center justify-between gap-3 tabular-nums">
                        <span>
                          Kỳ #{pt.period} ({formatDateVN(pt.dueDate)})
                        </span>
                        <span className="text-[11px] text-indigo-600 dark:text-indigo-400">
                          {pt.stage === "FLOATING"
                            ? "Thả nổi"
                            : pt.stage === "FIXED_DISBURSED"
                            ? "Sau giải ngân"
                            : "Ưu đãi hiện tại"}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-4 tabular-nums">
                        <span className="text-slate-500 dark:text-slate-400">Không có Quỹ Đệm:</span>
                        <span className="font-bold text-rose-600 dark:text-rose-400">
                          {formatVNDMasked(pt.paymentNoStrategy, isPrivacyMode)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-4 tabular-nums">
                        <span className="text-slate-500 dark:text-slate-400">Sau đánh chặn 08/28:</span>
                        <span className="font-bold text-emerald-600 dark:text-emerald-400">
                          {formatVNDMasked(pt.paymentWithStrike, isPrivacyMode)}
                        </span>
                      </div>
                      {pt.expectedRent > 0 && (
                        <div className="flex items-center justify-between gap-4 pt-1 border-t border-slate-100 dark:border-slate-800 tabular-nums">
                          <span className="text-slate-500 dark:text-slate-400">Tiền thuê bù đắp:</span>
                          <span className="font-bold text-blue-600 dark:text-blue-400">
                            {formatVNDMasked(pt.expectedRent, isPrivacyMode)}
                          </span>
                        </div>
                      )}
                    </div>
                  );
                }}
              />
              {effectiveMonthlyIncome > 0 && (
                <ReferenceLine
                  y={Math.round(effectiveMonthlyIncome * 0.3)}
                  stroke={isDark ? "#F59E0B" : "#D97706"}
                  strokeDasharray="4 4"
                  label={{
                    value: isMobile ? "DTI 30%" : "Trần DTI an toàn 30%",
                    position: "insideTopRight",
                    fill: isDark ? "#FBBF24" : "#B45309",
                    fontSize: isMobile ? 10 : 11,
                  }}
                />
              )}
              {expectedMonthlyRent > 0 && (
                <ReferenceLine
                  y={expectedMonthlyRent}
                  stroke={isDark ? "#60A5FA" : "#2563EB"}
                  strokeDasharray="2 3"
                />
              )}
              <Area
                type="monotone"
                dataKey="paymentNoStrategy"
                stroke="#F43F5E"
                strokeWidth={2}
                fill="url(#skyoneNoStrikeFill)"
              />
              <Line
                type="monotone"
                dataKey="paymentWithStrike"
                stroke="#10B981"
                strokeWidth={2.5}
                dot={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>

        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs tabular-nums">
          <div>
            <span className="text-slate-500 dark:text-slate-400 block">
              Dư nợ tại 08/2028 (trước đánh chặn)
            </span>
            <span className="font-extrabold text-[#0F172A] dark:text-slate-100">
              {formatShortVNDMasked(strategy.balanceAtResetBeforeStrike, isPrivacyMode)}
            </span>
          </div>
          <div>
            <span className="text-slate-500 dark:text-slate-400 block">
              Tổng Quỹ Đệm tích lũy ({strategy.monthsRemainingFixed} tháng)
            </span>
            <span className="font-extrabold text-emerald-600 dark:text-emerald-400">
              {formatShortVNDMasked(strategy.totalBufferAtReset, isPrivacyMode)}
            </span>
          </div>
          <div>
            <span className="text-slate-500 dark:text-slate-400 block">
              Dư nợ sau cú đánh chặn (từ 09/2028)
            </span>
            <span className="font-extrabold text-indigo-700 dark:text-indigo-300">
              {formatShortVNDMasked(strategy.balanceAtResetAfterStrike, isPrivacyMode)}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}

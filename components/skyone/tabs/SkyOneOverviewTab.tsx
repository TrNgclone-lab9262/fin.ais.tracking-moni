"use client";

import React, { useMemo } from "react";
import {
  Activity,
  ArrowRight,
  Building2,
  CalendarClock,
  CheckCircle2,
  Compass,
  Landmark,
  Percent,
  ShieldCheck,
  SlidersHorizontal,
} from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import { SkyOneAmortizationChart } from "@/components/dashboard/SkyOneAmortizationChart";
import { SkyOneAiToolsPanel } from "@/components/skyone/SkyOneAiToolsPanel";
import { HorizontalCardCarousel } from "@/components/common/MotionPrimitives";
import { KpiHeroCard, KpiStatCard } from "@/components/shell/KpiCards";
import { computeResponsiveXAxisInterval } from "@/lib/viewport";
import {
  formatDateVN,
  formatShortVNDMasked,
  formatVNDMasked,
} from "@/lib/formatters";
import {
  getPlannedDisbursementSummary,
  MortgageScheduleSummary,
  RateStressScenario,
  RealEstateMetrics,
} from "@/lib/mortgageEngine";
import { MortgageContract } from "@/types/finance";

interface SkyOneOverviewTabProps {
  contract: MortgageContract;
  schedule: MortgageScheduleSummary;
  realEstateMetrics: RealEstateMetrics;
  stressScenarios: RateStressScenario[];
  isPrivacyMode: boolean;
  isDark: boolean;
  isMobile: boolean;
  onConfirmNextPeriod: (period: number) => void;
  onOpenAdvisor: () => void;
  onOpenContract: () => void;
}

export function SkyOneOverviewTab({
  contract,
  schedule,
  realEstateMetrics,
  stressScenarios,
  isPrivacyMode,
  isDark,
  isMobile,
  onConfirmNextPeriod,
  onOpenAdvisor,
  onOpenContract,
}: SkyOneOverviewTabProps) {
  const chartYearlyData = useMemo(
    () =>
      schedule.yearlySummary.map((y) => ({
        name: y.label,
        principal: y.principalPaid,
        interest: y.interestPaid,
        remainingBalance: y.endingBalance,
        equity: y.cumulativeEquity,
      })),
    [schedule.yearlySummary]
  );

  const principalProgressPct = useMemo(() => {
    if (contract.loanAmount <= 0) return 0;
    const paidLoanPrincipal = Math.max(0, contract.loanAmount - schedule.remainingBalance);
    return Math.min(100, Math.round((paidLoanPrincipal / contract.loanAmount) * 1000) / 10);
  }, [contract.loanAmount, schedule.remainingBalance]);

  const plannedSummary = useMemo(
    () => getPlannedDisbursementSummary(contract),
    [contract]
  );

  const dtiColorClass =
    realEstateMetrics.dtiStatus === "NO_INCOME"
      ? "text-slate-600 dark:text-slate-300"
      : realEstateMetrics.dtiStatus === "HIGH"
      ? "text-rose-700 dark:text-rose-300"
      : realEstateMetrics.dtiStatus === "WATCH"
      ? "text-amber-700 dark:text-amber-300"
      : "text-emerald-700 dark:text-emerald-300";

  return (
    <div className="space-y-6">
      {/* EXECUTIVE 4-KPI STRIP (Swipe Carousel on Mobile, Grid on Desktop) */}
      <HorizontalCardCarousel
        itemCount={4}
        ariaLabel="Chỉ số vay SKYONE"
        slideLabels={["Dư nợ gốc", "Vốn chủ Equity", "Kỳ sắp tới", "Áp lực DTI"]}
        trackClassName="sm:grid sm:grid-cols-2 xl:grid-cols-4 sm:gap-4 sm:overflow-visible sm:pb-0"
        dotsClassName="sm:hidden"
      >
        <div className="w-[86%] sm:w-auto shrink-0 snap-center">
          <KpiHeroCard
            appId="SKYONE"
            label="Dư nợ gốc còn lại"
            icon={Landmark}
            badge={`Đã trả ${principalProgressPct}%`}
            value={formatVNDMasked(schedule.remainingBalance, isPrivacyMode)}
            footer={
              <div className="w-full h-1.5 rounded-full bg-white/20 overflow-hidden">
                <div
                  className="h-full bg-white rounded-full transition-all"
                  style={{ width: `${principalProgressPct}%` }}
                />
              </div>
            }
            subtitle={`Đợt 1: ${formatShortVNDMasked(contract.loanAmount, isPrivacyMode)} · Tất toán ${formatDateVN(schedule.estimatedPayoffDate)}`}
          />
        </div>

        <div className="w-[86%] sm:w-auto shrink-0 snap-center">
          <KpiStatCard
            label="Vốn chủ sở hữu (Equity)"
            icon={Building2}
            iconToneClass="bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
            metaRight={`LTV ${realEstateMetrics.ltvPct}%`}
            value={
              <span className="inline-flex items-baseline gap-2 flex-wrap">
                <span>{realEstateMetrics.equityContractPct}%</span>
                <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                  ({formatShortVNDMasked(realEstateMetrics.equityContractAmount, isPrivacyMode)})
                </span>
              </span>
            }
            valueToneClass="text-emerald-700 dark:text-emerald-400"
            subtitle={`Tự có ${formatShortVNDMasked(contract.downPayment, isPrivacyMode)} + ${formatShortVNDMasked(Math.max(0, contract.loanAmount - schedule.remainingBalance), isPrivacyMode)} gốc đã trả`}
          />
        </div>

        <div className="w-[86%] sm:w-auto shrink-0 snap-center">
          <KpiStatCard
            label={
              schedule.nextUnpaidInstallment
                ? `Kỳ sắp tới #${schedule.nextUnpaidInstallment.period}`
                : "Trạng thái hợp đồng"
            }
            icon={CalendarClock}
            iconToneClass="bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300"
            metaRight={`${schedule.currentApplicableRate.toFixed(2)}%/năm`}
            value={
              schedule.nextUnpaidInstallment
                ? formatVNDMasked(schedule.nextUnpaidInstallment.totalPayment, isPrivacyMode)
                : "Đã tất toán 100%"
            }
            valueToneClass="text-[#312E81] dark:text-indigo-300"
            action={
              schedule.nextUnpaidInstallment ? (
                <button
                  type="button"
                  onClick={() => onConfirmNextPeriod(schedule.nextUnpaidInstallment!.period)}
                  className="min-h-[40px] sm:min-h-[32px] px-3 sm:px-2.5 py-1 rounded-lg bg-[#312E81] hover:bg-indigo-900 dark:bg-indigo-600 dark:hover:bg-indigo-700 text-white text-[11px] font-bold inline-flex items-center gap-1 shrink-0 transition-colors whitespace-nowrap cursor-pointer tap-spring"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Đóng kỳ #{schedule.nextUnpaidInstallment.period}</span>
                </button>
              ) : undefined
            }
            subtitle={
              schedule.nextUnpaidInstallment
                ? `Hạn ${formatDateVN(schedule.nextUnpaidInstallment.dueDate)} · Gốc ${formatShortVNDMasked(schedule.nextUnpaidInstallment.principal, isPrivacyMode)} + Lãi ${formatShortVNDMasked(schedule.nextUnpaidInstallment.interest, isPrivacyMode)}`
                : "Chúc mừng gia đình đã hoàn thành toàn bộ dư nợ!"
            }
          />
        </div>

        <div className="w-[86%] sm:w-auto shrink-0 snap-center">
          <KpiStatCard
            label="Áp lực trả nợ (DTI)"
            icon={Activity}
            iconToneClass="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
            metaRight={<span className={dtiColorClass}>{realEstateMetrics.dtiLabel}</span>}
            value={
              realEstateMetrics.dtiStatus === "NO_INCOME" ? (
                <span className="text-slate-600 dark:text-slate-300">—%</span>
              ) : (
                <span className="inline-flex items-baseline gap-1.5 flex-wrap">
                  <span>{realEstateMetrics.dtiPct}%</span>
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    / {formatShortVNDMasked(realEstateMetrics.monthlyFamilyIncome, isPrivacyMode)}
                  </span>
                </span>
              )
            }
            valueToneClass={dtiColorClass}
            subtitle={realEstateMetrics.incomeSourceLabel}
          />
        </div>
      </HorizontalCardCarousel>

      {/* FUNDING PROGRESS & STRATEGY BRIDGE */}
      <section className="bg-[var(--surface)] rounded-xl border border-[var(--border-subtle)] shadow-xs p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-[var(--border-hairline)]">
          <div className="min-w-0">
            <h3 className="font-display text-sm sm:text-base font-bold text-[var(--heading)]">
              Tiến độ nguồn vốn {contract.unitCode || "Căn hộ"} &amp; Lộ trình chiến lược
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
              HĐMB {formatVNDMasked(contract.propertyValue, isPrivacyMode)} · Hạn mức kế hoạch BIDV{" "}
              {formatVNDMasked(contract.creditLimit ?? contract.loanAmount, isPrivacyMode)} · Còn{" "}
              {schedule.remainingFixedMonths} tháng lãi cố định {contract.fixedInterestRate}%
            </p>
          </div>
          <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenAdvisor}
              className="min-h-[44px] sm:min-h-[38px] px-3.5 py-2 sm:py-1.5 rounded-lg bg-[#312E81] hover:bg-indigo-900 dark:bg-indigo-600 dark:hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer tap-spring"
            >
              <Compass className="w-3.5 h-3.5" />
              <span>Mở Cố vấn &amp; Rút ngắn kỳ hạn</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onOpenContract}
              className="min-h-[44px] sm:min-h-[38px] px-3 py-2 sm:py-1.5 rounded-lg bg-[var(--surface-muted)] hover:bg-slate-200 dark:hover:bg-slate-700 border border-[var(--border-subtle)] text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer tap-spring"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Hồ sơ HĐMB</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs tabular-nums">
          <div className="p-3 rounded-lg bg-[var(--surface-muted)] border border-[var(--border-hairline)] space-y-1">
            <span className="text-slate-500 dark:text-slate-400 font-medium block">
              Vốn tự có 5 đợt (2024)
            </span>
            <span className="text-sm font-extrabold text-emerald-700 dark:text-emerald-400 block">
              {formatVNDMasked(contract.downPayment, isPrivacyMode)}
            </span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
              Đã hoàn tất ~20,6% HĐMB
            </span>
          </div>

          <div className="p-3 rounded-lg bg-[var(--surface-muted)] border border-[var(--border-hairline)] space-y-1">
            <span className="text-slate-500 dark:text-slate-400 font-medium block">
              BIDV Đợt 1 đã giải ngân
            </span>
            <span className="text-sm font-extrabold text-[#1E3A8A] dark:text-blue-300 block">
              {formatVNDMasked(contract.loanAmount, isPrivacyMode)}
            </span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
              Đã trả {formatShortVNDMasked(schedule.totalPrincipalPaid, isPrivacyMode)} gốc qua {schedule.paidCount} kỳ
            </span>
          </div>

          <div className="p-3 rounded-lg bg-[var(--surface-muted)] border border-[var(--border-hairline)] space-y-1">
            <span className="text-slate-500 dark:text-slate-400 font-medium block">
              Giải ngân dự kiến Q3/2027
            </span>
            <span className="text-sm font-extrabold text-indigo-700 dark:text-indigo-300 block">
              +{formatVNDMasked(plannedSummary.totalAmount, isPrivacyMode)}
            </span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
              Kỳ #{plannedSummary.primaryPeriod} ·{" "}
              {plannedSummary.hasPinkBook5Pct ? "Đợt 2 + 5% Sổ hồng" : "Đợt 2 bàn giao"}
            </span>
          </div>

          <div className="p-3 rounded-lg bg-[var(--surface-muted)] border border-[var(--border-hairline)] space-y-1">
            <span className="text-slate-500 dark:text-slate-400 font-medium block">
              Mốc 5% Sổ hồng ({formatShortVNDMasked(Math.round(contract.propertyValue * 0.05), isPrivacyMode)})
            </span>
            <span
              className={`text-sm font-extrabold block ${
                plannedSummary.hasPinkBook5Pct
                  ? "text-indigo-700 dark:text-indigo-300"
                  : "text-amber-700 dark:text-amber-300"
              }`}
            >
              {plannedSummary.hasPinkBook5Pct ? "Gộp vào giải ngân BIDV" : "Dự phòng tiền mặt riêng"}
            </span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
              Bật/tắt linh hoạt tại Cố vấn hoặc Hợp đồng
            </span>
          </div>
        </div>
      </section>

      {/* Primary Combined Amortization Chart */}
      <SkyOneAmortizationChart
        contract={contract}
        schedule={schedule}
        isPrivacyMode={isPrivacyMode}
      />

      {/* Companion Chart: Balance Decline vs Equity Accumulation (VND) */}
      <div className="bg-[var(--surface)] rounded-xl border border-[var(--border-subtle)] shadow-xs p-4 sm:p-5 space-y-3">
        <div>
          <h3 className="font-display text-sm sm:text-base font-bold text-[var(--heading)]">
            Đường cong Dư nợ giảm dần &amp; Tích lũy Vốn chủ
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Giao điểm giữa giảm dư nợ ngân hàng (đã tính Đợt 2 Q3/2027) và tăng tỷ trọng sở hữu căn hộ thực tế
          </p>
        </div>
        <div className="h-[260px] w-full">
          <ResponsiveContainer width="100%" height={260} minWidth={0} minHeight={0}>
            <AreaChart
              data={chartYearlyData}
              margin={{ top: 10, right: isMobile ? 6 : 12, left: 0, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
              <XAxis
                dataKey="name"
                interval={computeResponsiveXAxisInterval(chartYearlyData.length, isMobile, 5)}
                minTickGap={isMobile ? 28 : 14}
                tick={{ fontSize: isMobile ? 10 : 11, fill: "var(--chart-tick)" }}
                axisLine={{ stroke: "var(--chart-grid)" }}
                tickLine={false}
              />
              <YAxis
                tickCount={isMobile ? 4 : 6}
                width={isMobile ? 44 : 56}
                tick={{ fontSize: isMobile ? 10 : 11, fill: "var(--chart-tick)" }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) => formatShortVNDMasked(Number(v), isPrivacyMode)}
              />
              <Tooltip
                formatter={(value) => formatVNDMasked(Number(value), isPrivacyMode)}
                contentStyle={{
                  backgroundColor: isDark ? "#0F172A" : "#FFFFFF",
                  borderColor: isDark ? "#334155" : "#DCE4EE",
                  color: isDark ? "#F1F5F9" : "#0F172A",
                  borderRadius: "0.75rem",
                  fontSize: "12px",
                }}
              />
              <Legend wrapperStyle={{ fontSize: isMobile ? 11 : 12, color: "var(--chart-tick)" }} />
              <Area
                type="monotone"
                dataKey="remainingBalance"
                name="Dư nợ còn lại"
                stroke={isDark ? "#F87171" : "#DC2626"}
                fill={isDark ? "rgba(248, 113, 113, 0.22)" : "#FEE2E2"}
                strokeWidth={2}
              />
              <Area
                type="monotone"
                dataKey="equity"
                name="Vốn chủ sở hữu"
                stroke={isDark ? "#34D399" : "#059669"}
                fill={isDark ? "rgba(52, 211, 153, 0.22)" : "#D1FAE5"}
                strokeWidth={2}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Real Estate Equity Metrics & Cost Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-[var(--surface)] rounded-xl border border-[var(--border-subtle)] shadow-xs p-5 space-y-3">
          <h3 className="font-display text-sm font-bold text-[var(--heading)] flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>Sức khỏe tài sản căn hộ SKYONE</span>
          </h3>
          <dl className="space-y-2.5 text-xs">
            <div className="flex justify-between gap-2 py-1 border-b border-[var(--border-hairline)]">
              <dt className="text-slate-500 dark:text-slate-400">Giá hợp đồng mua (gồm VAT)</dt>
              <dd className="font-bold text-[var(--heading)] tabular-nums">
                {formatVNDMasked(contract.propertyValue, isPrivacyMode)}
              </dd>
            </div>
            <div className="flex justify-between gap-2 py-1 border-b border-[var(--border-hairline)]">
              <dt className="text-slate-500 dark:text-slate-400">Định giá thị trường hiện tại</dt>
              <dd className="font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
                {formatVNDMasked(contract.currentMarketValue, isPrivacyMode)}
              </dd>
            </div>
            <div className="flex justify-between gap-2 py-1 border-b border-[var(--border-hairline)]">
              <dt className="text-slate-500 dark:text-slate-400">Vốn chủ theo thị trường (Equity)</dt>
              <dd className="font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
                {formatVNDMasked(realEstateMetrics.equityMarketAmount, isPrivacyMode)} (
                {realEstateMetrics.equityMarketPct}%)
              </dd>
            </div>
            <div className="flex justify-between gap-2 py-1 border-b border-[var(--border-hairline)]">
              <dt className="text-slate-500 dark:text-slate-400">Tổng lãi đã trả thực tế</dt>
              <dd className="font-bold text-amber-700 dark:text-amber-300 tabular-nums">
                {formatVNDMasked(schedule.totalInterestPaid, isPrivacyMode)}
              </dd>
            </div>
            <div className="flex justify-between gap-2 py-1">
              <dt className="text-slate-500 dark:text-slate-400">Tổng lãi dự kiến toàn kỳ hạn</dt>
              <dd className="font-bold text-slate-800 dark:text-slate-200 tabular-nums">
                {formatVNDMasked(schedule.totalProjectedInterest, isPrivacyMode)}
              </dd>
            </div>
          </dl>
        </div>

        {/* Floating Rate Stress-Test Table */}
        <div className="lg:col-span-2 bg-[var(--surface)] rounded-xl border border-[var(--border-subtle)] shadow-xs p-5 space-y-3">
          <div>
            <h3 className="font-display text-sm font-bold text-[var(--heading)] flex items-center gap-2">
              <Percent className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <span>Stress-Test biến động lãi thả nổi &amp; Chỉ số DTI</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Giả lập áp lực dòng tiền nếu lãi suất thả nổi tăng thêm +1%, +2%, +3% so với kịch bản gốc (
              {(contract.floatingBaseRate + contract.floatingSpread).toFixed(2)}%/năm)
            </p>
          </div>

          {/* Mobile Stress-Test Cards (< md) */}
          <div className="md:hidden space-y-2.5 tabular-nums">
            {stressScenarios.map((sc) => {
              const statusTone =
                sc.status === "NO_INCOME"
                  ? "text-slate-500 dark:text-slate-400"
                  : sc.status === "HIGH"
                  ? "text-rose-700 dark:text-rose-300"
                  : sc.status === "WATCH"
                  ? "text-amber-700 dark:text-amber-300"
                  : "text-emerald-700 dark:text-emerald-300";
              const statusLabel =
                sc.status === "NO_INCOME"
                  ? "Chưa có thu nhập"
                  : sc.status === "HIGH"
                  ? "Áp lực cao"
                  : sc.status === "WATCH"
                  ? "Cân nhắc"
                  : "An toàn";
              return (
                <div
                  key={`mobile-stress-${sc.shockPercent}`}
                  className="p-3.5 rounded-xl bg-slate-50/80 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 space-y-2 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-extrabold text-slate-900 dark:text-slate-100">
                      {sc.label} ({sc.floatingRate.toFixed(2)}%)
                    </span>
                    <span className={`text-[11px] font-bold ${statusTone}`}>
                      {statusLabel}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 pt-1 border-t border-slate-200/70 dark:border-slate-700/70">
                    <div>
                      <span className="text-[10.5px] text-slate-500 dark:text-slate-400 block">
                        Đỉnh trả/tháng
                      </span>
                      <span className="font-black text-[#1E3A8A] dark:text-blue-300">
                        {formatShortVNDMasked(sc.peakMonthlyPayment, isPrivacyMode)}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10.5px] text-slate-500 dark:text-slate-400 block">
                        Chênh lệch
                      </span>
                      <span className="font-bold text-slate-700 dark:text-slate-200">
                        {sc.monthlyDeltaFromCurrent >= 0 ? "+" : ""}
                        {formatShortVNDMasked(sc.monthlyDeltaFromCurrent, isPrivacyMode)}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="text-[10.5px] text-slate-500 dark:text-slate-400 block">
                        DTI %
                      </span>
                      <span className="font-extrabold text-slate-900 dark:text-slate-100">
                        {sc.status === "NO_INCOME" ? "—%" : `${sc.dtiPct}%`}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Stress-Test Table (>= md) */}
          <div className="hidden md:block overflow-x-auto max-h-[400px] overflow-y-auto rounded-lg border border-slate-200/70 dark:border-slate-800">
            <table className="w-full text-left border-collapse text-xs tabular-nums">
              <thead className="sticky top-0 z-10 bg-slate-50/95 dark:bg-slate-800/95 backdrop-blur-xs border-b border-slate-200 dark:border-slate-700">
                <tr className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 px-3 text-left">Kịch bản</th>
                  <th className="py-2.5 px-3 text-right">Lãi thả nổi</th>
                  <th className="py-2.5 px-3 text-right">Đỉnh trả/tháng</th>
                  <th className="py-2.5 px-3 text-right">Chênh lệch hiện tại</th>
                  <th className="py-2.5 px-3 text-right">DTI %</th>
                  <th className="py-2.5 px-3 text-right">Đánh giá</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {stressScenarios.map((sc) => (
                  <tr
                    key={sc.shockPercent}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50 transition-colors"
                  >
                    <td className="py-2.5 px-3 font-bold text-slate-800 dark:text-slate-100">
                      {sc.label}
                    </td>
                    <td className="py-2.5 px-3 text-right font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap">
                      {sc.floatingRate.toFixed(2)}%
                    </td>
                    <td className="py-2.5 px-3 text-right font-extrabold text-[#1E3A8A] dark:text-blue-300 whitespace-nowrap">
                      {formatVNDMasked(sc.peakMonthlyPayment, isPrivacyMode)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-semibold text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {sc.monthlyDeltaFromCurrent >= 0 ? "+" : ""}
                      {formatVNDMasked(sc.monthlyDeltaFromCurrent, isPrivacyMode)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-bold text-slate-800 dark:text-slate-100 whitespace-nowrap">
                      {sc.status === "NO_INCOME" ? "—%" : `${sc.dtiPct}%`}
                    </td>
                    <td className="py-2.5 px-3 text-right font-bold whitespace-nowrap">
                      <span
                        className={
                          sc.status === "NO_INCOME"
                            ? "text-slate-500 dark:text-slate-400"
                            : sc.status === "HIGH"
                            ? "text-rose-700 dark:text-rose-300"
                            : sc.status === "WATCH"
                            ? "text-amber-700 dark:text-amber-300"
                            : "text-emerald-700 dark:text-emerald-300"
                        }
                      >
                        {sc.status === "NO_INCOME"
                          ? "Chưa có thu nhập"
                          : sc.status === "HIGH"
                          ? "Áp lực cao"
                          : sc.status === "WATCH"
                          ? "Cân nhắc"
                          : "An toàn"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* AI OCR Thông báo BIDV & Cố vấn Chiến lược Liên thông SKYONE x GOLD x FINANCE */}
      <SkyOneAiToolsPanel />
    </div>
  );
}

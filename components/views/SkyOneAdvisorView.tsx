"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  BadgeCheck,
  Calendar,
  CheckCircle2,
  Compass,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { useFinance } from "@/context/FinanceContext";
import {
  formatDateVN,
  formatShortVNDMasked,
  formatVNDMasked,
} from "@/lib/formatters";
import {
  analyzeSkyOneStrategy,
  calculateFamilyMonthlyIncome,
  generateMortgageSchedule,
  getPlannedDisbursementSummary,
  hasPinkBook5PctEnabled,
} from "@/lib/mortgageEngine";
import { SkyOneTermReductionPanel } from "@/components/skyone/SkyOneTermReductionPanel";
import {
  AdvisorIncomeMode,
  SkyOneDtiMilestonesPanel,
} from "@/components/skyone/SkyOneDtiMilestonesPanel";
import { SkyOneStrategyChartPanel } from "@/components/skyone/SkyOneStrategyChartPanel";
import { SkyOneComparisonRoadmapPanel } from "@/components/skyone/SkyOneComparisonRoadmapPanel";
import { HorizontalCardCarousel } from "@/components/common/MotionPrimitives";
import { useResponsive } from "@/src/hooks/useResponsive";

export function SkyOneAdvisorView({
  hideAutoSyncNotice = false,
}: {
  hideAutoSyncNotice?: boolean;
}) {
  const {
    skyoneLoan,
    skyoneAutoSyncedNotice,
    dismissSkyoneAutoSyncedNotice,
    setSkyoneTab,
    transactions,
    summary,
    selectedMonth,
    themeMode,
    isPrivacyMode,
    toggleSkyOnePinkBook5Pct,
    updateSkyOneContract,
  } = useFinance();

  const isDark = themeMode === "dark";
  const { isMobile } = useResponsive();
  const pinkBookEnabled = hasPinkBook5PctEnabled(skyoneLoan);
  const plannedSummary = useMemo(
    () => getPlannedDisbursementSummary(skyoneLoan),
    [skyoneLoan]
  );

  const schedule = useMemo(() => generateMortgageSchedule(skyoneLoan), [skyoneLoan]);
  const incomeInfo = useMemo(
    () => calculateFamilyMonthlyIncome(transactions, selectedMonth),
    [transactions, selectedMonth]
  );

  const maintenanceFee2Pct = Math.round(skyoneLoan.propertyValue * 0.02);
  const pinkBook5PctAmount = Math.round(skyoneLoan.propertyValue * 0.05);
  const handoverAndPinkBookCashNeed = maintenanceFee2Pct + pinkBook5PctAmount;
  const tranche2BaseAmount = Math.max(
    0,
    plannedSummary.totalAmount - (pinkBookEnabled ? pinkBook5PctAmount : 0)
  );
  const maxRemainingHeadroom = Math.max(
    0,
    (skyoneLoan.creditLimit ?? skyoneLoan.loanAmount) - skyoneLoan.loanAmount
  );

  const tranchePresets = useMemo(
    () => [
      { label: "Không vay thêm", amount: 0 },
      { label: "Đợt 2 bàn giao", amount: tranche2BaseAmount },
      { label: "Đợt 2 + 5% Sổ hồng", amount: tranche2BaseAmount + pinkBook5PctAmount },
      { label: "Chạm trần hạn mức", amount: maxRemainingHeadroom },
    ],
    [tranche2BaseAmount, pinkBook5PctAmount, maxRemainingHeadroom]
  );

  const [nextTrancheAmount, setNextTrancheAmount] = useState<number>(
    plannedSummary.totalAmount
  );
  const [nextTranchePeriod, setNextTranchePeriod] = useState<number>(
    plannedSummary.primaryPeriod || 24
  );
  const [projectedFloatingRate, setProjectedFloatingRate] = useState<number>(10.0);
  const [safeYieldRate, setSafeYieldRate] = useState<number>(6.2);

  useEffect(() => {
    setNextTrancheAmount(plannedSummary.totalAmount);
  }, [plannedSummary.totalAmount]);

  const defaultContribution = useMemo(() => {
    const rawSurplus = Math.max(0, summary.savingsAmount);
    if (rawSurplus >= 10_000_000) {
      return Math.min(25_000_000, Math.round((rawSurplus * 0.45) / 500_000) * 500_000);
    }
    return 8_000_000;
  }, [summary.savingsAmount]);

  const [monthlyBufferContribution, setMonthlyBufferContribution] = useState<number>(
    defaultContribution
  );
  const [expectedMonthlyRent, setExpectedMonthlyRent] = useState<number>(7_500_000);
  const [incomeMode, setIncomeMode] = useState<AdvisorIncomeMode>("AUTO");
  const [assumedMonthlyIncome, setAssumedMonthlyIncome] = useState<number>(45_000_000);
  const [syncSuccessToast, setSyncSuccessToast] = useState<string | null>(null);
  const syncToastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (syncToastTimerRef.current !== null) {
        window.clearTimeout(syncToastTimerRef.current);
      }
    };
  }, []);

  const effectiveIncomeInfo = useMemo(() => {
    if (incomeMode === "ASSUMED") {
      const clean = Math.max(0, Math.round(assumedMonthlyIncome));
      return {
        monthlyIncome: clean,
        sourceLabel: "Thu nhập giả định (Thủ công)",
      };
    }
    if (incomeMode === "LATEST" && incomeInfo.latestMonthIncome > 0) {
      return {
        monthlyIncome: incomeInfo.latestMonthIncome,
        sourceLabel: `Thu nhập tháng gần nhất (${incomeInfo.latestMonthKey})`,
      };
    }
    return {
      monthlyIncome: incomeInfo.monthlyIncome,
      sourceLabel: incomeInfo.sourceLabel,
    };
  }, [incomeMode, assumedMonthlyIncome, incomeInfo]);

  const contractFloatingRate = useMemo(
    () =>
      Math.round((skyoneLoan.floatingBaseRate + skyoneLoan.floatingSpread) * 100) / 100,
    [skyoneLoan.floatingBaseRate, skyoneLoan.floatingSpread]
  );

  const strategy = useMemo(
    () =>
      analyzeSkyOneStrategy(skyoneLoan, {
        nextDisbursementAmount: nextTrancheAmount,
        nextDisbursementAfterPeriod: nextTranchePeriod,
        projectedFloatingRate,
        safeSavingsYieldRate: safeYieldRate,
        monthlyBufferContribution,
        expectedMonthlyRent,
        monthlyFamilyIncome: effectiveIncomeInfo.monthlyIncome,
      }),
    [
      skyoneLoan,
      nextTrancheAmount,
      nextTranchePeriod,
      projectedFloatingRate,
      safeYieldRate,
      monthlyBufferContribution,
      expectedMonthlyRent,
      effectiveIncomeInfo.monthlyIncome,
    ]
  );

  const surplusSharePct =
    summary.savingsAmount > 0
      ? Math.round((monthlyBufferContribution / summary.savingsAmount) * 100)
      : null;

  const dtiNoStrikeTone = !strategy.dtiDiagnostics.hasIncomeData
    ? "text-slate-500 dark:text-slate-400"
    : strategy.dtiNoStrikePct > 40
    ? "text-rose-600 dark:text-rose-400"
    : strategy.dtiNoStrikePct > 30
    ? "text-amber-600 dark:text-amber-400"
    : "text-emerald-600 dark:text-emerald-400";

  const dtiWithStrikeTone = !strategy.dtiDiagnostics.hasIncomeData
    ? "text-slate-500 dark:text-slate-400"
    : strategy.dtiWithStrikePct > 40
    ? "text-rose-600 dark:text-rose-400"
    : strategy.dtiWithStrikePct > 30
    ? "text-amber-600 dark:text-amber-400"
    : "text-emerald-600 dark:text-emerald-400";

  const trancheTargetDateLabel = useMemo(() => {
    const matched = schedule.rows.find((r) => r.period === nextTranchePeriod);
    return matched ? formatDateVN(matched.dueDate) : `Kỳ #${nextTranchePeriod}`;
  }, [schedule.rows, nextTranchePeriod]);

  return (
    <div className="space-y-6">
      {/* 1. HEADER & REAL BIDV ACCOUNT DIAGNOSTIC STRIP */}
      <section className="bg-white dark:bg-slate-900 rounded-xl border border-[#DCE4EE] dark:border-slate-800 p-5 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex items-center gap-2 text-xs font-bold text-indigo-700 dark:text-indigo-300">
              <Compass className="w-4 h-4 shrink-0" />
              <span>Cố vấn Định lượng Tài chính &amp; Bất động sản</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-[#0F172A] dark:text-slate-100 tracking-tight">
              Chiến lược Tối ưu Dòng tiền trước mốc Thả nổi 08/2028
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 tabular-nums">
              {skyoneLoan.bankName}
              {skyoneLoan.accountNumber ? ` · TK nguồn ****${skyoneLoan.accountNumber.slice(-4)}` : ""}
              <span aria-hidden="true"> · </span>
              {skyoneLoan.unitCode || "Căn hộ"}
              <span aria-hidden="true"> · </span>
              Ưu đãi {skyoneLoan.fixedInterestRate}% đến {formatDateVN(strategy.fixedEndDate)}
              <span aria-hidden="true"> · </span>
              {skyoneLoan.interestBasis === "ACTUAL_365" ? "Actual/365" : "30/360"}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
              Mốc tiền mặt bàn giao Q3/2027 (HĐMB): PBT 2%{" "}
              <strong className="text-slate-700 dark:text-slate-200">
                {formatVNDMasked(maintenanceFee2Pct, isPrivacyMode)}
              </strong>
              <span aria-hidden="true"> · </span>
              5% nhận Sổ hồng{" "}
              <strong className="text-slate-700 dark:text-slate-200">
                {formatVNDMasked(pinkBook5PctAmount, isPrivacyMode)}
              </strong>
              <span aria-hidden="true"> · </span>
              Tổng chuẩn bị{" "}
              <strong className="text-indigo-700 dark:text-indigo-300">
                {formatVNDMasked(handoverAndPinkBookCashNeed, isPrivacyMode)}
              </strong>
            </p>
          </div>

          <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSkyoneTab("SCHEDULE")}
              className="min-h-[44px] sm:min-h-[42px] px-3.5 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer tap-spring"
            >
              <Calendar className="w-4 h-4" />
              <span>Lịch 15 kỳ đã đóng</span>
            </button>
            <button
              type="button"
              onClick={() => setSkyoneTab("CONTRACT")}
              className="min-h-[44px] sm:min-h-[42px] px-3.5 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer tap-spring"
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span>Hợp đồng &amp; HĐMB</span>
            </button>
          </div>
        </div>

        {/* Interactive 5% Pink Book Tranche Switch */}
        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5 min-w-0">
            <p className="text-xs font-extrabold text-[#0F172A] dark:text-slate-100">
              Tính gộp mốc 5% nhận Sổ hồng (+{formatShortVNDMasked(pinkBook5PctAmount, isPrivacyMode)}) vào dư nợ vay Q3/2027
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
              {pinkBookEnabled
                ? `Đang bật: Tổng giải ngân dự kiến Q3/2027 là ${formatVNDMasked(
                    tranche2BaseAmount + pinkBook5PctAmount,
                    isPrivacyMode
                  )} (Đợt 2 + 5% Sổ hồng), đồng bộ trực tiếp với tab Hợp đồng & Lịch trả nợ.`
                : `Đang tắt (mặc định): Trả 5% Sổ hồng (${formatVNDMasked(
                    pinkBook5PctAmount,
                    isPrivacyMode
                  )}) bằng tiền mặt tự có; giải ngân Đợt 2 ${formatVNDMasked(
                    tranche2BaseAmount,
                    isPrivacyMode
                  )}.`}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={pinkBookEnabled}
            data-testid="advisor-pinkbook-5pct-toggle"
            onClick={() => toggleSkyOnePinkBook5Pct(!pinkBookEnabled)}
            className={`min-h-[44px] sm:min-h-[38px] w-full sm:w-auto justify-center sm:justify-start px-3.5 py-2 sm:py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-2 transition-colors whitespace-normal sm:whitespace-nowrap text-left shrink-0 cursor-pointer tap-spring ${
              pinkBookEnabled
                ? "bg-indigo-600 text-white hover:bg-indigo-700"
                : "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800"
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                pinkBookEnabled ? "bg-emerald-300" : "bg-slate-400"
              }`}
            />
            <span>{pinkBookEnabled ? "Đang gộp 5% vào khoản vay" : "Đang trả 5% bằng tiền mặt"}</span>
          </button>
        </div>

        {!hideAutoSyncNotice && skyoneAutoSyncedNotice && (
          <div className="p-3 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-800 text-indigo-900 dark:text-indigo-200 text-xs font-semibold flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <BadgeCheck className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
              <span>{skyoneAutoSyncedNotice}</span>
            </div>
            <button
              type="button"
              onClick={dismissSkyoneAutoSyncedNotice}
              aria-label="Đóng thông báo đồng bộ BIDV"
              className="p-1 rounded-md hover:bg-indigo-100 dark:hover:bg-indigo-900/60 shrink-0 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {syncSuccessToast && (
          <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{syncSuccessToast}</span>
          </div>
        )}

        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
          <div>
            <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1">
              <BadgeCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>
                Đã trả ({schedule.paidCount} kỳ · {schedule.verifiedCount} xác thực)
              </span>
            </span>
            <span className="font-extrabold text-[#0F172A] dark:text-slate-100 tabular-nums mt-0.5 block">
              {formatVNDMasked(
                schedule.totalPrincipalPaid + schedule.totalInterestPaid,
                isPrivacyMode
              )}
            </span>
          </div>
          <div>
            <span className="text-slate-500 dark:text-slate-400 block">Tổng gốc đã trả</span>
            <span className="font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums mt-0.5 block">
              {formatVNDMasked(schedule.totalPrincipalPaid, isPrivacyMode)}
            </span>
          </div>
          <div>
            <span className="text-slate-500 dark:text-slate-400 block">
              Hồ sơ ngân hàng · Ưu đãi
            </span>
            <span className="font-extrabold text-slate-800 dark:text-slate-200 tabular-nums mt-0.5 block">
              {skyoneLoan.accountNumber ? `TK ****${skyoneLoan.accountNumber.slice(-4)} · ` : ""}
              {skyoneLoan.fixedInterestRate}% / {skyoneLoan.fixedRateMonths}T
            </span>
          </div>
          <div>
            <span className="text-slate-500 dark:text-slate-400 block">Kỳ tiếp theo</span>
            <span className="font-extrabold text-indigo-700 dark:text-indigo-300 tabular-nums mt-0.5 block">
              {schedule.nextUnpaidInstallment
                ? `${formatDateVN(schedule.nextUnpaidInstallment.dueDate)} · ${formatShortVNDMasked(
                    strategy.currentMonthlyPayment,
                    isPrivacyMode
                  )}`
                : "Đã tất toán"}
            </span>
          </div>
        </div>
      </section>

      {/* 2. 4-KPI QUANTITATIVE DIAGNOSIS STRIP */}
      <HorizontalCardCarousel
        itemCount={4}
        ariaLabel="Chỉ số chẩn đoán dòng tiền SKYONE"
        slideLabels={["Vốn rẻ 5.5%", "Sau giải ngân", "Thả nổi", "Quỹ Đệm"]}
        trackClassName="sm:grid sm:grid-cols-2 xl:grid-cols-4 sm:gap-4 sm:overflow-visible sm:pb-0"
        dotsClassName="sm:hidden"
      >
        <div className="w-[84%] sm:w-auto shrink-0 snap-center bg-white dark:bg-slate-900 rounded-xl border border-[#DCE4EE] dark:border-slate-800 p-4 sm:p-5 space-y-1.5">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 block">
            Cửa sổ vốn rẻ {skyoneLoan.fixedInterestRate}%
          </span>
          <p className="text-2xl font-black text-indigo-700 dark:text-indigo-300 tabular-nums">
            {strategy.monthsRemainingFixed} tháng
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            Hết ưu đãi kỳ #{strategy.fixedEndPeriod} ({formatDateVN(strategy.fixedEndDate)})
          </p>
        </div>

        <div className="w-[84%] sm:w-auto shrink-0 snap-center bg-white dark:bg-slate-900 rounded-xl border border-[#DCE4EE] dark:border-slate-800 p-4 sm:p-5 space-y-1.5">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 block">
            Nghĩa vụ sau giải ngân thêm ({skyoneLoan.fixedInterestRate}%)
          </span>
          <p className="text-2xl font-black text-[#0F172A] dark:text-slate-100 tabular-nums">
            {formatShortVNDMasked(strategy.postDisbursementMonthlyPayment, isPrivacyMode)}/th
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            Hiện tại: {formatShortVNDMasked(strategy.currentMonthlyPayment, isPrivacyMode)}/th · DTI{" "}
            {strategy.dtiDiagnostics.hasIncomeData ? `${strategy.dtiPostDisbursementPct}%` : "—%"}
          </p>
        </div>

        <div className="w-[84%] sm:w-auto shrink-0 snap-center bg-white dark:bg-slate-900 rounded-xl border border-[#DCE4EE] dark:border-slate-800 p-4 sm:p-5 space-y-1.5">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 block">
            Áp lực thả nổi {projectedFloatingRate.toFixed(1)}% (từ 09/2028)
          </span>
          <p className="text-2xl font-black text-[#0F172A] dark:text-slate-100 tabular-nums">
            {formatShortVNDMasked(strategy.postResetMonthlyPaymentNoStrike, isPrivacyMode)}/th
          </p>
          <p className={`text-[11px] font-bold tabular-nums ${dtiNoStrikeTone}`}>
            DTI {strategy.dtiDiagnostics.hasIncomeData ? `${strategy.dtiNoStrikePct}%` : "—%"} · Tăng +
            {formatShortVNDMasked(strategy.monthlyShockIncreaseNoStrike, isPrivacyMode)}
          </p>
        </div>

        <div className="w-[84%] sm:w-auto shrink-0 snap-center bg-white dark:bg-slate-900 rounded-xl border border-[#DCE4EE] dark:border-slate-800 p-4 sm:p-5 space-y-1.5">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 block">
            Hiệu quả Đánh chặn Quỹ Đệm 08/2028
          </span>
          <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 tabular-nums">
            {formatShortVNDMasked(strategy.postResetMonthlyPaymentWithStrike, isPrivacyMode)}/th
          </p>
          <p className={`text-[11px] font-bold tabular-nums ${dtiWithStrikeTone}`}>
            {strategy.dtiDiagnostics.hasIncomeData
              ? `DTI hạ còn ${strategy.dtiWithStrikePct}%`
              : "DTI còn —%"}{" "}
            · Giảm {formatShortVNDMasked(strategy.monthlySavingsPostResetWithStrike, isPrivacyMode)}/tháng
          </p>
        </div>
      </HorizontalCardCarousel>

      {/* 2B. 3-MILESTONE DTI HEALTH WARNINGS & RECOMMENDATIONS */}
      <SkyOneDtiMilestonesPanel
        strategy={strategy}
        fixedInterestRate={skyoneLoan.fixedInterestRate}
        projectedFloatingRate={projectedFloatingRate}
        isPrivacyMode={isPrivacyMode}
        incomeMode={incomeMode}
        setIncomeMode={setIncomeMode}
        assumedMonthlyIncome={assumedMonthlyIncome}
        setAssumedMonthlyIncome={setAssumedMonthlyIncome}
        latestMonthIncome={incomeInfo.latestMonthIncome}
        latestMonthKey={incomeInfo.latestMonthKey}
        effectiveSourceLabel={effectiveIncomeInfo.sourceLabel}
        monthlyBufferContribution={monthlyBufferContribution}
        setMonthlyBufferContribution={setMonthlyBufferContribution}
        expectedMonthlyRent={expectedMonthlyRent}
        setExpectedMonthlyRent={setExpectedMonthlyRent}
      />

      {/* 3. INTERACTIVE DUAL-INFLECTION SIMULATOR + TIMELINE CHART */}
      <SkyOneStrategyChartPanel
        strategy={strategy}
        isDark={isDark}
        isMobile={isMobile}
        isPrivacyMode={isPrivacyMode}
        nextTrancheAmount={nextTrancheAmount}
        setNextTrancheAmount={setNextTrancheAmount}
        tranchePresets={tranchePresets}
        nextTranchePeriod={nextTranchePeriod}
        setNextTranchePeriod={setNextTranchePeriod}
        minTranchePeriod={schedule.currentReferencePeriod}
        maxTranchePeriod={Math.max(schedule.currentReferencePeriod, skyoneLoan.fixedRateMonths - 1)}
        trancheTargetDateLabel={trancheTargetDateLabel}
        projectedFloatingRate={projectedFloatingRate}
        setProjectedFloatingRate={setProjectedFloatingRate}
        contractFloatingRate={contractFloatingRate}
        monthlyBufferContribution={monthlyBufferContribution}
        setMonthlyBufferContribution={setMonthlyBufferContribution}
        monthlySurplus={summary.savingsAmount}
        surplusSharePct={surplusSharePct}
        safeYieldRate={safeYieldRate}
        setSafeYieldRate={setSafeYieldRate}
        expectedMonthlyRent={expectedMonthlyRent}
        setExpectedMonthlyRent={setExpectedMonthlyRent}
        effectiveMonthlyIncome={effectiveIncomeInfo.monthlyIncome}
      />

      {/* 3B. 30-YEAR MAX TERM-REDUCTION STRATEGY & P/I TRANSITION FLOW */}
      <SkyOneTermReductionPanel
        contract={skyoneLoan}
        isPrivacyMode={isPrivacyMode}
        isDark={isDark}
        projectedFloatingRate={projectedFloatingRate}
        extraDisbursementAmount={nextTrancheAmount}
        extraDisbursementAfterPeriod={nextTranchePeriod}
        onApplyTermPlan={({ years, months, monthlyPrincipal }) => {
          updateSkyOneContract({
            ...skyoneLoan,
            termMonths: months,
            fixedRateMonths: Math.min(skyoneLoan.fixedRateMonths, months),
            monthlyPrincipalOverride: monthlyPrincipal,
          });
          setSyncSuccessToast(
            `Đã cập nhật kỳ hạn mục tiêu ${years} năm (${months} tháng) với gốc đều ${formatVNDMasked(
              monthlyPrincipal,
              isPrivacyMode
            )}/tháng.`
          );
          if (syncToastTimerRef.current !== null) {
            window.clearTimeout(syncToastTimerRef.current);
          }
          syncToastTimerRef.current = window.setTimeout(() => {
            setSyncSuccessToast(null);
            syncToastTimerRef.current = null;
          }, 5000);
        }}
      />

      {/* 4. POSITIVE CARRY COMPARISON TABLE + REAL ESTATE YIELD COMPASS */}
      <SkyOneComparisonRoadmapPanel
        strategy={strategy}
        fixedInterestRate={skyoneLoan.fixedInterestRate}
        safeYieldRate={safeYieldRate}
        expectedMonthlyRent={expectedMonthlyRent}
        monthlyBufferContribution={monthlyBufferContribution}
        projectedFloatingRate={projectedFloatingRate}
        isPrivacyMode={isPrivacyMode}
        onNavigateTab={setSkyoneTab}
      />
    </div>
  );
}

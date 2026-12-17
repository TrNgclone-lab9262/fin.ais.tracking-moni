"use client";

import React from "react";
import { AlertTriangle, ShieldCheck } from "lucide-react";
import {
  formatApproxVND,
  formatShortVNDMasked,
  formatVNDInput,
  formatVNDMasked,
  parseVNDInput,
} from "@/lib/formatters";
import { SkyOneDtiStatus, SkyOneStrategyAnalysis } from "@/lib/mortgageEngine";

export type AdvisorIncomeMode = "AUTO" | "LATEST" | "ASSUMED";

function getDtiStatusMeta(status: SkyOneDtiStatus): {
  label: string;
  toneClass: string;
  badgeClass: string;
  barClass: string;
} {
  if (status === "NO_INCOME") {
    return {
      label: "Chưa có thu nhập",
      toneClass: "text-slate-600 dark:text-slate-300",
      badgeClass:
        "bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200",
      barClass: "bg-slate-300 dark:bg-slate-600",
    };
  }
  if (status === "HIGH") {
    return {
      label: "Áp lực cao (> 40%)",
      toneClass: "text-rose-700 dark:text-rose-300",
      badgeClass:
        "bg-rose-50 dark:bg-rose-950/60 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300",
      barClass: "bg-rose-500",
    };
  }
  if (status === "WATCH") {
    return {
      label: "Cảnh báo (31–40%)",
      toneClass: "text-amber-700 dark:text-amber-300",
      badgeClass:
        "bg-amber-50 dark:bg-amber-950/60 border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300",
      barClass: "bg-amber-500",
    };
  }
  return {
    label: "An toàn (≤ 30%)",
    toneClass: "text-emerald-700 dark:text-emerald-300",
    badgeClass:
      "bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300",
    barClass: "bg-emerald-500",
  };
}

interface SkyOneDtiMilestonesPanelProps {
  strategy: SkyOneStrategyAnalysis;
  fixedInterestRate: number;
  projectedFloatingRate: number;
  isPrivacyMode: boolean;
  incomeMode: AdvisorIncomeMode;
  setIncomeMode: (mode: AdvisorIncomeMode) => void;
  assumedMonthlyIncome: number;
  setAssumedMonthlyIncome: (amount: number) => void;
  latestMonthIncome: number;
  latestMonthKey?: string | null;
  effectiveSourceLabel: string;
  monthlyBufferContribution: number;
  setMonthlyBufferContribution: (amount: number) => void;
  expectedMonthlyRent: number;
  setExpectedMonthlyRent: (amount: number) => void;
}

export function SkyOneDtiMilestonesPanel({
  strategy,
  fixedInterestRate,
  projectedFloatingRate,
  isPrivacyMode,
  incomeMode,
  setIncomeMode,
  assumedMonthlyIncome,
  setAssumedMonthlyIncome,
  latestMonthIncome,
  latestMonthKey,
  effectiveSourceLabel,
  monthlyBufferContribution,
  setMonthlyBufferContribution,
  expectedMonthlyRent,
  setExpectedMonthlyRent,
}: SkyOneDtiMilestonesPanelProps) {
  const { dtiDiagnostics } = strategy;
  const hasIncome = dtiDiagnostics.hasIncomeData;
  const m1 = getDtiStatusMeta(dtiDiagnostics.currentStatus);
  const m2 = getDtiStatusMeta(dtiDiagnostics.postDisbursementStatus);
  const m3Before = getDtiStatusMeta(dtiDiagnostics.noStrikeStatus);
  const m3After = getDtiStatusMeta(dtiDiagnostics.withStrikeStatus);
  const targetRentApplied = Math.min(15_000_000, dtiDiagnostics.requiredRentForSafeDti);
  const isApplyingTargetIncome =
    incomeMode === "ASSUMED" &&
    assumedMonthlyIncome === dtiDiagnostics.requiredIncomeForSafeDti;

  const handleApplyTargetIncome = (amount: number) => {
    setIncomeMode("ASSUMED");
    setAssumedMonthlyIncome(Math.max(0, Math.round(amount)));
  };

  return (
    <section
      data-testid="dti-3milestone-panel"
      className="bg-white dark:bg-slate-900 rounded-xl border border-[#DCE4EE] dark:border-slate-800 p-5 space-y-4"
    >
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2">
            {!hasIncome || dtiDiagnostics.hasWarningAtAnyStage ? (
              <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
            ) : (
              <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            )}
            <h3 className="text-base font-extrabold text-[#0F172A] dark:text-slate-100">
              Cảnh báo Sức khỏe DTI Gia đình (3 Mốc) &amp; Gợi ý giảm áp lực
            </h3>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {hasIncome ? (
              <>
                Đo trên thu nhập hiện tại:{" "}
                <strong className="text-slate-700 dark:text-slate-200">
                  {formatVNDMasked(dtiDiagnostics.monthlyIncome, isPrivacyMode)}/tháng
                </strong>{" "}
                ({effectiveSourceLabel}) · Trần an toàn 30%:{" "}
                <strong className="text-emerald-700 dark:text-emerald-400">
                  ≤ {formatShortVNDMasked(dtiDiagnostics.safeMonthlyCeiling, isPrivacyMode)}/th
                </strong>
              </>
            ) : (
              <>
                Nguồn thu nhập:{" "}
                <strong className="text-amber-700 dark:text-amber-300">
                  Chưa có dữ liệu thu nhập gia đình
                </strong>{" "}
                · Cần có thu nhập để tính tỷ lệ DTI và trần an toàn 30%
              </>
            )}
          </p>
        </div>

        <span
          className={`text-xs font-bold px-2.5 py-1 rounded-lg border whitespace-nowrap self-start shrink-0 ${
            !hasIncome
              ? m1.badgeClass
              : dtiDiagnostics.hasWarningAtAnyStage
              ? m3Before.badgeClass
              : m1.badgeClass
          }`}
        >
          {!hasIncome
            ? "Chưa có thu nhập đo DTI"
            : dtiDiagnostics.hasWarningAtAnyStage
            ? `Đỉnh: ${dtiDiagnostics.worstDtiPct}% · ${dtiDiagnostics.worstStageLabel}`
            : "An toàn ≤ 30% xuyên suốt 3 mốc"}
        </span>
      </div>

      {/* Income Source Switcher & Inline Assumed Income Input */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-1">
        <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 self-start">
          <button
            type="button"
            onClick={() => setIncomeMode("AUTO")}
            className={`min-h-[36px] sm:min-h-[32px] px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors whitespace-nowrap cursor-pointer ${
              incomeMode === "AUTO"
                ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs"
                : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            Theo Thu Chi
          </button>
          {latestMonthIncome > 0 && (
            <button
              type="button"
              onClick={() => setIncomeMode("LATEST")}
              className={`min-h-[36px] sm:min-h-[32px] px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors whitespace-nowrap cursor-pointer ${
                incomeMode === "LATEST"
                  ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs"
                  : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              Tháng gần nhất ({latestMonthKey?.slice(5, 7)}/{latestMonthKey?.slice(0, 4)})
            </button>
          )}
          <button
            type="button"
            data-testid="advisor-income-assumed-tab"
            onClick={() => setIncomeMode("ASSUMED")}
            className={`min-h-[36px] sm:min-h-[32px] px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors whitespace-nowrap cursor-pointer ${
              incomeMode === "ASSUMED"
                ? "bg-white dark:bg-slate-900 text-indigo-700 dark:text-indigo-300 shadow-xs"
                : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            Nhập giả định
          </button>
        </div>

        {incomeMode === "ASSUMED" ? (
          <div className="flex items-center gap-2 text-xs">
            <label
              htmlFor="advisor-assumed-income-input"
              className="font-bold text-slate-600 dark:text-slate-300 whitespace-nowrap"
            >
              Thu nhập giả định/tháng:
            </label>
            <div className="relative w-40 sm:w-44">
              <input
                id="advisor-assumed-income-input"
                type="text"
                inputMode="numeric"
                value={formatVNDInput(assumedMonthlyIncome)}
                onChange={(e) => setAssumedMonthlyIncome(parseVNDInput(e.target.value))}
                className="w-full min-h-[38px] sm:min-h-[34px] pl-2.5 pr-7 rounded-lg bg-slate-50 dark:bg-slate-800 border border-[#DCE4EE] dark:border-slate-700 font-bold text-slate-800 dark:text-slate-100 tabular-nums"
              />
              <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-bold text-slate-400">
                ₫
              </span>
            </div>
            {assumedMonthlyIncome > 0 && (
              <span className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-300 tabular-nums whitespace-nowrap hidden sm:inline">
                {formatApproxVND(assumedMonthlyIncome)}
              </span>
            )}
          </div>
        ) : (
          !hasIncome && (
            <button
              type="button"
              data-testid="dti-enter-assumed-income-btn"
              onClick={() =>
                handleApplyTargetIncome(dtiDiagnostics.requiredIncomeForSafeDti || 45_000_000)
              }
              className="min-h-[38px] px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold self-start sm:self-center cursor-pointer"
            >
              Nhập thu nhập giả định để đo DTI
            </button>
          )
        )}
      </div>

      {/* 3 Milestones Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
        <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold text-slate-600 dark:text-slate-300">
              Mốc 1 · Hiện tại ({fixedInterestRate}%)
            </span>
            <span className={`font-extrabold ${m1.toneClass}`}>{m1.label}</span>
          </div>
          <div className="flex items-baseline justify-between tabular-nums">
            <span className={`text-xl font-black ${m1.toneClass}`}>
              {hasIncome ? `${strategy.dtiCurrentPct}%` : "—%"}
            </span>
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              {formatVNDMasked(strategy.currentMonthlyPayment, isPrivacyMode)}/th
            </span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
            <div
              className={`h-full rounded-full ${m1.barClass}`}
              style={{ width: `${hasIncome ? Math.min(100, strategy.dtiCurrentPct) : 0}%` }}
            />
          </div>
        </div>

        <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold text-slate-600 dark:text-slate-300">
              Mốc 2 · Sau giải ngân thêm
            </span>
            <span className={`font-extrabold ${m2.toneClass}`}>{m2.label}</span>
          </div>
          <div className="flex items-baseline justify-between tabular-nums">
            <span className={`text-xl font-black ${m2.toneClass}`}>
              {hasIncome ? `${strategy.dtiPostDisbursementPct}%` : "—%"}
            </span>
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              {formatVNDMasked(strategy.postDisbursementMonthlyPayment, isPrivacyMode)}/th
            </span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
            <div
              className={`h-full rounded-full ${m2.barClass}`}
              style={{
                width: `${hasIncome ? Math.min(100, strategy.dtiPostDisbursementPct) : 0}%`,
              }}
            />
          </div>
        </div>

        <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold text-slate-600 dark:text-slate-300">
              Mốc 3 · Thả nổi {projectedFloatingRate.toFixed(1)}% (09/2028)
            </span>
            <span className={`font-extrabold ${m3Before.toneClass}`}>{m3Before.label}</span>
          </div>
          <div className="flex items-baseline justify-between gap-2 tabular-nums">
            <span className={`text-xl font-black ${m3Before.toneClass}`}>
              {hasIncome ? `${strategy.dtiNoStrikePct}%` : "—%"}
            </span>
            {hasIncome ? (
              <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                Sau Quỹ Đệm:{" "}
                <strong className={m3After.toneClass}>{strategy.dtiWithStrikePct}%</strong>
              </span>
            ) : (
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                {formatVNDMasked(strategy.postResetMonthlyPaymentNoStrike, isPrivacyMode)}/th
              </span>
            )}
          </div>
          <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
            <div
              className={`h-full rounded-full ${m3Before.barClass}`}
              style={{ width: `${hasIncome ? Math.min(100, strategy.dtiNoStrikePct) : 0}%` }}
            />
          </div>
        </div>
      </div>

      {/* Actionable Recommendations to Lower DTI */}
      <div className="pt-3 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
        <div className="flex flex-col justify-between gap-2.5 p-3.5 rounded-lg bg-emerald-50/60 dark:bg-emerald-950/30">
          <div className="space-y-1">
            <p className="font-extrabold text-emerald-900 dark:text-emerald-200">
              1. Hạ DTI bằng Quỹ Đệm 08/2028
            </p>
            <p className="text-slate-600 dark:text-slate-300 leading-relaxed tabular-nums">
              {!hasIncome ? (
                <>Nhập hoặc giả định thu nhập tháng để tính mức trích Quỹ Đệm cần thiết đưa DTI thả nổi về ≤ 30%.</>
              ) : dtiDiagnostics.recommendedMonthlyContributionForSafeDti > 0 ? (
                <>
                  Trích tối thiểu{" "}
                  <strong className="text-emerald-700 dark:text-emerald-300">
                    {formatShortVNDMasked(
                      dtiDiagnostics.recommendedMonthlyContributionForSafeDti,
                      isPrivacyMode
                    )}
                    /tháng
                  </strong>{" "}
                  để tất toán gốc đúng mốc 08/2028, đưa DTI thả nổi về ≤ 30%.
                </>
              ) : (
                <>DTI ở cả 3 mốc đã ở mức an toàn ≤ 30% ngay cả khi chưa dùng Quỹ Đệm.</>
              )}
            </p>
          </div>
          {hasIncome && dtiDiagnostics.recommendedMonthlyContributionForSafeDti > 0 && (
            <button
              type="button"
              data-testid="apply-recommended-buffer-btn"
              onClick={() =>
                setMonthlyBufferContribution(
                  dtiDiagnostics.recommendedMonthlyContributionForSafeDti
                )
              }
              disabled={
                monthlyBufferContribution ===
                dtiDiagnostics.recommendedMonthlyContributionForSafeDti
              }
              className="self-start min-h-[36px] px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-[11px] transition-colors cursor-pointer"
            >
              {monthlyBufferContribution ===
              dtiDiagnostics.recommendedMonthlyContributionForSafeDti
                ? "Đang áp dụng mức này"
                : "Áp dụng mức trích này"}
            </button>
          )}
        </div>

        <div className="flex flex-col justify-between gap-2.5 p-3.5 rounded-lg bg-blue-50/60 dark:bg-blue-950/30">
          <div className="space-y-1">
            <p className="font-extrabold text-blue-900 dark:text-blue-200">
              2. Bù dòng tiền bằng Cho thuê căn hộ
            </p>
            <p className="text-slate-600 dark:text-slate-300 leading-relaxed tabular-nums">
              {!hasIncome ? (
                <>Nhập hoặc giả định thu nhập tháng để xác định tiền thuê cần thiết bù phần trả vượt trần 30%.</>
              ) : dtiDiagnostics.requiredRentForSafeDti > 0 ? (
                <>
                  Doanh thu thuê từ{" "}
                  <strong className="text-blue-700 dark:text-blue-300">
                    {formatShortVNDMasked(dtiDiagnostics.requiredRentForSafeDti, isPrivacyMode)}
                    /tháng
                  </strong>{" "}
                  giúp bù trực tiếp phần trả vượt trần 30% tại mốc thả nổi.
                </>
              ) : (
                <>Thu nhập gia đình hiện tại đủ gánh nghĩa vụ tháng mà không phụ thuộc tiền thuê.</>
              )}
            </p>
          </div>
          {hasIncome && dtiDiagnostics.requiredRentForSafeDti > 0 && (
            <button
              type="button"
              data-testid="apply-recommended-rent-btn"
              onClick={() => setExpectedMonthlyRent(targetRentApplied)}
              disabled={expectedMonthlyRent === targetRentApplied}
              className="self-start min-h-[36px] px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold text-[11px] transition-colors cursor-pointer"
            >
              {expectedMonthlyRent === targetRentApplied
                ? "Đang áp dụng giá thuê này"
                : "Áp dụng giá thuê này"}
            </button>
          )}
        </div>

        <div className="flex flex-col justify-between gap-2.5 p-3.5 rounded-lg bg-indigo-50/60 dark:bg-indigo-950/30">
          <div className="space-y-1">
            <p className="font-extrabold text-indigo-900 dark:text-indigo-200">
              3. Mốc Thu nhập Gia đình trước 09/2028
            </p>
            <p className="text-slate-600 dark:text-slate-300 leading-relaxed tabular-nums">
              Để giữ DTI thả nổi ≤ 30% mà không cần trả gốc sớm, tổng thu nhập 2 vợ chồng cần đạt{" "}
              <strong className="text-indigo-700 dark:text-indigo-300">
                {formatShortVNDMasked(dtiDiagnostics.requiredIncomeForSafeDti, isPrivacyMode)}
                /tháng
              </strong>
              .
            </p>
          </div>
          {dtiDiagnostics.requiredIncomeForSafeDti > 0 && (
            <button
              type="button"
              data-testid="apply-recommended-income-btn"
              onClick={() => handleApplyTargetIncome(dtiDiagnostics.requiredIncomeForSafeDti)}
              disabled={isApplyingTargetIncome}
              className="self-start min-h-[36px] px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold text-[11px] transition-colors cursor-pointer"
            >
              {isApplyingTargetIncome
                ? "Đang giả định mức thu nhập này"
                : "Thử mức thu nhập này"}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}

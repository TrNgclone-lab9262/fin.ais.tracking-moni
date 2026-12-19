"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Bot,
  CheckCircle2,
  Loader2,
  RotateCcw,
  Send,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import { useFinance } from "@/context/FinanceContext";
import {
  formatShortVNDMasked,
  formatVNDMasked,
  getMonthDisplayLabel,
} from "@/lib/formatters";
import { computeGoldPortfolioMetrics } from "@/lib/goldEngine";
import { calculateScenarioBoq } from "@/lib/interiorBoqEngine";
import { generateMortgageSchedule } from "@/lib/mortgageEngine";
import {
  WHAT_IF_PRESETS,
  createDefaultWhatIfParams,
  runHouseholdWhatIfSimulation,
  type HouseholdWhatIfBaseline,
  type WhatIfParameters,
} from "@/lib/whatIfEngine";
import { askAiCfoQuestion, type CfoChatReply } from "@/lib/geminiReceiptService";
import { useHaptic } from "@/src/hooks/useHaptic";

interface AiCfoAssistantCardProps {
  compact?: boolean;
  defaultMode?: "QA" | "WHATIF";
}

interface CfoTurnItem {
  id: string;
  question: string;
  reply: CfoChatReply;
}

const DEFAULT_CFO_QUESTIONS = [
  "Tháng này chi tiêu & tiết kiệm có đạt chuẩn không?",
  "Có nên bán bớt vàng trả gốc SKYONE lúc này?",
  "Quỹ dự phòng + Nội thất Q3/2027 đã đủ an toàn chưa?",
  "Nếu lãi suất SKYONE lên 11.5% thì dòng tiền ra sao?",
];

export function AiCfoAssistantCard({
  compact = false,
  defaultMode = "QA",
}: AiCfoAssistantCardProps) {
  const {
    summary,
    unifiedNetWorth,
    categoryExpenseStats,
    goldPortfolio,
    skyoneLoan,
    interiorStudio,
    selectedMonth,
    activePerspective,
    settings,
    isPrivacyMode,
  } = useFinance();

  const haptic = useHaptic();
  const [mode, setMode] = useState<"QA" | "WHATIF">(defaultMode);
  const [questionInput, setQuestionInput] = useState("");
  const [isAsking, setIsAsking] = useState(false);
  const [askError, setAskError] = useState<string | null>(null);
  const [turns, setTurns] = useState<CfoTurnItem[]>([]);
  const [hasModifiedWhatIf, setHasModifiedWhatIf] = useState(false);

  const monthLabel =
    selectedMonth === "ALL" ? "Toàn thời gian" : getMonthDisplayLabel(selectedMonth);

  const perspectiveLabel =
    activePerspective === "HUSBAND"
      ? settings.husbandName
      : activePerspective === "WIFE"
        ? settings.wifeName
        : "Cả nhà";

  const scheduleSummary = useMemo(() => generateMortgageSchedule(skyoneLoan), [skyoneLoan]);
  const goldMetrics = useMemo(() => computeGoldPortfolioMetrics(goldPortfolio), [goldPortfolio]);
  const activeScenario = useMemo(
    () =>
      interiorStudio.scenarios.find((s) => s.id === interiorStudio.activeScenarioId) ||
      interiorStudio.scenarios[0],
    [interiorStudio]
  );
  const boqSummary = useMemo(
    () => (activeScenario ? calculateScenarioBoq(activeScenario) : null),
    [activeScenario]
  );

  const floatingRatePct = useMemo(
    () => Math.round((skyoneLoan.floatingBaseRate + skyoneLoan.floatingSpread) * 100) / 100,
    [skyoneLoan.floatingBaseRate, skyoneLoan.floatingSpread]
  );

  const baseline = useMemo<HouseholdWhatIfBaseline>(() => {
    const monthlyPaymentVnd = Math.round(
      scheduleSummary.nextUnpaidInstallment?.totalPayment ?? 0
    );
    const nhanBid =
      goldPortfolio.quotes.NHAN_9999?.buyPricePerChi ||
      (goldMetrics.totalRemainingChi > 0
        ? Math.round(goldMetrics.totalLiquidationValueBid / goldMetrics.totalRemainingChi)
        : 9_000_000);

    return {
      monthlyIncomeVnd: Math.round(summary.monthlyIncome),
      monthlyExpenseVnd: Math.round(summary.monthlyExpense),
      liquidCashVnd: Math.round(unifiedNetWorth.liquidCashVnd),
      shortTermDebtVnd: Math.round(unifiedNetWorth.totalShortTermLiabilitiesVnd),
      goldTotalChi: Number(goldMetrics.totalRemainingChi.toFixed(2)),
      goldBidValueVnd: Math.round(goldMetrics.totalLiquidationValueBid),
      goldBidPricePerChiVnd: nhanBid,
      skyoneRemainingDebtVnd: Math.round(scheduleSummary.remainingBalance),
      skyoneCurrentRatePct:
        scheduleSummary.currentApplicableRate ?? skyoneLoan.fixedInterestRate ?? 6.5,
      skyoneFloatingRatePct: floatingRatePct,
      skyoneRemainingMonths: Math.max(0, scheduleSummary.unpaidCount),
      skyoneMonthlyPaymentVnd: monthlyPaymentVnd,
      interiorRemainingBudgetVnd: Math.max(0, Math.round(boqSummary?.remainingToPayVnd ?? 0)),
      interiorTargetMaxVnd: Math.max(0, Math.round(boqSummary?.targetBudgetMaxVnd ?? 0)),
      totalHouseholdNetWorthVnd: Math.round(unifiedNetWorth.totalHouseholdNetWorthVnd),
    };
  }, [
    summary.monthlyIncome,
    summary.monthlyExpense,
    unifiedNetWorth,
    goldPortfolio.quotes.NHAN_9999?.buyPricePerChi,
    goldMetrics.totalRemainingChi,
    goldMetrics.totalLiquidationValueBid,
    scheduleSummary,
    skyoneLoan.fixedInterestRate,
    floatingRatePct,
    boqSummary,
  ]);

  const [whatIfParams, setWhatIfParams] = useState<WhatIfParameters>(() =>
    createDefaultWhatIfParams({ skyoneFloatingRatePct: floatingRatePct })
  );

  const simResult = useMemo(
    () => runHouseholdWhatIfSimulation(baseline, whatIfParams),
    [baseline, whatIfParams]
  );

  const maxPrepayCapVnd = useMemo(() => {
    const liquidCap = Math.max(100_000_000, baseline.liquidCashVnd + baseline.goldBidValueVnd);
    const bounded = Math.min(baseline.skyoneRemainingDebtVnd || 500_000_000, liquidCap);
    return Math.max(100_000_000, Math.ceil(bounded / 25_000_000) * 25_000_000);
  }, [baseline.liquidCashVnd, baseline.goldBidValueVnd, baseline.skyoneRemainingDebtVnd]);

  const maxGoldSellChi = Math.max(1, Math.floor(baseline.goldTotalChi));

  const updateWhatIf = (patch: Partial<WhatIfParameters>) => {
    setHasModifiedWhatIf(true);
    setWhatIfParams((prev) => ({ ...prev, ...patch }));
  };

  const resetWhatIf = () => {
    setHasModifiedWhatIf(false);
    setWhatIfParams(createDefaultWhatIfParams(baseline));
  };

  const sendQuestion = async (rawQuestion: string, includeWhatIf = hasModifiedWhatIf) => {
    const q = rawQuestion.trim();
    if (q.length < 2 || isAsking) return;

    setIsAsking(true);
    setAskError(null);
    setQuestionInput("");
    haptic.light();

    const dtiPct =
      summary.monthlyIncome > 0
        ? Math.min(200, Math.round((baseline.skyoneMonthlyPaymentVnd / summary.monthlyIncome) * 1000) / 10)
        : 0;

    try {
      const historyPayload = turns.slice(-3).flatMap((t) => [
        { role: "user" as const, text: t.question.slice(0, 500) },
        { role: "assistant" as const, text: t.reply.answer.slice(0, 500) },
      ]);

      const reply = await askAiCfoQuestion({
        question: q,
        monthLabel,
        perspectiveLabel,
        history: historyPayload,
        snapshot: {
          totalHouseholdNetWorthVnd: baseline.totalHouseholdNetWorthVnd,
          liquidCashVnd: baseline.liquidCashVnd,
          shortTermDebtVnd: baseline.shortTermDebtVnd,
          monthlyIncomeVnd: baseline.monthlyIncomeVnd,
          monthlyExpenseVnd: baseline.monthlyExpenseVnd,
          savingsRatePct: summary.savingsRate,
          topCategories: categoryExpenseStats.slice(0, 5).map((c) => ({
            name: c.categoryName,
            amount: Math.round(c.totalAmount),
            percentage: c.percentage,
          })),
          goldTotalChi: baseline.goldTotalChi,
          goldBidValueVnd: baseline.goldBidValueVnd,
          goldUnrealizedPnlVnd: Math.round(goldMetrics.unrealizedPnl),
          skyoneProjectName: skyoneLoan.projectName,
          skyoneRemainingDebtVnd: baseline.skyoneRemainingDebtVnd,
          skyoneCurrentRatePct: baseline.skyoneCurrentRatePct,
          skyoneFloatingRatePct: baseline.skyoneFloatingRatePct,
          skyoneRemainingMonths: baseline.skyoneRemainingMonths,
          skyoneMonthlyPaymentVnd: baseline.skyoneMonthlyPaymentVnd,
          skyoneDtiPct: dtiPct,
          interiorScenarioLabel: activeScenario?.shortLabel || "Nội thất",
          interiorRemainingBudgetVnd: baseline.interiorRemainingBudgetVnd,
        },
        whatIf: includeWhatIf
          ? {
              expenseDeltaPct: whatIfParams.expenseDeltaPct,
              incomeDeltaVnd: whatIfParams.incomeDeltaVnd,
              extraSkyOnePrepayVnd: whatIfParams.extraSkyOnePrepayVnd,
              sellGoldChi: whatIfParams.sellGoldChi,
              floatingRateStressPct: whatIfParams.floatingRateStressPct,
              projectedMonthlySurplusVnd: simResult.projectedMonthlySurplusVnd,
              projectedSavingsRatePct: simResult.projectedSavingsRatePct,
              skyoneAnnualInterestSavedVnd: simResult.skyoneAnnualInterestSavedVnd,
              skyoneMonthsSavedEst: simResult.skyoneMonthsSavedEst,
              interiorFundingCoveragePct: simResult.interiorFundingCoveragePct,
              summaryVerdict: simResult.summaryVerdict,
            }
          : undefined,
      });

      setTurns((prev) => [
        ...prev.slice(-4),
        {
          id: `${Date.now()}`,
          question: q,
          reply,
        },
      ]);
    } catch (err) {
      setAskError(
        err instanceof Error ? err.message : "Chưa thể hỏi AI CFO lúc này. Vui lòng thử lại."
      );
    } finally {
      setIsAsking(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendQuestion(questionInput);
  };

  const latestTurn = turns[turns.length - 1] || null;
  const suggestedFollowUps =
    latestTurn && latestTurn.reply.followUpQuestions.length > 0
      ? latestTurn.reply.followUpQuestions
      : DEFAULT_CFO_QUESTIONS;

  return (
    <section
      aria-label="Trợ lý AI CFO và Mô phỏng What-if"
      data-testid="ai-cfo-assistant-card"
      className={`bg-[var(--surface)] rounded-2xl border border-[var(--border-subtle)] shadow-xs overflow-hidden ${
        compact ? "p-3.5 space-y-3" : "p-5 space-y-4"
      }`}
    >
      {/* Header + 2-Tab Segmented Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-600 to-blue-700 text-white flex items-center justify-center shrink-0 shadow-xs">
            <Bot className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h3 className="font-display text-sm font-black text-[var(--heading)] truncate">
              Trợ lý AI CFO &amp; Mô phỏng What-if
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              Đọc số liệu thực tế 4 phân hệ · {monthLabel} ({perspectiveLabel})
            </p>
          </div>
        </div>

        <div
          role="tablist"
          aria-label="Chế độ Trợ lý CFO"
          className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[var(--surface-muted)] border border-[var(--border-subtle)] shrink-0"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === "QA"}
            data-testid="cfo-tab-qa"
            onClick={() => setMode("QA")}
            className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
              mode === "QA"
                ? "bg-[#1E3A8A] dark:bg-blue-600 text-white shadow-2xs"
                : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span>Hỏi AI CFO</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "WHATIF"}
            data-testid="cfo-tab-whatif"
            onClick={() => setMode("WHATIF")}
            className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
              mode === "WHATIF"
                ? "bg-[#1E3A8A] dark:bg-blue-600 text-white shadow-2xs"
                : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
            <span>What-if</span>
          </button>
        </div>
      </div>

      {mode === "QA" ? (
        <div className="space-y-3">
          {/* Quick Question Chips */}
          <div className="flex overflow-x-auto no-scrollbar sm:flex-wrap gap-1.5 pb-0.5">
            {suggestedFollowUps.map((q) => (
              <button
                key={q}
                type="button"
                disabled={isAsking}
                onClick={() => void sendQuestion(q)}
                className="shrink-0 sm:shrink min-h-[36px] px-3 py-1.5 rounded-xl bg-indigo-50/80 dark:bg-indigo-950/50 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 border border-indigo-200/80 dark:border-indigo-800/70 text-[11px] font-bold text-indigo-800 dark:text-indigo-200 text-left transition-colors cursor-pointer disabled:opacity-50"
              >
                {q}
              </button>
            ))}
          </div>

          {/* Error Banner */}
          {askError && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-xs font-semibold text-rose-700 dark:text-rose-300 flex items-center justify-between gap-2"
            >
              <span>{askError}</span>
              <button
                type="button"
                onClick={() => setAskError(null)}
                className="text-xs font-extrabold underline shrink-0 cursor-pointer"
              >
                Đóng
              </button>
            </div>
          )}

          {/* Conversation Turns */}
          {turns.length === 0 && !isAsking ? (
            <div className="p-3.5 rounded-xl bg-[var(--surface-muted)] border border-dashed border-[var(--border-subtle)] text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Chạm vào một câu hỏi gợi ý bên trên hoặc gõ câu hỏi riêng (VD:{" "}
              <em>&ldquo;Tháng này nên trích bao nhiêu vào quỹ Nội thất Q3/2027?&rdquo;</em>) để AI CFO phân tích trực tiếp trên sổ sách thực tế của 2 vợ chồng.
            </div>
          ) : (
            <div className="space-y-3 max-h-[420px] overflow-y-auto pr-0.5">
              {turns.map((turn) => (
                <div key={turn.id} className="space-y-2">
                  {/* User Question Bubble */}
                  <div className="flex justify-end">
                    <div className="max-w-[88%] px-3.5 py-2 rounded-2xl rounded-tr-sm bg-[#1E3A8A] dark:bg-blue-600 text-white text-xs font-semibold leading-snug shadow-2xs">
                      {turn.question}
                    </div>
                  </div>

                  {/* AI CFO Structured Reply */}
                  <div className="p-3.5 rounded-2xl rounded-tl-sm bg-[var(--surface-muted)] border border-[var(--border-hairline)] space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs text-[var(--foreground)] leading-relaxed font-medium">
                        {isPrivacyMode
                          ? "Đang bật chế độ ẩn số nhạy cảm — tắt icon con mắt ở thanh trên để xem đầy đủ số tiền cụ thể trong nhận xét."
                          : turn.reply.answer}
                      </p>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-md shrink-0 ${
                          turn.reply.source === "gemini"
                            ? "bg-indigo-100 dark:bg-indigo-900/60 text-indigo-700 dark:text-indigo-200"
                            : "bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200"
                        }`}
                      >
                        {turn.reply.source === "gemini" ? "Gemini AI" : "Tính toán nội bộ"}
                      </span>
                    </div>

                    {turn.reply.keyMetrics.length > 0 && (
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {turn.reply.keyMetrics.map((m, i) => (
                          <div
                            key={`${m.label}-${i}`}
                            className="p-2 rounded-lg bg-[var(--surface)] border border-[var(--border-hairline)]"
                          >
                            <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 block truncate">
                              {m.label}
                            </span>
                            <span
                              className={`text-xs font-black tabular-nums block truncate mt-0.5 ${
                                m.tone === "positive"
                                  ? "text-emerald-700 dark:text-emerald-400"
                                  : m.tone === "warning"
                                    ? "text-amber-700 dark:text-amber-300"
                                    : "text-[var(--heading)]"
                              }`}
                            >
                              {isPrivacyMode ? "••••••" : m.value}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    {turn.reply.actionSteps.length > 0 && (
                      <ul className="space-y-1 pt-1 border-t border-[var(--border-hairline)] text-[11px] text-slate-700 dark:text-slate-300">
                        {turn.reply.actionSteps.map((step, i) => (
                          <li key={i} className="flex items-start gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                            <span>{step}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              ))}

              {isAsking && (
                <div className="p-3 rounded-xl bg-[var(--surface-muted)] border border-[var(--border-hairline)] flex items-center gap-2 text-xs font-semibold text-indigo-700 dark:text-indigo-300">
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                  <span>AI CFO đang tổng hợp dữ liệu 4 phân hệ…</span>
                </div>
              )}
            </div>
          )}

          {/* Question Input Form */}
          <form onSubmit={handleSubmit} className="flex items-center gap-2 pt-0.5">
            <input
              type="text"
              value={questionInput}
              onChange={(e) => setQuestionInput(e.target.value)}
              placeholder="Hỏi AI CFO về dòng tiền, vàng, SKYONE, nội thất…"
              disabled={isAsking}
              className="flex-1 min-w-0 min-h-[44px] px-3.5 py-2 rounded-xl bg-[var(--surface-muted)] border border-[var(--border-subtle)] text-base sm:text-xs font-medium text-[var(--foreground)] placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <button
              type="submit"
              disabled={isAsking || questionInput.trim().length < 2}
              aria-label="Gửi câu hỏi cho AI CFO"
              className="min-h-[44px] min-w-[44px] px-3.5 rounded-xl bg-[#1E3A8A] hover:bg-blue-900 dark:bg-blue-600 dark:hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer tap-spring shrink-0"
            >
              {isAsking ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  <Send className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Hỏi</span>
                </>
              )}
            </button>
          </form>
        </div>
      ) : (
        <div className="space-y-3.5">
          {/* 1-Tap Presets */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex overflow-x-auto no-scrollbar sm:flex-wrap gap-1.5 flex-1">
              {WHAT_IF_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    haptic.light();
                    setHasModifiedWhatIf(true);
                    setWhatIfParams(preset.buildParams(baseline));
                  }}
                  className="shrink-0 min-h-[36px] px-3 py-1 rounded-xl bg-[var(--surface-muted)] hover:bg-indigo-50 dark:hover:bg-indigo-950/50 border border-[var(--border-subtle)] text-[11px] font-bold text-[var(--foreground)] cursor-pointer transition-colors"
                >
                  {preset.label}
                </button>
              ))}
            </div>
            {hasModifiedWhatIf && (
              <button
                type="button"
                onClick={resetWhatIf}
                className="min-h-[36px] px-2.5 py-1 rounded-xl text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1 cursor-pointer shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Đặt lại</span>
              </button>
            )}
          </div>

          {/* Interactive Sliders */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-[var(--surface-muted)] border border-[var(--border-hairline)] space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="whatif-expense-pct" className="font-bold text-[var(--heading)]">
                  Chi tiêu hàng tháng
                </label>
                <span className="font-black text-blue-700 dark:text-blue-400 tabular-nums">
                  {whatIfParams.expenseDeltaPct >= 0 ? "+" : ""}
                  {whatIfParams.expenseDeltaPct}% (
                  {formatShortVNDMasked(simResult.projectedMonthlyExpenseVnd, isPrivacyMode)})
                </span>
              </div>
              <input
                id="whatif-expense-pct"
                type="range"
                min={-30}
                max={20}
                step={5}
                value={whatIfParams.expenseDeltaPct}
                onChange={(e) => updateWhatIf({ expenseDeltaPct: Number(e.target.value) })}
                className="w-full accent-blue-600 cursor-pointer"
              />
            </div>

            <div className="p-3 rounded-xl bg-[var(--surface-muted)] border border-[var(--border-hairline)] space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="whatif-income-delta" className="font-bold text-[var(--heading)]">
                  Thu nhập thay đổi/tháng
                </label>
                <span className="font-black text-emerald-700 dark:text-emerald-400 tabular-nums">
                  {whatIfParams.incomeDeltaVnd >= 0 ? "+" : ""}
                  {formatShortVNDMasked(whatIfParams.incomeDeltaVnd, isPrivacyMode)}
                </span>
              </div>
              <input
                id="whatif-income-delta"
                type="range"
                min={-10_000_000}
                max={30_000_000}
                step={2_000_000}
                value={whatIfParams.incomeDeltaVnd}
                onChange={(e) => updateWhatIf({ incomeDeltaVnd: Number(e.target.value) })}
                className="w-full accent-emerald-600 cursor-pointer"
              />
            </div>

            <div className="p-3 rounded-xl bg-[var(--surface-muted)] border border-[var(--border-hairline)] space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="whatif-prepay-skyone" className="font-bold text-[var(--heading)]">
                  Trả gốc {skyoneLoan.projectName}
                </label>
                <span className="font-black text-indigo-700 dark:text-indigo-300 tabular-nums">
                  {formatShortVNDMasked(whatIfParams.extraSkyOnePrepayVnd, isPrivacyMode)}
                </span>
              </div>
              <input
                id="whatif-prepay-skyone"
                type="range"
                min={0}
                max={maxPrepayCapVnd}
                step={25_000_000}
                value={whatIfParams.extraSkyOnePrepayVnd}
                onChange={(e) => updateWhatIf({ extraSkyOnePrepayVnd: Number(e.target.value) })}
                className="w-full accent-indigo-600 cursor-pointer"
              />
            </div>

            <div className="p-3 rounded-xl bg-[var(--surface-muted)] border border-[var(--border-hairline)] space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="whatif-float-rate" className="font-bold text-[var(--heading)]">
                  Lãi thả nổi &amp; Chốt vàng
                </label>
                <span className="font-black text-amber-700 dark:text-amber-300 tabular-nums">
                  {whatIfParams.floatingRateStressPct.toFixed(1)}% · Bán {whatIfParams.sellGoldChi} chỉ
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  id="whatif-float-rate"
                  type="range"
                  aria-label="Lãi suất thả nổi SKYONE"
                  min={6.5}
                  max={14}
                  step={0.5}
                  value={whatIfParams.floatingRateStressPct}
                  onChange={(e) => updateWhatIf({ floatingRateStressPct: Number(e.target.value) })}
                  className="w-full accent-amber-600 cursor-pointer"
                />
                <input
                  type="range"
                  aria-label="Số chỉ vàng chốt lời"
                  min={0}
                  max={maxGoldSellChi}
                  step={1}
                  disabled={baseline.goldTotalChi < 1}
                  value={whatIfParams.sellGoldChi}
                  onChange={(e) => updateWhatIf({ sellGoldChi: Number(e.target.value) })}
                  className="w-full accent-amber-500 cursor-pointer disabled:opacity-40"
                />
              </div>
            </div>
          </div>

          {/* Instant Simulation Output KPIs */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
            <div className="p-2.5 rounded-xl bg-[var(--surface-muted)] border border-[var(--border-hairline)]">
              <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 block truncate">
                Dư / tháng mới
              </span>
              <span
                className={`text-sm font-black tabular-nums block mt-0.5 ${
                  simResult.projectedMonthlySurplusVnd >= 0
                    ? "text-emerald-700 dark:text-emerald-400"
                    : "text-rose-700 dark:text-rose-400"
                }`}
              >
                {formatVNDMasked(simResult.projectedMonthlySurplusVnd, isPrivacyMode)}
              </span>
              <span className="text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
                Tiết kiệm {simResult.projectedSavingsRatePct}%
              </span>
            </div>

            <div className="p-2.5 rounded-xl bg-[var(--surface-muted)] border border-[var(--border-hairline)]">
              <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 block truncate">
                Tài sản tăng/năm
              </span>
              <span
                className={`text-sm font-black tabular-nums block mt-0.5 ${
                  simResult.annualExtraWealthVnd >= 0
                    ? "text-blue-700 dark:text-blue-400"
                    : "text-rose-700 dark:text-rose-400"
                }`}
              >
                {simResult.annualExtraWealthVnd >= 0 ? "+" : ""}
                {formatShortVNDMasked(simResult.annualExtraWealthVnd, isPrivacyMode)}
              </span>
              <span className="text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
                Giảm {simResult.skyoneMonthsSavedEst} tháng vay
              </span>
            </div>

            <div className="p-2.5 rounded-xl bg-[var(--surface-muted)] border border-[var(--border-hairline)]">
              <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 block truncate">
                Tiền mặt sau chốt
              </span>
              <span
                className={`text-sm font-black tabular-nums block mt-0.5 ${
                  simResult.projectedPostPrepayCashVnd >= 50_000_000
                    ? "text-[var(--heading)]"
                    : "text-rose-700 dark:text-rose-400"
                }`}
              >
                {formatShortVNDMasked(simResult.projectedPostPrepayCashVnd, isPrivacyMode)}
              </span>
              <span className="text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
                Vàng còn {simResult.remainingGoldChi} chỉ
              </span>
            </div>

            <div className="p-2.5 rounded-xl bg-[var(--surface-muted)] border border-[var(--border-hairline)]">
              <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 block truncate">
                Phủ vốn Nội thất
              </span>
              <span
                className={`text-sm font-black tabular-nums block mt-0.5 ${
                  simResult.interiorFundingCoveragePct >= 95
                    ? "text-emerald-700 dark:text-emerald-400"
                    : "text-amber-700 dark:text-amber-300"
                }`}
              >
                {simResult.interiorFundingCoveragePct}%
              </span>
              <span className="text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
                Kỳ nổi: {formatShortVNDMasked(simResult.skyoneStressMonthlyPaymentVnd, isPrivacyMode)}
              </span>
            </div>
          </div>

          {/* System Verdict + Ask AI to Evaluate This What-If */}
          <div
            className={`p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs ${
              simResult.stressHealthLevel === "TIGHT"
                ? "bg-rose-50 dark:bg-rose-500/15 border-rose-200 dark:border-rose-500/30 text-rose-800 dark:text-rose-200"
                : simResult.stressHealthLevel === "WATCH"
                  ? "bg-amber-50 dark:bg-amber-500/15 border-amber-200 dark:border-amber-500/30 text-amber-900 dark:text-amber-200"
                  : "bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-500/30 text-emerald-900 dark:text-emerald-200"
            }`}
          >
            <div className="flex items-start gap-2 min-w-0">
              {simResult.stressHealthLevel === "SAFE" ? (
                <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span className="font-semibold leading-snug">{simResult.summaryVerdict}</span>
            </div>

            <button
              type="button"
              onClick={() => {
                setMode("QA");
                void sendQuestion(
                  "Hãy đánh giá giúp vợ chồng mình kịch bản What-if vừa mô phỏng xem có nên thực hiện ngay không?",
                  true
                );
              }}
              className="min-h-[40px] sm:min-h-[34px] px-3 py-1.5 rounded-lg bg-[#1E3A8A] hover:bg-blue-900 dark:bg-blue-600 dark:hover:bg-blue-700 text-white text-[11px] font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer tap-spring shrink-0"
            >
              <span>Hỏi AI đánh giá kịch bản</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

"use client";

import React, { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  Sparkles,
  Repeat,
  CheckCircle2,
  ArrowRight,
  Loader2,
  FileText,
  Wallet,
  BarChart3,
  Landmark,
} from "lucide-react";
import { useFinance, OverviewSubTab } from "@/context/FinanceContext";
import {
  formatVNDMasked,
  getCurrentMonthKey,
  getMonthDisplayLabel,
} from "@/lib/formatters";
import { generateMonthlyDigest, MonthlyAIDigest } from "@/lib/geminiReceiptService";
import { SummaryCards } from "@/components/dashboard/SummaryCards";
import { QuickAddCard } from "@/components/dashboard/QuickAddCard";
import { DualCreditCardsWidget } from "@/components/dashboard/DualCreditCardsWidget";
import { FamilyCashflowWidget } from "@/components/dashboard/FamilyCashflowWidget";
import { MonthlyTrendChart } from "@/components/dashboard/MonthlyTrendChart";
import { ExpensePieChart } from "@/components/dashboard/ExpensePieChart";
import { IncomePieChart } from "@/components/dashboard/IncomePieChart";
import { TrendLineCharts } from "@/components/dashboard/TrendLineCharts";
import { SixMonthIncomeExpenseLineChart } from "@/components/dashboard/SixMonthIncomeExpenseLineChart";
import { FinancialInsightsCard } from "@/components/dashboard/FinancialInsightsCard";
import { SpendingForecastCard } from "@/components/dashboard/SpendingForecastCard";
import { FinancialCalendarCard } from "@/components/dashboard/FinancialCalendarCard";
import { AssetDebtGoalsWidgets } from "@/components/dashboard/AssetDebtGoalsWidgets";
import { RecentActivitySection } from "@/components/dashboard/RecentActivitySection";
import { AdvancedAnalyticsSuite } from "@/components/dashboard/AdvancedAnalyticsSuite";
import { UnifiedNetWorthBanner } from "@/components/dashboard/UnifiedNetWorthBanner";
import { AiCfoAssistantCard } from "@/components/dashboard/AiCfoAssistantCard";
import { SpendVelocityBanner } from "@/components/dashboard/SpendVelocityBanner";
import { PageActionStrip } from "@/components/shell/KpiCards";

interface OverviewViewProps {
  onOpenPdfReport?: () => void;
  onOpenAddModal?: () => void;
}

const OVERVIEW_TABS: {
  id: OverviewSubTab;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    id: "CASHFLOW",
    label: "Dòng tiền",
    description: "Thu chi, ghi nhanh & thẻ tín dụng",
    icon: Wallet,
  },
  {
    id: "ANALYTICS",
    label: "Phân tích",
    description: "Biểu đồ, AI tóm tắt & dự báo",
    icon: BarChart3,
  },
  {
    id: "ASSETS",
    label: "Tài sản",
    description: "Mục tiêu, công nợ & danh mục",
    icon: Landmark,
  },
];

export function OverviewView({ onOpenPdfReport, onOpenAddModal }: OverviewViewProps) {
  const {
    selectedMonth,
    summary,
    categoryExpenseStats,
    husbandCreditCard,
    wifeCreditCard,
    budgetSummary,
    recurringRules,
    recurringHistorySuggestions,
    applyRecurringRule,
    setActiveTab,
    overviewTab,
    setOverviewTab,
    openAddTransactionModal,
    isPrivacyMode,
  } = useFinance();

  const prefersReducedMotion = useReducedMotion();
  const [digest, setDigest] = useState<MonthlyAIDigest | null>(null);
  const [digestError, setDigestError] = useState<string | null>(null);
  const [isGeneratingDigest, setIsGeneratingDigest] = useState(false);

  const activeMonthKey = selectedMonth === "ALL" ? getCurrentMonthKey() : selectedMonth;
  const monthLabel =
    selectedMonth === "ALL" ? "Toàn thời gian" : getMonthDisplayLabel(selectedMonth);

  const pendingRecurring = recurringRules.filter(
    (r) => r.isActive && r.lastAppliedMonth !== activeMonthKey
  );

  const handleGenerateDigest = async () => {
    setIsGeneratingDigest(true);
    setDigestError(null);
    try {
      const cards: { name: string; usagePercentage: number; usedAmount: number }[] = [];
      if (husbandCreditCard) {
        cards.push({
          name: husbandCreditCard.account.name,
          usagePercentage: husbandCreditCard.usagePercentage,
          usedAmount: husbandCreditCard.usedAmount,
        });
      }
      if (wifeCreditCard) {
        cards.push({
          name: wifeCreditCard.account.name,
          usagePercentage: wifeCreditCard.usagePercentage,
          usedAmount: wifeCreditCard.usedAmount,
        });
      }

      const result = await generateMonthlyDigest({
        monthLabel,
        summary: {
          monthlyIncome: summary.monthlyIncome,
          monthlyExpense: summary.monthlyExpense,
          savingsAmount: summary.savingsAmount,
          savingsRate: summary.savingsRate,
          netWorth: summary.netWorth,
        },
        topCategories: categoryExpenseStats.slice(0, 4).map((c) => ({
          name: c.categoryName,
          amount: c.totalAmount,
          percentage: c.percentage,
        })),
        creditCards: cards,
        budgetOverruns: budgetSummary.items
          .filter((b) => b.percentage >= 90)
          .map((b) => `${b.categoryName} (${b.percentage}%)`),
      });
      setDigest(result);
    } catch (err) {
      setDigestError(
        err instanceof Error
          ? err.message
          : "Không thể tạo phân tích AI kỳ này. Vui lòng thử lại."
      );
    } finally {
      setIsGeneratingDigest(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* 0. Thanh Tác Vụ Báo Cáo Tháng & Xuất PDF */}
      {onOpenPdfReport && (
        <PageActionStrip
          icon={FileText}
          iconToneClass="bg-blue-50 dark:bg-blue-500/15 text-[#1E3A8A] dark:text-blue-400"
          title={`Đối soát & Lưu trữ kỳ ${getMonthDisplayLabel(activeMonthKey)}`}
          subtitle="Xuất bản A4 gồm tổng kết thu chi, đối soát vợ chồng và bảng chi tiết giao dịch"
          actions={
            <button
              type="button"
              onClick={onOpenPdfReport}
              data-testid="overview-export-pdf-btn"
              className="min-h-[38px] px-3.5 py-2 rounded-lg bg-[#1E3A8A] hover:bg-blue-900 dark:bg-blue-600 dark:hover:bg-blue-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 shadow-xs cursor-pointer transition-colors"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Xuất PDF tháng</span>
            </button>
          }
        />
      )}

      {/* 0B. Tổng Gia Sản Hợp Nhất 4 Sub-App (1 Hero duy nhất) */}
      <UnifiedNetWorthBanner />

      {/* 1. Thanh Chuyển Tab 3 Nhánh Kiến Trúc Thông Tin */}
      <div
        role="tablist"
        aria-label="Phân khu Tổng quan tổ ấm"
        className="grid grid-cols-3 gap-2 p-1.5 rounded-xl bg-[var(--surface)] border border-[var(--border-subtle)] shadow-xs"
      >
        {OVERVIEW_TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = overviewTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              data-testid={`overview-subtab-${tab.id.toLowerCase()}`}
              onClick={() => setOverviewTab(tab.id)}
              className={`min-h-[44px] px-3.5 py-2 rounded-lg text-left transition-all cursor-pointer flex items-center gap-2.5 ${
                isActive
                  ? "bg-[#1E3A8A] dark:bg-blue-600 text-white shadow-xs"
                  : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80"
              }`}
            >
              <div
                className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                  isActive
                    ? "bg-white/15 text-white"
                    : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                }`}
              >
                <Icon className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <span className="text-xs sm:text-sm font-extrabold block truncate leading-tight">
                  {tab.label}
                </span>
                <span
                  className={`hidden md:block text-[11px] truncate mt-0.5 ${
                    isActive
                      ? "text-blue-100"
                      : "text-slate-500 dark:text-slate-400"
                  }`}
                >
                  {tab.description}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* 2. Nội Dung Theo Tab */}
      <AnimatePresence mode="wait" initial={false}>
        {overviewTab === "CASHFLOW" && (
          <motion.div
            key="CASHFLOW"
            role="tabpanel"
            aria-label="Tab Dòng tiền"
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="space-y-6"
          >
            {/* 3 Thẻ Chỉ Số Thu / Chi / Tiết Kiệm (ẩn thẻ Net Worth trùng lặp) */}
            <section aria-label="Thống kê thu chi kỳ hiện tại">
              <SummaryCards hideNetWorthHero />
            </section>

            {/* Cảnh Báo Tốc Độ Chi Tiêu Giữa Tháng */}
            <section aria-label="Nhịp chi tiêu giữa tháng">
              <SpendVelocityBanner />
            </section>

            {/* Ghi Nhanh 1 Chạm (Top 6 danh mục hay dùng) */}
            <section aria-label="Nhập nhanh giao dịch">
              <QuickAddCard
                onOpenFullForm={onOpenAddModal ?? (() => openAddTransactionModal())}
              />
            </section>

            {/* Lịch Tài Chính + Định Kỳ Chờ Ghi Sổ */}
            <section
              aria-label="Lịch tài chính và định kỳ"
              className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start"
            >
              <div className="lg:col-span-2">
                <FinancialCalendarCard />
              </div>

              <div className="bg-[var(--surface)] rounded-xl p-5 border border-[var(--border-subtle)] shadow-xs flex flex-col justify-between gap-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                      <Repeat className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="font-display text-sm font-bold text-[var(--heading)]">
                        Định Kỳ ({activeMonthKey})
                      </h3>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {pendingRecurring.length > 0
                          ? `${pendingRecurring.length} khoản chờ ghi sổ`
                          : "Đã ghi đủ kỳ này"}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab("planning")}
                    className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <span>Quản lý</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>

                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {pendingRecurring.length === 0 ? (
                    <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-semibold flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>
                        Tất cả thu/chi định kỳ đã được ghi nhận cho kỳ {activeMonthKey}.
                      </span>
                    </div>
                  ) : (
                    pendingRecurring.slice(0, 4).map((rule) => (
                      <div
                        key={rule.id}
                        className="p-2.5 rounded-lg bg-[var(--surface-muted)] border border-[var(--border-hairline)] flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[var(--heading)] truncate">
                            {rule.name}
                          </p>
                          <p className="text-[10px] text-slate-500 dark:text-slate-400 font-medium tabular-nums">
                            Ngày {rule.dayOfMonth} ·{" "}
                            <span
                              className={
                                rule.type === "INCOME"
                                  ? "text-emerald-600 dark:text-emerald-400 font-bold"
                                  : "text-rose-600 dark:text-rose-400 font-bold"
                              }
                            >
                              {formatVNDMasked(rule.amount, isPrivacyMode)}
                            </span>
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => applyRecurringRule(rule.id, activeMonthKey)}
                          className="min-h-[32px] px-2.5 py-1 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold shrink-0 cursor-pointer"
                        >
                          Ghi sổ
                        </button>
                      </div>
                    ))
                  )}
                </div>

                {recurringHistorySuggestions.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setActiveTab("planning")}
                    className="w-full text-left px-3 py-2 rounded-lg bg-indigo-50/80 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800/70 text-[11px] font-bold text-indigo-700 dark:text-indigo-300 flex items-center justify-between gap-2 cursor-pointer hover:bg-indigo-100/70 dark:hover:bg-indigo-900/40 transition-colors"
                  >
                    <span className="truncate tabular-nums">
                      Phát hiện {recurringHistorySuggestions.length} mẫu cố định từ lịch sử
                    </span>
                    <span className="shrink-0 underline">Xem gợi ý</span>
                  </button>
                )}
              </div>
            </section>

            {/* Thẻ Tín Dụng BIDV */}
            <section aria-label="Quản lý thẻ tín dụng BIDV">
              <DualCreditCardsWidget />
            </section>

            {/* Hoạt Động Gần Đây & Ngân Sách Tháng */}
            <section aria-label="Hoạt động gần đây">
              <RecentActivitySection />
            </section>
          </motion.div>
        )}

        {overviewTab === "ANALYTICS" && (
          <motion.div
            key="ANALYTICS"
            role="tabpanel"
            aria-label="Tab Phân tích"
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="space-y-6"
          >
            {/* Trợ lý AI CFO & Mô phỏng What-if liên thông 4 phân hệ */}
            <section aria-label="Trợ lý AI CFO và Mô phỏng What-if">
              <AiCfoAssistantCard />
            </section>

            {/* Tổng Kết Thông Minh AI */}
            <section aria-label="Tổng kết thông minh AI">
              <div className="bg-[var(--surface)] rounded-xl p-5 border border-[var(--border-subtle)] shadow-xs flex flex-col justify-between gap-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-lg bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                      <Sparkles className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="font-display text-sm font-bold text-[var(--heading)]">
                        Tổng Kết Thông Minh · {monthLabel}
                      </h3>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                        Phân tích sức khỏe dòng tiền, tỷ lệ tiết kiệm và cảnh báo thẻ tín dụng BIDV
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleGenerateDigest}
                    disabled={isGeneratingDigest}
                    className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-xs font-bold shadow-xs transition-all cursor-pointer"
                  >
                    {isGeneratingDigest ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Đang phân tích...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>{digest ? "Phân tích lại" : "Phân tích AI kỳ này"}</span>
                      </>
                    )}
                  </button>
                </div>

                {digestError && (
                  <div
                    role="alert"
                    className="bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 rounded-xl px-4 py-3 text-xs font-semibold text-rose-700 dark:text-rose-300 flex items-center justify-between gap-2"
                  >
                    <span>{digestError}</span>
                    <button
                      type="button"
                      onClick={handleGenerateDigest}
                      className="text-xs font-extrabold underline shrink-0 cursor-pointer"
                    >
                      Thử lại
                    </button>
                  </div>
                )}

                {digest ? (
                  <div className="bg-[var(--surface-muted)] border border-[var(--border-hairline)] rounded-xl p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs sm:text-sm font-bold text-[#1E3A8A] dark:text-blue-300">
                        {digest.headline}
                      </p>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-300 shrink-0">
                        {digest.source === "gemini" ? "Gemini AI" : "Mẫu phân tích"}
                      </span>
                    </div>
                    <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
                      {(Array.isArray(digest.highlights) ? digest.highlights : []).map((h, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <span className="text-blue-600 dark:text-blue-400 font-bold">•</span>
                          <span>{h}</span>
                        </li>
                      ))}
                    </ul>
                    <div className="pt-2 border-t border-[var(--border-subtle)] text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                      Gợi ý hành động: {digest.actionTip}
                    </div>
                  </div>
                ) : !digestError ? (
                  <div className="bg-[var(--surface-muted)] border border-dashed border-[var(--border-subtle)] rounded-xl px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
                    Nhấn <strong>&ldquo;Phân tích AI kỳ này&rdquo;</strong> để nhận bản tóm tắt tài chính từ Gemini AI cho {monthLabel}.
                  </div>
                ) : null}
              </div>
            </section>

            {/* Phân tích chi tiêu AI & 3 mẹo tiết kiệm hàng tháng */}
            <section aria-label="Phân tích chi tiêu và mẹo tiết kiệm AI">
              <FinancialInsightsCard />
            </section>

            {/* Dự báo xu hướng chi tiêu 3 tháng tiếp theo */}
            <section aria-label="Dự báo xu hướng chi tiêu 3 tháng tới">
              <SpendingForecastCard />
            </section>

            {/* Dòng Tiền Gia Đình & Heatmap */}
            <section aria-label="Dòng tiền gia đình">
              <FamilyCashflowWidget />
            </section>

            {/* Bộ Biểu Đồ Trực Quan Tương Tác */}
            <AdvancedAnalyticsSuite />

            {/* Hàng Biểu Đồ Xu Hướng & Cơ Cấu */}
            <section
              aria-label="Biểu đồ phân tích"
              className="grid grid-cols-1 lg:grid-cols-3 gap-6"
            >
              <div className="lg:col-span-1">
                <MonthlyTrendChart />
              </div>
              <div className="lg:col-span-1">
                <ExpensePieChart />
              </div>
              <div className="lg:col-span-1">
                <IncomePieChart />
              </div>
            </section>

            {/* So sánh Thu nhập vs Chi tiêu 6 tháng */}
            <section aria-label="Xu hướng thu chi 6 tháng">
              <SixMonthIncomeExpenseLineChart />
            </section>

            {/* Xu hướng tích lũy */}
            <section aria-label="Xu hướng lũy kế">
              <TrendLineCharts />
            </section>
          </motion.div>
        )}

        {overviewTab === "ASSETS" && (
          <motion.div
            key="ASSETS"
            role="tabpanel"
            aria-label="Tab Tài sản"
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="space-y-6"
          >
            {/* Tài sản, Nợ & Mục tiêu */}
            <section aria-label="Tài sản nợ và mục tiêu">
              <AssetDebtGoalsWidgets />
            </section>

            {/* Dòng Tiền & Đối Soát Quỹ Chung */}
            <section aria-label="Đối soát gia đình">
              <FamilyCashflowWidget />
            </section>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

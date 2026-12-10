"use client";

import React from "react";
import {
  Wallet,
  ArrowDownLeft,
  ArrowUpRight,
  PiggyBank,
  Sparkles,
} from "lucide-react";
import { useFinance } from "@/context/FinanceContext";
import { formatVNDMasked, getMonthDisplayLabel } from "@/lib/formatters";
import { KpiHeroCard, KpiStatCard } from "@/components/shell/KpiCards";

interface SummaryCardsProps {
  hideNetWorthHero?: boolean;
}

export function SummaryCards({ hideNetWorthHero = false }: SummaryCardsProps) {
  const { summary, selectedMonth, activePerspective, settings, isPrivacyMode } = useFinance();
  const periodLabel =
    selectedMonth === "ALL" ? "Toàn thời gian" : getMonthDisplayLabel(selectedMonth);

  const perspectiveLabel =
    activePerspective === "ALL"
      ? "My Home"
      : activePerspective === "HUSBAND"
      ? settings.husbandName
      : settings.wifeName;

  return (
    <div
      className={
        hideNetWorthHero
          ? "grid grid-cols-1 sm:grid-cols-3 gap-4"
          : "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
      }
    >
      {/* 1. THẺ HERO TÀI SẢN RÒNG (ẩn khi đã có UnifiedNetWorthBanner phía trên) */}
      {!hideNetWorthHero && (
        <KpiHeroCard
          appId="FINANCE"
          label={`Tài sản ròng (${perspectiveLabel})`}
          icon={Wallet}
          badge={
            <span className="w-7 h-7 rounded-lg bg-white/15 border border-white/20 text-white inline-flex items-center justify-center">
              <Sparkles className="w-3.5 h-3.5" />
            </span>
          }
          value={formatVNDMasked(summary.netWorth, isPrivacyMode)}
          subtitle={`Ví: ${formatVNDMasked(summary.currentBalance, isPrivacyMode)} · Nợ thẻ: ${formatVNDMasked(summary.totalCreditDebt, isPrivacyMode)}`}
        />
      )}

      {/* 2. THẺ THU NHẬP */}
      <KpiStatCard
        label={`Thu nhập (${perspectiveLabel})`}
        icon={ArrowDownLeft}
        iconToneClass="bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
        metaRight={periodLabel}
        value={formatVNDMasked(summary.monthlyIncome, isPrivacyMode)}
        subtitle={
          activePerspective === "ALL"
            ? `Chồng: ${formatVNDMasked(summary.husbandIncome, isPrivacyMode)} · Vợ: ${formatVNDMasked(summary.wifeIncome, isPrivacyMode)}`
            : "Thu nhập ghi nhận theo kỳ"
        }
      />

      {/* 3. THẺ CHI TIÊU */}
      <KpiStatCard
        label={`Chi tiêu (${perspectiveLabel})`}
        icon={ArrowUpRight}
        iconToneClass="bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400"
        metaRight={periodLabel}
        value={formatVNDMasked(summary.monthlyExpense, isPrivacyMode)}
        subtitle={
          activePerspective === "ALL"
            ? `Sinh hoạt chung: ${formatVNDMasked(summary.familySharedExpense, isPrivacyMode)}`
            : `Tổng chi trong ${periodLabel}`
        }
      />

      {/* 4. THẺ TIẾT KIỆM */}
      <KpiStatCard
        label="Tiết kiệm tích lũy"
        icon={PiggyBank}
        iconToneClass="bg-amber-50 dark:bg-amber-500/15 text-amber-600 dark:text-amber-400"
        metaRight={`${summary.savingsRate}% tích lũy`}
        value={formatVNDMasked(summary.savingsAmount, isPrivacyMode)}
        footer={
          <div className="w-full bg-slate-100 dark:bg-slate-800 h-1.5 rounded-full overflow-hidden">
            <div
              className="bg-amber-500 h-full rounded-full transition-all"
              style={{ width: `${Math.min(Math.max(summary.savingsRate, 0), 100)}%` }}
            />
          </div>
        }
      />
    </div>
  );
}

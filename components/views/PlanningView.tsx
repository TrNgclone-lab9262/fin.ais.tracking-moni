"use client";

import React, { useMemo, useState } from "react";
import { Repeat, Target, Tags } from "lucide-react";
import { useFinance } from "@/context/FinanceContext";
import { getCurrentMonthKey } from "@/lib/formatters";
import { SavingsChallengesSection } from "@/components/planning/SavingsChallengesSection";
import { CategoryManagerSection } from "@/components/categories/CategoryManagerSection";
import { PlanningBudgetSection } from "@/components/planning/PlanningBudgetSection";
import { PlanningGoalsSection } from "@/components/planning/PlanningGoalsSection";
import { PlanningRecurringSection } from "@/components/planning/PlanningRecurringSection";

export function PlanningView() {
  const {
    budgetSummary,
    goals,
    savingsChallenges,
    categories,
    recurringRules,
    selectedMonth,
    recurringHistorySuggestions,
  } = useFinance();

  const [activeSubTab, setActiveSubTab] = useState<
    "BUDGET" | "GOALS" | "CHALLENGES" | "RECURRING" | "CATEGORIES"
  >("BUDGET");

  const activeMonthKey = selectedMonth === "ALL" ? getCurrentMonthKey() : selectedMonth;
  const activeMonthChallengeCount = useMemo(
    () => savingsChallenges.filter((c) => c.month === activeMonthKey).length,
    [savingsChallenges, activeMonthKey]
  );

  const activeCategoryCount = useMemo(
    () => categories.filter((c) => !c.isHidden).length,
    [categories]
  );

  return (
    <div className="space-y-6">
      {/* Tab Switcher */}
      <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-lg border border-[#E9EEF5] dark:border-slate-700 w-fit">
        <button
          onClick={() => setActiveSubTab("BUDGET")}
          className={`px-3.5 py-1.5 text-xs sm:text-sm font-bold rounded-md transition-all cursor-pointer ${
            activeSubTab === "BUDGET"
              ? "bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-400 shadow-xs"
              : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
          }`}
        >
          Ngân sách tháng ({budgetSummary.items.length})
        </button>
        <button
          onClick={() => setActiveSubTab("GOALS")}
          className={`px-3.5 py-1.5 text-xs sm:text-sm font-bold rounded-md transition-all whitespace-nowrap cursor-pointer ${
            activeSubTab === "GOALS"
              ? "bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-400 shadow-xs"
              : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
          }`}
        >
          Mục tiêu tiết kiệm ({goals.length})
        </button>
        <button
          onClick={() => setActiveSubTab("CHALLENGES")}
          data-testid="planning-tab-challenges"
          className={`px-3.5 py-1.5 text-xs sm:text-sm font-bold rounded-md transition-all whitespace-nowrap cursor-pointer flex items-center gap-1.5 ${
            activeSubTab === "CHALLENGES"
              ? "bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-400 shadow-xs"
              : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
          }`}
        >
          <Target className="w-3.5 h-3.5" />
          <span>Thử thách tiết kiệm ({activeMonthChallengeCount})</span>
        </button>
        <button
          onClick={() => setActiveSubTab("RECURRING")}
          data-testid="planning-tab-recurring"
          className={`px-3.5 py-1.5 text-xs sm:text-sm font-bold rounded-md transition-all whitespace-nowrap cursor-pointer flex items-center gap-1.5 ${
            activeSubTab === "RECURRING"
              ? "bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-400 shadow-xs"
              : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
          }`}
        >
          <Repeat className="w-3.5 h-3.5" />
          <span>
            Thu/Chi Định Kỳ ({recurringRules.length})
            {recurringHistorySuggestions.length > 0
              ? ` · ${recurringHistorySuggestions.length} gợi ý`
              : ""}
          </span>
        </button>
        <button
          type="button"
          data-testid="planning-tab-categories"
          onClick={() => setActiveSubTab("CATEGORIES")}
          className={`px-3.5 py-1.5 text-xs sm:text-sm font-bold rounded-md transition-all whitespace-nowrap cursor-pointer flex items-center gap-1.5 ${
            activeSubTab === "CATEGORIES"
              ? "bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-400 shadow-xs"
              : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
          }`}
        >
          <Tags className="w-3.5 h-3.5" />
          <span>Danh mục ({activeCategoryCount})</span>
        </button>
      </div>

      {activeSubTab === "BUDGET" ? (
        <PlanningBudgetSection activeMonthKey={activeMonthKey} />
      ) : activeSubTab === "GOALS" ? (
        <PlanningGoalsSection />
      ) : activeSubTab === "CHALLENGES" ? (
        <SavingsChallengesSection />
      ) : activeSubTab === "CATEGORIES" ? (
        <CategoryManagerSection />
      ) : (
        <PlanningRecurringSection activeMonthKey={activeMonthKey} />
      )}
    </div>
  );
}

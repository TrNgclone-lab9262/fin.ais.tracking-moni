"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Sliders,
  Plus,
  X,
  Trash2,
  Edit2,
  Copy,
  AlertTriangle,
} from "lucide-react";
import { useFinance } from "@/context/FinanceContext";
import { formatVNDMasked, getMonthDisplayLabel } from "@/lib/formatters";
import { matchesPerspectiveMember, shiftMonthKey } from "@/lib/financeEngine";
import { getBudgetWarningStatus } from "@/lib/browserNotifications";
import { MotionDialog } from "@/components/common/MotionPrimitives";

interface PlanningBudgetSectionProps {
  activeMonthKey: string;
}

export function PlanningBudgetSection({ activeMonthKey }: PlanningBudgetSectionProps) {
  const {
    budgetSummary,
    categories,
    isPrivacyMode,
    setCategoryBudget,
    deleteBudget,
    copyBudgetsFromMonth,
    transactions,
    activePerspective,
  } = useFinance();

  const [isBudgetModalOpen, setIsBudgetModalOpen] = useState(false);
  const [budgetDrafts, setBudgetDrafts] = useState<Record<string, string>>({});
  const [copyFeedback, setCopyFeedback] = useState<string | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  const [editingCategoryBudget, setEditingCategoryBudget] = useState<{
    categoryId: string;
    categoryName: string;
    categoryColor: string;
    limitAmount: number;
    spentAmount: number;
    hasExistingBudget: boolean;
  } | null>(null);
  const [categoryBudgetInput, setCategoryBudgetInput] = useState("");

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  const showCopyFeedback = (msg: string, ms = 3500) => {
    if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    setCopyFeedback(msg);
    copyTimerRef.current = window.setTimeout(() => {
      setCopyFeedback(null);
      copyTimerRef.current = null;
    }, ms);
  };

  const prevMonthKey = shiftMonthKey(activeMonthKey, -1);

  const expenseCategories = useMemo(
    () => categories.filter((c) => c.type === "EXPENSE" && !c.isHidden),
    [categories]
  );

  const batchBudgetExpenseCategories = useMemo(() => {
    const budgetedIds = new Set(budgetSummary.items.map((item) => item.categoryId));
    return categories.filter(
      (c) => c.type === "EXPENSE" && (!c.isHidden || budgetedIds.has(c.id))
    );
  }, [categories, budgetSummary.items]);

  const categorySpentThisMonth = useMemo(() => {
    const map = new Map<string, number>();
    for (const tx of transactions) {
      if (tx.type !== "EXPENSE" || !tx.date.startsWith(activeMonthKey)) continue;
      if (!matchesPerspectiveMember(tx.memberId, activePerspective)) continue;
      map.set(tx.categoryId, (map.get(tx.categoryId) || 0) + tx.amount);
    }
    return map;
  }, [transactions, activeMonthKey, activePerspective]);

  const unbudgetedExpenseCategories = useMemo(() => {
    const budgetedIds = new Set(budgetSummary.items.map((item) => item.categoryId));
    return expenseCategories.filter((cat) => !budgetedIds.has(cat.id));
  }, [expenseCategories, budgetSummary.items]);

  const budgetTierCounts = useMemo(() => {
    let danger = 0;
    let warning = 0;
    let safe = 0;
    for (const item of budgetSummary.items) {
      const status = getBudgetWarningStatus(item);
      if (status.level === "DANGER") danger += 1;
      else if (status.level === "WARNING") warning += 1;
      else safe += 1;
    }
    return { danger, warning, safe };
  }, [budgetSummary.items]);

  const handleCopyPrevMonth = () => {
    const count = copyBudgetsFromMonth(prevMonthKey, activeMonthKey);
    if (count > 0) {
      showCopyFeedback(`Đã sao chép ${count} hạng mục ngân sách từ ${getMonthDisplayLabel(prevMonthKey)}.`);
    } else {
      showCopyFeedback(`Không có hạng mục mới nào cần sao chép từ ${getMonthDisplayLabel(prevMonthKey)}.`);
    }
  };

  const openBatchBudgetModal = () => {
    const initialDrafts: Record<string, string> = {};
    for (const cat of batchBudgetExpenseCategories) {
      const existing = budgetSummary.items.find((b) => b.categoryId === cat.id);
      initialDrafts[cat.id] =
        existing && existing.limitAmount > 0
          ? new Intl.NumberFormat("vi-VN").format(existing.limitAmount)
          : "";
    }
    setBudgetDrafts(initialDrafts);
    setIsBudgetModalOpen(true);
  };

  const handleSaveBatchBudgets = (e: React.FormEvent) => {
    e.preventDefault();
    let updatedCount = 0;
    let removedCount = 0;

    for (const cat of batchBudgetExpenseCategories) {
      const raw = budgetDrafts[cat.id] || "";
      const val = parseInt(raw.replace(/[^0-9]/g, ""), 10) || 0;
      const existing = budgetSummary.items.find((b) => b.categoryId === cat.id);

      if (val > 0) {
        if (!existing || existing.limitAmount !== val) {
          setCategoryBudget(cat.id, val, activeMonthKey);
          updatedCount += 1;
        }
      } else if (existing) {
        deleteBudget(cat.id, activeMonthKey);
        removedCount += 1;
      }
    }

    setIsBudgetModalOpen(false);
    if (updatedCount > 0 || removedCount > 0) {
      showCopyFeedback(
        `Đã lưu hạn mức ngân sách cho ${getMonthDisplayLabel(activeMonthKey)} (${updatedCount} cập nhật${
          removedCount > 0 ? `, ${removedCount} đã gỡ` : ""
        }).`
      );
    }
  };

  const handleOpenQuickBudgetEdit = (item: {
    categoryId: string;
    categoryName: string;
    categoryColor: string;
    limitAmount: number;
    spentAmount?: number;
    hasExistingBudget?: boolean;
  }) => {
    const spent = item.spentAmount ?? (categorySpentThisMonth.get(item.categoryId) || 0);
    const hasExisting = item.hasExistingBudget ?? item.limitAmount > 0;
    setEditingCategoryBudget({
      categoryId: item.categoryId,
      categoryName: item.categoryName,
      categoryColor: item.categoryColor,
      limitAmount: item.limitAmount,
      spentAmount: spent,
      hasExistingBudget: hasExisting,
    });
    setCategoryBudgetInput(
      item.limitAmount > 0 ? new Intl.NumberFormat("vi-VN").format(item.limitAmount) : ""
    );
  };

  const handleSaveCategoryBudget = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCategoryBudget) return;
    const val = parseFloat(categoryBudgetInput.replace(/[^0-9]/g, "")) || 0;
    if (val <= 0) {
      if (editingCategoryBudget.hasExistingBudget) {
        deleteBudget(editingCategoryBudget.categoryId, activeMonthKey);
      }
    } else {
      setCategoryBudget(editingCategoryBudget.categoryId, val, activeMonthKey);
    }
    setEditingCategoryBudget(null);
    setCategoryBudgetInput("");
  };

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-slate-900 rounded-xl p-6 border border-[#DCE4EE] dark:border-slate-800 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#E9EEF5] dark:border-slate-800">
          <div>
            <h3 className="text-base font-bold text-[#172B4D] dark:text-slate-100">
              Theo dõi ngân sách · {getMonthDisplayLabel(activeMonthKey)}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mt-0.5">
              Theo dõi chi tiêu so với ngân sách từng danh mục chi
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleCopyPrevMonth}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 dark:bg-blue-500/15 hover:bg-blue-100 dark:hover:bg-blue-500/25 text-blue-700 dark:text-blue-300 font-semibold text-xs rounded-md transition-colors cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>Sao chép từ tháng trước</span>
            </button>
            <button
              type="button"
              onClick={openBatchBudgetModal}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold text-xs rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sliders className="w-4 h-4 text-slate-500 dark:text-slate-400" />
              <span>Đặt ngân sách</span>
            </button>
          </div>
        </div>

        {copyFeedback && (
          <div className="mt-4 px-3 py-2 rounded-lg bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-semibold">
            {copyFeedback}
          </div>
        )}

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 pt-6">
          <div>
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
              Tổng ngân sách tháng
            </span>
            <span className="text-xl sm:text-2xl font-black text-[#172B4D] dark:text-slate-100 mt-1 block tabular-nums">
              {formatVNDMasked(budgetSummary.totalBudget, isPrivacyMode)}
            </span>
          </div>
          <div>
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
              Đã chi
            </span>
            <span className="text-xl sm:text-2xl font-black text-rose-600 dark:text-rose-400 mt-1 block tabular-nums">
              {formatVNDMasked(budgetSummary.totalSpent, isPrivacyMode)}
            </span>
          </div>
          <div>
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
              Còn lại
            </span>
            <span className="text-xl sm:text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1 block tabular-nums">
              {formatVNDMasked(budgetSummary.remaining, isPrivacyMode)}
            </span>
          </div>
          <div className="bg-blue-50/70 dark:bg-blue-500/10 p-3 sm:p-4 rounded-lg border border-blue-100 dark:border-blue-500/30">
            <span className="text-[11px] font-bold text-blue-700 dark:text-blue-300 uppercase tracking-wider block">
              Mỗi ngày còn được tiêu ({budgetSummary.daysRemaining} ngày)
            </span>
            <span className="text-lg sm:text-xl font-black text-blue-700 dark:text-blue-300 mt-1 block tabular-nums">
              {formatVNDMasked(budgetSummary.dailyAllowance, isPrivacyMode)}
            </span>
          </div>
        </div>

        {budgetSummary.items.length > 0 && (
          <div className="mt-5 pt-4 border-t border-[#E9EEF5] dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-semibold tabular-nums">
              <span className="text-rose-600 dark:text-rose-400">
                {budgetTierCounts.danger} vượt / chạm trần (≥ 100%)
              </span>
              <span className="text-slate-300 dark:text-slate-600">·</span>
              <span className="text-amber-700 dark:text-amber-300">
                {budgetTierCounts.warning} gần chạm ngưỡng (80%–99%)
              </span>
              <span className="text-slate-300 dark:text-slate-600">·</span>
              <span className="text-emerald-700 dark:text-emerald-300">
                {budgetTierCounts.safe} trong hạn mức (&lt; 80%)
              </span>
            </div>
            <span className="text-[11px] text-slate-400 dark:text-slate-500 font-medium">
              Mốc vạch 80% cảnh báo vàng · 100% cảnh báo đỏ
            </span>
          </div>
        )}
      </div>

      {budgetSummary.items.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-xl p-8 border border-dashed border-[#DCE4EE] dark:border-slate-700 text-center space-y-3">
          <p className="text-sm font-bold text-[#172B4D] dark:text-slate-100">
            Chưa có hạn mức danh mục nào cho {getMonthDisplayLabel(activeMonthKey)}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Đặt hạn mức cho từng danh mục như Ăn uống, Giải trí để theo dõi thanh tiến độ và nhận cảnh báo sớm khi chạm ngưỡng 80%.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={openBatchBudgetModal}
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer"
            >
              Đặt ngân sách hàng loạt
            </button>
            <button
              type="button"
              onClick={handleCopyPrevMonth}
              className="px-4 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold cursor-pointer"
            >
              Sao chép từ tháng trước
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {budgetSummary.items.map((item) => {
            const status = getBudgetWarningStatus(item);
            const isDanger = status.level === "DANGER";
            const isWarning = status.level === "WARNING";
            const overAmount = Math.max(0, item.spentAmount - item.limitAmount);

            return (
              <div
                key={item.categoryId}
                data-testid={`budget-card-${item.categoryId}`}
                className={`bg-white dark:bg-slate-900 rounded-xl p-5 border shadow-xs flex flex-col justify-between space-y-3 transition-colors ${
                  isDanger
                    ? "border-rose-300 dark:border-rose-500/40"
                    : isWarning
                    ? "border-amber-300 dark:border-amber-500/40"
                    : "border-[#DCE4EE] dark:border-slate-800"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-3 h-3 rounded-full shrink-0"
                      style={{ backgroundColor: item.categoryColor }}
                    />
                    <h4 className="font-bold text-[#172B4D] dark:text-slate-100 text-sm truncate">
                      {item.categoryName}
                    </h4>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        handleOpenQuickBudgetEdit({
                          ...item,
                          hasExistingBudget: true,
                        })
                      }
                      title="Điều chỉnh hạn mức danh mục"
                      className="p-1.5 text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-500/15 rounded-md transition-colors cursor-pointer"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteBudget(item.categoryId, activeMonthKey)}
                      title="Xóa hạn mức danh mục này"
                      className="p-1.5 text-slate-300 dark:text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 rounded-md transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="flex items-baseline justify-between gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
                  <span>
                    {formatVNDMasked(item.spentAmount, isPrivacyMode)} /{" "}
                    {formatVNDMasked(item.limitAmount, isPrivacyMode)}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      handleOpenQuickBudgetEdit({
                        ...item,
                        hasExistingBudget: true,
                      })
                    }
                    className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Sửa hạn mức
                  </button>
                </div>

                <div className="relative w-full h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      isDanger
                        ? "bg-rose-600"
                        : isWarning
                        ? "bg-amber-500"
                        : "bg-emerald-500"
                    }`}
                    style={{ width: `${Math.min(100, status.percentage)}%` }}
                  />
                  <span
                    aria-hidden="true"
                    title="Ngưỡng cảnh báo 80%"
                    className="absolute top-0 bottom-0 left-[80%] w-0.5 bg-slate-400/70 dark:bg-slate-500/80"
                  />
                </div>

                <div className="flex justify-between items-center gap-2 text-xs font-semibold">
                  <span
                    className={`inline-flex items-center gap-1 min-w-0 truncate ${
                      isDanger
                        ? "text-rose-600 dark:text-rose-400"
                        : isWarning
                        ? "text-amber-700 dark:text-amber-300"
                        : "text-emerald-700 dark:text-emerald-300"
                    }`}
                  >
                    {(isDanger || isWarning) && (
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span className="truncate tabular-nums">
                      {isDanger
                        ? overAmount > 0
                          ? `${status.label} (+${formatVNDMasked(overAmount, isPrivacyMode)})`
                          : status.label
                        : isWarning
                        ? `${status.label} · Còn ${formatVNDMasked(item.remainingAmount, isPrivacyMode)}`
                        : `Còn ${formatVNDMasked(item.remainingAmount, isPrivacyMode)}`}
                    </span>
                  </span>
                  <span
                    className={`font-bold tabular-nums shrink-0 ${
                      isDanger
                        ? "text-rose-600 dark:text-rose-400"
                        : isWarning
                        ? "text-amber-700 dark:text-amber-300"
                        : "text-emerald-700 dark:text-emerald-300"
                    }`}
                  >
                    {status.percentage}%
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {unbudgetedExpenseCategories.length > 0 && (
        <div className="bg-white dark:bg-slate-900 rounded-xl p-5 border border-[#DCE4EE] dark:border-slate-800 shadow-xs space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-bold text-[#172B4D] dark:text-slate-100">
                Đặt nhanh hạn mức cho danh mục khác
              </h4>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Chọn một danh mục chi tiêu chưa có ngân sách trong {getMonthDisplayLabel(activeMonthKey)} để đặt ngưỡng cảnh báo
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {unbudgetedExpenseCategories.map((cat) => {
              const spent = categorySpentThisMonth.get(cat.id) || 0;
              return (
                <button
                  key={cat.id}
                  type="button"
                  data-testid={`quick-add-budget-${cat.id}`}
                  onClick={() =>
                    handleOpenQuickBudgetEdit({
                      categoryId: cat.id,
                      categoryName: cat.name,
                      categoryColor: cat.color,
                      limitAmount: 0,
                      spentAmount: spent,
                      hasExistingBudget: false,
                    })
                  }
                  className="flex items-center justify-between gap-2 p-3 rounded-lg bg-slate-50 dark:bg-slate-800/70 hover:bg-blue-50 dark:hover:bg-blue-950/40 border border-[#E9EEF5] dark:border-slate-700 hover:border-blue-300 dark:hover:border-blue-700 transition-colors text-left cursor-pointer"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: cat.color }}
                    />
                    <div className="min-w-0">
                      <span className="text-xs font-bold text-slate-800 dark:text-slate-100 block truncate">
                        {cat.name}
                      </span>
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 tabular-nums block">
                        Đã chi: {formatVNDMasked(spent, isPrivacyMode)}
                      </span>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-600 dark:text-blue-400 whitespace-nowrap shrink-0">
                    <Plus className="w-3.5 h-3.5" />
                    <span>Đặt mức</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Modal Cài đặt Ngân sách hàng loạt */}
      <MotionDialog
        isOpen={isBudgetModalOpen}
        onClose={() => setIsBudgetModalOpen(false)}
        zIndexClass="z-[55]"
        backdropClassName="bg-black/60 backdrop-blur-xs"
        panelClassName="w-full max-w-xl bg-white dark:bg-slate-900 rounded-xl shadow-2xl p-6 border border-[#DCE4EE] dark:border-slate-800 max-h-[85dvh] flex flex-col"
        ariaLabel="Cài đặt hạn mức ngân sách"
      >
        <div className="flex items-center justify-between pb-3 border-b border-[#E9EEF5] dark:border-slate-800">
          <div>
            <h3 className="text-base font-bold text-[#172B4D] dark:text-slate-100">
              Cài đặt hạn mức ngân sách ({getMonthDisplayLabel(activeMonthKey)})
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Nhập hạn mức từng danh mục (để trống hoặc 0 để gỡ hạn mức) · Ngưỡng cảnh báo 80% &amp; 100%
            </p>
          </div>
          <button
            type="button"
            onClick={() => setIsBudgetModalOpen(false)}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSaveBatchBudgets} className="flex flex-col flex-1 min-h-0">
          <div className="flex-1 overflow-y-auto py-4 space-y-2.5 pr-1">
            {batchBudgetExpenseCategories.map((cat) => {
              const spent = categorySpentThisMonth.get(cat.id) || 0;
              const draftVal = budgetDrafts[cat.id] || "";
              const parsedLimit = parseInt(draftVal.replace(/[^0-9]/g, ""), 10) || 0;
              const previewPct = parsedLimit > 0 ? Math.round((spent / parsedLimit) * 100) : 0;

              return (
                <div
                  key={cat.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-3 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-[#E9EEF5] dark:border-slate-700"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-3 h-3 rounded-full shrink-0"
                        style={{ backgroundColor: cat.color }}
                      />
                      <span className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                        {cat.name}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 mt-1 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                      <span>Đã chi: {formatVNDMasked(spent, isPrivacyMode)}</span>
                      {parsedLimit > 0 && (
                        <>
                          <span>·</span>
                          <span
                            className={`font-bold ${
                              previewPct >= 100
                                ? "text-rose-600 dark:text-rose-400"
                                : previewPct >= 80
                                ? "text-amber-700 dark:text-amber-300"
                                : "text-emerald-700 dark:text-emerald-300"
                            }`}
                          >
                            Dự kiến {previewPct}%
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <input
                      type="text"
                      inputMode="numeric"
                      aria-label={`Hạn mức ${cat.name}`}
                      value={draftVal}
                      placeholder="Chưa đặt"
                      onChange={(e) => {
                        const raw = e.target.value.replace(/[^0-9]/g, "");
                        setBudgetDrafts((prev) => ({
                          ...prev,
                          [cat.id]: raw
                            ? new Intl.NumberFormat("vi-VN").format(parseInt(raw, 10))
                            : "",
                        }));
                      }}
                      className="w-36 text-right bg-white dark:bg-slate-900 border border-[#DCE4EE] dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-black text-slate-800 dark:text-slate-100 outline-none focus:border-blue-500 tabular-nums"
                    />
                    {draftVal && (
                      <button
                        type="button"
                        title="Gỡ hạn mức"
                        onClick={() =>
                          setBudgetDrafts((prev) => ({ ...prev, [cat.id]: "" }))
                        }
                        className="p-1.5 rounded-md text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="pt-3 border-t border-[#E9EEF5] dark:border-slate-800 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setIsBudgetModalOpen(false)}
              className="px-4 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 font-semibold text-xs rounded-md cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              data-testid="save-batch-budgets-btn"
              className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-md shadow-xs whitespace-nowrap cursor-pointer"
            >
              Lưu tất cả hạn mức
            </button>
          </div>
        </form>
      </MotionDialog>

      {/* Modal Sửa nhanh / Đặt mới Hạn mức Danh mục */}
      {(() => {
        const previewVal = parseInt(categoryBudgetInput.replace(/[^0-9]/g, ""), 10) || 0;
        const previewPct =
          editingCategoryBudget && previewVal > 0
            ? Math.round((editingCategoryBudget.spentAmount / previewVal) * 100)
            : 0;

        return (
          <MotionDialog
            isOpen={editingCategoryBudget !== null}
            onClose={() => setEditingCategoryBudget(null)}
            zIndexClass="z-[55]"
            backdropClassName="bg-black/60 backdrop-blur-xs"
            panelClassName="w-full max-w-sm bg-white dark:bg-slate-900 rounded-xl shadow-2xl p-6 border border-[#DCE4EE] dark:border-slate-800"
            ariaLabel={editingCategoryBudget ? `Hạn mức ${editingCategoryBudget.categoryName}` : "Hạn mức danh mục"}
          >
            {editingCategoryBudget && (
              <>
                <div className="flex items-center justify-between pb-3 border-b border-[#E9EEF5] dark:border-slate-800">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-3.5 h-3.5 rounded-full shrink-0"
                      style={{ backgroundColor: editingCategoryBudget.categoryColor }}
                    />
                    <h3 className="text-sm font-bold text-[#172B4D] dark:text-slate-100 truncate">
                      Hạn mức: {editingCategoryBudget.categoryName}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditingCategoryBudget(null)}
                    className="text-slate-400 p-1 hover:text-slate-600 dark:hover:text-slate-200 rounded-md transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <form onSubmit={handleSaveCategoryBudget} className="space-y-4 pt-4">
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    <span>Đã chi {getMonthDisplayLabel(activeMonthKey)}:</span>
                    <strong className="text-slate-800 dark:text-slate-100">
                      {formatVNDMasked(editingCategoryBudget.spentAmount, isPrivacyMode)}
                    </strong>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">
                      Hạn mức chi tháng này (VND)
                    </label>
                    <input
                      type="text"
                      autoFocus
                      inputMode="numeric"
                      value={categoryBudgetInput}
                      onChange={(e) => {
                        const raw = e.target.value.replace(/[^0-9]/g, "");
                        setCategoryBudgetInput(
                          raw ? new Intl.NumberFormat("vi-VN").format(parseInt(raw, 10)) : ""
                        );
                      }}
                      placeholder="Ví dụ: 3.000.000"
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-[#DCE4EE] dark:border-slate-700 rounded-lg px-3 py-2 text-base font-black text-slate-800 dark:text-slate-100 outline-none focus:border-blue-500 text-right tabular-nums"
                    />
                    {previewVal > 0 && (
                      <p
                        className={`text-[11px] font-semibold mt-1.5 text-right tabular-nums ${
                          previewPct >= 100
                            ? "text-rose-600 dark:text-rose-400"
                            : previewPct >= 80
                            ? "text-amber-700 dark:text-amber-300"
                            : "text-emerald-700 dark:text-emerald-300"
                        }`}
                      >
                        {previewPct >= 100
                          ? `Đang ở mức ${previewPct}% (Vượt hạn mức)`
                          : previewPct >= 80
                          ? `Đang ở mức ${previewPct}% (Gần chạm ngưỡng cảnh báo)`
                          : `Đang ở mức ${previewPct}% (Trong hạn mức an toàn)`}
                      </p>
                    )}
                  </div>

                  <div className="grid grid-cols-3 gap-1.5 pt-1">
                    {[1000000, 2000000, 3000000, 5000000, 7000000, 10000000].map((val) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setCategoryBudgetInput(new Intl.NumberFormat("vi-VN").format(val))}
                        className="py-1.5 px-2 text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-blue-500/20 hover:text-blue-700 dark:hover:text-blue-300 text-slate-600 dark:text-slate-300 rounded-md transition-colors cursor-pointer tabular-nums"
                      >
                        {val / 1000000}tr
                      </button>
                    ))}
                  </div>

                  <div className="flex gap-2 pt-2">
                    {editingCategoryBudget.hasExistingBudget && (
                      <button
                        type="button"
                        onClick={() => {
                          deleteBudget(editingCategoryBudget.categoryId, activeMonthKey);
                          setEditingCategoryBudget(null);
                          setCategoryBudgetInput("");
                        }}
                        className="px-3 py-2 text-xs font-bold bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-500/25 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                      >
                        Xóa
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setEditingCategoryBudget(null)}
                      className="flex-1 py-2 text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-md transition-colors cursor-pointer"
                    >
                      Hủy
                    </button>
                    <button
                      type="submit"
                      className="flex-1 py-2 text-xs font-bold bg-blue-600 text-white hover:bg-blue-700 rounded-md shadow-xs transition-colors cursor-pointer"
                    >
                      Lưu hạn mức
                    </button>
                  </div>
                </form>
              </>
            )}
          </MotionDialog>
        );
      })()}
    </div>
  );
}

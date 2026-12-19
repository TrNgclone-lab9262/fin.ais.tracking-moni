import type { Category, CategoryBudget, Transaction } from "@/types/finance";
import { getDaysInMonth, shiftMonthKey } from "@/lib/financeEngine";

export type SpendVelocityStatus = "ON_TRACK" | "WATCH" | "FAST_BURN";

export interface SpendVelocityHotCategory {
  categoryId: string;
  categoryName: string;
  spentToDate: number;
  budgetLimit: number;
  spentPct: number;
  projectedEndOfMonth: number;
  projectedOverrun: number;
}

export interface SpendVelocityReport {
  monthKey: string;
  currentDay: number;
  daysInMonth: number;
  timeElapsedPct: number;
  spentToDate: number;
  baselineTarget: number;
  baselineSource: "BUDGET" | "HISTORICAL_AVG";
  spentPctOfBaseline: number;
  paceRatio: number;
  projectedMonthExpense: number;
  overrunRiskAmount: number;
  safeDailyBudgetRemaining: number;
  status: SpendVelocityStatus;
  headline: string;
  tip: string;
  hotCategories: SpendVelocityHotCategory[];
}

export function computeMidMonthSpendVelocity(params: {
  transactions: Transaction[];
  budgets: CategoryBudget[];
  categories: Category[];
  monthKey: string;
  today?: Date;
}): SpendVelocityReport {
  const {
    transactions,
    budgets,
    categories,
    monthKey,
    today = new Date(),
  } = params;

  const daysInMonth = getDaysInMonth(monthKey);
  const currentMonthKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}`;
  const currentDay =
    monthKey === currentMonthKey
      ? Math.max(1, Math.min(daysInMonth, today.getDate()))
      : monthKey < currentMonthKey
        ? daysInMonth
        : 1;

  const timeElapsedPct = Math.max(1, Math.round((currentDay / daysInMonth) * 100));

  const monthExpenses = transactions.filter(
    (tx) => tx.type === "EXPENSE" && tx.date.startsWith(monthKey)
  );
  const spentToDate = monthExpenses.reduce((sum, tx) => sum + tx.amount, 0);

  const monthBudgets = budgets.filter((b) => b.month === monthKey && b.limitAmount > 0);
  const totalBudgetLimit = monthBudgets.reduce((sum, b) => sum + b.limitAmount, 0);

  // Baseline: ưu tiên tổng ngân sách tháng; nếu chưa cài ngân sách thì dùng trung bình 3 tháng trước
  let baselineTarget = totalBudgetLimit;
  let baselineSource: "BUDGET" | "HISTORICAL_AVG" = "BUDGET";

  if (baselineTarget <= 0) {
    baselineSource = "HISTORICAL_AVG";
    const priorTotals: number[] = [];
    for (const offset of [-1, -2, -3]) {
      const prevKey = shiftMonthKey(monthKey, offset);
      const sum = transactions
        .filter((tx) => tx.type === "EXPENSE" && tx.date.startsWith(prevKey))
        .reduce((acc, tx) => acc + tx.amount, 0);
      if (sum > 0) priorTotals.push(sum);
    }
    if (priorTotals.length > 0) {
      baselineTarget = Math.round(
        priorTotals.reduce((a, b) => a + b, 0) / priorTotals.length
      );
    }
  }

  const expectedByToday =
    baselineTarget > 0 ? Math.round((baselineTarget * currentDay) / daysInMonth) : 0;

  // Dự phóng cuối tháng theo nhịp chi ngày hiện tại (giảm nhiễu 2 ngày đầu tháng)
  const effectiveElapsedDays = Math.max(currentDay, 3);
  const projectedMonthExpense =
    spentToDate > 0 ? Math.round((spentToDate / effectiveElapsedDays) * daysInMonth) : 0;

  const spentPctOfBaseline =
    baselineTarget > 0 ? Math.round((spentToDate / baselineTarget) * 100) : 0;
  const paceRatio =
    expectedByToday > 0 ? Math.round((spentToDate / expectedByToday) * 100) / 100 : 1;

  const categoryMap = new Map(categories.map((c) => [c.id, c]));
  const spentByCategory = new Map<string, number>();
  for (const tx of monthExpenses) {
    spentByCategory.set(tx.categoryId, (spentByCategory.get(tx.categoryId) || 0) + tx.amount);
  }

  const hotCategories: SpendVelocityHotCategory[] = monthBudgets
    .map((b) => {
      const catSpent = spentByCategory.get(b.categoryId) || 0;
      const pct = Math.round((catSpent / b.limitAmount) * 100);
      const projected = Math.round((catSpent / effectiveElapsedDays) * daysInMonth);
      return {
        categoryId: b.categoryId,
        categoryName: categoryMap.get(b.categoryId)?.name || "Danh mục",
        spentToDate: catSpent,
        budgetLimit: b.limitAmount,
        spentPct: pct,
        projectedEndOfMonth: projected,
        projectedOverrun: Math.max(0, projected - b.limitAmount),
      };
    })
    .filter((item) => {
      const expectedCatPct = timeElapsedPct;
      return item.spentPct >= 100 || (item.spentToDate > 0 && item.spentPct >= expectedCatPct + 15 && item.spentPct >= 45);
    })
    .sort((a, b) => b.spentPct - a.spentPct)
    .slice(0, 3);

  const overrunRiskAmount =
    baselineTarget > 0 ? Math.max(0, projectedMonthExpense - baselineTarget) : 0;

  const daysRemaining = Math.max(1, daysInMonth - currentDay + 1);
  const safeDailyBudgetRemaining =
    baselineTarget > 0
      ? Math.max(0, Math.round((baselineTarget - spentToDate) / daysRemaining))
      : 0;

  let status: SpendVelocityStatus = "ON_TRACK";
  if (baselineTarget > 0 && spentToDate > 0) {
    const pctDelta = spentPctOfBaseline - timeElapsedPct;
    if (spentPctOfBaseline >= 100 || (currentDay >= 3 && (paceRatio >= 1.25 || pctDelta >= 18))) {
      status = "FAST_BURN";
    } else if (currentDay >= 3 && (paceRatio >= 1.1 || pctDelta >= 10 || hotCategories.length > 0)) {
      status = "WATCH";
    }
  } else if (hotCategories.length > 0) {
    status = "WATCH";
  }

  let headline = "Nhịp chi tiêu đang cân đối theo lịch tháng";
  let tip =
    safeDailyBudgetRemaining > 0
      ? `Duy trì mức chi tối đa ${safeDailyBudgetRemaining.toLocaleString("vi-VN")} đ/ngày trong ${daysRemaining} ngày còn lại.`
      : "Tiếp tục ghi chép đều đặn để kiểm soát dòng tiền gia đình.";

  if (status === "FAST_BURN") {
    headline =
      spentPctOfBaseline >= 100
        ? `Chi tiêu đã chạm ${spentPctOfBaseline}% ${baselineSource === "BUDGET" ? "ngân sách" : "mức trung bình"} tháng`
        : `Tốc độ chi đang nhanh hơn ${Math.round((paceRatio - 1) * 100)}% so với ngày ${currentDay}/${daysInMonth}`;
    tip =
      safeDailyBudgetRemaining > 0
        ? `Cần hạ nhịp xuống dưới ${safeDailyBudgetRemaining.toLocaleString("vi-VN")} đ/ngày để tránh vượt mốc cuối tháng.`
        : "Đã vượt trần ngân sách tháng — nên tạm hoãn các khoản chi chưa thiết yếu.";
  } else if (status === "WATCH") {
    headline =
      hotCategories.length > 0 && spentPctOfBaseline < timeElapsedPct + 10
        ? `Danh mục "${hotCategories[0].categoryName}" đang tiêu nhanh (${hotCategories[0].spentPct}%)`
        : `Nhịp chi tiêu đang nhỉnh hơn mốc ngày ${currentDay}/${daysInMonth}`;
    tip =
      safeDailyBudgetRemaining > 0
        ? `Giữ nhịp quanh ${safeDailyBudgetRemaining.toLocaleString("vi-VN")} đ/ngày cho ${daysRemaining} ngày còn lại.`
        : "Theo dõi kỹ các khoản phát sinh linh hoạt trong tuần này.";
  }

  return {
    monthKey,
    currentDay,
    daysInMonth,
    timeElapsedPct,
    spentToDate,
    baselineTarget,
    baselineSource,
    spentPctOfBaseline,
    paceRatio,
    projectedMonthExpense,
    overrunRiskAmount,
    safeDailyBudgetRemaining,
    status,
    headline,
    tip,
    hotCategories,
  };
}

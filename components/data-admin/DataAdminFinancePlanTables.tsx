"use client";

import React from "react";
import { CheckCircle2, ClipboardCopy, Pencil, Trash2 } from "lucide-react";
import {
  createSavedFlashKey,
  HighlightText,
  InlineEditableCell,
  RowActionMenu,
  TableEmptyState,
  TableStickyFooter,
} from "@/components/common/table";
import { formatDateVN, formatVNDMasked } from "@/lib/formatters";
import { copyTextToClipboard } from "@/lib/rowClipboard";
import {
  Account,
  Category,
  CategoryBudget,
  DebtItem,
  InvestmentItem,
  SavingsGoal,
} from "@/types/finance";

type PlanModalOpenPayload =
  | { kind: "budget"; item?: CategoryBudget }
  | { kind: "goal"; item?: SavingsGoal }
  | { kind: "debt"; item?: DebtItem }
  | { kind: "investment"; item?: InvestmentItem };

interface DataAdminFinancePlanTablesProps {
  activeCollection: "budgets" | "goals" | "debts" | "investments";
  search: string;
  isCollectionFiltered: boolean;
  isPrivacyMode: boolean;
  budgetMonthFilter: string;
  densityConfig: {
    textSizeClass: string;
    headerPaddingClass: string;
    cellPaddingClass: string;
  };
  accounts: Account[];
  spentByCatInMonth: Map<string, number>;
  filteredBudgets: CategoryBudget[];
  pagedBudgets: CategoryBudget[];
  filteredGoals: SavingsGoal[];
  pagedGoals: SavingsGoal[];
  filteredDebts: DebtItem[];
  pagedDebts: DebtItem[];
  filteredInvestments: InvestmentItem[];
  pagedInvestments: InvestmentItem[];
  getCategoryById: (id: string) => Category | undefined;
  onResetCollectionFilters: () => void;
  onCreatePrimary: () => void;
  onOpenModal: (payload: PlanModalOpenPayload) => void;
  onSetDepositGoal: (goal: SavingsGoal) => void;
  onStartPayDebt: (debt: DebtItem, defaultAccountId: string) => void;
  onSetPendingDelete: (payload: { label: string; onConfirm: () => void }) => void;
  onFlashToast: (msg: string) => void;
  triggerAdminFlash: (key: string) => void;
  isAdminFlashed: (key: string) => boolean;
  setCategoryBudget: (categoryId: string, limitAmount: number, month?: string) => void;
  deleteBudget: (categoryId: string, month?: string) => void;
  updateGoal: (id: string, patch: Partial<SavingsGoal>) => void;
  deleteGoal: (id: string) => void;
  deleteDebt: (id: string) => void;
  updateInvestment: (id: string, patch: Partial<InvestmentItem>) => void;
  deleteInvestment: (id: string) => void;
}

export function DataAdminFinancePlanTables({
  activeCollection,
  search,
  isCollectionFiltered,
  isPrivacyMode,
  budgetMonthFilter,
  densityConfig,
  accounts,
  spentByCatInMonth,
  filteredBudgets,
  pagedBudgets,
  filteredGoals,
  pagedGoals,
  filteredDebts,
  pagedDebts,
  filteredInvestments,
  pagedInvestments,
  getCategoryById,
  onResetCollectionFilters,
  onCreatePrimary,
  onOpenModal,
  onSetDepositGoal,
  onStartPayDebt,
  onSetPendingDelete,
  onFlashToast,
  triggerAdminFlash,
  isAdminFlashed,
  setCategoryBudget,
  deleteBudget,
  updateGoal,
  deleteGoal,
  deleteDebt,
  updateInvestment,
  deleteInvestment,
}: DataAdminFinancePlanTablesProps) {
  if (activeCollection === "budgets") {
    const totalLimit = filteredBudgets.reduce((s, b) => s + b.limitAmount, 0);
    const totalSpent = filteredBudgets.reduce(
      (s, b) => s + (spentByCatInMonth.get(b.categoryId) || 0),
      0
    );
    const avgPct = totalLimit > 0 ? Math.round((totalSpent / totalLimit) * 100) : 0;

    return (
      <table className={`w-full text-left border-collapse ${densityConfig.textSizeClass}`}>
        <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-slate-800 text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider border-b border-slate-200 dark:border-slate-700">
          <tr>
            <th className={`${densityConfig.headerPaddingClass} text-left`}>Danh mục</th>
            <th className={`${densityConfig.headerPaddingClass} text-left whitespace-nowrap`}>
              Kỳ ngân sách
            </th>
            <th className={`${densityConfig.headerPaddingClass} text-right whitespace-nowrap`}>
              Hạn mức (VNĐ)
            </th>
            <th className={`${densityConfig.headerPaddingClass} text-right whitespace-nowrap`}>
              Đã chi thực tế
            </th>
            <th className={`${densityConfig.headerPaddingClass} text-right whitespace-nowrap`}>
              Tỷ lệ dùng
            </th>
            <th className={`${densityConfig.headerPaddingClass} text-right whitespace-nowrap`}>
              Thao tác
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
          {pagedBudgets.map((b) => {
            const cat = getCategoryById(b.categoryId);
            const spent = spentByCatInMonth.get(b.categoryId) || 0;
            const pct = b.limitAmount > 0 ? Math.round((spent / b.limitAmount) * 100) : 0;
            return (
              <tr
                key={`${b.month}_${b.categoryId}`}
                className="group hover:bg-slate-50 dark:hover:bg-slate-800/60"
              >
                <td
                  className={`${densityConfig.cellPaddingClass} font-bold text-slate-800 dark:text-slate-100`}
                >
                  <div className="flex items-center gap-2">
                    <span
                      className="w-3 h-3 rounded-full shrink-0"
                      style={{ backgroundColor: cat?.color || "#94A3B8" }}
                    />
                    <HighlightText text={cat?.name || b.categoryId} query={search} />
                  </div>
                </td>
                <td
                  className={`${densityConfig.cellPaddingClass} font-mono text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap`}
                >
                  {b.month}
                </td>
                <td className={`${densityConfig.cellPaddingClass} text-right tabular-nums whitespace-nowrap`}>
                  <InlineEditableCell
                    value={b.limitAmount}
                    displayContent={
                      <span className="font-black text-slate-800 dark:text-slate-100 tabular-nums">
                        {formatVNDMasked(b.limitAmount, isPrivacyMode)}
                      </span>
                    }
                    onCommit={(nextRaw) => {
                      const parsed = Math.round(Number(nextRaw));
                      if (!Number.isFinite(parsed) || parsed <= 0 || parsed === b.limitAmount) {
                        return false;
                      }
                      setCategoryBudget(b.categoryId, parsed, b.month);
                      triggerAdminFlash(createSavedFlashKey(`${b.month}_${b.categoryId}`, "limit"));
                      onFlashToast(`Đã cập nhật hạn mức "${cat?.name || b.categoryId}" ✓`);
                      return true;
                    }}
                    inputType="number"
                    min={1000}
                    step={100000}
                    align="right"
                    isSavedFlash={isAdminFlashed(
                      createSavedFlashKey(`${b.month}_${b.categoryId}`, "limit")
                    )}
                    ariaLabel={`Sửa hạn mức ngân sách cho ${cat?.name || b.categoryId}`}
                    inputWidthClassName="w-32"
                  />
                </td>
                <td
                  className={`${densityConfig.cellPaddingClass} text-right font-bold text-rose-600 dark:text-rose-400 tabular-nums whitespace-nowrap`}
                >
                  {formatVNDMasked(spent, isPrivacyMode)}
                </td>
                <td className={`${densityConfig.cellPaddingClass} min-w-[150px]`}>
                  <div className="flex items-center justify-end gap-2">
                    <div className="flex-1 h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${pct >= 100 ? "bg-rose-500" : "bg-blue-600"}`}
                        style={{ width: `${Math.min(100, pct)}%` }}
                      />
                    </div>
                    <span
                      className={`font-bold tabular-nums w-10 text-right ${
                        pct >= 100
                          ? "text-rose-600 dark:text-rose-400"
                          : "text-slate-600 dark:text-slate-300"
                      }`}
                    >
                      {pct}%
                    </span>
                  </div>
                </td>
                <td className={`${densityConfig.cellPaddingClass} text-right whitespace-nowrap`}>
                  <RowActionMenu
                    primaryAction={{
                      label: "Sửa",
                      icon: Pencil,
                      onClick: () => onOpenModal({ kind: "budget", item: b }),
                    }}
                    menuAriaLabel={`Thao tác khác cho ${cat?.name || b.categoryId}`}
                    menuItems={[
                      {
                        id: "delete",
                        label: "Xóa hạn mức",
                        icon: Trash2,
                        tone: "danger",
                        onClick: () =>
                          onSetPendingDelete({
                            label: `Xóa hạn mức "${cat?.name || b.categoryId}" kỳ ${b.month}?`,
                            onConfirm: () => {
                              deleteBudget(b.categoryId, b.month);
                              onFlashToast("Đã xóa ngân sách.");
                            },
                          }),
                      },
                    ]}
                  />
                </td>
              </tr>
            );
          })}
          {filteredBudgets.length === 0 && (
            <tr>
              <td colSpan={6} className="p-0">
                <TableEmptyState
                  compact
                  accentTone="blue"
                  mode={isCollectionFiltered ? "filtered" : "empty"}
                  title={
                    isCollectionFiltered
                      ? "Không tìm thấy hạn mức ngân sách khớp từ khóa"
                      : `Chưa có ngân sách nào cho kỳ ${budgetMonthFilter}`
                  }
                  description={
                    isCollectionFiltered
                      ? "Thử xóa từ khóa tìm kiếm hoặc chuyển sang tháng khác."
                      : "Thêm hạn mức cho từng danh mục hoặc sao chép nhanh từ tháng trước."
                  }
                  onResetFilters={isCollectionFiltered ? onResetCollectionFilters : undefined}
                  primaryAction={{ label: "Thêm hạn mức", onClick: onCreatePrimary }}
                />
              </td>
            </tr>
          )}
        </tbody>
        {filteredBudgets.length > 0 && (
          <TableStickyFooter>
            <tr>
              <td colSpan={2} className="py-2.5 px-4 text-left text-slate-600 dark:text-slate-300">
                Tổng ({filteredBudgets.length} danh mục)
              </td>
              <td className="py-2.5 px-4 text-right font-black text-slate-900 dark:text-white whitespace-nowrap">
                {formatVNDMasked(totalLimit, isPrivacyMode)}
              </td>
              <td className="py-2.5 px-4 text-right font-black text-rose-600 dark:text-rose-400 whitespace-nowrap">
                {formatVNDMasked(totalSpent, isPrivacyMode)}
              </td>
              <td className="py-2.5 px-4 text-right font-black whitespace-nowrap">{avgPct}%</td>
              <td className="py-2.5 px-4" />
            </tr>
          </TableStickyFooter>
        )}
      </table>
    );
  }

  if (activeCollection === "goals") {
    const totalSaved = filteredGoals.reduce((s, g) => s + g.currentAmount, 0);
    const totalTarget = filteredGoals.reduce((s, g) => s + g.targetAmount, 0);
    const totalPct = totalTarget > 0 ? Math.min(100, Math.round((totalSaved / totalTarget) * 100)) : 0;

    return (
      <table className={`w-full text-left border-collapse ${densityConfig.textSizeClass}`}>
        <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-slate-800 text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider border-b border-slate-200 dark:border-slate-700">
          <tr>
            <th className={`${densityConfig.headerPaddingClass} text-left`}>Tên mục tiêu</th>
            <th className={`${densityConfig.headerPaddingClass} text-right whitespace-nowrap`}>
              Đã tích lũy (VNĐ)
            </th>
            <th className={`${densityConfig.headerPaddingClass} text-right whitespace-nowrap`}>
              Mục tiêu (VNĐ)
            </th>
            <th className={`${densityConfig.headerPaddingClass} text-right whitespace-nowrap`}>
              Tiến độ
            </th>
            <th className={`${densityConfig.headerPaddingClass} text-left whitespace-nowrap`}>Hạn</th>
            <th className={`${densityConfig.headerPaddingClass} text-left whitespace-nowrap`}>
              Trạng thái
            </th>
            <th className={`${densityConfig.headerPaddingClass} text-right whitespace-nowrap`}>
              Thao tác
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
          {pagedGoals.map((g) => {
            const pct = g.targetAmount > 0 ? Math.min(100, Math.round((g.currentAmount / g.targetAmount) * 100)) : 0;
            return (
              <tr key={g.id} className="group hover:bg-slate-50 dark:hover:bg-slate-800/60">
                <td
                  className={`${densityConfig.cellPaddingClass} font-bold text-slate-800 dark:text-slate-100`}
                >
                  <HighlightText text={g.name} query={search} />
                </td>
                <td
                  className={`${densityConfig.cellPaddingClass} text-right font-bold text-blue-600 dark:text-blue-400 tabular-nums whitespace-nowrap`}
                >
                  {formatVNDMasked(g.currentAmount, isPrivacyMode)}
                </td>
                <td
                  className={`${densityConfig.cellPaddingClass} text-right font-bold text-slate-700 dark:text-slate-300 tabular-nums whitespace-nowrap`}
                >
                  {formatVNDMasked(g.targetAmount, isPrivacyMode)}
                </td>
                <td
                  className={`${densityConfig.cellPaddingClass} text-right font-black text-slate-700 dark:text-slate-200 tabular-nums whitespace-nowrap`}
                >
                  {pct}%
                </td>
                <td
                  className={`${densityConfig.cellPaddingClass} text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap`}
                >
                  {g.deadline ? formatDateVN(g.deadline) : "—"}
                </td>
                <td className={`${densityConfig.cellPaddingClass} whitespace-nowrap`}>
                  <button
                    onClick={() => updateGoal(g.id, { isCompleted: !g.isCompleted })}
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold cursor-pointer ${
                      g.isCompleted
                        ? "bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300"
                        : "bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300"
                    }`}
                  >
                    {g.isCompleted ? "Hoàn thành" : "Đang tích lũy"}
                  </button>
                </td>
                <td className={`${densityConfig.cellPaddingClass} text-right whitespace-nowrap`}>
                  <RowActionMenu
                    primaryAction={{
                      label: "+Nạp",
                      tone: "emerald",
                      onClick: () => onSetDepositGoal(g),
                    }}
                    menuAriaLabel={`Thao tác khác cho ${g.name}`}
                    menuItems={[
                      {
                        id: "edit",
                        label: "Sửa mục tiêu",
                        icon: Pencil,
                        onClick: () => onOpenModal({ kind: "goal", item: g }),
                      },
                      {
                        id: "toggle-complete",
                        label: g.isCompleted ? "Tiếp tục tích lũy" : "Đánh dấu hoàn thành",
                        icon: CheckCircle2,
                        separatorBefore: true,
                        groupLabel: "Trạng thái",
                        onClick: () => {
                          updateGoal(g.id, { isCompleted: !g.isCompleted });
                          onFlashToast(
                            !g.isCompleted
                              ? `Đã đánh dấu hoàn thành "${g.name}".`
                              : `Đã mở lại mục tiêu "${g.name}".`
                          );
                        },
                      },
                      {
                        id: "copy-summary",
                        label: "Sao chép tóm tắt",
                        icon: ClipboardCopy,
                        separatorBefore: true,
                        groupLabel: "Tiện ích",
                        onClick: async () => {
                          const summary = [
                            g.name,
                            `Đã tích lũy: ${formatVNDMasked(g.currentAmount, isPrivacyMode)} / ${formatVNDMasked(g.targetAmount, isPrivacyMode)} (${pct}%)`,
                            g.deadline ? `Hạn: ${formatDateVN(g.deadline)}` : null,
                          ]
                            .filter(Boolean)
                            .join(" | ");
                          const ok = await copyTextToClipboard(summary);
                          onFlashToast(
                            ok ? "Đã sao chép tóm tắt mục tiêu." : "Không thể truy cập Clipboard."
                          );
                        },
                      },
                      {
                        id: "delete",
                        label: "Xóa mục tiêu",
                        icon: Trash2,
                        tone: "danger",
                        separatorBefore: true,
                        onClick: () =>
                          onSetPendingDelete({
                            label: `Xóa mục tiêu "${g.name}"?`,
                            onConfirm: () => {
                              deleteGoal(g.id);
                              onFlashToast("Đã xóa mục tiêu.");
                            },
                          }),
                      },
                    ]}
                  />
                </td>
              </tr>
            );
          })}
          {filteredGoals.length === 0 && (
            <tr>
              <td colSpan={7} className="p-0">
                <TableEmptyState
                  compact
                  accentTone="blue"
                  mode={isCollectionFiltered ? "filtered" : "empty"}
                  title={
                    isCollectionFiltered
                      ? "Không tìm thấy mục tiêu tiết kiệm phù hợp"
                      : "Chưa có mục tiêu tiết kiệm nào"
                  }
                  onResetFilters={isCollectionFiltered ? onResetCollectionFilters : undefined}
                  primaryAction={{ label: "Thêm mục tiêu", onClick: onCreatePrimary }}
                />
              </td>
            </tr>
          )}
        </tbody>
        {filteredGoals.length > 0 && (
          <TableStickyFooter>
            <tr>
              <td className="py-2.5 px-4 text-left text-slate-600 dark:text-slate-300">
                Tổng ({filteredGoals.length} mục tiêu)
              </td>
              <td className="py-2.5 px-4 text-right font-black text-blue-600 dark:text-blue-400 whitespace-nowrap">
                {formatVNDMasked(totalSaved, isPrivacyMode)}
              </td>
              <td className="py-2.5 px-4 text-right font-black text-slate-900 dark:text-white whitespace-nowrap">
                {formatVNDMasked(totalTarget, isPrivacyMode)}
              </td>
              <td className="py-2.5 px-4 text-right font-black whitespace-nowrap">{totalPct}%</td>
              <td colSpan={3} className="py-2.5 px-4" />
            </tr>
          </TableStickyFooter>
        )}
      </table>
    );
  }

  if (activeCollection === "debts") {
    const totalOriginal = filteredDebts.reduce((s, d) => s + d.totalAmount, 0);
    const totalPaid = filteredDebts.reduce((s, d) => s + d.paidAmount, 0);
    const totalRem = filteredDebts.reduce((s, d) => s + Math.max(0, d.totalAmount - d.paidAmount), 0);

    return (
      <table className={`w-full text-left border-collapse ${densityConfig.textSizeClass}`}>
        <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-slate-800 text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider border-b border-slate-200 dark:border-slate-700">
          <tr>
            <th className={`${densityConfig.headerPaddingClass} text-left whitespace-nowrap`}>Loại</th>
            <th className={`${densityConfig.headerPaddingClass} text-left`}>Tên khoản nợ</th>
            <th className={`${densityConfig.headerPaddingClass} text-right whitespace-nowrap`}>
              Tổng gốc (VNĐ)
            </th>
            <th className={`${densityConfig.headerPaddingClass} text-right whitespace-nowrap`}>
              Đã trả/thu
            </th>
            <th className={`${densityConfig.headerPaddingClass} text-right whitespace-nowrap`}>
              Còn lại
            </th>
            <th className={`${densityConfig.headerPaddingClass} text-left whitespace-nowrap`}>
              Đáo hạn
            </th>
            <th className={`${densityConfig.headerPaddingClass} text-right whitespace-nowrap`}>
              Thao tác
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
          {pagedDebts.map((d) => {
            const rem = Math.max(0, d.totalAmount - d.paidAmount);
            return (
              <tr key={d.id} className="group hover:bg-slate-50 dark:hover:bg-slate-800/60">
                <td className={`${densityConfig.cellPaddingClass} whitespace-nowrap`}>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      d.type === "LEND"
                        ? "bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300"
                        : "bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300"
                    }`}
                  >
                    {d.type === "LEND" ? "Cho vay" : "Đi vay"}
                  </span>
                </td>
                <td
                  className={`${densityConfig.cellPaddingClass} font-bold text-slate-800 dark:text-slate-100`}
                >
                  <HighlightText text={d.name} query={search} />
                </td>
                <td
                  className={`${densityConfig.cellPaddingClass} text-right font-bold text-slate-700 dark:text-slate-300 tabular-nums whitespace-nowrap`}
                >
                  {formatVNDMasked(d.totalAmount, isPrivacyMode)}
                </td>
                <td
                  className={`${densityConfig.cellPaddingClass} text-right font-bold text-emerald-600 dark:text-emerald-400 tabular-nums whitespace-nowrap`}
                >
                  {formatVNDMasked(d.paidAmount, isPrivacyMode)}
                </td>
                <td
                  className={`${densityConfig.cellPaddingClass} text-right font-black text-rose-600 dark:text-rose-400 tabular-nums whitespace-nowrap`}
                >
                  {formatVNDMasked(rem, isPrivacyMode)}
                </td>
                <td
                  className={`${densityConfig.cellPaddingClass} text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap`}
                >
                  {formatDateVN(d.dueDate)}
                </td>
                <td className={`${densityConfig.cellPaddingClass} text-right whitespace-nowrap`}>
                  <RowActionMenu
                    primaryAction={
                      rem > 0
                        ? {
                            label: d.type === "LEND" ? "Thu" : "Trả",
                            tone: "emerald",
                            onClick: () =>
                              onStartPayDebt(
                                d,
                                accounts.find((a) => a.type !== "CREDIT_CARD")?.id || ""
                              ),
                          }
                        : {
                            label: "Sửa",
                            icon: Pencil,
                            onClick: () => onOpenModal({ kind: "debt", item: d }),
                          }
                    }
                    menuAriaLabel={`Thao tác khác cho ${d.name}`}
                    menuItems={[
                      ...(rem > 0
                        ? [
                            {
                              id: "edit",
                              label: "Sửa khoản nợ",
                              icon: Pencil,
                              onClick: () => onOpenModal({ kind: "debt", item: d }),
                            },
                            {
                              id: "copy-summary",
                              label: "Sao chép tóm tắt",
                              icon: ClipboardCopy,
                              separatorBefore: true,
                              groupLabel: "Tiện ích",
                              onClick: async () => {
                                const kindLabel = d.type === "LEND" ? "Cho vay" : "Đi vay";
                                const summary = [
                                  `[${kindLabel}] ${d.name}`,
                                  `Gốc: ${formatVNDMasked(d.totalAmount, isPrivacyMode)}`,
                                  `Còn: ${formatVNDMasked(rem, isPrivacyMode)}`,
                                  `Đáo hạn: ${formatDateVN(d.dueDate)}`,
                                ].join(" | ");
                                const ok = await copyTextToClipboard(summary);
                                onFlashToast(
                                  ok ? "Đã sao chép tóm tắt khoản nợ." : "Không thể truy cập Clipboard."
                                );
                              },
                            },
                          ]
                        : []),
                      {
                        id: "delete",
                        label: "Xóa khoản nợ",
                        icon: Trash2,
                        tone: "danger" as const,
                        separatorBefore: rem > 0,
                        onClick: () =>
                          onSetPendingDelete({
                            label: `Xóa khoản nợ "${d.name}"?`,
                            onConfirm: () => {
                              deleteDebt(d.id);
                              onFlashToast("Đã xóa khoản nợ.");
                            },
                          }),
                      },
                    ]}
                  />
                </td>
              </tr>
            );
          })}
          {filteredDebts.length === 0 && (
            <tr>
              <td colSpan={7} className="p-0">
                <TableEmptyState
                  compact
                  accentTone="blue"
                  mode={isCollectionFiltered ? "filtered" : "empty"}
                  title={
                    isCollectionFiltered
                      ? "Không tìm thấy khoản nợ nào khớp từ khóa"
                      : "Chưa có khoản nợ nào"
                  }
                  onResetFilters={isCollectionFiltered ? onResetCollectionFilters : undefined}
                  primaryAction={{ label: "Thêm khoản nợ", onClick: onCreatePrimary }}
                />
              </td>
            </tr>
          )}
        </tbody>
        {filteredDebts.length > 0 && (
          <TableStickyFooter>
            <tr>
              <td colSpan={2} className="py-2.5 px-4 text-left text-slate-600 dark:text-slate-300">
                Tổng ({filteredDebts.length} khoản)
              </td>
              <td className="py-2.5 px-4 text-right font-black text-slate-900 dark:text-white whitespace-nowrap">
                {formatVNDMasked(totalOriginal, isPrivacyMode)}
              </td>
              <td className="py-2.5 px-4 text-right font-black text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                {formatVNDMasked(totalPaid, isPrivacyMode)}
              </td>
              <td className="py-2.5 px-4 text-right font-black text-rose-600 dark:text-rose-400 whitespace-nowrap">
                {formatVNDMasked(totalRem, isPrivacyMode)}
              </td>
              <td colSpan={2} className="py-2.5 px-4" />
            </tr>
          </TableStickyFooter>
        )}
      </table>
    );
  }

  // INVESTMENTS
  const totalPrincipal = filteredInvestments.reduce((s, i) => s + i.amount, 0);
  const totalCurrent = filteredInvestments.reduce((s, i) => s + (i.currentValue ?? i.amount), 0);
  const totalRoi =
    totalPrincipal > 0
      ? Math.round(((totalCurrent - totalPrincipal) / totalPrincipal) * 1000) / 10
      : 0;

  return (
    <table className={`w-full text-left border-collapse ${densityConfig.textSizeClass}`}>
      <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-slate-800 text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider border-b border-slate-200 dark:border-slate-700">
        <tr>
          <th className={`${densityConfig.headerPaddingClass} text-left`}>Tên tài sản</th>
          <th className={`${densityConfig.headerPaddingClass} text-left whitespace-nowrap`}>Loại</th>
          <th className={`${densityConfig.headerPaddingClass} text-right whitespace-nowrap`}>
            Vốn gốc (VNĐ)
          </th>
          <th className={`${densityConfig.headerPaddingClass} text-right whitespace-nowrap`}>
            Giá trị hiện tại
          </th>
          <th className={`${densityConfig.headerPaddingClass} text-right whitespace-nowrap`}>ROI</th>
          <th className={`${densityConfig.headerPaddingClass} text-left whitespace-nowrap`}>
            Trạng thái
          </th>
          <th className={`${densityConfig.headerPaddingClass} text-right whitespace-nowrap`}>
            Thao tác
          </th>
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
        {pagedInvestments.map((inv) => {
          const cur = inv.currentValue ?? inv.amount;
          const roi = inv.amount > 0 ? Math.round(((cur - inv.amount) / inv.amount) * 1000) / 10 : 0;
          const typeLabel =
            inv.type === "GOLD"
              ? "Vàng"
              : inv.type === "SAVINGS"
              ? "Tiết kiệm"
              : inv.type === "STOCK"
              ? "Chứng khoán"
              : "Khác";
          return (
            <tr key={inv.id} className="group hover:bg-slate-50 dark:hover:bg-slate-800/60">
              <td
                className={`${densityConfig.cellPaddingClass} font-bold text-slate-800 dark:text-slate-100`}
              >
                <HighlightText text={inv.name} query={search} />
              </td>
              <td
                className={`${densityConfig.cellPaddingClass} font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap`}
              >
                {typeLabel}
              </td>
              <td
                className={`${densityConfig.cellPaddingClass} text-right font-bold text-slate-700 dark:text-slate-300 tabular-nums whitespace-nowrap`}
              >
                {formatVNDMasked(inv.amount, isPrivacyMode)}
              </td>
              <td
                className={`${densityConfig.cellPaddingClass} text-right font-black text-blue-700 dark:text-blue-400 tabular-nums whitespace-nowrap`}
              >
                {formatVNDMasked(cur, isPrivacyMode)}
              </td>
              <td
                className={`${densityConfig.cellPaddingClass} text-right font-bold tabular-nums whitespace-nowrap ${
                  roi >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"
                }`}
              >
                {roi >= 0 ? "+" : ""}
                {roi}%
              </td>
              <td className={`${densityConfig.cellPaddingClass} whitespace-nowrap`}>
                <button
                  onClick={() =>
                    updateInvestment(inv.id, {
                      status: inv.status === "ACTIVE" ? "CLOSED" : "ACTIVE",
                    })
                  }
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold cursor-pointer ${
                    inv.status === "ACTIVE"
                      ? "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                      : "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400"
                  }`}
                >
                  {inv.status === "ACTIVE" ? "Đang đầu tư" : "Đã tất toán"}
                </button>
              </td>
              <td className={`${densityConfig.cellPaddingClass} text-right whitespace-nowrap`}>
                <RowActionMenu
                  primaryAction={{
                    label: "Sửa",
                    icon: Pencil,
                    onClick: () => onOpenModal({ kind: "investment", item: inv }),
                  }}
                  menuAriaLabel={`Thao tác khác cho ${inv.name}`}
                  menuItems={[
                    {
                      id: "delete",
                      label: "Xóa khoản đầu tư",
                      icon: Trash2,
                      tone: "danger",
                      onClick: () =>
                        onSetPendingDelete({
                          label: `Xóa khoản đầu tư "${inv.name}"?`,
                          onConfirm: () => {
                            deleteInvestment(inv.id);
                            onFlashToast("Đã xóa khoản đầu tư.");
                          },
                        }),
                    },
                  ]}
                />
              </td>
            </tr>
          );
        })}
        {filteredInvestments.length === 0 && (
          <tr>
            <td colSpan={7} className="p-0">
              <TableEmptyState
                compact
                accentTone="blue"
                mode={isCollectionFiltered ? "filtered" : "empty"}
                title={
                  isCollectionFiltered
                    ? "Không tìm thấy khoản đầu tư nào khớp từ khóa"
                    : "Chưa có khoản đầu tư nào"
                }
                onResetFilters={isCollectionFiltered ? onResetCollectionFilters : undefined}
                primaryAction={{ label: "Thêm đầu tư", onClick: onCreatePrimary }}
              />
            </td>
          </tr>
        )}
      </tbody>
      {filteredInvestments.length > 0 && (
        <TableStickyFooter>
          <tr>
            <td colSpan={2} className="py-2.5 px-4 text-left text-slate-600 dark:text-slate-300">
              Tổng ({filteredInvestments.length} khoản)
            </td>
            <td className="py-2.5 px-4 text-right font-bold text-slate-800 dark:text-slate-100 whitespace-nowrap">
              {formatVNDMasked(totalPrincipal, isPrivacyMode)}
            </td>
            <td className="py-2.5 px-4 text-right font-black text-blue-700 dark:text-blue-400 whitespace-nowrap">
              {formatVNDMasked(totalCurrent, isPrivacyMode)}
            </td>
            <td
              className={`py-2.5 px-4 text-right font-black whitespace-nowrap ${
                totalRoi >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"
              }`}
            >
              {totalRoi >= 0 ? "+" : ""}
              {totalRoi}%
            </td>
            <td colSpan={2} className="py-2.5 px-4" />
          </tr>
        </TableStickyFooter>
      )}
    </table>
  );
}

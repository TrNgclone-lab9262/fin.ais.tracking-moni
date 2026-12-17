"use client";

import React from "react";
import { Copy, Pencil, Power, Repeat, Trash2 } from "lucide-react";
import {
  HighlightText,
  RowActionMenu,
  TableEmptyState,
  TableStickyFooter,
} from "@/components/common/table";
import { formatVNDMasked } from "@/lib/formatters";
import { Account, AppSettings, Category, RecurringRule } from "@/types/finance";

type CoreModalOpenPayload =
  | { kind: "account"; item?: Account }
  | { kind: "category"; item?: Category }
  | { kind: "recurring"; item?: RecurringRule };

interface DataAdminCoreRegistryTablesProps {
  activeCollection: "accounts" | "categories" | "recurringRules";
  search: string;
  isCollectionFiltered: boolean;
  isPrivacyMode: boolean;
  budgetMonthFilter: string;
  settings: AppSettings;
  densityConfig: {
    textSizeClass: string;
    headerPaddingClass: string;
    cellPaddingClass: string;
  };
  filteredAccounts: Account[];
  pagedAccounts: Account[];
  filteredCategories: Category[];
  pagedCategories: Category[];
  filteredRules: RecurringRule[];
  pagedRules: RecurringRule[];
  onResetCollectionFilters: () => void;
  onCreatePrimary: () => void;
  onOpenModal: (payload: CoreModalOpenPayload) => void;
  onSetPendingDelete: (payload: { label: string; onConfirm: () => void }) => void;
  onSetActionError: (err: string | null) => void;
  onFlashToast: (msg: string) => void;
  deleteAccount: (id: string) => { ok: boolean; error?: string };
  deleteCategory: (id: string) => { ok: boolean; error?: string };
  updateRecurringRule: (id: string, patch: Partial<RecurringRule>) => void;
  addRecurringRule: (rule: Omit<RecurringRule, "id">) => void;
  deleteRecurringRule: (id: string) => void;
  applyRecurringRule: (id: string, targetMonth?: string) => unknown;
}

export function DataAdminCoreRegistryTables({
  activeCollection,
  search,
  isCollectionFiltered,
  isPrivacyMode,
  budgetMonthFilter,
  settings,
  densityConfig,
  filteredAccounts,
  pagedAccounts,
  filteredCategories,
  pagedCategories,
  filteredRules,
  pagedRules,
  onResetCollectionFilters,
  onCreatePrimary,
  onOpenModal,
  onSetPendingDelete,
  onSetActionError,
  onFlashToast,
  deleteAccount,
  deleteCategory,
  updateRecurringRule,
  addRecurringRule,
  deleteRecurringRule,
  applyRecurringRule,
}: DataAdminCoreRegistryTablesProps) {
  if (activeCollection === "accounts") {
    const totalNormalCurrent = filteredAccounts
      .filter((a) => a.type !== "CREDIT_CARD")
      .reduce((s, a) => s + a.currentBalance, 0);
    const totalCreditDebt = filteredAccounts
      .filter((a) => a.type === "CREDIT_CARD")
      .reduce((s, a) => s + a.currentBalance, 0);

    return (
      <table className={`w-full text-left border-collapse ${densityConfig.textSizeClass}`}>
        <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-slate-800 text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider border-b border-slate-200 dark:border-slate-700">
          <tr>
            <th className={`${densityConfig.headerPaddingClass} text-left`}>Tên tài khoản</th>
            <th className={`${densityConfig.headerPaddingClass} text-left whitespace-nowrap`}>Loại</th>
            <th className={`${densityConfig.headerPaddingClass} text-left whitespace-nowrap`}>Chủ sở hữu</th>
            <th className={`${densityConfig.headerPaddingClass} text-right whitespace-nowrap`}>Đầu kỳ (VNĐ)</th>
            <th className={`${densityConfig.headerPaddingClass} text-right whitespace-nowrap`}>Hiện tại (Event Sourced)</th>
            <th className={`${densityConfig.headerPaddingClass} text-left whitespace-nowrap`}>Hạn mức / Chu kỳ</th>
            <th className={`${densityConfig.headerPaddingClass} text-right whitespace-nowrap`}>Thao tác</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
          {pagedAccounts.map((acc) => {
            const typeLabel =
              acc.type === "CREDIT_CARD"
                ? "Thẻ tín dụng"
                : acc.type === "BANK"
                ? "Ngân hàng"
                : acc.type === "E_WALLET"
                ? "Ví điện tử"
                : "Tiền mặt";
            const ownerLabel =
              acc.owner === "HUSBAND"
                ? settings.husbandName
                : acc.owner === "WIFE"
                ? settings.wifeName
                : "Quỹ chung";
            return (
              <tr key={acc.id} className="group hover:bg-slate-50 dark:hover:bg-slate-800/60">
                <td className={`${densityConfig.cellPaddingClass} font-bold text-slate-800 dark:text-slate-100`}>
                  <HighlightText text={acc.name} query={search} />
                </td>
                <td className={`${densityConfig.cellPaddingClass} text-slate-500 dark:text-slate-400 whitespace-nowrap`}>
                  {typeLabel}
                </td>
                <td className={`${densityConfig.cellPaddingClass} font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap`}>
                  {ownerLabel}
                </td>
                <td className={`${densityConfig.cellPaddingClass} text-right text-slate-600 dark:text-slate-400 tabular-nums whitespace-nowrap`}>
                  {formatVNDMasked(acc.initialBalance, isPrivacyMode)}
                </td>
                <td
                  className={`${densityConfig.cellPaddingClass} text-right font-black tabular-nums whitespace-nowrap ${
                    acc.type === "CREDIT_CARD"
                      ? "text-rose-600 dark:text-rose-400"
                      : "text-blue-600 dark:text-blue-400"
                  }`}
                >
                  {formatVNDMasked(acc.currentBalance, isPrivacyMode)}
                </td>
                <td className={`${densityConfig.cellPaddingClass} text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap`}>
                  {acc.type === "CREDIT_CARD"
                    ? `${formatVNDMasked(acc.creditLimit || 0, isPrivacyMode)} (SK ${acc.statementDay || 20} / Hạn ${acc.dueDay || 6})`
                    : "—"}
                </td>
                <td className={`${densityConfig.cellPaddingClass} text-right whitespace-nowrap`}>
                  <RowActionMenu
                    primaryAction={{
                      label: "Sửa",
                      icon: Pencil,
                      onClick: () => onOpenModal({ kind: "account", item: acc }),
                    }}
                    menuAriaLabel={`Thao tác khác cho ${acc.name}`}
                    menuItems={[
                      {
                        id: "delete",
                        label: "Xóa tài khoản",
                        icon: Trash2,
                        tone: "danger",
                        onClick: () =>
                          onSetPendingDelete({
                            label: `Xóa tài khoản "${acc.name}"?`,
                            onConfirm: () => {
                              const res = deleteAccount(acc.id);
                              if (!res.ok) {
                                onSetActionError(
                                  res.error || "Không thể xóa tài khoản đang có dữ liệu liên kết."
                                );
                                return;
                              }
                              onSetActionError(null);
                              onFlashToast("Đã xóa tài khoản.");
                            },
                          }),
                      },
                    ]}
                  />
                </td>
              </tr>
            );
          })}
          {filteredAccounts.length === 0 && (
            <tr>
              <td colSpan={7} className="p-0">
                <TableEmptyState
                  compact
                  accentTone="blue"
                  mode={isCollectionFiltered ? "filtered" : "empty"}
                  title={
                    isCollectionFiltered
                      ? "Không tìm thấy tài khoản nào khớp từ khóa"
                      : "Chưa có tài khoản / ví nào"
                  }
                  onResetFilters={isCollectionFiltered ? onResetCollectionFilters : undefined}
                  primaryAction={{ label: "Thêm tài khoản", onClick: onCreatePrimary }}
                />
              </td>
            </tr>
          )}
        </tbody>
        {filteredAccounts.length > 0 && (
          <TableStickyFooter>
            <tr>
              <td colSpan={3} className="py-2.5 px-4 text-left text-slate-600 dark:text-slate-300">
                Tổng ({filteredAccounts.length} tài khoản)
              </td>
              <td colSpan={2} className="py-2.5 px-4 text-right whitespace-nowrap">
                <span className="text-blue-600 dark:text-blue-400 mr-3">
                  Ví/NH: {formatVNDMasked(totalNormalCurrent, isPrivacyMode)}
                </span>
                <span className="text-rose-600 dark:text-rose-400">
                  Dư nợ thẻ: {formatVNDMasked(totalCreditDebt, isPrivacyMode)}
                </span>
              </td>
              <td colSpan={2} className="py-2.5 px-4" />
            </tr>
          </TableStickyFooter>
        )}
      </table>
    );
  }

  if (activeCollection === "categories") {
    return (
      <table className={`w-full text-left border-collapse ${densityConfig.textSizeClass}`}>
        <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-slate-800 text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider border-b border-slate-200 dark:border-slate-700">
          <tr>
            <th className={`${densityConfig.headerPaddingClass} text-left whitespace-nowrap`}>Màu</th>
            <th className={`${densityConfig.headerPaddingClass} text-left whitespace-nowrap`}>ID</th>
            <th className={`${densityConfig.headerPaddingClass} text-left`}>Tên danh mục</th>
            <th className={`${densityConfig.headerPaddingClass} text-left whitespace-nowrap`}>Loại</th>
            <th className={`${densityConfig.headerPaddingClass} text-right whitespace-nowrap`}>Thao tác</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
          {pagedCategories.map((cat) => (
            <tr key={cat.id} className="group hover:bg-slate-50 dark:hover:bg-slate-800/60">
              <td className={`${densityConfig.cellPaddingClass}`}>
                <span
                  className="inline-block w-4 h-4 rounded-full border border-slate-200 dark:border-slate-700"
                  style={{ backgroundColor: cat.color }}
                />
              </td>
              <td className={`${densityConfig.cellPaddingClass} font-mono text-slate-400 dark:text-slate-500 whitespace-nowrap`}>
                <HighlightText text={cat.id} query={search} />
              </td>
              <td className={`${densityConfig.cellPaddingClass} font-bold text-slate-800 dark:text-slate-100`}>
                <HighlightText text={cat.name} query={search} />
              </td>
              <td className={`${densityConfig.cellPaddingClass} whitespace-nowrap`}>
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                    cat.type === "EXPENSE"
                      ? "bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300"
                      : "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                  }`}
                >
                  {cat.type === "EXPENSE" ? "Chi tiêu" : "Thu nhập"}
                </span>
              </td>
              <td className={`${densityConfig.cellPaddingClass} text-right whitespace-nowrap`}>
                <RowActionMenu
                  primaryAction={{
                    label: "Sửa",
                    icon: Pencil,
                    onClick: () => onOpenModal({ kind: "category", item: cat }),
                  }}
                  menuAriaLabel={`Thao tác khác cho ${cat.name}`}
                  menuItems={[
                    {
                      id: "delete",
                      label: "Xóa danh mục",
                      icon: Trash2,
                      tone: "danger",
                      onClick: () =>
                        onSetPendingDelete({
                          label: `Xóa danh mục "${cat.name}"?`,
                          onConfirm: () => {
                            const res = deleteCategory(cat.id);
                            if (!res.ok) {
                              onSetActionError(
                                res.error ||
                                  `Không thể xóa danh mục "${cat.name}" vì còn dữ liệu liên kết.`
                              );
                              return;
                            }
                            onFlashToast("Đã xóa danh mục.");
                          },
                        }),
                    },
                  ]}
                />
              </td>
            </tr>
          ))}
          {filteredCategories.length === 0 && (
            <tr>
              <td colSpan={5} className="p-0">
                <TableEmptyState
                  compact
                  accentTone="blue"
                  mode={isCollectionFiltered ? "filtered" : "empty"}
                  title={
                    isCollectionFiltered
                      ? "Không tìm thấy danh mục nào khớp từ khóa"
                      : "Chưa có danh mục nào"
                  }
                  onResetFilters={isCollectionFiltered ? onResetCollectionFilters : undefined}
                  primaryAction={{ label: "Thêm danh mục", onClick: onCreatePrimary }}
                />
              </td>
            </tr>
          )}
        </tbody>
      </table>
    );
  }

  const activeExpenseSum = filteredRules
    .filter((r) => r.isActive && r.type === "EXPENSE")
    .reduce((s, r) => s + r.amount, 0);
  const activeIncomeSum = filteredRules
    .filter((r) => r.isActive && r.type === "INCOME")
    .reduce((s, r) => s + r.amount, 0);

  return (
    <table className={`w-full text-left border-collapse ${densityConfig.textSizeClass}`}>
      <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-slate-800 text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider border-b border-slate-200 dark:border-slate-700">
        <tr>
          <th className={`${densityConfig.headerPaddingClass} text-left`}>Tên quy tắc</th>
          <th className={`${densityConfig.headerPaddingClass} text-left whitespace-nowrap`}>Loại</th>
          <th className={`${densityConfig.headerPaddingClass} text-right whitespace-nowrap`}>Số tiền (VNĐ)</th>
          <th className={`${densityConfig.headerPaddingClass} text-left whitespace-nowrap`}>Ngày / tháng</th>
          <th className={`${densityConfig.headerPaddingClass} text-left whitespace-nowrap`}>Kỳ ghi gần nhất</th>
          <th className={`${densityConfig.headerPaddingClass} text-left whitespace-nowrap`}>Trạng thái</th>
          <th className={`${densityConfig.headerPaddingClass} text-right whitespace-nowrap`}>Thao tác</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
        {pagedRules.map((r) => (
          <tr key={r.id} className="group hover:bg-slate-50 dark:hover:bg-slate-800/60">
            <td className={`${densityConfig.cellPaddingClass} font-bold text-slate-800 dark:text-slate-100`}>
              <HighlightText text={r.name} query={search} />
            </td>
            <td className={`${densityConfig.cellPaddingClass} font-bold whitespace-nowrap`}>
              <span
                className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                  r.type === "EXPENSE"
                    ? "bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300"
                    : "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                }`}
              >
                {r.type === "EXPENSE" ? "Chi tiêu" : "Thu nhập"}
              </span>
            </td>
            <td className={`${densityConfig.cellPaddingClass} text-right font-black text-slate-800 dark:text-slate-100 tabular-nums whitespace-nowrap`}>
              {formatVNDMasked(r.amount, isPrivacyMode)}
            </td>
            <td className={`${densityConfig.cellPaddingClass} text-slate-700 dark:text-slate-300 tabular-nums whitespace-nowrap`}>
              Ngày {r.dayOfMonth}
            </td>
            <td className={`${densityConfig.cellPaddingClass} font-mono text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap`}>
              {r.lastAppliedMonth || "—"}
            </td>
            <td className={`${densityConfig.cellPaddingClass} whitespace-nowrap`}>
              <button
                onClick={() => updateRecurringRule(r.id, { isActive: !r.isActive })}
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold cursor-pointer ${
                  r.isActive
                    ? "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                    : "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400"
                }`}
              >
                {r.isActive ? "Đang bật" : "Tạm dừng"}
              </button>
            </td>
            <td className={`${densityConfig.cellPaddingClass} text-right whitespace-nowrap`}>
              <RowActionMenu
                primaryAction={{
                  label: "Ghi sổ",
                  icon: Repeat,
                  tone: "blue",
                  onClick: () => {
                    applyRecurringRule(r.id, budgetMonthFilter);
                    onFlashToast(`Đã ghi sổ "${r.name}" vào kỳ ${budgetMonthFilter}.`);
                  },
                }}
                menuAriaLabel={`Thao tác khác cho ${r.name}`}
                menuItems={[
                  {
                    id: "edit",
                    label: "Sửa quy tắc",
                    icon: Pencil,
                    onClick: () => onOpenModal({ kind: "recurring", item: r }),
                  },
                  {
                    id: "duplicate",
                    label: "Nhân bản quy tắc",
                    icon: Copy,
                    onClick: () => {
                      addRecurringRule({
                        name: `${r.name} (Bản sao)`,
                        amount: r.amount,
                        type: r.type,
                        categoryId: r.categoryId,
                        accountId: r.accountId,
                        memberId: r.memberId,
                        scope: r.scope,
                        dayOfMonth: r.dayOfMonth,
                        isActive: r.isActive,
                        autoPost: r.autoPost,
                        note: r.note,
                      });
                      onFlashToast(`Đã nhân bản quy tắc "${r.name}".`);
                    },
                  },
                  {
                    id: "toggle-active",
                    label: r.isActive ? "Tạm dừng quy tắc" : "Bật quy tắc",
                    icon: Power,
                    separatorBefore: true,
                    groupLabel: "Trạng thái",
                    onClick: () => {
                      updateRecurringRule(r.id, { isActive: !r.isActive });
                      onFlashToast(
                        r.isActive
                          ? `Đã tạm dừng quy tắc "${r.name}".`
                          : `Đã kích hoạt lại quy tắc "${r.name}".`
                      );
                    },
                  },
                  {
                    id: "delete",
                    label: "Xóa quy tắc định kỳ",
                    icon: Trash2,
                    tone: "danger",
                    separatorBefore: true,
                    onClick: () =>
                      onSetPendingDelete({
                        label: `Xóa quy tắc định kỳ "${r.name}"?`,
                        onConfirm: () => {
                          deleteRecurringRule(r.id);
                          onFlashToast("Đã xóa quy tắc định kỳ.");
                        },
                      }),
                  },
                ]}
              />
            </td>
          </tr>
        ))}
        {filteredRules.length === 0 && (
          <tr>
            <td colSpan={7} className="p-0">
              <TableEmptyState
                compact
                accentTone="blue"
                mode={isCollectionFiltered ? "filtered" : "empty"}
                title={
                  isCollectionFiltered
                    ? "Không tìm thấy quy tắc định kỳ khớp từ khóa"
                    : "Chưa có quy tắc định kỳ nào"
                }
                onResetFilters={isCollectionFiltered ? onResetCollectionFilters : undefined}
                primaryAction={{ label: "Thêm quy tắc", onClick: onCreatePrimary }}
              />
            </td>
          </tr>
        )}
      </tbody>
      {filteredRules.length > 0 && (
        <TableStickyFooter>
          <tr>
            <td colSpan={2} className="py-2.5 px-4 text-left text-slate-600 dark:text-slate-300">
              Định mức đang bật ({filteredRules.filter((r) => r.isActive).length}/{filteredRules.length})
            </td>
            <td colSpan={3} className="py-2.5 px-4 text-right whitespace-nowrap">
              <span className="text-emerald-600 dark:text-emerald-400 mr-2">
                Thu +{formatVNDMasked(activeIncomeSum, isPrivacyMode)}
              </span>
              <span className="text-rose-600 dark:text-rose-400">
                Chi -{formatVNDMasked(activeExpenseSum, isPrivacyMode)}
              </span>
            </td>
            <td colSpan={2} className="py-2.5 px-4" />
          </tr>
        </TableStickyFooter>
      )}
    </table>
  );
}

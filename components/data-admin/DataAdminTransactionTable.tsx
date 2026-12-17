"use client";

import React from "react";
import { ClipboardCopy, Copy, Download, Pencil, Trash2 } from "lucide-react";
import {
  HighlightText,
  RowActionMenu,
  TableEmptyState,
  TableStickyFooter,
} from "@/components/common/table";
import { formatDateVN, formatVNDMasked } from "@/lib/formatters";
import { copyTextToClipboard } from "@/lib/rowClipboard";
import { exportSelectedTransactionsToCsv } from "@/lib/storage";
import { Account, AppSettings, Category, Transaction } from "@/types/finance";

interface DataAdminTransactionTableProps {
  search: string;
  isCollectionFiltered: boolean;
  isPrivacyMode: boolean;
  densityConfig: {
    textSizeClass: string;
    headerPaddingClass: string;
    cellPaddingClass: string;
  };
  categories: Category[];
  accounts: Account[];
  settings: AppSettings;
  filteredTxRows: Transaction[];
  pagedTxRows: Transaction[];
  selectedTxIds: string[];
  setSelectedTxIds: React.Dispatch<React.SetStateAction<string[]>>;
  getCategoryById: (id: string) => Category | undefined;
  getAccountById: (id: string) => Account | undefined;
  onResetCollectionFilters: () => void;
  onCreatePrimary: () => void;
  onEditTransaction: (tx: Transaction) => void;
  onSetPendingDelete: (payload: { label: string; onConfirm: () => void }) => void;
  onFlashToast: (msg: string) => void;
  addTransaction: (tx: Omit<Transaction, "id" | "createdAt">) => void;
  deleteTransaction: (id: string) => void;
}

export function DataAdminTransactionTable({
  search,
  isCollectionFiltered,
  isPrivacyMode,
  densityConfig,
  categories,
  accounts,
  settings,
  filteredTxRows,
  pagedTxRows,
  selectedTxIds,
  setSelectedTxIds,
  getCategoryById,
  getAccountById,
  onResetCollectionFilters,
  onCreatePrimary,
  onEditTransaction,
  onSetPendingDelete,
  onFlashToast,
  addTransaction,
  deleteTransaction,
}: DataAdminTransactionTableProps) {
  let totalIncome = 0;
  let totalExpense = 0;
  for (const tx of filteredTxRows) {
    if (tx.type === "INCOME") totalIncome += tx.amount;
    else if (tx.type === "EXPENSE") totalExpense += tx.amount;
  }
  const netDiff = totalIncome - totalExpense;

  return (
    <table className={`w-full text-left border-collapse ${densityConfig.textSizeClass}`}>
      <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-slate-800 text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider border-b border-slate-200 dark:border-slate-700">
        <tr>
          <th className={`${densityConfig.headerPaddingClass} w-8 text-left`}>
            <input
              type="checkbox"
              aria-label="Chọn tất cả giao dịch trang này"
              className="accent-blue-600 cursor-pointer"
              checked={pagedTxRows.length > 0 && pagedTxRows.every((t) => selectedTxIds.includes(t.id))}
              onChange={(e) => {
                const pageIds = pagedTxRows.map((t) => t.id);
                setSelectedTxIds((prev) => {
                  if (e.target.checked) {
                    const next = new Set(prev);
                    pageIds.forEach((id) => next.add(id));
                    return Array.from(next);
                  }
                  const pageSet = new Set(pageIds);
                  return prev.filter((id) => !pageSet.has(id));
                });
              }}
            />
          </th>
          <th className={`${densityConfig.headerPaddingClass} text-left whitespace-nowrap`}>Ngày</th>
          <th className={`${densityConfig.headerPaddingClass} text-left whitespace-nowrap`}>Loại</th>
          <th className={`${densityConfig.headerPaddingClass} text-left whitespace-nowrap`}>Danh mục</th>
          <th className={`${densityConfig.headerPaddingClass} text-left whitespace-nowrap`}>Ví nguồn</th>
          <th className={`${densityConfig.headerPaddingClass} text-left`}>Ghi chú</th>
          <th className={`${densityConfig.headerPaddingClass} text-right whitespace-nowrap`}>Số tiền (VNĐ)</th>
          <th className={`${densityConfig.headerPaddingClass} text-right whitespace-nowrap`}>Thao tác</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
        {pagedTxRows.map((tx) => {
          const cat = getCategoryById(tx.categoryId);
          const acc = getAccountById(tx.accountId);
          const checked = selectedTxIds.includes(tx.id);
          const typeLabel =
            tx.type === "EXPENSE" ? "Chi tiêu" : tx.type === "INCOME" ? "Thu nhập" : "Chuyển ví";
          return (
            <tr
              key={tx.id}
              className={`group transition-colors ${
                checked
                  ? "bg-blue-50/50 dark:bg-blue-950/30 hover:bg-blue-50/80 dark:hover:bg-blue-950/50"
                  : "hover:bg-slate-50 dark:hover:bg-slate-800/60"
              }`}
            >
              <td className={`${densityConfig.cellPaddingClass}`}>
                <input
                  type="checkbox"
                  checked={checked}
                  aria-label={`Chọn giao dịch ${tx.note || tx.id}`}
                  className={`accent-blue-600 cursor-pointer transition-opacity ${
                    checked ? "opacity-100" : "md:opacity-60 group-hover:opacity-100 focus-within:opacity-100"
                  }`}
                  onChange={(e) =>
                    setSelectedTxIds((prev) =>
                      e.target.checked ? [...prev, tx.id] : prev.filter((x) => x !== tx.id)
                    )
                  }
                />
              </td>
              <td
                className={`${densityConfig.cellPaddingClass} whitespace-nowrap font-medium text-slate-700 dark:text-slate-300 tabular-nums`}
              >
                {formatDateVN(tx.date)}
              </td>
              <td className={`${densityConfig.cellPaddingClass} whitespace-nowrap`}>
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                    tx.type === "EXPENSE"
                      ? "bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300"
                      : tx.type === "INCOME"
                      ? "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                      : "bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300"
                  }`}
                >
                  {typeLabel}
                </span>
              </td>
              <td
                className={`${densityConfig.cellPaddingClass} font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap`}
              >
                <HighlightText text={cat?.name || tx.categoryId} query={search} />
              </td>
              <td
                className={`${densityConfig.cellPaddingClass} text-slate-600 dark:text-slate-300 whitespace-nowrap`}
              >
                <HighlightText text={acc?.name || tx.accountId} query={search} />
              </td>
              <td
                className={`${densityConfig.cellPaddingClass} text-slate-600 dark:text-slate-400 max-w-[220px] truncate`}
              >
                {tx.note ? <HighlightText text={tx.note} query={search} /> : "—"}
              </td>
              <td
                className={`${densityConfig.cellPaddingClass} text-right font-black tabular-nums whitespace-nowrap ${
                  tx.type === "EXPENSE"
                    ? "text-rose-600 dark:text-rose-400"
                    : tx.type === "INCOME"
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-blue-600 dark:text-blue-400"
                }`}
              >
                {tx.type === "EXPENSE" ? "-" : tx.type === "INCOME" ? "+" : ""}
                {formatVNDMasked(tx.amount, isPrivacyMode)}
              </td>
              <td className={`${densityConfig.cellPaddingClass} text-right whitespace-nowrap`}>
                <RowActionMenu
                  primaryAction={{
                    label: "Sửa",
                    icon: Pencil,
                    onClick: () => onEditTransaction(tx),
                  }}
                  menuAriaLabel={`Thao tác khác cho giao dịch ${tx.note || tx.id}`}
                  menuItems={[
                    {
                      id: "duplicate",
                      label: "Nhân bản giao dịch",
                      icon: Copy,
                      onClick: () => {
                        addTransaction({
                          amount: tx.amount,
                          date: tx.date,
                          type: tx.type,
                          categoryId: tx.categoryId,
                          accountId: tx.accountId,
                          toAccountId: tx.toAccountId,
                          memberId: tx.memberId,
                          scope: tx.scope,
                          note: tx.note?.trim() || undefined,
                          tag: tx.tag,
                          updatedAt: new Date().toISOString(),
                        });
                        onFlashToast("Đã nhân bản giao dịch.");
                      },
                    },
                    {
                      id: "copy-summary",
                      label: "Sao chép tóm tắt",
                      icon: ClipboardCopy,
                      separatorBefore: true,
                      groupLabel: "Tiện ích",
                      onClick: async () => {
                        const catName =
                          tx.type === "TRANSFER" ? "Chuyển ví" : cat?.name || tx.categoryId;
                        const accName = acc?.name || tx.accountId;
                        const sign = tx.type === "EXPENSE" ? "-" : tx.type === "INCOME" ? "+" : "";
                        const summary = [
                          formatDateVN(tx.date),
                          tx.note?.trim() || catName,
                          `${sign}${formatVNDMasked(tx.amount, isPrivacyMode)}`,
                          `${catName} · ${accName}`,
                          `ID: ${tx.id}`,
                        ].join(" | ");
                        const ok = await copyTextToClipboard(summary);
                        onFlashToast(
                          ok ? "Đã sao chép tóm tắt giao dịch." : "Không thể truy cập Clipboard."
                        );
                      },
                    },
                    {
                      id: "export-csv",
                      label: "Xuất CSV dòng này",
                      icon: Download,
                      onClick: () => {
                        exportSelectedTransactionsToCsv(
                          [tx],
                          categories,
                          accounts,
                          settings.husbandName,
                          settings.wifeName,
                          isPrivacyMode
                        );
                        onFlashToast("Đã xuất file CSV cho giao dịch đã chọn.");
                      },
                    },
                    {
                      id: "delete",
                      label: "Xóa giao dịch",
                      icon: Trash2,
                      tone: "danger",
                      separatorBefore: true,
                      onClick: () =>
                        onSetPendingDelete({
                          label: `Xóa giao dịch "${tx.note || tx.id}"?`,
                          onConfirm: () => {
                            deleteTransaction(tx.id);
                            onFlashToast("Đã xóa giao dịch.");
                          },
                        }),
                    },
                  ]}
                />
              </td>
            </tr>
          );
        })}
        {filteredTxRows.length === 0 && (
          <tr>
            <td colSpan={8} className="p-0">
              <TableEmptyState
                compact
                accentTone="blue"
                mode={isCollectionFiltered ? "filtered" : "empty"}
                title={
                  isCollectionFiltered
                    ? "Không tìm thấy giao dịch nào khớp bộ lọc"
                    : "Chưa có giao dịch nào"
                }
                onResetFilters={isCollectionFiltered ? onResetCollectionFilters : undefined}
                primaryAction={{ label: "Thêm giao dịch", onClick: onCreatePrimary }}
              />
            </td>
          </tr>
        )}
      </tbody>
      {filteredTxRows.length > 0 && (
        <TableStickyFooter>
          <tr>
            <td colSpan={5} className="py-2.5 px-4 text-left text-slate-600 dark:text-slate-300">
              Tổng ({filteredTxRows.length} giao dịch)
            </td>
            <td colSpan={2} className="py-2.5 px-4 text-right whitespace-nowrap">
              <span className="text-emerald-600 dark:text-emerald-400 mr-2">
                Thu +{formatVNDMasked(totalIncome, isPrivacyMode)}
              </span>
              <span className="text-rose-600 dark:text-rose-400 mr-2">
                Chi -{formatVNDMasked(totalExpense, isPrivacyMode)}
              </span>
              <span className="text-slate-900 dark:text-white font-black">
                Ròng: {netDiff >= 0 ? "+" : ""}
                {formatVNDMasked(netDiff, isPrivacyMode)}
              </span>
            </td>
            <td className="py-2.5 px-4" />
          </tr>
        </TableStickyFooter>
      )}
    </table>
  );
}

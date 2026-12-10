"use client";

import React, { useState, useMemo, useEffect, useRef } from "react";
import {
  CheckCircle2,
  Search,
  Download,
  ChevronLeft,
  ChevronRight,
  Trash2,
  X,
  ReceiptText,
} from "lucide-react";
import { useFinance } from "@/context/FinanceContext";
import { formatVNDMasked, getMonthDisplayLabel } from "@/lib/formatters";
import { exportSelectedTransactionsToCsv } from "@/lib/storage";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import {
  CenterPeekSaveAction,
  TransactionCenterPeekModal,
} from "@/components/transactions/TransactionCenterPeekModal";
import {
  SortDirection,
  sortTransactionsList,
  TransactionList,
  TransactionSortField,
} from "@/components/dashboard/TransactionList";
import {
  ContextualBulkBar,
  useRowSelection,
  useSavedCellFlash,
} from "@/components/common/table";
import { SelectInput, TextInput } from "@/components/common/inputs";
import {
  ExpenseScope,
  FamilyMember,
  Transaction,
  TransactionType,
} from "@/types/finance";

function buildPaginationPages(
  currentPage: number,
  totalPages: number
): (number | "ellipsis")[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, idx) => idx + 1);
  }
  const pages: (number | "ellipsis")[] = [1];
  const start = Math.max(2, currentPage - 1);
  const end = Math.min(totalPages - 1, currentPage + 1);

  if (start > 2) {
    pages.push("ellipsis");
  }
  for (let p = start; p <= end; p++) {
    pages.push(p);
  }
  if (end < totalPages - 1) {
    pages.push("ellipsis");
  }
  pages.push(totalPages);
  return pages;
}

export function TransactionsView() {
  const {
    filteredTransactions,
    categories,
    accounts,
    selectedMonth,
    setSelectedMonth,
    availableMonths,
    selectedType,
    setSelectedType,
    selectedCategory,
    setSelectedCategory,
    selectedAccount,
    setSelectedAccount,
    searchQuery,
    setSearchQuery,
    deleteTransaction,
    updateTransactionsBatch,
    deleteTransactionsBatch,
    getCategoryById,
    openEditTransactionModal,
    activePerspective,
    settings,
    isPrivacyMode,
  } = useFinance();

  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [isBulkDeleteOpen, setIsBulkDeleteOpen] = useState(false);
  const [selectedTxForPeek, setSelectedTxForPeek] = useState<Transaction | null>(null);
  const [highlightedTxId, setHighlightedTxId] = useState<string | null>(null);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const noticeTimerRef = useRef<number | null>(null);
  const { triggerFlash: triggerTxFlash, isFlashed: isTxFlashed } = useSavedCellFlash(2200);
  const [sortField, setSortField] = useState<TransactionSortField>("date");
  const [sortDirection, setSortDirection] = useState<SortDirection>("desc");
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current);
      }
    };
  }, []);

  const showActionNotice = (message: string) => {
    setSaveNotice(message);
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current);
    }
    noticeTimerRef.current = window.setTimeout(() => {
      setSaveNotice(null);
      noticeTimerRef.current = null;
    }, 2600);
  };

  const handleCenterPeekSaved = (txId: string, action: CenterPeekSaveAction) => {
    setHighlightedTxId(txId);
    triggerTxFlash(txId);
    showActionNotice(
      action === "DUPLICATED"
        ? "Đã nhân bản giao dịch mới vào Sổ Thu Chi ✓"
        : "Đã cập nhật thay đổi giao dịch ✓"
    );
  };

  const totalPages = Math.max(1, Math.ceil(filteredTransactions.length / pageSize));
  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const filterSummary = useMemo(() => {
    let income = 0;
    let expense = 0;

    filteredTransactions.forEach((tx) => {
      if (tx.type === "INCOME") income += tx.amount;
      if (tx.type === "EXPENSE") expense += tx.amount;
    });

    return {
      count: filteredTransactions.length,
      income,
      expense,
      diff: income - expense,
    };
  }, [filteredTransactions]);

  const sortedFilteredTransactions = useMemo(
    () =>
      sortTransactionsList(
        filteredTransactions,
        sortField,
        sortDirection,
        getCategoryById
      ),
    [filteredTransactions, sortField, sortDirection, getCategoryById]
  );

  const paginatedList = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return sortedFilteredTransactions.slice(start, start + pageSize);
  }, [sortedFilteredTransactions, currentPage]);

  const visiblePageIds = useMemo(() => paginatedList.map((t) => t.id), [paginatedList]);

  const {
    selectedSet,
    allVisibleSelected,
    someVisibleSelected,
    toggleRow,
    toggleAllVisible,
    selectAllIds,
    clearSelection,
  } = useRowSelection(visiblePageIds);

  const validSelectedTxs = useMemo(
    () => sortedFilteredTransactions.filter((t) => selectedSet.has(t.id)),
    [sortedFilteredTransactions, selectedSet]
  );

  const selectedSummary = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const tx of validSelectedTxs) {
      if (tx.type === "INCOME") income += tx.amount;
      else if (tx.type === "EXPENSE") expense += tx.amount;
    }
    return { income, expense, diff: income - expense };
  }, [validSelectedTxs]);

  const singleSelectedType = useMemo(() => {
    if (validSelectedTxs.length === 0) return null;
    const firstType = validSelectedTxs[0].type;
    if (firstType === "TRANSFER") return null;
    return validSelectedTxs.every((t) => t.type === firstType) ? firstType : null;
  }, [validSelectedTxs]);

  const bulkCategoryOptions = useMemo(
    () => (singleSelectedType ? categories.filter((c) => c.type === singleSelectedType) : []),
    [categories, singleSelectedType]
  );

  const targetTx = filteredTransactions.find((tx) => tx.id === deleteTargetId);

  const paginationItems = useMemo(
    () => buildPaginationPages(currentPage, totalPages),
    [currentPage, totalPages]
  );

  return (
    <div className="space-y-4">
      {/* 1. Thanh Lọc & Tìm kiếm Toàn diện */}
      <div className="bg-white dark:bg-slate-900 rounded-xl p-5 border border-[#DCE4EE] dark:border-slate-800 shadow-xs space-y-4">
        {/* Quick Month Filter Bar */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          <button
            type="button"
            onClick={() => {
              setSelectedMonth("ALL");
              setCurrentPage(1);
            }}
            className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
              selectedMonth === "ALL"
                ? "bg-blue-600 text-white shadow-xs"
                : "bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300"
            }`}
          >
            Tất cả thời gian
          </button>
          {availableMonths.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => {
                setSelectedMonth(m);
                setCurrentPage(1);
              }}
              className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                selectedMonth === m
                  ? "bg-blue-600 text-white shadow-xs"
                  : "bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300"
              }`}
            >
              {getMonthDisplayLabel(m)}
            </button>
          ))}
        </div>

        {/* Dòng Dropdowns: Loại, Tài khoản, Danh mục, Search dùng bộ Input tái sử dụng */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-[#E9EEF5] dark:border-slate-800">
          <SelectInput
            value={selectedType}
            onChange={(val) => {
              setSelectedType(val as "ALL" | TransactionType);
              setCurrentPage(1);
            }}
            options={[
              { value: "ALL", label: "Tất cả loại giao dịch" },
              { value: "INCOME", label: "Thu nhập" },
              { value: "EXPENSE", label: "Chi tiêu" },
              { value: "TRANSFER", label: "Chuyển khoản" },
            ]}
          />

          <SelectInput
            value={selectedAccount}
            onChange={(val) => {
              setSelectedAccount(val);
              setCurrentPage(1);
            }}
            options={[
              { value: "ALL", label: "Tất cả tài khoản (Ví)" },
              ...accounts.map((a) => ({ value: a.id, label: a.name })),
            ]}
          />

          <SelectInput
            value={selectedCategory}
            onChange={(val) => {
              setSelectedCategory(val);
              setCurrentPage(1);
            }}
            options={[
              { value: "ALL", label: "Tất cả danh mục" },
              ...categories.map((c) => ({
                value: c.id,
                label: `${c.type === "INCOME" ? "[Thu] " : "[Chi] "}${c.name}`,
              })),
            ]}
          />

          <TextInput
            value={searchQuery}
            onChange={(val) => {
              setSearchQuery(val);
              setCurrentPage(1);
            }}
            placeholder="Tìm theo ghi chú..."
            leadingIcon={<Search className="w-4 h-4" />}
            trailingElement={
              searchQuery ? (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label="Xóa từ khóa tìm kiếm"
                  className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              ) : undefined
            }
          />
        </div>
      </div>

      {/* 2. Dòng Tóm tắt Chỉ số */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-2 text-xs font-bold text-slate-600 dark:text-slate-400">
        <div className="flex flex-wrap items-center gap-4 sm:gap-8 tabular-nums">
          <span className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-200">
            <ReceiptText className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
            <span>
              <strong>{filterSummary.count}</strong> giao dịch{" "}
              {activePerspective !== "ALL"
                ? `(${activePerspective === "HUSBAND" ? settings.husbandName : settings.wifeName})`
                : "(My Home)"}
            </span>
          </span>
          <span className="text-emerald-600 dark:text-emerald-400">
            Thu: <strong>{formatVNDMasked(filterSummary.income, isPrivacyMode)}</strong>
          </span>
          <span className="text-rose-600 dark:text-rose-400">
            Chi: <strong>{formatVNDMasked(filterSummary.expense, isPrivacyMode)}</strong>
          </span>
          <span className="text-blue-600 dark:text-blue-400">
            Chênh lệch: <strong>{formatVNDMasked(filterSummary.diff, isPrivacyMode)}</strong>
          </span>
        </div>

        {saveNotice && (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-bold">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span>{saveNotice}</span>
          </span>
        )}
      </div>

      {/* 3. Bảng Giao Dịch Chi Tiết Đa Thiết Bị (TransactionList đã fix sort toàn bộ lọc trước khi phân trang) */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-[#DCE4EE] dark:border-slate-800 shadow-xs overflow-hidden">
        <TransactionList
          transactions={paginatedList}
          sortField={sortField}
          sortDirection={sortDirection}
          onSortChange={(nextField, nextDirection) => {
            setSortField(nextField);
            setSortDirection(nextDirection);
            setCurrentPage(1);
          }}
          searchQuery={searchQuery}
          showTableControls={true}
          summaryTotals={filterSummary}
          savedFlashRowId={
            highlightedTxId && isTxFlashed(highlightedTxId) ? highlightedTxId : null
          }
          selectable={true}
          selectedIds={selectedSet}
          onToggleSelect={toggleRow}
          onToggleSelectAll={toggleAllVisible}
          allSelected={allVisibleSelected}
          someSelected={someVisibleSelected}
          onEdit={(tx) => openEditTransactionModal(tx)}
          onDelete={(tx) => setDeleteTargetId(tx.id)}
          onSelect={(tx) => setSelectedTxForPeek(tx)}
          emptyMessage="Không tìm thấy giao dịch nào phù hợp"
        />

        {/* Phân trang cửa sổ có dấu … */}
        {filteredTransactions.length > pageSize && (
          <div className="p-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <nav aria-label="Phân trang sổ giao dịch" className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Trang trước"
                disabled={currentPage === 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="min-w-[32px] h-8 px-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-30 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              {paginationItems.map((item, idx) =>
                item === "ellipsis" ? (
                  <span
                    key={`ellipsis-${idx}`}
                    aria-hidden="true"
                    className="w-7 h-8 flex items-center justify-center font-bold text-slate-400 select-none"
                  >
                    …
                  </span>
                ) : (
                  <button
                    key={item}
                    type="button"
                    aria-current={currentPage === item ? "page" : undefined}
                    onClick={() => setCurrentPage(item)}
                    className={`min-w-[32px] h-8 px-2 rounded-lg font-bold text-xs tabular-nums cursor-pointer transition-colors ${
                      currentPage === item
                        ? "bg-blue-600 text-white"
                        : "hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300"
                    }`}
                  >
                    {item}
                  </button>
                )
              )}
              <button
                type="button"
                aria-label="Trang sau"
                disabled={currentPage === totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className="min-w-[32px] h-8 px-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-30 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </nav>
            <span className="tabular-nums">
              Hiển thị {(currentPage - 1) * pageSize + 1}-
              {Math.min(currentPage * pageSize, filteredTransactions.length)} của{" "}
              {filteredTransactions.length} giao dịch
            </span>
          </div>
        )}
      </div>

      <ConfirmDialog
        isOpen={deleteTargetId !== null}
        title="Xóa giao dịch này?"
        message={`Bạn có chắc muốn xóa giao dịch ${
          targetTx ? formatVNDMasked(targetTx.amount, isPrivacyMode) : ""
        }?`}
        confirmLabel="Xóa"
        cancelLabel="Hủy"
        isDanger={true}
        onConfirm={() => {
          if (deleteTargetId) {
            deleteTransaction(deleteTargetId);
            setDeleteTargetId(null);
          }
        }}
        onCancel={() => setDeleteTargetId(null)}
      />

      <ConfirmDialog
        isOpen={isBulkDeleteOpen}
        title={`Xóa ${validSelectedTxs.length} giao dịch đã chọn?`}
        message={`Bạn sắp xóa vĩnh viễn ${validSelectedTxs.length} giao dịch khỏi Sổ Thu Chi (Thu +${formatVNDMasked(
          selectedSummary.income,
          isPrivacyMode
        )}, Chi -${formatVNDMasked(
          selectedSummary.expense,
          isPrivacyMode
        )}). Số dư các ví sẽ được tính lại tự động.`}
        confirmLabel={`Xóa ${validSelectedTxs.length} giao dịch`}
        cancelLabel="Giữ lại"
        isDanger={true}
        onConfirm={() => {
          const count = validSelectedTxs.length;
          const ids = validSelectedTxs.map((t) => t.id);
          deleteTransactionsBatch(ids);
          clearSelection();
          setIsBulkDeleteOpen(false);
          showActionNotice(`Đã xóa ${count} giao dịch khỏi Sổ Thu Chi ✓`);
        }}
        onCancel={() => setIsBulkDeleteOpen(false)}
      />

      {/* Contextual Bulk Action Bar (hiện chỉ khi chọn >= 1 dòng) */}
      <ContextualBulkBar
        selectedCount={validSelectedTxs.length}
        entityLabel="giao dịch"
        testId="transactions-bulk-bar"
        totalMatchingCount={sortedFilteredTransactions.length}
        onSelectAllMatching={() =>
          selectAllIds(sortedFilteredTransactions.map((t) => t.id))
        }
        onClearSelection={clearSelection}
        summary={
          <>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
              ·
            </span>
            <span className="text-emerald-700 dark:text-emerald-400 font-bold">
              Thu +{formatVNDMasked(selectedSummary.income, isPrivacyMode)}
            </span>
            <span className="text-rose-600 dark:text-rose-400 font-bold">
              Chi -{formatVNDMasked(selectedSummary.expense, isPrivacyMode)}
            </span>
            <span
              className={`font-extrabold ${
                selectedSummary.diff >= 0
                  ? "text-slate-800 dark:text-slate-100"
                  : "text-rose-600 dark:text-rose-400"
              }`}
            >
              Ròng {selectedSummary.diff >= 0 ? "+" : "-"}
              {formatVNDMasked(Math.abs(selectedSummary.diff), isPrivacyMode)}
            </span>
          </>
        }
      >
        <select
          value=""
          aria-label="Chuyển thành viên hàng loạt"
          onChange={(e) => {
            const memberId = e.target.value as FamilyMember;
            if (!memberId) return;
            const updated = updateTransactionsBatch(
              validSelectedTxs.map((t) => t.id),
              { memberId }
            );
            if (updated > 0) {
              showActionNotice(`Đã chuyển thành viên cho ${updated} giao dịch ✓`);
            }
          }}
          className="min-h-[34px] px-2.5 py-1 rounded-lg border border-[#DCE4EE] dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
        >
          <option value="" disabled>
            Chuyển thành viên...
          </option>
          <option value="HUSBAND">{settings.husbandName}</option>
          <option value="WIFE">{settings.wifeName}</option>
          <option value="SHARED">Quỹ chung</option>
        </select>

        <select
          value=""
          aria-label="Đổi phạm vi hàng loạt"
          onChange={(e) => {
            const scope = e.target.value as ExpenseScope;
            if (!scope) return;
            const updated = updateTransactionsBatch(
              validSelectedTxs.map((t) => t.id),
              { scope }
            );
            if (updated > 0) {
              showActionNotice(
                `Đã đổi phạm vi (${scope === "FAMILY" ? "Chung" : "Cá nhân"}) cho ${updated} giao dịch ✓`
              );
            }
          }}
          className="min-h-[34px] px-2.5 py-1 rounded-lg border border-[#DCE4EE] dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
        >
          <option value="" disabled>
            Đổi phạm vi...
          </option>
          <option value="FAMILY">Chung gia đình</option>
          <option value="PERSONAL">Cá nhân</option>
        </select>

        <select
          value=""
          disabled={!singleSelectedType}
          aria-label="Đổi danh mục hàng loạt"
          title={
            singleSelectedType
              ? "Đổi danh mục cho tất cả giao dịch đã chọn"
              : "Chỉ đổi danh mục hàng loạt khi các dòng chọn cùng là Thu hoặc cùng là Chi"
          }
          onChange={(e) => {
            const categoryId = e.target.value;
            if (!categoryId) return;
            const updated = updateTransactionsBatch(
              validSelectedTxs.map((t) => t.id),
              { categoryId }
            );
            if (updated > 0) {
              const catName = getCategoryById(categoryId)?.name || "danh mục mới";
              showActionNotice(`Đã chuyển ${updated} giao dịch sang "${catName}" ✓`);
            }
          }}
          className="min-h-[34px] px-2.5 py-1 rounded-lg border border-[#DCE4EE] dark:border-slate-700 bg-slate-50 dark:bg-slate-800 disabled:opacity-45 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer max-w-[170px]"
        >
          <option value="" disabled>
            {singleSelectedType ? "Đổi danh mục..." : "Đổi danh mục (cùng loại)"}
          </option>
          {bulkCategoryOptions.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={() => {
            exportSelectedTransactionsToCsv(
              validSelectedTxs,
              categories,
              accounts,
              settings.husbandName,
              settings.wifeName,
              isPrivacyMode
            );
            showActionNotice(
              `Đã xuất CSV ${validSelectedTxs.length} giao dịch đã chọn ✓`
            );
          }}
          className="min-h-[34px] px-3 py-1 rounded-lg border border-[#DCE4EE] dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
        >
          <Download className="w-3.5 h-3.5" />
          <span>{isPrivacyMode ? "CSV (Ẩn số)" : "Xuất CSV"}</span>
        </button>

        <button
          type="button"
          data-testid="transactions-bulk-delete-btn"
          onClick={() => setIsBulkDeleteOpen(true)}
          className="min-h-[34px] px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>Xóa ({validSelectedTxs.length})</span>
        </button>
      </ContextualBulkBar>

      {/* Center Peek Modal: Read-only audit metadata + Editable fields */}
      <TransactionCenterPeekModal
        transaction={selectedTxForPeek}
        isOpen={selectedTxForPeek !== null}
        onClose={() => setSelectedTxForPeek(null)}
        onSaved={handleCenterPeekSaved}
        onDelete={(id) => {
          setSelectedTxForPeek(null);
          setDeleteTargetId(id);
        }}
      />
    </div>
  );
}

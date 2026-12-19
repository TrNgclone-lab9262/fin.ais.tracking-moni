"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpDown,
  ArrowUpRight,
  Building2,
  Check,
  ChevronDown,
  ChevronUp,
  ClipboardCopy,
  Copy,
  Download,
  Eye,
  Pencil,
  Trash2,
  Users,
} from "lucide-react";
import { useFinance } from "@/context/FinanceContext";
import { formatDateVN, formatVNDMasked } from "@/lib/formatters";
import { getScopedStorageKey } from "@/lib/storage";
import { COUPLE_REVIEW_META, VALUE_TAG_META } from "@/lib/transactionFeedback";
import { Category, ExpenseScope, Transaction } from "@/types/finance";
import {
  HighlightText,
  InlineEditableCell,
  RowActionMenu,
  RowActionMenuItem,
  SelectionHeaderCell,
  SelectionRowCell,
  SortableHeaderCell,
  TableColumnToggleItem,
  TableDisplayOptionsPopover,
  TableEmptyState,
  TableStickyFooter,
  ToolbarIconButton,
  useTableDensity,
} from "@/components/common/table";

export type TransactionSortField = "date" | "note" | "category" | "amount";
export type SortDirection = "asc" | "desc";
export type TransactionColumnId =
  | "date"
  | "note"
  | "category"
  | "memberAccount"
  | "amount";

export interface TransactionSummaryTotals {
  count: number;
  income: number;
  expense: number;
  diff: number;
}

const TX_COLS_STORAGE_KEY = "HOME_MONI_TABLE_COLS_V2::transactions";

const DEFAULT_TX_COLUMNS: TableColumnToggleItem[] = [
  { id: "date", label: "Ngày", visible: true, hideable: true },
  { id: "note", label: "Mô tả", visible: true, hideable: false },
  { id: "category", label: "Danh mục", visible: true, hideable: true },
  { id: "memberAccount", label: "Thành viên · Ví (cột riêng)", visible: false, hideable: true },
  { id: "amount", label: "Số tiền (VNĐ)", visible: true, hideable: true },
];

function readStoredTxColumns(): Record<TransactionColumnId, boolean> {
  const fallback: Record<TransactionColumnId, boolean> = {
    date: true,
    note: true,
    category: true,
    memberAccount: false,
    amount: true,
  };
  if (typeof window === "undefined") return fallback;
  try {
    const key = getScopedStorageKey(TX_COLS_STORAGE_KEY) || TX_COLS_STORAGE_KEY;
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<Record<TransactionColumnId, boolean>>;
    return {
      date: typeof parsed.date === "boolean" ? parsed.date : true,
      note: true,
      category: typeof parsed.category === "boolean" ? parsed.category : true,
      memberAccount:
        typeof parsed.memberAccount === "boolean" ? parsed.memberAccount : false,
      amount: typeof parsed.amount === "boolean" ? parsed.amount : true,
    };
  } catch {
    return fallback;
  }
}

export function sortTransactionsList(
  transactions: Transaction[],
  sortField: TransactionSortField,
  sortDirection: SortDirection,
  getCategoryById: (id: string) => Category | undefined
): Transaction[] {
  const dir = sortDirection === "asc" ? 1 : -1;

  const getCategoryLabel = (tx: Transaction): string => {
    if (tx.type === "TRANSFER") return "Chuyển khoản ví";
    return getCategoryById(tx.categoryId)?.name || "Khác";
  };

  const getDescriptionLabel = (tx: Transaction): string => {
    if (tx.note?.trim()) return tx.note.trim();
    return getCategoryLabel(tx);
  };

  return [...transactions].sort((a, b) => {
    let cmp = 0;
    if (sortField === "date") {
      cmp = a.date.localeCompare(b.date);
    } else if (sortField === "amount") {
      cmp = a.amount - b.amount;
    } else if (sortField === "category") {
      cmp = getCategoryLabel(a).localeCompare(getCategoryLabel(b), "vi");
    } else {
      cmp = getDescriptionLabel(a).localeCompare(getDescriptionLabel(b), "vi");
    }

    if (cmp !== 0) return cmp * dir;
    const dateFallback = b.date.localeCompare(a.date);
    if (dateFallback !== 0) return dateFallback;
    return (b.createdAt || "").localeCompare(a.createdAt || "");
  });
}

export interface TransactionListProps {
  transactions: Transaction[];
  onEdit?: (tx: Transaction) => void;
  onDelete?: (tx: Transaction) => void;
  onDuplicate?: (tx: Transaction) => void;
  onSelect?: (tx: Transaction) => void;
  onToggleScope?: (tx: Transaction, nextScope: ExpenseScope) => void;
  onCopySummary?: (tx: Transaction) => void;
  onExportCsv?: (tx: Transaction) => void;
  onInlineUpdate?: (tx: Transaction, patch: { note?: string; amount?: number }) => void;
  compact?: boolean;
  maxItems?: number;
  defaultSortField?: TransactionSortField;
  defaultSortDirection?: SortDirection;
  sortField?: TransactionSortField;
  sortDirection?: SortDirection;
  onSortChange?: (field: TransactionSortField, direction: SortDirection) => void;
  searchQuery?: string;
  showTableControls?: boolean;
  summaryTotals?: TransactionSummaryTotals;
  savedFlashRowId?: string | null;
  selectable?: boolean;
  selectedIds?: ReadonlySet<string>;
  onToggleSelect?: (txId: string, shiftKey: boolean) => void;
  onToggleSelectAll?: () => void;
  allSelected?: boolean;
  someSelected?: boolean;
  focusedRowId?: string | null;
  shortcutsHelpOpen?: boolean;
  onShortcutsHelpOpenChange?: (next: boolean) => void;
  onExportFilteredCsv?: () => void;
  hasBaseData?: boolean;
  hasActiveFilters?: boolean;
  onResetFilters?: () => void;
  onAddNew?: () => void;
  emptyMessage?: string;
  className?: string;
}

export function TransactionList({
  transactions,
  onEdit,
  onDelete,
  onDuplicate,
  onSelect,
  onToggleScope,
  onCopySummary,
  onExportCsv,
  onInlineUpdate,
  compact = false,
  maxItems,
  defaultSortField = "date",
  defaultSortDirection = "desc",
  sortField: controlledSortField,
  sortDirection: controlledSortDirection,
  onSortChange,
  searchQuery = "",
  showTableControls = false,
  summaryTotals,
  savedFlashRowId = null,
  selectable = false,
  selectedIds,
  onToggleSelect,
  onToggleSelectAll,
  allSelected = false,
  someSelected = false,
  focusedRowId = null,
  shortcutsHelpOpen,
  onShortcutsHelpOpenChange,
  onExportFilteredCsv,
  hasBaseData,
  hasActiveFilters = false,
  onResetFilters,
  onAddNew,
  emptyMessage = "Chưa có giao dịch nào phù hợp",
  className = "",
}: TransactionListProps) {
  const {
    getCategoryById,
    getAccountById,
    isPrivacyMode,
    settings,
    getSkyOneLinkForTransaction,
    switchSubApp,
  } = useFinance();

  const [internalSortField, setInternalSortField] =
    useState<TransactionSortField>(defaultSortField);
  const [internalSortDirection, setInternalSortDirection] =
    useState<SortDirection>(defaultSortDirection);

  const isControlledSort =
    controlledSortField !== undefined &&
    controlledSortDirection !== undefined &&
    onSortChange !== undefined;

  const sortField = isControlledSort ? controlledSortField : internalSortField;
  const sortDirection = isControlledSort
    ? controlledSortDirection
    : internalSortDirection;

  const {
    density,
    setDensity,
    config: densityConfig,
  } = useTableDensity("transactions");

  const [colVisibility, setColVisibility] = useState<
    Record<TransactionColumnId, boolean>
  >(() => readStoredTxColumns());

  useEffect(() => {
    if (!showTableControls || typeof window === "undefined") return;
    try {
      const key = getScopedStorageKey(TX_COLS_STORAGE_KEY) || TX_COLS_STORAGE_KEY;
      window.localStorage.setItem(key, JSON.stringify(colVisibility));
    } catch {
      // Ignore quota errors
    }
  }, [colVisibility, showTableControls]);

  const handleToggleColumn = (colId: string) => {
    const id = colId as TransactionColumnId;
    if (id === "note") return;
    setColVisibility((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleResetColumns = () => {
    setColVisibility({
      date: true,
      note: true,
      category: true,
      memberAccount: false,
      amount: true,
    });
  };

  const columnToggleItems = useMemo<TableColumnToggleItem[]>(
    () =>
      DEFAULT_TX_COLUMNS.map((c) => ({
        ...c,
        visible: colVisibility[c.id as TransactionColumnId] ?? true,
      })),
    [colVisibility]
  );

  const isColVisible = (id: TransactionColumnId): boolean => {
    if (compact) {
      return id !== "memberAccount";
    }
    if (!showTableControls) return true;
    return colVisibility[id] ?? true;
  };

  const handleSort = (field: TransactionSortField) => {
    const nextDirection: SortDirection =
      sortField === field
        ? sortDirection === "asc"
          ? "desc"
          : "asc"
        : field === "date" || field === "amount"
        ? "desc"
        : "asc";

    if (isControlledSort) {
      onSortChange(field, nextDirection);
    } else {
      setInternalSortField(field);
      setInternalSortDirection(nextDirection);
    }
  };

  const sortedTransactions = useMemo(() => {
    const sorted = isControlledSort
      ? transactions
      : sortTransactionsList(
          transactions,
          sortField,
          sortDirection,
          getCategoryById
        );
    return typeof maxItems === "number" ? sorted.slice(0, maxItems) : sorted;
  }, [
    transactions,
    isControlledSort,
    sortField,
    sortDirection,
    maxItems,
    getCategoryById,
  ]);

  const renderSortIcon = (field: TransactionSortField) => {
    if (sortField !== field) {
      return <ArrowUpDown className="w-3 h-3 text-slate-400 shrink-0" />;
    }
    return sortDirection === "asc" ? (
      <ChevronUp className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
    ) : (
      <ChevronDown className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
    );
  };

  const showActions = Boolean(onEdit || onDelete || onDuplicate);
  const showDesktopSelection = Boolean(selectable && !compact && onToggleSelect);
  const showMobileSelection = Boolean(selectable && onToggleSelect);

  const visibleDataColumnOrder: TransactionColumnId[] = (
    ["date", "note", "category", "memberAccount", "amount"] as TransactionColumnId[]
  ).filter((id) => isColVisible(id));

  const amountColIndex = visibleDataColumnOrder.indexOf("amount");
  const totalDesktopCols =
    (showDesktopSelection ? 1 : 0) +
    visibleDataColumnOrder.length +
    (showActions ? 1 : 0);

  if (transactions.length === 0) {
    const isFiltered = Boolean(
      hasActiveFilters || searchQuery.trim() || (hasBaseData === true && onResetFilters)
    );
    return (
      <div className={className}>
        <TableEmptyState
          mode={isFiltered ? "filtered" : "empty"}
          title={isFiltered ? emptyMessage : "Chưa có giao dịch nào"}
          description={
            isFiltered
              ? undefined
              : "Ghi chép thu chi hàng ngày để theo dõi dòng tiền và cân đối ví gia đình."
          }
          searchQuery={searchQuery}
          onResetFilters={onResetFilters}
          primaryAction={
            onAddNew ? { label: "Thêm giao dịch mới", onClick: onAddNew } : undefined
          }
          accentTone="blue"
          icon={isFiltered ? undefined : AlertCircle}
        />
      </div>
    );
  }

  return (
    <div className={`w-full ${className}`} data-testid="transaction-list">
      {/* Desktop Controls Bar (Density + Column Visibility) */}
      {showTableControls && !compact && (
        <div className="hidden md:flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-slate-50/60 dark:bg-slate-900 border-b border-[#E9EEF5] dark:border-slate-800">
          <div className="flex items-center gap-2 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            <span>
              Đang xem{" "}
              <strong className="text-slate-700 dark:text-slate-200 tabular-nums">
                {sortedTransactions.length}
              </strong>
              {summaryTotals && summaryTotals.count > sortedTransactions.length
                ? ` / ${summaryTotals.count}`
                : ""}{" "}
              giao dịch
            </span>
            {searchQuery.trim() && (
              <span className="text-blue-700 dark:text-blue-300 font-bold">
                · Khớp từ khóa &ldquo;{searchQuery.trim()}&rdquo;
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {onExportFilteredCsv && sortedTransactions.length > 0 && (
              <ToolbarIconButton
                icon={Download}
                tooltip={isPrivacyMode ? "Xuất CSV (Đang ẩn số tiền)" : "Xuất CSV"}
                accentTone="blue"
                onClick={onExportFilteredCsv}
              />
            )}
            <TableDisplayOptionsPopover
              accentTone="blue"
              density={density}
              onDensityChange={setDensity}
              columns={columnToggleItems}
              onToggleColumn={handleToggleColumn}
              onResetColumns={handleResetColumns}
              isOpen={shortcutsHelpOpen ? true : undefined}
              onOpenChange={onShortcutsHelpOpenChange}
            />
          </div>
        </div>
      )}

      {/* Desktop Table */}
      <div
        className={`hidden md:block ${
          compact ? "overflow-x-auto" : "overflow-auto max-h-[600px]"
        }`}
      >
        <table
          className={`w-full text-left border-collapse ${
            compact ? "text-xs" : densityConfig.textSizeClass
          }`}
        >
          <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-slate-800 text-slate-500 dark:text-slate-400 font-bold border-b border-[#E9EEF5] dark:border-slate-700 shadow-[0_1px_0_0_rgba(15,23,42,0.05)] dark:shadow-[0_1px_0_0_rgba(255,255,255,0.05)]">
            <tr>
              {showDesktopSelection && (
                <SelectionHeaderCell
                  checked={allSelected}
                  indeterminate={someSelected}
                  onToggleAll={() => onToggleSelectAll?.()}
                  paddingClassName={densityConfig.headerPaddingClass}
                />
              )}

              {isColVisible("date") && (
                <SortableHeaderCell
                  label="Ngày"
                  align="left"
                  active={sortField === "date"}
                  direction={sortDirection}
                  onSort={() => handleSort("date")}
                  paddingClassName={
                    compact ? "py-3 px-3.5" : densityConfig.headerPaddingClass
                  }
                />
              )}

              {isColVisible("note") && (
                <SortableHeaderCell
                  label="Mô tả"
                  align="left"
                  active={sortField === "note"}
                  direction={sortDirection}
                  onSort={() => handleSort("note")}
                  paddingClassName={
                    compact ? "py-3 px-3.5" : densityConfig.headerPaddingClass
                  }
                />
              )}

              {isColVisible("category") && (
                <SortableHeaderCell
                  label="Danh mục"
                  align="left"
                  active={sortField === "category"}
                  direction={sortDirection}
                  onSort={() => handleSort("category")}
                  paddingClassName={
                    compact ? "py-3 px-3.5" : densityConfig.headerPaddingClass
                  }
                />
              )}

              {isColVisible("memberAccount") && (
                <th
                  className={`${
                    compact ? "py-3 px-3.5" : densityConfig.headerPaddingClass
                  } text-left whitespace-nowrap hidden lg:table-cell`}
                >
                  Thành viên · Ví
                </th>
              )}

              {isColVisible("amount") && (
                <SortableHeaderCell
                  label="Số tiền"
                  unitLabel="(VNĐ)"
                  align="right"
                  active={sortField === "amount"}
                  direction={sortDirection}
                  onSort={() => handleSort("amount")}
                  paddingClassName={
                    compact ? "py-3 px-3.5" : densityConfig.headerPaddingClass
                  }
                />
              )}

              {showActions && (
                <th
                  className={`${
                    compact ? "py-3 px-3" : densityConfig.headerPaddingClass
                  } text-right whitespace-nowrap`}
                >
                  Thao tác
                </th>
              )}
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {sortedTransactions.map((tx) => {
              const cat = getCategoryById(tx.categoryId);
              const acc = getAccountById(tx.accountId);
              const toAcc = tx.toAccountId
                ? getAccountById(tx.toAccountId)
                : undefined;
              const isExpense = tx.type === "EXPENSE";
              const isTransfer = tx.type === "TRANSFER";
              const memberLabel =
                tx.memberId === "HUSBAND"
                  ? settings.husbandName
                  : tx.memberId === "WIFE"
                  ? settings.wifeName
                  : "Quỹ chung";
              const accountLabel = isTransfer
                ? `${acc?.name || "Ví nguồn"} → ${toAcc?.name || "Ví đích"}`
                : acc?.name || "Ví tiền";
              const skyoneLink = getSkyOneLinkForTransaction(tx.id);
              const cellPad = compact
                ? "py-3 px-3.5"
                : densityConfig.cellPaddingClass;
              const rowDesc =
                tx.note?.trim() ||
                (isTransfer ? "Chuyển khoản nội bộ" : cat?.name || "Giao dịch");
              const categoryLabel = isTransfer ? "Chuyển khoản" : cat?.name || "Khác";
              const isRowSavedFlash = Boolean(savedFlashRowId && savedFlashRowId === tx.id);
              const isRowSelected = Boolean(showDesktopSelection && selectedIds?.has(tx.id));
              const isKeyboardFocused = Boolean(focusedRowId && focusedRowId === tx.id);

              return (
                <tr
                  key={tx.id}
                  onClick={
                    onSelect
                      ? (e) => {
                          if (
                            (e.target as HTMLElement)?.closest(
                              'button, input, select, textarea, a, label, [data-no-row-peek="true"]'
                            )
                          ) {
                            return;
                          }
                          onSelect(tx);
                        }
                      : undefined
                  }
                  className={`group transition-colors ${
                    isRowSavedFlash
                      ? "bg-emerald-50/80 dark:bg-emerald-950/35 ring-1 ring-inset ring-emerald-400/70"
                      : isRowSelected
                      ? "bg-blue-50/75 dark:bg-blue-950/35 hover:bg-blue-50 dark:hover:bg-blue-950/45"
                      : isKeyboardFocused
                      ? "bg-blue-50/60 dark:bg-blue-950/25 ring-2 ring-inset ring-blue-500/60"
                      : "hover:bg-slate-50/90 dark:hover:bg-slate-800/60"
                  } ${!compact ? densityConfig.rowClassName : ""} ${
                    onSelect ? "cursor-pointer" : ""
                  }`}
                >
                  {showDesktopSelection && (
                    <SelectionRowCell
                      checked={isRowSelected}
                      onToggle={(shiftKey) => onToggleSelect?.(tx.id, shiftKey)}
                      ariaLabel={`Chọn giao dịch ${rowDesc}`}
                      paddingClassName={cellPad}
                    />
                  )}

                  {isColVisible("date") && (
                    <td
                      className={`${cellPad} font-medium text-slate-600 dark:text-slate-300 tabular-nums whitespace-nowrap`}
                    >
                      <HighlightText text={formatDateVN(tx.date)} query={searchQuery} />
                    </td>
                  )}

                  {isColVisible("note") && (
                    <td className={`${cellPad} max-w-[280px]`}>
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          aria-hidden="true"
                          className={`w-6 h-6 rounded-md flex items-center justify-center shrink-0 text-white ${
                            isTransfer
                              ? "bg-blue-500"
                              : isExpense
                              ? "bg-rose-500"
                              : "bg-emerald-500"
                          }`}
                        >
                          {isTransfer ? (
                            <ArrowLeftRight className="w-3.5 h-3.5" />
                          ) : isExpense ? (
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          ) : (
                            <ArrowDownLeft className="w-3.5 h-3.5" />
                          )}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 min-w-0">
                            {isRowSavedFlash && (
                              <Check
                                className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0"
                                aria-label="Đã lưu"
                              />
                            )}
                            {onInlineUpdate && !compact ? (
                              <InlineEditableCell
                                value={tx.note || ""}
                                inputType="text"
                                align="left"
                                inputWidthClassName="w-44 sm:w-52"
                                accentClassName="border-blue-500 ring-blue-500/20"
                                ariaLabel={`Sửa nhanh mô tả giao dịch ${rowDesc}`}
                                editHintTitle="Bấm để sửa nhanh mô tả (Enter/✓ để lưu · Esc để hủy)"
                                displayContent={
                                  <span
                                    title={tx.note || ""}
                                    className="font-semibold text-[#172B4D] dark:text-slate-100 truncate max-w-[210px] block"
                                  >
                                    <HighlightText text={rowDesc} query={searchQuery} />
                                  </span>
                                }
                                onCommit={(raw) => {
                                  const nextNote = raw.trim();
                                  if (nextNote === (tx.note || "").trim()) return false;
                                  onInlineUpdate(tx, { note: nextNote });
                                  return true;
                                }}
                              />
                            ) : (
                              <p
                                title={tx.note || ""}
                                className="font-semibold text-[#172B4D] dark:text-slate-100 truncate"
                              >
                                <HighlightText text={rowDesc} query={searchQuery} />
                              </p>
                            )}
                          </div>
                          {(compact || !isColVisible("memberAccount")) && (
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                              <HighlightText text={memberLabel} query={searchQuery} />
                              {" · "}
                              <HighlightText text={accountLabel} query={searchQuery} />
                              {tx.scope === "PERSONAL" && (
                                <span className="font-semibold text-purple-600 dark:text-purple-400">
                                  {" · Riêng"}
                                </span>
                              )}
                              {tx.valueTag && (
                                <span className={`font-bold ${VALUE_TAG_META[tx.valueTag].textClass}`}>
                                  {" · "}
                                  {VALUE_TAG_META[tx.valueTag].shortLabel}
                                </span>
                              )}
                              {tx.coupleReview && (
                                <span
                                  className={`font-bold ${COUPLE_REVIEW_META[tx.coupleReview.status].textClass}`}
                                >
                                  {" · "}
                                  {COUPLE_REVIEW_META[tx.coupleReview.status].shortLabel}
                                </span>
                              )}
                            </p>
                          )}
                          {skyoneLink && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                switchSubApp("SKYONE", {
                                  skyoneTab:
                                    skyoneLink.kind === "PREPAYMENT"
                                      ? "PREPAYMENT"
                                      : "SCHEDULE",
                                  highlightPeriod: skyoneLink.period ?? null,
                                });
                              }}
                              className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                            >
                              <Building2 className="w-3 h-3 shrink-0" />
                              <span>{skyoneLink.label} →</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </td>
                  )}

                  {isColVisible("category") && (
                    <td className={`${cellPad} whitespace-nowrap`}>
                      <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-200 font-semibold">
                        <span
                          aria-hidden="true"
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: cat?.color || "#94A3B8" }}
                        />
                        <span className="truncate max-w-[140px]">
                          <HighlightText text={categoryLabel} query={searchQuery} />
                        </span>
                      </div>
                    </td>
                  )}

                  {isColVisible("memberAccount") && (
                    <td
                      className={`${cellPad} text-slate-600 dark:text-slate-300 whitespace-nowrap hidden lg:table-cell`}
                    >
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        <HighlightText text={memberLabel} query={searchQuery} />
                      </span>
                      <span
                        className="mx-1.5 text-slate-300 dark:text-slate-600"
                        aria-hidden="true"
                      >
                        ·
                      </span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        <HighlightText text={accountLabel} query={searchQuery} />
                      </span>
                      {tx.scope === "PERSONAL" && (
                        <>
                          <span
                            className="mx-1.5 text-slate-300 dark:text-slate-600"
                            aria-hidden="true"
                          >
                            ·
                          </span>
                          <span className="text-[11px] font-semibold text-purple-600 dark:text-purple-400">
                            Riêng
                          </span>
                        </>
                      )}
                    </td>
                  )}

                  {isColVisible("amount") && (
                    <td
                      className={`${cellPad} text-right font-black tabular-nums whitespace-nowrap ${
                        isTransfer
                          ? "text-blue-600 dark:text-blue-400"
                          : isExpense
                          ? "text-rose-600 dark:text-rose-400"
                          : "text-emerald-600 dark:text-emerald-400"
                      }`}
                    >
                      {onInlineUpdate && !compact ? (
                        <InlineEditableCell
                          value={tx.amount}
                          inputType="number"
                          min={1000}
                          step={1000}
                          align="right"
                          inputWidthClassName="w-28"
                          accentClassName="border-blue-500 ring-blue-500/20"
                          ariaLabel={`Sửa nhanh số tiền giao dịch ${rowDesc}`}
                          editHintTitle="Bấm để sửa nhanh số tiền (Enter/✓ để lưu · Esc để hủy)"
                          displayContent={
                            <span>
                              {isExpense ? "-" : isTransfer ? "" : "+"}{" "}
                              {formatVNDMasked(tx.amount, isPrivacyMode)}
                            </span>
                          }
                          onCommit={(raw) => {
                            const parsed = Math.round(Number(raw));
                            if (!Number.isFinite(parsed) || parsed <= 0 || parsed === tx.amount) {
                              return false;
                            }
                            onInlineUpdate(tx, { amount: parsed });
                            return true;
                          }}
                        />
                      ) : (
                        <>
                          {isExpense ? "-" : isTransfer ? "" : "+"}{" "}
                          {formatVNDMasked(tx.amount, isPrivacyMode)}
                        </>
                      )}
                    </td>
                  )}

                  {showActions && (
                    <td className={`${cellPad} text-right whitespace-nowrap`}>
                      <RowActionMenu
                        primaryAction={
                          onEdit
                            ? {
                                label: "Sửa",
                                icon: Pencil,
                                onClick: () => onEdit(tx),
                                title: "Chỉnh sửa giao dịch",
                                ariaLabel: `Chỉnh sửa giao dịch ${rowDesc}`,
                              }
                            : undefined
                        }
                        menuAriaLabel={`Thao tác cho ${rowDesc}`}
                        menuItems={[
                          ...(onSelect
                            ? [
                                {
                                  id: "peek",
                                  label: "Xem chi tiết",
                                  icon: Eye,
                                  onClick: () => onSelect(tx),
                                } satisfies RowActionMenuItem,
                              ]
                            : []),
                          ...(onDuplicate
                            ? [
                                {
                                  id: "duplicate",
                                  label: "Nhân bản giao dịch",
                                  icon: Copy,
                                  onClick: () => onDuplicate(tx),
                                } satisfies RowActionMenuItem,
                              ]
                            : []),
                          ...(onToggleScope
                            ? [
                                {
                                  id: "toggle-scope",
                                  label:
                                    tx.scope === "PERSONAL"
                                      ? "Chuyển sang Quỹ chung"
                                      : "Chuyển sang Chi riêng",
                                  icon: Users,
                                  separatorBefore: Boolean(onSelect || onDuplicate),
                                  groupLabel: "Trạng thái & Phạm vi",
                                  onClick: () =>
                                    onToggleScope(
                                      tx,
                                      tx.scope === "PERSONAL" ? "FAMILY" : "PERSONAL"
                                    ),
                                } satisfies RowActionMenuItem,
                              ]
                            : []),
                          ...(onCopySummary
                            ? [
                                {
                                  id: "copy-summary",
                                  label: "Sao chép tóm tắt",
                                  icon: ClipboardCopy,
                                  separatorBefore: Boolean(
                                    onSelect || onDuplicate || onToggleScope
                                  ),
                                  groupLabel: "Tiện ích",
                                  onClick: () => onCopySummary(tx),
                                } satisfies RowActionMenuItem,
                              ]
                            : []),
                          ...(onExportCsv
                            ? [
                                {
                                  id: "export-csv",
                                  label: "Xuất CSV dòng này",
                                  icon: Download,
                                  separatorBefore:
                                    !onCopySummary &&
                                    Boolean(onSelect || onDuplicate || onToggleScope),
                                  groupLabel: !onCopySummary ? "Tiện ích" : undefined,
                                  onClick: () => onExportCsv(tx),
                                } satisfies RowActionMenuItem,
                              ]
                            : []),
                          ...(onDelete
                            ? [
                                {
                                  id: "delete",
                                  label: "Xóa giao dịch",
                                  icon: Trash2,
                                  tone: "danger" as const,
                                  separatorBefore: Boolean(
                                    onSelect ||
                                      onDuplicate ||
                                      onToggleScope ||
                                      onCopySummary ||
                                      onExportCsv
                                  ),
                                  onClick: () => onDelete(tx),
                                } satisfies RowActionMenuItem,
                              ]
                            : []),
                        ]}
                      />
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>

          {!compact && summaryTotals && (
            <TableStickyFooter>
              <tr>
                {amountColIndex > 0 ? (
                  <>
                    <td
                      colSpan={amountColIndex + (showDesktopSelection ? 1 : 0)}
                      className="py-2.5 px-4 text-left"
                    >
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                        <span className="text-slate-700 dark:text-slate-200">
                          Tổng bộ lọc ({summaryTotals.count} giao dịch)
                        </span>
                        <span className="text-emerald-700 dark:text-emerald-400">
                          Thu: +{formatVNDMasked(summaryTotals.income, isPrivacyMode)}
                        </span>
                        <span className="text-rose-600 dark:text-rose-400">
                          Chi: -{formatVNDMasked(summaryTotals.expense, isPrivacyMode)}
                        </span>
                      </div>
                    </td>
                    <td
                      className={`py-2.5 px-4 text-right whitespace-nowrap ${
                        summaryTotals.diff >= 0
                          ? "text-emerald-700 dark:text-emerald-400"
                          : "text-rose-600 dark:text-rose-400"
                      }`}
                    >
                      <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 mr-1.5">
                        Chênh lệch:
                      </span>
                      {summaryTotals.diff >= 0 ? "+" : "-"}
                      {formatVNDMasked(Math.abs(summaryTotals.diff), isPrivacyMode)}
                    </td>
                    {showActions && <td />}
                  </>
                ) : (
                  <td colSpan={totalDesktopCols} className="py-2.5 px-4 text-left">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <span>Tổng bộ lọc ({summaryTotals.count} giao dịch)</span>
                      <div className="flex flex-wrap items-center gap-4">
                        <span className="text-emerald-700 dark:text-emerald-400">
                          Thu: +{formatVNDMasked(summaryTotals.income, isPrivacyMode)}
                        </span>
                        <span className="text-rose-600 dark:text-rose-400">
                          Chi: -{formatVNDMasked(summaryTotals.expense, isPrivacyMode)}
                        </span>
                        <span
                          className={
                            summaryTotals.diff >= 0
                              ? "text-emerald-700 dark:text-emerald-400"
                              : "text-rose-600 dark:text-rose-400"
                          }
                        >
                          Ròng: {summaryTotals.diff >= 0 ? "+" : "-"}
                          {formatVNDMasked(Math.abs(summaryTotals.diff), isPrivacyMode)}
                        </span>
                      </div>
                    </div>
                  </td>
                )}
              </tr>
            </TableStickyFooter>
          )}
        </table>
      </div>

      {/* Mobile & Compact Sort Controls + Cards */}
      <div className="md:hidden">
        <div className="px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800/70 border-b border-[#E9EEF5] dark:border-slate-800 flex items-center gap-1.5 overflow-x-auto">
          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 shrink-0 mr-1">
            Sắp xếp:
          </span>
          {(
            [
              { id: "date", label: "Ngày" },
              { id: "note", label: "Mô tả" },
              { id: "category", label: "Danh mục" },
              { id: "amount", label: "Số tiền" },
            ] as const
          ).map((item) => {
            const active = sortField === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSort(item.id)}
                className={`min-h-[32px] px-2.5 py-1 rounded-md text-[11px] font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  active
                    ? "bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-300 border border-[#DCE4EE] dark:border-slate-700 shadow-2xs"
                    : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                <span>{item.label}</span>
                {renderSortIcon(item.id)}
              </button>
            );
          })}
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {sortedTransactions.map((tx) => {
            const cat = getCategoryById(tx.categoryId);
            const acc = getAccountById(tx.accountId);
            const toAcc = tx.toAccountId
              ? getAccountById(tx.toAccountId)
              : undefined;
            const isExpense = tx.type === "EXPENSE";
            const isTransfer = tx.type === "TRANSFER";
            const memberLabel =
              tx.memberId === "HUSBAND"
                ? settings.husbandName
                : tx.memberId === "WIFE"
                ? settings.wifeName
                : "Quỹ chung";
            const accountLabel = isTransfer
              ? `${acc?.name || "Ví nguồn"} → ${toAcc?.name || "Ví đích"}`
              : acc?.name || "Ví tiền";
            const rowDesc =
              tx.note?.trim() ||
              (isTransfer ? "Chuyển khoản ví" : cat?.name || "Giao dịch");
            const categoryLabel = isTransfer
              ? "Chuyển khoản"
              : cat?.name || "Khác";
            const isRowSavedFlash = Boolean(savedFlashRowId && savedFlashRowId === tx.id);
            const isMobileSelected = Boolean(showMobileSelection && selectedIds?.has(tx.id));

            return (
              <div
                key={tx.id}
                onClick={onSelect ? () => onSelect(tx) : undefined}
                className={`p-3.5 space-y-2 transition-colors ${
                  isRowSavedFlash
                    ? "bg-emerald-50/80 dark:bg-emerald-950/35 ring-1 ring-inset ring-emerald-400/70"
                    : isMobileSelected
                    ? "bg-blue-50/70 dark:bg-blue-950/30"
                    : "hover:bg-slate-50/80 dark:hover:bg-slate-800/60"
                } ${onSelect ? "cursor-pointer" : ""}`}
              >
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex items-start gap-2.5 min-w-0">
                    {showMobileSelection && (
                      <div
                        data-no-row-peek="true"
                        onClick={(e) => e.stopPropagation()}
                        className="pt-0.5 shrink-0"
                      >
                        <input
                          type="checkbox"
                          checked={isMobileSelected}
                          onChange={() => onToggleSelect?.(tx.id, false)}
                          aria-label={`Chọn giao dịch ${rowDesc}`}
                          className="w-4 h-4 rounded accent-blue-600 cursor-pointer"
                        />
                      </div>
                    )}
                    <span
                      aria-hidden="true"
                      className="w-2.5 h-2.5 rounded-full shrink-0 mt-1.5"
                      style={{ backgroundColor: cat?.color || "#94A3B8" }}
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1 min-w-0">
                        {isRowSavedFlash && (
                          <Check
                            className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0"
                            aria-label="Đã lưu"
                          />
                        )}
                        <p className="text-xs font-bold text-[#172B4D] dark:text-slate-100 truncate">
                          <HighlightText text={rowDesc} query={searchQuery} />
                        </p>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5 tabular-nums">
                        <HighlightText text={categoryLabel} query={searchQuery} /> ·{" "}
                        <HighlightText text={formatDateVN(tx.date)} query={searchQuery} />
                      </p>
                    </div>
                  </div>

                  <p
                    className={`text-sm font-black tabular-nums whitespace-nowrap shrink-0 ${
                      isTransfer
                        ? "text-blue-600 dark:text-blue-400"
                        : isExpense
                        ? "text-rose-600 dark:text-rose-400"
                        : "text-emerald-600 dark:text-emerald-400"
                    }`}
                  >
                    {isExpense ? "-" : isTransfer ? "" : "+"}{" "}
                    {formatVNDMasked(tx.amount, isPrivacyMode)}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  <span className="truncate">
                    <HighlightText text={memberLabel} query={searchQuery} /> ·{" "}
                    <HighlightText text={accountLabel} query={searchQuery} />
                    {tx.scope === "PERSONAL" ? " · Riêng" : ""}
                    {tx.valueTag && (
                      <span className={`font-bold ${VALUE_TAG_META[tx.valueTag].textClass}`}>
                        {" · "}
                        {VALUE_TAG_META[tx.valueTag].shortLabel}
                      </span>
                    )}
                    {tx.coupleReview && (
                      <span
                        className={`font-bold ${COUPLE_REVIEW_META[tx.coupleReview.status].textClass}`}
                      >
                        {" · "}
                        {COUPLE_REVIEW_META[tx.coupleReview.status].shortLabel}
                      </span>
                    )}
                  </span>

                  {showActions && (
                    <div className="flex items-center gap-1 shrink-0">
                      {onEdit && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onEdit(tx);
                          }}
                          aria-label="Sửa giao dịch"
                          className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-md text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-500/15 hover:bg-blue-100 dark:hover:bg-blue-500/25 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {onDelete && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDelete(tx);
                          }}
                          aria-label="Xóa giao dịch"
                          className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-md text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-500/15 hover:bg-rose-100 dark:hover:bg-rose-500/25 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

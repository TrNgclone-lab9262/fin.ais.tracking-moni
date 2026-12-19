"use client";

import React, { useState, useMemo } from "react";
import {
  Search,
  Plus,
  Sparkles,
  Building2,
  ReceiptText,
  ShoppingBag,
  Wallet,
  ArrowLeftRight,
  X,
  ArrowUpDown,
  RotateCcw,
} from "lucide-react";
import { useFinance } from "@/context/FinanceContext";
import { formatVNDMasked, formatDateVN } from "@/lib/formatters";
import { Transaction, TransactionType } from "@/types/finance";
import { MobileMonthSelector } from "@/components/mobile/MobileMonthSelector";
import { TransactionDetailSheet } from "@/components/mobile/sheets/TransactionDetailSheet";
import {
  COUPLE_REVIEW_META,
  VALUE_TAG_META,
} from "@/lib/transactionFeedback";

interface MobileTransactionsViewProps {
  onOpenAddModal: () => void;
}

type QuickFilter = "ALL" | "HUSBAND" | "WIFE" | "FAMILY";
type TypeFilter = "ALL" | TransactionType;
type ReviewFilter = "ALL" | "WASTEFUL" | "DISCUSS" | "LARGE";
type SortMode = "DATE_DESC" | "AMOUNT_DESC";

export function MobileTransactionsView({ onOpenAddModal }: MobileTransactionsViewProps) {
  const {
    filteredTransactions,
    budgetSummary,
    todaySpentInfo,
    isPrivacyMode,
    settings,
    deleteTransaction,
    openEditTransactionModal,
    getCategoryById,
    getAccountById,
    getSkyOneLinkForTransaction,
    switchSubApp,
  } = useFinance();

  const [quickFilter, setQuickFilter] = useState<QuickFilter>("ALL");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("ALL");
  const [reviewFilter, setReviewFilter] = useState<ReviewFilter>("ALL");
  const [sortMode, setSortMode] = useState<SortMode>("DATE_DESC");
  const [search, setSearch] = useState("");
  const [selectedTx, setSelectedTx] = useState<Transaction | null>(null);

  const displayedTransactions = useMemo(() => {
    const list = filteredTransactions.filter((tx) => {
      if (quickFilter === "HUSBAND" && tx.memberId !== "HUSBAND") return false;
      if (quickFilter === "WIFE" && tx.memberId !== "WIFE") return false;
      if (quickFilter === "FAMILY" && tx.scope !== "FAMILY") return false;
      if (typeFilter !== "ALL" && tx.type !== typeFilter) return false;
      if (reviewFilter === "WASTEFUL" && tx.valueTag !== "WASTEFUL") return false;
      if (reviewFilter === "DISCUSS" && tx.coupleReview?.status !== "DISCUSS") return false;
      if (reviewFilter === "LARGE" && tx.amount < 1_000_000) return false;

      if (search.trim()) {
        const q = search.toLowerCase();
        const noteMatch = (tx.note || "").toLowerCase().includes(q);
        const cat = getCategoryById(tx.categoryId);
        const catMatch = (cat?.name || "").toLowerCase().includes(q);
        const acc = getAccountById(tx.accountId);
        const accMatch = (acc?.name || "").toLowerCase().includes(q);
        return noteMatch || catMatch || accMatch;
      }
      return true;
    });

    if (sortMode === "AMOUNT_DESC") {
      return [...list].sort((a, b) => b.amount - a.amount || b.date.localeCompare(a.date));
    }
    return list;
  }, [
    filteredTransactions,
    quickFilter,
    typeFilter,
    reviewFilter,
    sortMode,
    search,
    getCategoryById,
    getAccountById,
  ]);

  const filterSummary = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const tx of displayedTransactions) {
      if (tx.type === "INCOME") income += tx.amount;
      else if (tx.type === "EXPENSE") expense += tx.amount;
    }
    return {
      income,
      expense,
      net: income - expense,
    };
  }, [displayedTransactions]);

  const hasActiveFilters =
    quickFilter !== "ALL" ||
    typeFilter !== "ALL" ||
    reviewFilter !== "ALL" ||
    search.trim().length > 0;

  const handleResetFilters = () => {
    setQuickFilter("ALL");
    setTypeFilter("ALL");
    setReviewFilter("ALL");
    setSortMode("DATE_DESC");
    setSearch("");
  };

  const counts = useMemo(() => {
    return {
      all: filteredTransactions.length,
      husband: filteredTransactions.filter((t) => t.memberId === "HUSBAND").length,
      wife: filteredTransactions.filter((t) => t.memberId === "WIFE").length,
      family: filteredTransactions.filter((t) => t.scope === "FAMILY").length,
    };
  }, [filteredTransactions]);

  const dailyAllowance = budgetSummary?.dailyAllowance || 0;
  const todayRemaining = Math.max(0, dailyAllowance - todaySpentInfo.amount);

  return (
    <div className="space-y-3">
      {/* 1. Header Tìm Kiếm & Lọc Nhanh */}
      <div className="flex items-center gap-2">
        <div className="flex-1 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm theo ghi chú, danh mục, ví..."
            className="w-full min-h-[44px] pl-9 pr-10 py-2 bg-white dark:bg-slate-900 border border-[#DCE4EE] dark:border-slate-800 rounded-xl text-base sm:text-xs font-medium text-slate-800 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          {search.length > 0 && (
            <button
              type="button"
              onClick={() => setSearch("")}
              aria-label="Xóa từ khóa tìm kiếm"
              className="absolute right-1 top-1/2 -translate-y-1/2 w-9 h-9 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
        <button
          type="button"
          onClick={onOpenAddModal}
          className="min-h-[44px] px-3.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold flex items-center gap-1 shadow-xs shrink-0 transition-all tap-spring cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
          <span>Ghi 3s</span>
        </button>
      </div>

      {/* 1B. CHỌN KỲ / THÁNG */}
      <MobileMonthSelector />

      {/* 2. KHỐI LỌC 4 VIÊN */}
      <div className="flex overflow-x-auto no-scrollbar sm:grid sm:grid-cols-4 gap-1.5 text-xs font-bold">
        <button
          type="button"
          onClick={() => setQuickFilter("ALL")}
          className={`shrink-0 min-h-[40px] py-2 px-3 sm:px-1 rounded-xl transition-all text-center border cursor-pointer tabular-nums whitespace-nowrap ${
            quickFilter === "ALL"
              ? "bg-blue-600 border-blue-600 text-white shadow-xs"
              : "bg-white dark:bg-slate-900 border-[#DCE4EE] dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
          }`}
        >
          Tất cả ({counts.all})
        </button>

        <button
          type="button"
          onClick={() => setQuickFilter("HUSBAND")}
          className={`shrink-0 min-h-[40px] py-2 px-3 sm:px-1 rounded-xl transition-all text-center border cursor-pointer tabular-nums whitespace-nowrap ${
            quickFilter === "HUSBAND"
              ? "bg-blue-600 border-blue-600 text-white shadow-xs"
              : "bg-white dark:bg-slate-900 border-[#DCE4EE] dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
          }`}
        >
          {settings.husbandName} ({counts.husband})
        </button>

        <button
          type="button"
          onClick={() => setQuickFilter("WIFE")}
          className={`shrink-0 min-h-[40px] py-2 px-3 sm:px-1 rounded-xl transition-all text-center border cursor-pointer tabular-nums whitespace-nowrap ${
            quickFilter === "WIFE"
              ? "bg-blue-600 border-blue-600 text-white shadow-xs"
              : "bg-white dark:bg-slate-900 border-[#DCE4EE] dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
          }`}
        >
          {settings.wifeName} ({counts.wife})
        </button>

        <button
          type="button"
          onClick={() => setQuickFilter("FAMILY")}
          className={`shrink-0 min-h-[40px] py-2 px-3 sm:px-1 rounded-xl transition-all text-center border cursor-pointer tabular-nums whitespace-nowrap ${
            quickFilter === "FAMILY"
              ? "bg-blue-600 border-blue-600 text-white shadow-xs"
              : "bg-white dark:bg-slate-900 border-[#DCE4EE] dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
          }`}
        >
          Quỹ chung ({counts.family})
        </button>
      </div>

      {/* 2B. LỌC LOẠI GIAO DỊCH, PHẢN HỒI & SẮP XẾP */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar text-[11px] font-bold">
          {(
            [
              { id: "ALL", label: "Mọi loại" },
              { id: "EXPENSE", label: "Chi tiêu" },
              { id: "INCOME", label: "Thu nhập" },
              { id: "TRANSFER", label: "Chuyển" },
            ] as const
          ).map((item) => {
            const active = typeFilter === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTypeFilter(item.id)}
                className={`shrink-0 min-h-[34px] px-2.5 py-1 rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? "bg-slate-900 dark:bg-slate-100 border-slate-900 dark:border-slate-100 text-white dark:text-slate-900"
                    : "bg-white dark:bg-slate-900 border-[#DCE4EE] dark:border-slate-800 text-slate-600 dark:text-slate-300"
                }`}
              >
                {item.label}
              </button>
            );
          })}
          {(
            [
              { id: "LARGE", label: "Chi ≥1tr" },
              { id: "DISCUSS", label: "Cần bàn" },
              { id: "WASTEFUL", label: "Hơi phí" },
            ] as const
          ).map((item) => {
            const active = reviewFilter === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() =>
                  setReviewFilter((prev) => (prev === item.id ? "ALL" : item.id))
                }
                className={`shrink-0 min-h-[34px] px-2.5 py-1 rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? "bg-amber-600 border-amber-600 text-white"
                    : "bg-white dark:bg-slate-900 border-[#DCE4EE] dark:border-slate-800 text-slate-600 dark:text-slate-300"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() =>
            setSortMode((prev) => (prev === "DATE_DESC" ? "AMOUNT_DESC" : "DATE_DESC"))
          }
          className={`shrink-0 min-h-[34px] px-2.5 py-1 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors ${
            sortMode === "AMOUNT_DESC"
              ? "bg-indigo-50 dark:bg-indigo-950/60 border-indigo-300 dark:border-indigo-700 text-indigo-700 dark:text-indigo-300"
              : "bg-white dark:bg-slate-900 border-[#DCE4EE] dark:border-slate-800 text-slate-600 dark:text-slate-300"
          }`}
        >
          <ArrowUpDown className="w-3 h-3" />
          <span>{sortMode === "DATE_DESC" ? "Mới nhất" : "Lớn nhất"}</span>
        </button>
      </div>

      {/* 3. THẺ TÓM TẮT BỘ LỌC (Thu / Chi / Ròng + Hạn mức ngày) */}
      <div className="p-3 bg-white dark:bg-slate-900 rounded-xl border border-[#DCE4EE] dark:border-slate-800 shadow-xs space-y-2 text-xs">
        <div className="grid grid-cols-3 gap-2">
          <div className="min-w-0">
            <span className="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider block truncate">
              Tổng thu
            </span>
            <span className="text-xs sm:text-sm font-black text-[#047857] dark:text-emerald-400 tabular-nums block truncate">
              +{formatVNDMasked(filterSummary.income, isPrivacyMode)}
            </span>
          </div>

          <div className="min-w-0 border-x border-slate-100 dark:border-slate-800 px-2">
            <span className="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider block truncate">
              Tổng chi
            </span>
            <span className="text-xs sm:text-sm font-black text-[#BE123C] dark:text-rose-400 tabular-nums block truncate">
              -{formatVNDMasked(filterSummary.expense, isPrivacyMode)}
            </span>
          </div>

          <div className="min-w-0 text-right">
            <span className="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider block truncate">
              Ròng ({displayedTransactions.length})
            </span>
            <span
              className={`text-xs sm:text-sm font-black tabular-nums block truncate ${
                filterSummary.net >= 0
                  ? "text-[#1E3A8A] dark:text-blue-400"
                  : "text-[#BE123C] dark:text-rose-400"
              }`}
            >
              {filterSummary.net >= 0 ? "+" : ""}
              {formatVNDMasked(filterSummary.net, isPrivacyMode)}
            </span>
          </div>
        </div>

        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px]">
          <span className="text-slate-500 dark:text-slate-400 font-medium">
            Hạn mức ngày ({todaySpentInfo.isCurrentDay ? "Hôm nay" : formatDateVN(todaySpentInfo.referenceDate)})
          </span>
          <span
            className={`font-black tabular-nums ${
              todaySpentInfo.amount > dailyAllowance
                ? "text-rose-600 dark:text-rose-400"
                : "text-emerald-600 dark:text-emerald-400"
            }`}
          >
            Còn {formatVNDMasked(todayRemaining, isPrivacyMode)} /{" "}
            {formatVNDMasked(dailyAllowance, isPrivacyMode)}
          </span>
        </div>
      </div>

      {/* 4. DANH SÁCH BENTO CARDS HOẶC TRẠNG THÁI RỖNG */}
      {displayedTransactions.length === 0 ? (
        <div className="p-8 bg-white dark:bg-slate-900 rounded-2xl border border-[#DCE4EE] dark:border-slate-800 shadow-xs text-center space-y-4">
          <div className="w-16 h-16 rounded-full bg-blue-50 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400 flex items-center justify-center mx-auto shadow-inner">
            <ReceiptText className="w-7 h-7" />
          </div>

          <div className="space-y-1">
            <h4 className="font-extrabold text-slate-800 dark:text-slate-100 text-base">
              Chưa Có Giao Dịch Nào
            </h4>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed max-w-xs mx-auto">
              Không tìm thấy giao dịch phù hợp với bộ lọc hiện tại. Hãy ghi chép ngay để bảo toàn mục tiêu gia đình!
            </p>
          </div>

          <div className="flex flex-col gap-2 max-w-xs mx-auto">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="w-full min-h-[44px] py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer tap-spring"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Xóa toàn bộ bộ lọc</span>
              </button>
            )}
            <button
              type="button"
              onClick={onOpenAddModal}
              className="w-full min-h-[44px] py-3 bg-[#2563EB] hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-md tap-spring transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>GHI CHÉP GIAO DỊCH (3S)</span>
            </button>
          </div>

          <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 text-left text-xs text-emerald-800 dark:text-emerald-300 space-y-0.5">
            <span className="font-bold flex items-center gap-1 text-[11px]">
              <Sparkles className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              Mẹo tài chính tổ ấm:
            </span>
            <p className="text-[10px] text-emerald-700 dark:text-emerald-300/90 leading-relaxed">
              Ghi chép trong 3 giây sau khi quẹt thẻ giúp 2 vợ chồng bảo vệ điểm tín dụng CIC và tiến độ Quỹ Mua Nhà 2028.
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          {displayedTransactions.map((tx) => {
            const cat = getCategoryById(tx.categoryId);
            const acc = getAccountById(tx.accountId);
            const isExpense = tx.type === "EXPENSE";
            const isTransfer = tx.type === "TRANSFER";
            const skyoneLink = getSkyOneLinkForTransaction(tx.id);

            return (
              <div
                key={tx.id}
                onClick={() => setSelectedTx(tx)}
                className="p-3.5 bg-white dark:bg-slate-900 rounded-xl border border-[#DCE4EE] dark:border-slate-800 shadow-xs hover:border-blue-400 dark:hover:border-blue-500 active:bg-blue-50/50 dark:active:bg-slate-800 cursor-pointer transition-all space-y-2"
              >
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold ${
                        tx.memberId === "HUSBAND"
                          ? "bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-500/30"
                          : tx.memberId === "WIFE"
                          ? "bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-500/30"
                          : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700"
                      }`}
                    >
                      {tx.memberId === "HUSBAND"
                        ? settings.husbandName
                        : tx.memberId === "WIFE"
                        ? settings.wifeName
                        : "Quỹ chung"}
                    </span>

                    <span
                      className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md ${
                        tx.scope === "FAMILY"
                          ? "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                          : "bg-purple-50 dark:bg-purple-500/15 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-500/30"
                      }`}
                    >
                      {tx.scope === "FAMILY" ? "Quỹ chung" : "Cá nhân"}
                    </span>
                  </div>

                  <span className="text-[11px] text-slate-400 dark:text-slate-400 font-medium tabular-nums">
                    {formatDateVN(tx.date)}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        isExpense
                          ? "bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400"
                          : isTransfer
                          ? "bg-blue-50 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400"
                          : "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                      }`}
                    >
                      {isExpense ? (
                        <ShoppingBag className="w-4 h-4" />
                      ) : isTransfer ? (
                        <ArrowLeftRight className="w-4 h-4" />
                      ) : (
                        <Wallet className="w-4 h-4" />
                      )}
                    </div>

                    <div className="min-w-0">
                      <span className="font-bold text-xs text-slate-800 dark:text-slate-100 block truncate">
                        {tx.note ||
                          (isExpense
                            ? "Chi tiêu"
                            : isTransfer
                            ? "Chuyển tiền"
                            : "Thu nhập")}
                      </span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium block truncate">
                        {isTransfer ? "Chuyển khoản ví" : cat?.name || "Chi tiêu"} ·{" "}
                        {acc?.name || "Ví"}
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
                      {tx.coupleReview?.comment && (
                        <span className="text-[11px] text-slate-600 dark:text-slate-300 italic block truncate mt-0.5">
                          “{tx.coupleReview.comment}”
                        </span>
                      )}
                    </div>
                  </div>

                  <span
                    className={`text-sm sm:text-base font-black shrink-0 tabular-nums ${
                      isExpense
                        ? "text-[#BE123C] dark:text-rose-400"
                        : isTransfer
                        ? "text-blue-600 dark:text-blue-400"
                        : "text-[#047857] dark:text-emerald-400"
                    }`}
                  >
                    {isExpense ? "-" : isTransfer ? "" : "+"}
                    {formatVNDMasked(tx.amount, isPrivacyMode)}
                  </span>
                </div>

                {skyoneLink && (
                  <div className="pt-1 border-t border-slate-100 dark:border-slate-800 flex justify-end">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        switchSubApp("SKYONE", {
                          skyoneTab:
                            skyoneLink.kind === "PREPAYMENT" ? "PREPAYMENT" : "SCHEDULE",
                          highlightPeriod: skyoneLink.period ?? null,
                        });
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                    >
                      <Building2 className="w-3 h-3" />
                      <span>{skyoneLink.label} →</span>
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Action Sheet chi tiết giao dịch */}
      <TransactionDetailSheet
        transaction={selectedTx}
        isOpen={selectedTx !== null}
        onClose={() => setSelectedTx(null)}
        onEdit={(tx) => {
          setSelectedTx(null);
          openEditTransactionModal(tx);
        }}
        onDelete={(id) => {
          setSelectedTx(null);
          deleteTransaction(id);
        }}
      />
    </div>
  );
}

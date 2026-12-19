"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Building2,
  Calendar,
  Check,
  Clock,
  Copy,
  CreditCard,
  FileText,
  Lock,
  Tag,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { useFinance } from "@/context/FinanceContext";
import { formatDateVN, formatVNDMasked } from "@/lib/formatters";
import {
  CoupleReviewStatus,
  ExpenseScope,
  FamilyMember,
  Transaction,
  TransactionValueTag,
} from "@/types/finance";
import { MotionDialog } from "@/components/common/MotionPrimitives";
import { useDialogA11y } from "@/src/hooks/useDialogA11y";
import {
  COUPLE_REVIEW_META,
  VALUE_TAG_META,
} from "@/lib/transactionFeedback";

export type CenterPeekSaveAction = "UPDATED" | "DUPLICATED";

interface TransactionCenterPeekModalProps {
  transaction: Transaction | null;
  isOpen: boolean;
  onClose: () => void;
  onSaved?: (txId: string, action: CenterPeekSaveAction) => void;
  onDelete?: (txId: string) => void;
}

const TX_TAG_LABELS: Record<string, string> = {
  NORMAL: "Giao dịch thường",
  DEBT: "Nghĩa vụ nợ / Vay",
  SAVING: "Tiết kiệm / Tích lũy",
  INVESTMENT: "Đầu tư tài sản",
  ADJUSTMENT: "Điều chỉnh số dư",
};

function formatAuditTimestamp(iso?: string): string {
  if (!iso) return "Chưa có dấu thời gian";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function TransactionCenterPeekModal({
  transaction,
  isOpen,
  onClose,
  onSaved,
  onDelete,
}: TransactionCenterPeekModalProps) {
  const {
    accounts,
    categories,
    updateTransaction,
    addTransaction,
    getSkyOneLinkForTransaction,
    switchSubApp,
    settings,
    activePerspective,
    isPrivacyMode,
  } = useFinance();

  const [amountInput, setAmountInput] = useState("");
  const [numericAmount, setNumericAmount] = useState(0);
  const [date, setDate] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [accountId, setAccountId] = useState("");
  const [toAccountId, setToAccountId] = useState("");
  const [memberId, setMemberId] = useState<FamilyMember>("HUSBAND");
  const [scope, setScope] = useState<ExpenseScope>("FAMILY");
  const [note, setNote] = useState("");
  const [valueTag, setValueTag] = useState<TransactionValueTag | undefined>(undefined);
  const [reviewStatus, setReviewStatus] = useState<CoupleReviewStatus | undefined>(undefined);
  const [reviewComment, setReviewComment] = useState("");
  const [error, setError] = useState<string | null>(null);
  const sideDrawerRef = useRef<HTMLElement>(null);
  const detailPeekMode = settings.detailPeekMode ?? "CENTER";

  useDialogA11y({
    isOpen: isOpen && transaction !== null && detailPeekMode === "SIDE",
    onClose,
    containerRef: sideDrawerRef,
  });

  useEffect(() => {
    if (!isOpen || !transaction) return;
    setNumericAmount(transaction.amount);
    setAmountInput(new Intl.NumberFormat("vi-VN").format(transaction.amount));
    setDate(transaction.date);
    setCategoryId(transaction.categoryId);
    setAccountId(transaction.accountId);
    setToAccountId(transaction.toAccountId || "");
    setMemberId(transaction.memberId || "HUSBAND");
    setScope(transaction.scope || "FAMILY");
    setNote(transaction.note || "");
    setValueTag(transaction.valueTag);
    setReviewStatus(transaction.coupleReview?.status);
    setReviewComment(transaction.coupleReview?.comment || "");
    setError(null);
  }, [isOpen, transaction]);

  const availableCategories = useMemo(() => {
    if (!transaction) return [];
    return categories.filter(
      (c) =>
        c.type === transaction.type &&
        (!c.isHidden || c.id === transaction.categoryId)
    );
  }, [categories, transaction]);

  const isDirty = useMemo(() => {
    if (!transaction) return false;
    return (
      numericAmount !== transaction.amount ||
      date !== transaction.date ||
      categoryId !== transaction.categoryId ||
      accountId !== transaction.accountId ||
      (transaction.type === "TRANSFER" &&
        toAccountId !== (transaction.toAccountId || "")) ||
      memberId !== transaction.memberId ||
      scope !== transaction.scope ||
      note.trim() !== (transaction.note || "").trim() ||
      valueTag !== transaction.valueTag ||
      reviewStatus !== transaction.coupleReview?.status ||
      reviewComment.trim() !== (transaction.coupleReview?.comment || "").trim()
    );
  }, [
    transaction,
    numericAmount,
    date,
    categoryId,
    accountId,
    toAccountId,
    memberId,
    scope,
    note,
    valueTag,
    reviewStatus,
    reviewComment,
  ]);

  const isTransfer = transaction?.type === "TRANSFER";
  const isExpense = transaction?.type === "EXPENSE";
  const skyoneLink = transaction ? getSkyOneLinkForTransaction(transaction.id) : null;

  const handleAmountChange = (raw: string) => {
    const digits = raw.replace(/[^0-9]/g, "");
    if (!digits) {
      setAmountInput("");
      setNumericAmount(0);
      return;
    }
    const num = parseInt(digits, 10);
    setNumericAmount(num);
    setAmountInput(num.toLocaleString("vi-VN"));
    setError(null);
  };

  const handleQuickAddAmount = (delta: number) => {
    const next = numericAmount + delta;
    setNumericAmount(next);
    setAmountInput(next.toLocaleString("vi-VN"));
    setError(null);
  };

  const validateFields = (): string | null => {
    if (numericAmount <= 0) return "Số tiền giao dịch phải lớn hơn 0.";
    if (!date) return "Vui lòng chọn ngày giao dịch hợp lệ.";
    if (!accountId) return "Vui lòng chọn tài khoản thanh toán.";
    if (isTransfer && (!toAccountId || toAccountId === accountId)) {
      return "Tài khoản nguồn và tài khoản nhận phải khác nhau.";
    }
    return null;
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!transaction) return;
    const validationError = validateFields();
    if (validationError) {
      setError(validationError);
      return;
    }

    const nextStatus: CoupleReviewStatus | undefined =
      reviewStatus || (reviewComment.trim() ? "CONFIRMED" : undefined);
    const actor: FamilyMember = activePerspective === "WIFE" ? "WIFE" : "HUSBAND";

    updateTransaction(transaction.id, {
      amount: numericAmount,
      date,
      type: transaction.type,
      categoryId: isTransfer ? transaction.categoryId : categoryId,
      accountId,
      toAccountId: isTransfer ? toAccountId : undefined,
      memberId,
      scope,
      note: note.trim(),
      valueTag: valueTag ?? null,
      coupleReview: nextStatus
        ? {
            status: nextStatus,
            comment: reviewComment.trim() || undefined,
            updatedBy: actor,
            updatedAt: new Date().toISOString(),
          }
        : null,
    });

    onSaved?.(transaction.id, "UPDATED");
    onClose();
  };

  const handleDuplicate = () => {
    if (!transaction) return;
    const validationError = validateFields();
    if (validationError) {
      setError(validationError);
      return;
    }

    const created = addTransaction({
      amount: numericAmount,
      date,
      type: transaction.type,
      categoryId: isTransfer ? transaction.categoryId : categoryId,
      accountId,
      toAccountId: isTransfer ? toAccountId : undefined,
      memberId,
      scope,
      note: note.trim() || undefined,
      tag: transaction.tag,
    });

    onSaved?.(created.id, "DUPLICATED");
    onClose();
  };

  const dialogContent = transaction ? (
    <>
      {/* Header */}
      <div className="px-5 py-4 border-b border-[#E9EEF5] dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/60 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            aria-hidden="true"
            className={`w-8 h-8 rounded-lg flex items-center justify-center text-white shrink-0 ${
              isTransfer
                ? "bg-blue-600"
                : isExpense
                ? "bg-rose-600"
                : "bg-emerald-600"
            }`}
          >
            {isTransfer ? (
              <ArrowLeftRight className="w-4 h-4" />
            ) : isExpense ? (
              <ArrowUpRight className="w-4 h-4" />
            ) : (
              <ArrowDownLeft className="w-4 h-4" />
            )}
          </span>
          <div className="min-w-0">
            <h3
              id="tx-center-peek-title"
              className="text-sm sm:text-base font-extrabold text-[#0F172A] dark:text-slate-100 truncate"
            >
              Chi tiết &amp; Sửa giao dịch
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums truncate">
              {formatDateVN(transaction.date)} ·{" "}
              {formatVNDMasked(transaction.amount, isPrivacyMode)}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng hộp thoại chi tiết giao dịch"
          className="w-8 h-8 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-300 flex items-center justify-center transition-colors cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Scrollable Body: Read-Only Audit Box + Read-and-Write Form */}
        <form onSubmit={handleSave} className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* 1. Read-Only Audit Metadata */}
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/90 dark:border-slate-700/80 p-3.5 space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <Lock className="w-3 h-3" />
                <span>Thông tin đối soát (Chỉ đọc)</span>
              </span>
              <span className="font-mono text-[10px] text-slate-400 dark:text-slate-500 truncate max-w-[140px]">
                #{transaction.id}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 border-t border-slate-200/70 dark:border-slate-700/70">
              <div className="flex items-center justify-between sm:justify-start gap-2 text-slate-600 dark:text-slate-300">
                <span className="text-slate-400 dark:text-slate-500">Loại:</span>
                <span className="font-bold text-slate-800 dark:text-slate-100">
                  {isTransfer
                    ? "Chuyển khoản nội bộ"
                    : isExpense
                    ? "Chi tiêu"
                    : "Thu nhập"}
                </span>
              </div>
              <div className="flex items-center justify-between sm:justify-start gap-2 text-slate-600 dark:text-slate-300">
                <span className="text-slate-400 dark:text-slate-500">Phân loại:</span>
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  {TX_TAG_LABELS[transaction.tag || "NORMAL"] || transaction.tag}
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums sm:col-span-2">
                <Clock className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                <span>
                  Ghi sổ: {formatAuditTimestamp(transaction.createdAt)}
                  {transaction.updatedAt &&
                    transaction.updatedAt !== transaction.createdAt &&
                    ` · Sửa lần cuối: ${formatAuditTimestamp(transaction.updatedAt)}`}
                </span>
              </div>
            </div>

            {skyoneLink && (
              <div className="pt-1.5 border-t border-slate-200/70 dark:border-slate-700/70 flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-indigo-700 dark:text-indigo-300 inline-flex items-center gap-1">
                  <Building2 className="w-3.5 h-3.5 shrink-0" />
                  <span>Liên thông {skyoneLink.label}</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    switchSubApp("SKYONE", {
                      skyoneTab:
                        skyoneLink.kind === "PREPAYMENT" ? "PREPAYMENT" : "SCHEDULE",
                      highlightPeriod: skyoneLink.period ?? null,
                    });
                  }}
                  className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer whitespace-nowrap"
                >
                  Mở kỳ vay →
                </button>
              </div>
            )}
          </div>

          {error && (
            <div
              role="alert"
              className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs font-bold text-rose-700 dark:text-rose-300"
            >
              {error}
            </div>
          )}

          {/* 2. Read-and-Write Editable Fields */}
          <div className="space-y-3.5 text-xs">
            {/* Số tiền */}
            <div>
              <label
                htmlFor="center-peek-amount"
                className="font-bold text-slate-700 dark:text-slate-200 block mb-1"
              >
                Số tiền (VNĐ)
              </label>
              <div className="relative">
                <input
                  id="center-peek-amount"
                  type="text"
                  inputMode="numeric"
                  value={amountInput}
                  onChange={(e) => handleAmountChange(e.target.value)}
                  className="w-full h-10 px-3 pr-12 rounded-lg border border-[#DCE4EE] dark:border-slate-700 bg-white dark:bg-slate-950 text-base font-black text-slate-900 dark:text-white tabular-nums outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                  VNĐ
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                {[50_000, 100_000, 500_000].map((delta) => (
                  <button
                    key={delta}
                    type="button"
                    onClick={() => handleQuickAddAmount(delta)}
                    className="px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-[11px] font-bold text-slate-600 dark:text-slate-300 tabular-nums cursor-pointer"
                  >
                    +{delta / 1000}k
                  </button>
                ))}
              </div>
            </div>

            {/* Ngày & Danh mục / Ví nhận */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="center-peek-date"
                  className="font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 mb-1"
                >
                  <Calendar className="w-3.5 h-3.5 text-slate-400" />
                  <span>Ngày giao dịch</span>
                </label>
                <input
                  id="center-peek-date"
                  type="date"
                  value={date}
                  onChange={(e) => {
                    setDate(e.target.value);
                    setError(null);
                  }}
                  className="w-full h-9 px-2.5 rounded-lg border border-[#DCE4EE] dark:border-slate-700 bg-white dark:bg-slate-950 font-semibold text-slate-800 dark:text-slate-100 tabular-nums outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                />
              </div>

              {isTransfer ? (
                <div>
                  <label
                    htmlFor="center-peek-to-account"
                    className="font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 mb-1"
                  >
                    <CreditCard className="w-3.5 h-3.5 text-slate-400" />
                    <span>Ví nhận</span>
                  </label>
                  <select
                    id="center-peek-to-account"
                    value={toAccountId}
                    onChange={(e) => {
                      setToAccountId(e.target.value);
                      setError(null);
                    }}
                    className="w-full h-9 px-2.5 rounded-lg border border-[#DCE4EE] dark:border-slate-700 bg-white dark:bg-slate-950 font-semibold text-slate-800 dark:text-slate-100 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                  >
                    {accounts
                      .filter((a) => a.id !== accountId)
                      .map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name}
                        </option>
                      ))}
                  </select>
                </div>
              ) : (
                <div>
                  <label
                    htmlFor="center-peek-category"
                    className="font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 mb-1"
                  >
                    <Tag className="w-3.5 h-3.5 text-slate-400" />
                    <span>Danh mục</span>
                  </label>
                  <select
                    id="center-peek-category"
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-lg border border-[#DCE4EE] dark:border-slate-700 bg-white dark:bg-slate-950 font-semibold text-slate-800 dark:text-slate-100 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                  >
                    {availableCategories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.icon} {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {/* Tài khoản nguồn */}
            <div>
              <label
                htmlFor="center-peek-account"
                className="font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 mb-1"
              >
                <CreditCard className="w-3.5 h-3.5 text-slate-400" />
                <span>{isTransfer ? "Ví nguồn" : "Tài khoản thanh toán"}</span>
              </label>
              <select
                id="center-peek-account"
                value={accountId}
                onChange={(e) => {
                  setAccountId(e.target.value);
                  setError(null);
                }}
                className="w-full h-9 px-2.5 rounded-lg border border-[#DCE4EE] dark:border-slate-700 bg-white dark:bg-slate-950 font-semibold text-slate-800 dark:text-slate-100 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
              >
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({formatVNDMasked(a.currentBalance, isPrivacyMode)})
                  </option>
                ))}
              </select>
            </div>

            {/* Thành viên & Phạm vi */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <span className="font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 mb-1">
                  <Users className="w-3.5 h-3.5 text-slate-400" />
                  <span>Thành viên</span>
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      { id: "HUSBAND", label: settings.husbandName },
                      { id: "WIFE", label: settings.wifeName },
                    ] as const
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setMemberId(m.id)}
                      className={`h-9 px-2 rounded-lg border font-bold transition-colors cursor-pointer whitespace-nowrap truncate ${
                        memberId === m.id
                          ? "bg-blue-600 border-blue-600 text-white"
                          : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="font-bold text-slate-700 dark:text-slate-200 block mb-1">
                  Phạm vi chi tiêu
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      { id: "FAMILY", label: "Quỹ chung" },
                      { id: "PERSONAL", label: "Chi riêng" },
                    ] as const
                  ).map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setScope(s.id)}
                      className={`h-9 px-2 rounded-lg border font-bold transition-colors cursor-pointer whitespace-nowrap ${
                        scope === s.id
                          ? "bg-blue-600 border-blue-600 text-white"
                          : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Ghi chú */}
            <div>
              <label
                htmlFor="center-peek-note"
                className="font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 mb-1"
              >
                <FileText className="w-3.5 h-3.5 text-slate-400" />
                <span>Ghi chú</span>
              </label>
              <textarea
                id="center-peek-note"
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Nhập ghi chú mô tả giao dịch..."
                className="w-full px-3 py-2 rounded-lg border border-[#DCE4EE] dark:border-slate-700 bg-white dark:bg-slate-950 font-medium text-slate-800 dark:text-slate-100 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 resize-none"
              />
            </div>

            {/* Đánh giá giá trị chi tiêu */}
            {isExpense && (
              <div>
                <span className="font-bold text-slate-700 dark:text-slate-200 block mb-1">
                  Đánh giá khoản chi
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {(["WORTH_IT", "ESSENTIAL", "WASTEFUL"] as const).map((tagKey) => {
                    const meta = VALUE_TAG_META[tagKey];
                    const active = valueTag === tagKey;
                    return (
                      <button
                        key={tagKey}
                        type="button"
                        onClick={() =>
                          setValueTag((prev) => (prev === tagKey ? undefined : tagKey))
                        }
                        className={`h-9 px-2 rounded-lg border font-bold transition-colors cursor-pointer ${
                          active
                            ? meta.activeClass
                            : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
                        }`}
                      >
                        {meta.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Xác nhận & Phản hồi 2 vợ chồng */}
            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-slate-700 dark:text-slate-200">
                  Xác nhận &amp; Bình luận vợ chồng
                </span>
                {reviewStatus && (
                  <button
                    type="button"
                    onClick={() => {
                      setReviewStatus(undefined);
                      setReviewComment("");
                    }}
                    className="text-[11px] font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                  >
                    Xóa phản hồi
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                {(["CONFIRMED", "DISCUSS"] as const).map((st) => {
                  const meta = COUPLE_REVIEW_META[st];
                  const active = reviewStatus === st;
                  return (
                    <button
                      key={st}
                      type="button"
                      onClick={() =>
                        setReviewStatus((prev) => (prev === st ? undefined : st))
                      }
                      className={`h-9 px-2.5 rounded-lg border font-bold transition-colors cursor-pointer ${
                        active
                          ? meta.activeClass
                          : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
                      }`}
                    >
                      {meta.label}
                    </button>
                  );
                })}
              </div>

              <input
                type="text"
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                maxLength={180}
                placeholder="Nhắn nhanh 1 câu cho bạn đời (vd: Hợp lý, Lần sau tiết chế)..."
                className="w-full h-9 px-2.5 rounded-lg border border-[#DCE4EE] dark:border-slate-700 bg-white dark:bg-slate-950 font-medium text-slate-800 dark:text-slate-100 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
              />
            </div>
          </div>

          {/* Sticky-style Modal Footer */}
          <div className="pt-3 border-t border-[#E9EEF5] dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleDuplicate}
                title="Nhân bản thành một giao dịch mới"
                className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Nhân bản</span>
              </button>
              {onDelete && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onDelete(transaction.id);
                  }}
                  title="Xóa giao dịch này"
                  className="h-9 px-3 rounded-lg border border-rose-200 dark:border-rose-900/70 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/50 text-rose-700 dark:text-rose-300 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Xóa</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 ml-auto">
              <button
                type="button"
                onClick={onClose}
                className="h-9 px-3.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={!isDirty || numericAmount <= 0}
                className="h-9 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-45 disabled:cursor-not-allowed text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-xs cursor-pointer whitespace-nowrap transition-colors"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Lưu thay đổi</span>
              </button>
            </div>
          </div>
        </form>
    </>
  ) : null;

  if (detailPeekMode === "SIDE") {
    return (
      <AnimatePresence>
        {isOpen && transaction !== null && (
          <motion.div
            key="tx-side-peek-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 z-[55] flex justify-end bg-black/35 backdrop-blur-[1px]"
            onClick={onClose}
          >
            <motion.aside
              ref={sideDrawerRef}
              tabIndex={-1}
              role="dialog"
              aria-modal="true"
              aria-labelledby="tx-center-peek-title"
              data-testid="transaction-center-peek-modal"
              data-peek-mode="SIDE"
              initial={{ opacity: 0, x: 40 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 40 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="outline-none w-full max-w-lg h-full flex flex-col bg-white dark:bg-slate-900 border-l border-[#DCE4EE] dark:border-slate-800 shadow-2xl overflow-hidden"
            >
              {dialogContent}
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
    );
  }

  return (
    <MotionDialog
      isOpen={isOpen && transaction !== null}
      onClose={onClose}
      zIndexClass="z-[55]"
      backdropClassName="bg-slate-950/60 backdrop-blur-xs"
      panelClassName="w-full max-w-xl sm:max-w-2xl max-h-[90dvh] flex flex-col bg-white dark:bg-slate-900 rounded-2xl border border-[#DCE4EE] dark:border-slate-700 shadow-2xl overflow-hidden"
      ariaLabelledBy="tx-center-peek-title"
      dataTestId="transaction-center-peek-modal"
    >
      {dialogContent}
    </MotionDialog>
  );
}

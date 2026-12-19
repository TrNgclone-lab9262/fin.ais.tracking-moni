"use client";

import React, { useEffect, useState } from "react";
import {
  X,
  Pencil,
  Trash2,
  Calendar,
  CreditCard,
  CheckCircle2,
  MessageSquare,
  Check,
  HelpCircle,
  Sparkles,
} from "lucide-react";
import {
  CoupleReviewStatus,
  Transaction,
  TransactionValueTag,
} from "@/types/finance";
import { formatVNDMasked, formatDateVN } from "@/lib/formatters";
import { useFinance } from "@/context/FinanceContext";
import { MotionSheet } from "@/components/common/MotionPrimitives";
import { MemberBadge, ScopeBadge } from "@/components/common/MemberBadge";
import { CategoryIcon } from "@/components/common/CategoryIcon";
import {
  COUPLE_REVIEW_META,
  VALUE_TAG_META,
} from "@/lib/transactionFeedback";
import { useHaptic } from "@/src/hooks/useHaptic";

interface TransactionDetailSheetProps {
  transaction: Transaction | null;
  isOpen: boolean;
  onClose: () => void;
  onEdit: (tx: Transaction) => void;
  onDelete: (id: string) => void;
}

const VALUE_TAG_ORDER: TransactionValueTag[] = [
  "WORTH_IT",
  "ESSENTIAL",
  "WASTEFUL",
];

const QUICK_COMMENT_CHIPS = [
  "Hợp lý",
  "Đã đối soát",
  "Lần sau tiết chế",
];

export function TransactionDetailSheet({
  transaction,
  isOpen,
  onClose,
  onEdit,
  onDelete,
}: TransactionDetailSheetProps) {
  const {
    getCategoryById,
    getAccountById,
    isPrivacyMode,
    settings,
    activePerspective,
    updateTransaction,
  } = useFinance();
  const haptic = useHaptic();

  const [valueTag, setValueTag] = useState<TransactionValueTag | undefined>(
    transaction?.valueTag
  );
  const [reviewStatus, setReviewStatus] = useState<
    CoupleReviewStatus | undefined
  >(transaction?.coupleReview?.status);
  const [reviewComment, setReviewComment] = useState(
    transaction?.coupleReview?.comment || ""
  );
  const [feedbackSavedToast, setFeedbackSavedToast] = useState<string | null>(
    null
  );

  useEffect(() => {
    if (!isOpen || !transaction) return;
    setValueTag(transaction.valueTag);
    setReviewStatus(transaction.coupleReview?.status);
    setReviewComment(transaction.coupleReview?.comment || "");
    setFeedbackSavedToast(null);
  }, [isOpen, transaction]);

  const category = transaction
    ? getCategoryById(transaction.categoryId)
    : undefined;
  const account = transaction
    ? getAccountById(transaction.accountId)
    : undefined;
  const toAccount = transaction?.toAccountId
    ? getAccountById(transaction.toAccountId)
    : null;

  const isExpense = transaction?.type === "EXPENSE";
  const isIncome = transaction?.type === "INCOME";
  const isTransfer = transaction?.type === "TRANSFER";

  const currentActor =
    activePerspective === "WIFE" ? "WIFE" : "HUSBAND";
  const actorLabel =
    currentActor === "WIFE" ? settings.wifeName : settings.husbandName;

  const flashSaved = (msg: string) => {
    setFeedbackSavedToast(msg);
    setTimeout(() => setFeedbackSavedToast(null), 2200);
  };

  const handleToggleValueTag = (tag: TransactionValueTag) => {
    if (!transaction) return;
    const nextTag = valueTag === tag ? undefined : tag;
    setValueTag(nextTag);
    updateTransaction(transaction.id, {
      valueTag: nextTag ?? null,
    });
    haptic.light();
    flashSaved(
      nextTag
        ? `Đã gắn thẻ "${VALUE_TAG_META[nextTag].label}"`
        : "Đã bỏ thẻ đánh giá"
    );
  };

  const handleApplyReview = (
    nextStatus: CoupleReviewStatus,
    customComment?: string
  ) => {
    if (!transaction) return;
    const trimmedComment = (
      customComment !== undefined ? customComment : reviewComment
    ).trim();
    setReviewStatus(nextStatus);
    if (customComment !== undefined) {
      setReviewComment(customComment);
    }
    updateTransaction(transaction.id, {
      coupleReview: {
        status: nextStatus,
        comment: trimmedComment || undefined,
        updatedBy: currentActor,
        updatedAt: new Date().toISOString(),
      },
    });
    haptic.success();
    flashSaved(
      nextStatus === "CONFIRMED"
        ? `${actorLabel} đã xác nhận OK`
        : `${actorLabel} đã đánh dấu cần bàn thêm`
    );
  };

  const handleSaveComment = () => {
    if (!transaction) return;
    const trimmed = reviewComment.trim();
    const targetStatus: CoupleReviewStatus = reviewStatus || "CONFIRMED";
    handleApplyReview(targetStatus, trimmed);
  };

  const reviewerName =
    transaction?.coupleReview?.updatedBy === "WIFE"
      ? settings.wifeName
      : transaction?.coupleReview?.updatedBy === "HUSBAND"
        ? settings.husbandName
        : "Gia đình";

  return (
    <MotionSheet
      isOpen={isOpen && transaction !== null}
      onClose={onClose}
      ariaLabel="Chi tiết giao dịch"
      zIndexClass="z-[55]"
      panelClassName="w-full max-w-lg mx-auto bg-white dark:bg-slate-900 rounded-t-[28px] shadow-2xl border-t border-slate-200 dark:border-slate-800 p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] space-y-3.5 max-h-[88dvh] overflow-y-auto flex flex-col"
    >
      {transaction && (
        <>
          {/* Drag Handle */}
          <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-700 mx-auto -mt-1 shrink-0" />

          {/* Header Bar */}
          <div className="flex items-center justify-between pb-1">
            <h3 className="text-base sm:text-lg font-bold text-[#0F172A] dark:text-slate-100">
              Chi Tiết Giao Dịch
            </h3>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng chi tiết giao dịch"
              className="w-10 h-10 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-400 flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Amount Hero Card */}
          <div
            className={`rounded-xl p-4 text-center border flex flex-col items-center justify-center gap-1.5 ${
              isExpense
                ? "bg-[#FFF1F2] dark:bg-rose-500/15 border-[#FECDD3] dark:border-rose-500/30 text-[#BE123C] dark:text-rose-300"
                : isIncome
                  ? "bg-[#ECFDF5] dark:bg-emerald-500/15 border-[#A7F3D0] dark:border-emerald-500/30 text-[#047857] dark:text-emerald-300"
                  : "bg-[#EFF6FF] dark:bg-blue-500/15 border-[#BFDBFE] dark:border-blue-500/30 text-[#1D4ED8] dark:text-blue-300"
            }`}
          >
            {/* Category Chip */}
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-bold ${
                isExpense
                  ? "bg-[#FFE4E6] dark:bg-rose-500/20 text-[#BE123C] dark:text-rose-200"
                  : isIncome
                    ? "bg-[#D1FAE5] dark:bg-emerald-500/20 text-[#047857] dark:text-emerald-200"
                    : "bg-[#DBEAFE] dark:bg-blue-500/20 text-[#1D4ED8] dark:text-blue-200"
              }`}
            >
              <CategoryIcon
                name={isTransfer ? "ArrowLeftRight" : category?.icon}
                className="w-3.5 h-3.5 shrink-0"
              />
              <span>
                {isTransfer
                  ? "Chuyển khoản ví"
                  : category?.name || "Chi tiêu"}
              </span>
            </span>

            {/* Large Amount */}
            <span className="text-2xl sm:text-3xl font-black tracking-tight tabular-nums">
              {isExpense ? "-" : isIncome ? "+" : ""}
              {formatVNDMasked(transaction.amount, isPrivacyMode)}
            </span>

            {/* Time & Verified Status */}
            <span className="text-xs text-[#475569] dark:text-slate-300 font-medium flex items-center gap-1 tabular-nums">
              <Calendar className="w-3.5 h-3.5" />
              {formatDateVN(transaction.date)} ·{" "}
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 inline" />{" "}
              Đã ghi sổ gia đình
            </span>
          </div>

          {/* Bento Details Card */}
          <div className="rounded-xl p-3.5 bg-[#F8FAFC] dark:bg-slate-800/80 border border-[#E2E8F0] dark:border-slate-700 space-y-2.5 text-xs">
            {/* Row 1: Thành viên & Phạm vi */}
            <div className="flex items-center justify-between pb-2 border-b border-[#E2E8F0] dark:border-slate-700">
              <div className="flex items-center gap-1.5">
                <span className="text-[#64748B] dark:text-slate-400 font-medium">
                  Người chi:
                </span>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-bold ${
                    transaction.memberId === "HUSBAND"
                      ? "bg-[#EFF6FF] dark:bg-blue-500/15 border border-[#BFDBFE] dark:border-blue-500/30 text-[#1D4ED8] dark:text-blue-300"
                      : "bg-[#FDF2F8] dark:bg-pink-500/15 border border-[#FBCFE8] dark:border-pink-500/30 text-[#BE185D] dark:text-pink-300"
                  }`}
                >
                  <MemberBadge
                    member={transaction.memberId}
                    husbandName={settings.husbandName}
                    wifeName={settings.wifeName}
                    size="xs"
                    inheritColor
                  />
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <span className="text-[#64748B] dark:text-slate-400 font-medium">
                  Phạm vi:
                </span>
                <span
                  className={`inline-flex items-center px-2 py-0.5 rounded-md font-bold ${
                    transaction.scope === "FAMILY"
                      ? "bg-[#ECFDF5] dark:bg-emerald-500/15 border border-[#A7F3D0] dark:border-emerald-500/30 text-[#047857] dark:text-emerald-300"
                      : "bg-[#FAF5FF] dark:bg-purple-500/15 border border-[#E9D5FF] dark:border-purple-500/30 text-[#7E22CE] dark:text-purple-300"
                  }`}
                >
                  <ScopeBadge
                    scope={
                      transaction.scope === "FAMILY" ? "SHARED" : "PRIVATE"
                    }
                    label={
                      transaction.scope === "FAMILY"
                        ? "Dùng chung 100%"
                        : "Chi riêng"
                    }
                    size="xs"
                    inheritColor
                  />
                </span>
              </div>
            </div>

            {/* Row 2: Nguồn thanh toán */}
            <div className="flex items-center justify-between pb-2 border-b border-[#E2E8F0] dark:border-slate-700">
              <span className="text-[#64748B] dark:text-slate-400 font-medium flex items-center gap-1">
                <CreditCard className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                Nguồn thanh toán:
              </span>
              <span className="font-bold text-[#1E293B] dark:text-slate-100">
                {isTransfer
                  ? `${account?.name || "Ví nguồn"} ➔ ${toAccount?.name || "Ví nhận"}`
                  : account?.name || "Ví tiền"}
              </span>
            </div>

            {/* Row 3: Ghi chú chi tiết */}
            <div className="space-y-1">
              <span className="text-[11px] font-bold text-[#64748B] dark:text-slate-400 uppercase tracking-wider block">
                Ghi chú tổ ấm
              </span>
              <p className="text-[#1E293B] dark:text-slate-200 font-normal leading-relaxed text-xs">
                {transaction.note || (
                  <span className="text-slate-400 dark:text-slate-500 italic">
                    Không có ghi chú thêm
                  </span>
                )}
              </p>
            </div>
          </div>

          {/* Đánh giá giá trị chi tiêu (Đáng tiền / Thiết yếu / Hơi phí) */}
          {isExpense && (
            <div className="rounded-xl p-3.5 bg-slate-50 dark:bg-slate-800/70 border border-[#E2E8F0] dark:border-slate-700 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                  Đánh giá khoản chi
                </span>
                {valueTag && (
                  <span
                    className={`text-[11px] font-bold ${VALUE_TAG_META[valueTag].textClass}`}
                  >
                    {VALUE_TAG_META[valueTag].label}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {VALUE_TAG_ORDER.map((tagKey) => {
                  const meta = VALUE_TAG_META[tagKey];
                  const active = valueTag === tagKey;
                  return (
                    <button
                      key={tagKey}
                      type="button"
                      onClick={() => handleToggleValueTag(tagKey)}
                      className={`min-h-[40px] px-2 py-1.5 rounded-lg border text-xs font-bold transition-all tap-spring cursor-pointer ${
                        active
                          ? meta.activeClass
                          : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                      }`}
                    >
                      {meta.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Xác nhận & Phản hồi nhanh 2 vợ chồng */}
          <div className="rounded-xl p-3.5 bg-slate-50 dark:bg-slate-800/70 border border-[#E2E8F0] dark:border-slate-700 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                <MessageSquare className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                Xác nhận &amp; Phản hồi vợ chồng
              </span>
              {feedbackSavedToast && (
                <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                  {feedbackSavedToast}
                </span>
              )}
            </div>

            {reviewStatus && (
              <p className="text-[11px] text-slate-600 dark:text-slate-300">
                <strong className="text-slate-800 dark:text-slate-100">
                  {reviewerName}
                </strong>{" "}
                ·{" "}
                <span
                  className={`font-bold ${COUPLE_REVIEW_META[reviewStatus].textClass}`}
                >
                  {COUPLE_REVIEW_META[reviewStatus].label}
                </span>
                {transaction.coupleReview?.comment
                  ? `: "${transaction.coupleReview.comment}"`
                  : ""}
              </p>
            )}

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleApplyReview("CONFIRMED")}
                className={`min-h-[42px] px-3 rounded-lg border text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all tap-spring cursor-pointer ${
                  reviewStatus === "CONFIRMED"
                    ? COUPLE_REVIEW_META.CONFIRMED.activeClass
                    : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-emerald-50 dark:hover:bg-emerald-950/30"
                }`}
              >
                <Check className="w-3.5 h-3.5" />
                <span>Xác nhận OK</span>
              </button>

              <button
                type="button"
                onClick={() => handleApplyReview("DISCUSS")}
                className={`min-h-[42px] px-3 rounded-lg border text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all tap-spring cursor-pointer ${
                  reviewStatus === "DISCUSS"
                    ? COUPLE_REVIEW_META.DISCUSS.activeClass
                    : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-amber-50 dark:hover:bg-amber-950/30"
                }`}
              >
                <HelpCircle className="w-3.5 h-3.5" />
                <span>Cần bàn thêm</span>
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {QUICK_COMMENT_CHIPS.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() =>
                    handleApplyReview(
                      chip === "Lần sau tiết chế" ? "DISCUSS" : "CONFIRMED",
                      chip
                    )
                  }
                  className="min-h-[32px] px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:border-blue-400 dark:hover:border-blue-500 cursor-pointer"
                >
                  {chip}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <input
                type="text"
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleSaveComment();
                  }
                }}
                maxLength={180}
                placeholder="Nhắn nhanh 1 câu cho bạn đời..."
                className="flex-1 min-h-[40px] px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-base sm:text-xs font-medium text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <button
                type="button"
                onClick={handleSaveComment}
                className="min-h-[40px] px-3 rounded-lg bg-[#1E3A8A] dark:bg-blue-600 hover:bg-blue-900 dark:hover:bg-blue-700 text-white text-xs font-bold shrink-0 cursor-pointer tap-spring"
              >
                Gửi
              </button>
            </div>
          </div>

          {/* Action Buttons Stack */}
          <div className="space-y-2 pt-1">
            <button
              type="button"
              onClick={() => {
                onClose();
                onEdit(transaction);
              }}
              className="w-full h-11 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-xs transition-colors cursor-pointer"
            >
              <Pencil className="w-4 h-4" />
              <span>Chỉnh Sửa Giao Dịch</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onDelete(transaction.id);
              }}
              className="w-full h-11 rounded-xl bg-[#FEE2E2] dark:bg-rose-500/15 hover:bg-rose-200 dark:hover:bg-rose-500/25 border border-[#FCA5A5] dark:border-rose-500/30 text-[#BE123C] dark:text-rose-300 font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              <span>Xóa Giao Dịch Này</span>
            </button>
          </div>
        </>
      )}
    </MotionSheet>
  );
}


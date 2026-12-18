"use client";

import React, { useState, useEffect, useRef, useMemo } from "react";
import {
  X,
  Sparkles,
  TrendingUp,
  AlertTriangle,
  Home,
  Banknote,
  Landmark,
  Wallet,
} from "lucide-react";
import { SavingsGoal } from "@/types/finance";
import { formatVNDMasked } from "@/lib/formatters";
import { useFinance } from "@/context/FinanceContext";
import { MotionSheet } from "@/components/common/MotionPrimitives";
import { MobileBottomPicker } from "@/components/common/MobileBottomPicker";
import { useHaptic } from "@/src/hooks/useHaptic";

interface GoalDepositSheetProps {
  goal: SavingsGoal | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

const QUICK_CHIPS = [
  { label: "+1Tr", value: 1000000 },
  { label: "+2Tr", value: 2000000 },
  { label: "+5Tr", value: 5000000 },
  { label: "+10Tr", value: 10000000 },
  { label: "+20Tr", value: 20000000 },
];

export function GoalDepositSheet({
  goal,
  isOpen,
  onClose,
  onSuccess,
}: GoalDepositSheetProps) {
  const { accounts, depositGoal, isPrivacyMode } = useFinance();
  const haptic = useHaptic();

  const [amount, setAmount] = useState<number>(5000000);
  const [sourceAccountId, setSourceAccountId] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const wasOpenRef = useRef(false);
  const prevGoalIdRef = useRef<string | null>(null);

  const eligibleAccounts = useMemo(
    () => accounts.filter((a) => a.type !== "CREDIT_CARD" && a.currentBalance > 0),
    [accounts]
  );

  const sourcePickerOptions = useMemo(
    () => [
      {
        value: "",
        label: "Không trích từ ví",
        subtitle: "Chỉ cập nhật số tiền mục tiêu",
        icon: <Wallet className="w-4 h-4 text-slate-500 dark:text-slate-400" />,
      },
      ...eligibleAccounts.map((acc) => ({
        value: acc.id,
        label: acc.name,
        subtitle: acc.type === "CASH" ? "Tiền mặt" : "Ngân hàng / Ví",
        rightText: formatVNDMasked(acc.currentBalance, isPrivacyMode),
        icon:
          acc.type === "CASH" ? (
            <Banknote className="w-4 h-4 text-amber-600 dark:text-amber-400" />
          ) : (
            <Landmark className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
          ),
      })),
    ],
    [eligibleAccounts, isPrivacyMode]
  );

  useEffect(() => {
    if (!isOpen) {
      wasOpenRef.current = false;
      prevGoalIdRef.current = null;
      return;
    }
    const goalId = goal?.id ?? null;
    if (wasOpenRef.current && prevGoalIdRef.current === goalId) return;
    wasOpenRef.current = true;
    prevGoalIdRef.current = goalId;

    setAmount(5000000);
    setError(null);
    if (eligibleAccounts.length > 0) {
      setSourceAccountId(eligibleAccounts[0].id);
    } else {
      setSourceAccountId("");
    }
  }, [isOpen, goal?.id, eligibleAccounts]);

  useEffect(() => {
    if (!isOpen) return;
    if (eligibleAccounts.length === 0) {
      if (sourceAccountId) setSourceAccountId("");
      return;
    }
    if (sourceAccountId && !eligibleAccounts.some((a) => a.id === sourceAccountId)) {
      setSourceAccountId(eligibleAccounts[0].id);
    }
  }, [isOpen, eligibleAccounts, sourceAccountId]);

  const currentAmount = goal?.currentAmount ?? 0;
  const targetAmount = goal?.targetAmount ?? 0;
  const currentPct =
    targetAmount > 0 ? Math.min(100, Math.round((currentAmount / targetAmount) * 1000) / 10) : 0;

  const nextAmount = currentAmount + amount;
  const nextPct =
    targetAmount > 0 ? Math.min(100, Math.round((nextAmount / targetAmount) * 1000) / 10) : 0;
  const diffPct = Math.max(0, Math.round((nextPct - currentPct) * 10) / 10);

  const selectedSourceAccount = accounts.find((a) => a.id === sourceAccountId);

  const handleConfirmDeposit = () => {
    if (!goal) return;

    if (amount <= 0) {
      haptic.error();
      setError("Vui lòng chọn số tiền nạp lớn hơn 0!");
      return;
    }

    if (selectedSourceAccount && selectedSourceAccount.currentBalance < amount) {
      haptic.error();
      setError(
        `Số dư ${selectedSourceAccount.name} (${formatVNDMasked(
          selectedSourceAccount.currentBalance,
          isPrivacyMode
        )}) không đủ để nạp ${formatVNDMasked(amount, isPrivacyMode)}!`
      );
      return;
    }

    setIsSubmitting(true);
    try {
      depositGoal(goal.id, amount, sourceAccountId || undefined);
      haptic.success();
      setIsSubmitting(false);
      if (onSuccess) onSuccess();
      onClose();
    } catch {
      haptic.error();
      setIsSubmitting(false);
      setError("Đã xảy ra lỗi khi nạp tiền vào mục tiêu!");
    }
  };

  return (
    <MotionSheet
      isOpen={isOpen && goal !== null}
      onClose={onClose}
      ariaLabel="Nạp tiền mục tiêu tích lũy"
      zIndexClass="z-[55]"
      panelClassName="w-full max-w-lg mx-auto bg-white dark:bg-slate-900 rounded-t-[28px] shadow-2xl border-t border-slate-200 dark:border-slate-800 p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] space-y-3.5 max-h-[90dvh] overflow-y-auto flex flex-col"
    >
      {goal && (
        <>
          {/* Drag Handle */}
          <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-700 mx-auto -mt-1 shrink-0" />

          {/* Header Bar */}
          <div className="flex items-center justify-between pb-1">
            <h3 className="text-base sm:text-lg font-bold text-[#0F172A] dark:text-slate-100">
              Nạp Tiền Mục Tiêu Tích Lũy
            </h3>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng hộp thoại nạp mục tiêu"
              className="w-10 h-10 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-400 flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

        {error && (
          <div className="p-3 bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs font-semibold rounded-lg flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Target Goal Mini Card (Indigo Theme) */}
        <div className="rounded-xl p-3.5 bg-[#F5F3FF] dark:bg-indigo-500/15 border border-[#DDD6FE] dark:border-indigo-500/30 space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-7 h-7 rounded-lg bg-[#EEF2FF] dark:bg-indigo-500/25 text-[#4338CA] dark:text-indigo-300 flex items-center justify-center shrink-0" aria-hidden="true">
                <Home className="w-4 h-4" />
              </span>
              <span className="font-bold text-xs sm:text-sm text-[#4338CA] dark:text-indigo-300">
                {goal.name}
              </span>
            </div>
            <span className="text-xs sm:text-sm font-extrabold text-[#6366F1] dark:text-indigo-400 tabular-nums">
              {currentPct}%
            </span>
          </div>

          {/* Progress Bar */}
          <div className="w-full h-2 rounded-full bg-[#E0E7FF] dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-[#4F46E5] transition-all duration-300"
              style={{ width: `${Math.min(currentPct, 100)}%` }}
            />
          </div>

          <div className="flex items-center justify-between text-[11px] font-semibold text-[#312E81] dark:text-indigo-200 tabular-nums">
            <span>
              {formatVNDMasked(currentAmount, isPrivacyMode)} /{" "}
              {formatVNDMasked(targetAmount, isPrivacyMode)}
            </span>
            <span className="text-[#6366F1] dark:text-indigo-400 font-medium">
              {goal.deadline ? `Hạn: ${goal.deadline}` : "Tổ ấm tương lai"}
            </span>
          </div>
        </div>

        {/* Amount Input Display */}
        <div className="rounded-xl p-3 bg-[#F8FAFC] dark:bg-slate-800/80 border border-[#E2E8F0] dark:border-slate-700 text-center space-y-1">
          <span className="text-[11px] font-bold text-[#475569] dark:text-slate-400 uppercase tracking-wider block">
            SỐ TIỀN MUỐN NẠP VÀO HŨ:
          </span>
          <div className="text-2xl sm:text-3xl font-black text-[#4F46E5] dark:text-indigo-400 tracking-tight tabular-nums">
            +{formatVNDMasked(amount, isPrivacyMode)}
          </div>
        </div>

        {/* Quick Shortcut Chips Row */}
        <div className="grid grid-cols-5 gap-1.5">
          {QUICK_CHIPS.map((chip) => {
            const isActive = amount === chip.value;
            return (
              <button
                key={chip.value}
                type="button"
                onClick={() => setAmount(chip.value)}
                className={`min-h-[44px] h-11 rounded-lg text-xs font-bold tap-spring flex items-center justify-center border cursor-pointer tabular-nums ${
                  isActive
                    ? "bg-[#4F46E5] border-[#4338CA] text-white shadow-xs"
                    : "bg-[#F1F5F9] dark:bg-slate-800 border-[#E2E8F0] dark:border-slate-700 text-[#334155] dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700"
                }`}
              >
                {chip.label}
              </button>
            );
          })}
        </div>

        {/* Source Wallet Selector */}
        <div className="rounded-xl p-3 bg-[#F1F5F9] dark:bg-slate-800/80 border border-[#E2E8F0] dark:border-slate-700 space-y-1.5">
          <label className="text-[11px] font-bold text-[#475569] dark:text-slate-400 uppercase tracking-wider block">
            Trích tiền từ tài khoản tích lũy:
          </label>
          {eligibleAccounts.length === 0 ? (
            <p className="text-xs font-medium text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-lg px-3 py-2">
              Hiện chưa có ví/tài khoản có số dư dương. Bạn vẫn có thể xác nhận để ghi nhận tiến độ mục tiêu.
            </p>
          ) : (
            <MobileBottomPicker
              title="Chọn tài khoản trích tiền"
              value={sourceAccountId}
              onChange={(val) => setSourceAccountId(val)}
              options={sourcePickerOptions}
              leadingIcon={<Wallet className="w-4 h-4" />}
              zIndexClass="z-[70]"
              triggerClassName="bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700"
            />
          )}
        </div>

        {/* Milestone Impact Badge */}
        <div className="rounded-xl p-2.5 bg-[#ECFDF5] dark:bg-emerald-500/15 border border-[#A7F3D0] dark:border-emerald-500/30 flex items-center gap-2.5 text-xs text-[#047857] dark:text-emerald-300">
          <TrendingUp className="w-5 h-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <div>
            <span className="font-bold block text-xs">
              Sau khi nạp: {formatVNDMasked(nextAmount, isPrivacyMode)} (Đạt {nextPct}% mục tiêu)
            </span>
            <span className="text-[10px] text-[#059669] dark:text-emerald-400 block font-medium">
              +{diffPct}% tiến độ · Rút ngắn thêm những bước đi trên hành trình cán mốc tổ ấm!
            </span>
          </div>
        </div>

        {/* CTA Button */}
        <button
          type="button"
          onClick={handleConfirmDeposit}
          disabled={isSubmitting || amount <= 0}
          className="w-full h-12 rounded-xl bg-[#4F46E5] hover:bg-indigo-700 disabled:bg-slate-300 dark:disabled:bg-slate-700 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-md tap-spring cursor-pointer"
        >
          <Sparkles className="w-4 h-4" />
          <span>
            {isSubmitting
              ? "Đang xử lý..."
              : `XÁC NHẬN NẠP ${formatVNDMasked(amount, isPrivacyMode)} VÀO HŨ`}
          </span>
        </button>
        </>
      )}
    </MotionSheet>
  );
}

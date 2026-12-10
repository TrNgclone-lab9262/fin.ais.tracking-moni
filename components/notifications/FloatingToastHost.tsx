"use client";

import React, { useMemo } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  AlertTriangle,
  ArrowRight,
  BadgeCheck,
  Bell,
  CalendarClock,
  Check,
  CreditCard,
  RotateCcw,
  X,
  Zap,
} from "lucide-react";
import { useFinance } from "@/context/FinanceContext";
import { useResponsive } from "@/src/hooks/useResponsive";
import { useHaptic } from "@/src/hooks/useHaptic";
import { formatVNDMasked } from "@/lib/formatters";
import {
  FloatingToastAction,
  FloatingToastItem,
  buildFloatingToastQueue,
} from "@/lib/toastSnooze";
import { generateMortgageSchedule } from "@/lib/mortgageEngine";
import { CreditCardRepaymentSheet } from "@/components/mobile/sheets/CreditCardRepaymentSheet";

interface FloatingToastHostProps {
  onOpenNotifications: () => void;
}

export function FloatingToastHost({ onOpenNotifications }: FloatingToastHostProps) {
  const {
    isLoaded,
    authGateStage,
    isAppLocked,
    activeApp,
    unifiedDueReminders,
    skyoneReminders,
    skyoneLoan,
    accounts,
    settings,
    snoozedToastIds,
    snoozeFloatingToast,
    quickApplyRecurringNotification,
    quickPayInstallmentNotification,
    quickRecordUndo,
    undoLastQuickRecord,
    dismissQuickRecordUndo,
    repayingCreditCardInfo,
    openCreditCardRepayment,
    closeCreditCardRepayment,
    autoPostNotice,
    dismissAutoPostNotice,
    skyoneAutoSyncedNotice,
    dismissSkyoneAutoSyncedNotice,
    switchSubApp,
    isPrivacyMode,
  } = useFinance();

  const { isMobileShell } = useResponsive();
  const haptic = useHaptic();
  const prefersReducedMotion = useReducedMotion();

  const skyoneSchedule = useMemo(() => generateMortgageSchedule(skyoneLoan), [skyoneLoan]);

  const queue = useMemo(
    () =>
      buildFloatingToastQueue({
        unifiedDueReminders,
        skyoneReminders,
        skyoneLoan,
        skyoneSchedule,
        accounts,
        settings,
        snoozedIds: snoozedToastIds,
        maxVisible: isMobileShell ? 1 : 2,
      }),
    [
      unifiedDueReminders,
      skyoneReminders,
      skyoneLoan,
      skyoneSchedule,
      accounts,
      settings,
      snoozedToastIds,
      isMobileShell,
    ]
  );

  if (
    !isLoaded ||
    (authGateStage !== "READY" && authGateStage !== "LOCAL_ONLY_MODE") ||
    isAppLocked
  ) {
    return null;
  }

  const handleAction = (action: FloatingToastAction, toastId: string) => {
    if (action.kind === "QUICK_APPLY_RECURRING") {
      const tx = quickApplyRecurringNotification(action.ruleId, action.monthKey);
      if (tx) haptic.success();
      return;
    }
    if (action.kind === "QUICK_PAY_INSTALLMENT") {
      const ok = quickPayInstallmentNotification(action.period);
      if (ok) haptic.success();
      return;
    }
    if (action.kind === "OPEN_CREDIT_REPAYMENT") {
      haptic.light();
      openCreditCardRepayment(action.accountId);
      return;
    }
    if (action.kind === "GOTO_FINANCE_ACCOUNTS") {
      haptic.light();
      switchSubApp("FINANCE", { financeTab: "accounts" });
      snoozeFloatingToast(toastId);
      return;
    }
    if (action.kind === "GOTO_SKYONE_PERIOD") {
      haptic.light();
      switchSubApp("SKYONE", {
        skyoneTab: "SCHEDULE",
        highlightPeriod: action.period,
      });
      snoozeFloatingToast(toastId);
      return;
    }
    if (action.kind === "GOTO_SKYONE_PREPAYMENT") {
      haptic.light();
      switchSubApp("SKYONE", { skyoneTab: "PREPAYMENT" });
      snoozeFloatingToast(toastId);
      return;
    }
    if (action.kind === "GOTO_FINANCE_PLANNING") {
      haptic.light();
      switchSubApp("FINANCE", { financeTab: "planning" });
      snoozeFloatingToast(toastId);
    }
  };

  const hasContent =
    Boolean(quickRecordUndo) ||
    Boolean(autoPostNotice) ||
    Boolean(skyoneAutoSyncedNotice) ||
    queue.visible.length > 0;

  if (!hasContent && !repayingCreditCardInfo) {
    return null;
  }

  // Trên di động khi ở trong sub-app có bottom nav, đặt ngay trên thanh đáy để tổng sticky <= 15%
  const mobileBottomClass =
    activeApp === "LAUNCHER"
      ? "bottom-[calc(1rem+env(safe-area-inset-bottom,0px))]"
      : "bottom-[calc(4.75rem+env(safe-area-inset-bottom,0px))]";

  const renderToastCard = (item: FloatingToastItem) => {
    const isUrgent = item.severity === "urgent";
    const isSkyOne = item.app === "SKYONE";

    const accentBarCls = isUrgent
      ? "bg-rose-500"
      : isSkyOne
      ? "bg-indigo-500"
      : "bg-amber-500";

    const iconWrapCls = isUrgent
      ? "bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400"
      : isSkyOne
      ? "bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400"
      : "bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400";

    const primaryBtnCls = isUrgent
      ? "bg-rose-600 hover:bg-rose-700 text-white"
      : isSkyOne && item.primaryAction.kind !== "QUICK_PAY_INSTALLMENT"
      ? "bg-indigo-600 hover:bg-indigo-700 text-white"
      : "bg-blue-600 hover:bg-blue-700 text-white";

    return (
      <motion.div
        key={item.id}
        layout
        data-testid={`floating-toast-${item.id}`}
        drag={isMobileShell ? "x" : false}
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.35}
        onDragEnd={(_, info) => {
          if (Math.abs(info.offset.x) > 75 || Math.abs(info.velocity.x) > 350) {
            haptic.light();
            snoozeFloatingToast(item.id);
          }
        }}
        initial={
          prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 16, scale: 0.96 }
        }
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={
          prefersReducedMotion ? { opacity: 0 } : { opacity: 0, x: 24, scale: 0.96 }
        }
        transition={{ type: "spring", stiffness: 400, damping: 30 }}
        className="relative overflow-hidden rounded-xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-[var(--border-subtle)] shadow-xl pl-3.5 pr-3 py-2.5 sm:py-3"
      >
        {/* Viền trái ngữ nghĩa mảnh 3px */}
        <span aria-hidden="true" className={`absolute inset-y-0 left-0 w-[3px] ${accentBarCls}`} />

        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-2.5 min-w-0 flex-1">
            <span
              className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${iconWrapCls}`}
            >
              {isUrgent ? (
                <AlertTriangle className="w-3.5 h-3.5" />
              ) : (
                <CalendarClock className="w-3.5 h-3.5" />
              )}
            </span>

            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-2">
                <p className="text-xs font-extrabold text-[var(--heading)] truncate">
                  {item.title}
                </p>
                {item.amount !== undefined && item.amount > 0 && (
                  <span
                    className={`text-xs font-extrabold tabular-nums whitespace-nowrap shrink-0 ${
                      isUrgent
                        ? "text-rose-600 dark:text-rose-400"
                        : "text-[var(--heading)]"
                    }`}
                  >
                    {formatVNDMasked(item.amount, isPrivacyMode)}
                  </span>
                )}
              </div>

              <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300 truncate mt-0.5 tabular-nums">
                <span
                  className={
                    isUrgent
                      ? "font-bold text-rose-600 dark:text-rose-400"
                      : "font-semibold text-amber-700 dark:text-amber-300"
                  }
                >
                  {item.timingLabel}
                </span>
                {item.attributedTo ? ` · ${item.attributedTo}` : ""}
              </p>
            </div>
          </div>

          <button
            type="button"
            data-testid={`floating-toast-close-${item.id}`}
            onClick={() => {
              haptic.light();
              snoozeFloatingToast(item.id);
            }}
            aria-label="Tạm ẩn thông báo trong phiên này"
            title="Ẩn hết phiên (bật lại khi đăng nhập lại hoặc sang ngày mới)"
            className="w-9 h-9 sm:w-7 sm:h-7 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer shrink-0 -mr-1 -mt-0.5"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Hàng tương tác nhanh 1 chạm */}
        <div className="flex items-center justify-end gap-1.5 mt-2 pl-9">
          {item.secondaryAction && (
            <button
              type="button"
              onClick={() => handleAction(item.secondaryAction!, item.id)}
              className="min-h-[36px] sm:min-h-0 sm:h-7 px-2.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer transition-colors"
            >
              <span>{item.secondaryAction.label}</span>
            </button>
          )}

          <button
            type="button"
            data-testid={`floating-toast-action-${item.id}`}
            onClick={() => handleAction(item.primaryAction, item.id)}
            className={`min-h-[36px] sm:min-h-0 sm:h-7 px-2.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer active:scale-95 transition-all ${primaryBtnCls}`}
          >
            {item.primaryAction.kind === "QUICK_APPLY_RECURRING" ||
            item.primaryAction.kind === "QUICK_PAY_INSTALLMENT" ? (
              <Zap className="w-3 h-3" />
            ) : item.primaryAction.kind === "OPEN_CREDIT_REPAYMENT" ? (
              <CreditCard className="w-3 h-3" />
            ) : (
              <ArrowRight className="w-3 h-3" />
            )}
            <span>{item.primaryAction.label}</span>
          </button>
        </div>
      </motion.div>
    );
  };

  return (
    <>
      {hasContent && (
        <aside
          aria-label="Thông báo nhắc hạn nổi"
          data-testid="floating-toast-host"
          className={`fixed z-[75] pointer-events-none ${
            isMobileShell
              ? `inset-x-3 ${mobileBottomClass}`
              : "bottom-6 right-6 w-[380px] max-w-[calc(100vw-3rem)]"
          }`}
        >
          <div className="flex flex-col gap-2 pointer-events-auto">
            <AnimatePresence initial={false}>
              {/* 1. Thanh Hoàn tác (Undo) ngay sau khi Ghi sổ nhanh */}
              {quickRecordUndo && (
                <motion.div
                  key={quickRecordUndo.id}
                  layout
                  role="status"
                  data-testid="quick-record-undo-toast"
                  initial={
                    prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.96 }
                  }
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={
                    prefersReducedMotion ? { opacity: 0 } : { opacity: 0, x: 20, scale: 0.96 }
                  }
                  transition={{ type: "spring", stiffness: 420, damping: 32 }}
                  className="rounded-xl bg-emerald-600 text-white px-3.5 py-2.5 shadow-xl flex items-center justify-between gap-2.5"
                >
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    <Check className="w-4 h-4 shrink-0 text-emerald-100" />
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold truncate">
                        Đã ghi sổ: {quickRecordUndo.label}
                      </p>
                      <p className="text-[11px] text-emerald-100 font-medium tabular-nums truncate">
                        {formatVNDMasked(quickRecordUndo.amount, isPrivacyMode)} · Kỳ{" "}
                        {quickRecordUndo.monthKey}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      data-testid="quick-record-undo-btn"
                      onClick={() => {
                        const ok = undoLastQuickRecord();
                        if (ok) haptic.light();
                      }}
                      className="min-h-[36px] sm:min-h-0 sm:h-7 px-2.5 rounded-lg bg-white text-emerald-800 hover:bg-emerald-50 text-[11px] font-extrabold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Hoàn tác</span>
                    </button>
                    <button
                      type="button"
                      onClick={dismissQuickRecordUndo}
                      aria-label="Đóng thông báo hoàn tác"
                      className="w-9 h-9 sm:w-7 sm:h-7 rounded-lg text-emerald-100 hover:text-white hover:bg-white/15 flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </motion.div>
              )}

              {/* 2. Thông báo tự động ghi sổ / đồng bộ SKYONE (chỉ khi không đè Undo và gọn trên desktop) */}
              {!quickRecordUndo && autoPostNotice && !isMobileShell && (
                <motion.div
                  key="auto-post-floating-notice"
                  layout
                  role="status"
                  data-testid="auto-post-notice-banner"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: 20 }}
                  className="rounded-xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-blue-200 dark:border-blue-800 px-3.5 py-2.5 shadow-lg flex items-center justify-between gap-2 text-xs font-semibold text-blue-900 dark:text-blue-100"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <Check className="w-4 h-4 shrink-0 text-blue-600 dark:text-blue-400" />
                    <span className="truncate">
                      {autoPostNotice.postedCount > 0
                        ? `Tự động ghi sổ ${autoPostNotice.postedCount} khoản (${autoPostNotice.postedNames.join(", ")})`
                        : `Đã bỏ qua ${autoPostNotice.skippedCount} khoản định kỳ trùng khớp`}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={dismissAutoPostNotice}
                    aria-label="Đóng thông báo tự động ghi sổ"
                    className="p-1 rounded-lg hover:bg-blue-50 dark:hover:bg-blue-900/40 cursor-pointer shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </motion.div>
              )}

              {!quickRecordUndo && skyoneAutoSyncedNotice && !isMobileShell && (
                <motion.div
                  key="skyone-autosync-floating-notice"
                  layout
                  role="status"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: 20 }}
                  className="rounded-xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-indigo-200 dark:border-indigo-800 px-3.5 py-2.5 shadow-lg flex items-center justify-between gap-2 text-xs font-semibold text-indigo-900 dark:text-indigo-100"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <BadgeCheck className="w-4 h-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
                    <span className="truncate">{skyoneAutoSyncedNotice}</span>
                  </span>
                  <button
                    type="button"
                    onClick={dismissSkyoneAutoSyncedNotice}
                    aria-label="Đóng thông báo đồng bộ BIDV"
                    className="p-1 rounded-lg hover:bg-indigo-50 dark:hover:bg-indigo-900/40 cursor-pointer shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </motion.div>
              )}

              {/* 3. Hàng đợi Thẻ Nhắc Hạn Nổi (Desktop max 2 / Mobile max 1) */}
              {queue.visible.map((item) => renderToastCard(item))}
            </AnimatePresence>

            {/* Liên kết gom phần tràn vào Chuông Trung tâm */}
            {queue.overflowCount > 0 && (
              <button
                type="button"
                data-testid="floating-toast-overflow-btn"
                onClick={() => {
                  haptic.light();
                  onOpenNotifications();
                }}
                className="self-end inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border border-[var(--border-subtle)] shadow-sm text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:text-[var(--heading)] cursor-pointer transition-colors tabular-nums"
              >
                <Bell className="w-3 h-3 text-amber-500" />
                <span>+{queue.overflowCount} nhắc hạn khác · Mở Chuông</span>
              </button>
            )}
          </div>
        </aside>
      )}

      <CreditCardRepaymentSheet
        cardInfo={repayingCreditCardInfo}
        isOpen={repayingCreditCardInfo !== null}
        onClose={closeCreditCardRepayment}
        onSuccess={() => haptic.success()}
      />
    </>
  );
}

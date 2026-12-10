"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  AlertTriangle,
  Bell,
  BellOff,
  BellRing,
  Check,
  CreditCard,
  Repeat,
  RotateCcw,
  X,
} from "lucide-react";
import { useFinance } from "@/context/FinanceContext";
import { formatVNDMasked, getCurrentMonthKey } from "@/lib/formatters";
import { UnifiedInboxAction, UnifiedInboxItem } from "@/lib/unifiedAlertsEngine";
import { useHaptic } from "@/src/hooks/useHaptic";

function maskVndAmountsIfPrivate(text: string, isPrivacyMode: boolean): string {
  if (!isPrivacyMode) return text;
  return text.replace(/(\d{1,3}(?:[.,]\d{3})+|\d{5,})\s*(?:₫|đ|VNĐ|VND)/gi, "•••.••• đ");
}

const APP_ACCENT_TEXT: Record<string, string> = {
  SKYONE: "text-indigo-600 dark:text-indigo-400",
  GOLD: "text-amber-700 dark:text-amber-300",
  INTERIOR: "text-teal-700 dark:text-teal-300",
  FINANCE: "text-blue-600 dark:text-blue-400",
};

export function UnifiedNotificationCenter() {
  const {
    selectedMonth,
    markNotificationRead,
    recurringRules,
    applyAllPendingRecurringRules,
    quickApplyRecurringNotification,
    quickPayInstallmentNotification,
    quickRecordUndo,
    undoLastQuickRecord,
    openCreditCardRepayment,
    browserNotifStatus,
    browserNotifEnabled,
    enableBrowserNotifications,
    disableBrowserNotifications,
    unifiedInbox,
    navigateToEcosystemAlert,
    floatingToastItems,
    snoozedToastIds,
    restoreSnoozedToasts,
    isPrivacyMode,
  } = useFinance();

  const [isOpen, setIsOpen] = useState(false);
  const [notifFeedback, setNotifFeedback] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const haptic = useHaptic();
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    if (typeof window === "undefined") return;
    const handleOpenEvent = () => setIsOpen(true);
    window.addEventListener("homemoni:open-notifications", handleOpenEvent);
    return () => window.removeEventListener("homemoni:open-notifications", handleOpenEvent);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("keydown", handleEsc);
    };
  }, [isOpen]);

  const activeMonthKey = selectedMonth === "ALL" ? getCurrentMonthKey() : selectedMonth;
  const pendingRecurringCount = recurringRules.filter(
    (r) => r.isActive && r.lastAppliedMonth !== activeMonthKey
  ).length;

  const activeSnoozedCount = useMemo(() => {
    if (snoozedToastIds.length === 0) return 0;
    const set = new Set(snoozedToastIds);
    return floatingToastItems.filter((item) => set.has(item.id)).length;
  }, [floatingToastItems, snoozedToastIds]);

  const badgeCount = unifiedInbox.actionableCount;

  const showTimedFeedback = (msg: string) => {
    setNotifFeedback(msg);
    window.setTimeout(() => setNotifFeedback(null), 4500);
  };

  const handleApplySingleNotification = (ruleId: string, monthKey?: string) => {
    const tx = quickApplyRecurringNotification(ruleId, monthKey || activeMonthKey);
    if (tx) {
      haptic.success();
      showTimedFeedback(
        `Đã ghi sổ nhanh "${tx.note || "khoản định kỳ"}" cho kỳ ${monthKey || activeMonthKey}.`
      );
    }
  };

  const handlePayInstallmentNotification = (period: number) => {
    const ok = quickPayInstallmentNotification(period);
    if (ok) {
      haptic.success();
      showTimedFeedback(`Đã ghi sổ nhanh kỳ trả góp #${period}.`);
    }
  };

  const handleTogglePushNotifications = async () => {
    if (browserNotifEnabled) {
      disableBrowserNotifications();
      showTimedFeedback("Đã tắt thông báo đẩy trình duyệt.");
      return;
    }
    const granted = await enableBrowserNotifications();
    if (granted) {
      haptic.success();
      showTimedFeedback("Đã bật thông báo đẩy cho khoản định kỳ & cảnh báo ngân sách.");
    } else if (browserNotifStatus === "unsupported") {
      showTimedFeedback("Trình duyệt hiện tại không hỗ trợ thông báo đẩy.");
    } else {
      showTimedFeedback("Quyền thông báo đang bị chặn trong cài đặt trình duyệt.");
    }
  };

  const handleItemAction = (action: UnifiedInboxAction) => {
    if (action.kind === "APPLY_RECURRING") {
      handleApplySingleNotification(action.ruleId, action.monthKey);
      return;
    }
    if (action.kind === "PAY_INSTALLMENT") {
      handlePayInstallmentNotification(action.period);
      return;
    }
    if (action.kind === "OPEN_CREDIT_REPAYMENT") {
      haptic.light();
      setIsOpen(false);
      openCreditCardRepayment(action.accountId);
      return;
    }
    if (action.kind === "NAVIGATE_ECOSYSTEM") {
      haptic.light();
      setIsOpen(false);
      navigateToEcosystemAlert(action.alert);
    }
  };

  const renderActionButton = (item: UnifiedInboxItem) => {
    if (!item.action) return null;
    const action = item.action;

    if (action.kind === "APPLY_RECURRING" || action.kind === "PAY_INSTALLMENT") {
      const testId =
        action.kind === "APPLY_RECURRING"
          ? `notif-apply-btn-${action.ruleId}`
          : `notif-installment-btn-${action.period}`;
      return (
        <button
          type="button"
          data-testid={testId}
          onClick={() => handleItemAction(action)}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Repeat className="w-3 h-3" />
          <span>{action.label}</span>
        </button>
      );
    }

    if (action.kind === "OPEN_CREDIT_REPAYMENT") {
      return (
        <button
          type="button"
          data-testid={`notif-credit-repay-btn-${action.accountId}`}
          onClick={() => handleItemAction(action)}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer"
        >
          <CreditCard className="w-3 h-3" />
          <span>{action.label}</span>
        </button>
      );
    }

    return (
      <button
        type="button"
        onClick={() => handleItemAction(action)}
        className="px-2.5 py-1 rounded-md bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-[10px] font-bold whitespace-nowrap shrink-0 cursor-pointer hover:opacity-90"
      >
        {action.label}
      </button>
    );
  };

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        data-testid="unified-notification-bell-btn"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label="Trung tâm thông báo cả 4 phân hệ"
        aria-expanded={isOpen}
        title="Trung tâm Thông báo (Thu Chi · SKYONE · Kho Vàng · Nội Thất)"
        className={`relative inline-flex items-center justify-center w-9 h-9 rounded-lg border transition-colors cursor-pointer ${
          isOpen
            ? "bg-blue-50 dark:bg-blue-950/60 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300"
            : "bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border-[var(--border-subtle)] text-slate-600 dark:text-slate-300"
        }`}
      >
        <Bell className="w-4 h-4" />
        {badgeCount > 0 && (
          <span
            data-testid="unified-notification-badge"
            className="absolute -top-1 -right-1 min-w-[16px] h-4 px-0.5 bg-rose-500 text-white rounded-full text-[10px] font-bold flex items-center justify-center border-2 border-white dark:border-slate-900 tabular-nums"
          >
            {badgeCount > 9 ? "9+" : badgeCount}
          </span>
        )}
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Trung tâm thông báo gia đình"
            data-testid="unified-notification-popover"
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.97 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="absolute right-0 mt-2 w-80 sm:w-[400px] max-h-[min(68vh,520px)] flex flex-col overflow-hidden bg-[var(--surface)] rounded-xl shadow-2xl border border-[var(--border-subtle)] z-50"
            onClick={(e) => e.stopPropagation()}
          >
          {/* Header cố định */}
          <div className="px-4 pt-3 pb-2.5 border-b border-[var(--border-hairline)] flex items-center justify-between gap-2 shrink-0">
            <div className="min-w-0">
              <span className="text-sm font-extrabold text-[var(--heading)] flex items-center gap-2 tabular-nums">
                <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
                <span>Trung tâm Thông báo ({badgeCount})</span>
              </span>
              <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums truncate">
                Thu Chi · SKYONE · Kho Vàng · Nội Thất
                {unifiedInbox.infoCount > 0 ? ` · ${unifiedInbox.infoCount} thông tin` : ""}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Đóng trung tâm thông báo"
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Nội dung cuộn gọn trong khung */}
          <div className="flex-1 overflow-y-auto px-3 py-2.5 space-y-2">
            {/* Hiện lại các thẻ nhắc nổi đã tạm ẩn trong phiên */}
            {activeSnoozedCount > 0 && (
              <div className="p-2 rounded-lg bg-amber-50/80 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-amber-900 dark:text-amber-200 tabular-nums">
                  Đang tạm ẩn {activeSnoozedCount} thẻ nhắc nổi trong phiên
                </span>
                <button
                  type="button"
                  data-testid="restore-snoozed-toasts-btn"
                  onClick={() => {
                    haptic.light();
                    restoreSnoozedToasts();
                    showTimedFeedback("Đã bật hiển thị lại các thẻ nhắc hạn nổi.");
                  }}
                  className="px-2 py-1 rounded-md bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700 text-[10px] font-extrabold text-amber-800 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-900/50 whitespace-nowrap cursor-pointer shrink-0"
                >
                  Hiện lại
                </button>
              </div>
            )}

            {/* Thông báo đẩy trình duyệt */}
            <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-[var(--border-hairline)] flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                {browserNotifEnabled ? (
                  <BellRing className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                ) : (
                  <BellOff className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                )}
                <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 truncate">
                  {browserNotifStatus === "unsupported"
                    ? "Không hỗ trợ đẩy trình duyệt"
                    : browserNotifStatus === "denied"
                    ? "Thông báo trình duyệt bị chặn"
                    : browserNotifEnabled
                    ? "Đang bật nhắc đẩy trình duyệt"
                    : "Nhắc đẩy trình duyệt (3 ngày)"}
                </span>
              </div>
              <button
                type="button"
                disabled={browserNotifStatus === "unsupported"}
                onClick={() => void handleTogglePushNotifications()}
                className={`px-2 py-1 rounded-md text-[10px] font-bold whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 transition-colors ${
                  browserNotifEnabled
                    ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                    : "bg-white dark:bg-slate-900 hover:bg-blue-50 dark:hover:bg-slate-700 border border-[var(--border-subtle)] text-slate-700 dark:text-slate-200"
                }`}
              >
                {browserNotifEnabled ? "Đang bật" : "Bật đẩy"}
              </button>
            </div>

            {(notifFeedback || quickRecordUndo) && (
              <div
                role="status"
                className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-[11px] font-semibold flex items-center justify-between gap-2"
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <Check className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">
                    {notifFeedback ||
                      `Đã ghi sổ nhanh: ${quickRecordUndo?.label} (${formatVNDMasked(
                        quickRecordUndo?.amount || 0,
                        isPrivacyMode
                      )})`}
                  </span>
                </div>
                {quickRecordUndo && (
                  <button
                    type="button"
                    onClick={() => {
                      const ok = undoLastQuickRecord();
                      if (ok) {
                        haptic.light();
                        setNotifFeedback("Đã hoàn tác giao dịch vừa ghi sổ.");
                        window.setTimeout(() => setNotifFeedback(null), 3000);
                      }
                    }}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-200 text-[10px] font-extrabold whitespace-nowrap shrink-0 cursor-pointer hover:bg-emerald-100 dark:hover:bg-emerald-900/50"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Hoàn tác</span>
                  </button>
                )}
              </div>
            )}

            {pendingRecurringCount > 0 && (
              <div className="p-2.5 rounded-lg bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800 flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-[#1E3A8A] dark:text-blue-200 tabular-nums">
                  {pendingRecurringCount} khoản định kỳ chưa ghi sổ ({activeMonthKey})
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const count = applyAllPendingRecurringRules(activeMonthKey);
                    if (count > 0) {
                      haptic.success();
                      showTimedFeedback(
                        `Đã ghi sổ ${count} khoản định kỳ cho kỳ ${activeMonthKey}.`
                      );
                    }
                  }}
                  className="px-2.5 py-1 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold whitespace-nowrap cursor-pointer shrink-0"
                >
                  Ghi hết
                </button>
              </div>
            )}

            {/* Hộp thư hợp nhất đã khử trùng lặp (1 dòng / 1 sự kiện) */}
            <div className="divide-y divide-[var(--border-hairline)]">
              {unifiedInbox.items.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-400 font-medium">
                  Không còn thông báo nào cần xử lý
                </p>
              ) : (
                unifiedInbox.items.map((item) => (
                  <div
                    key={item.id}
                    data-testid={`unified-inbox-item-${item.id}`}
                    className={`py-2.5 px-1.5 hover:bg-slate-50 dark:hover:bg-slate-800/60 rounded-lg transition-colors flex items-start gap-2.5 ${
                      !item.countsTowardBadge ? "opacity-85" : ""
                    }`}
                  >
                    <span
                      className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${
                        item.severity === "critical"
                          ? "bg-rose-500"
                          : item.severity === "warning"
                          ? "bg-amber-500"
                          : "bg-blue-500"
                      }`}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 text-[10px] font-bold text-slate-500 dark:text-slate-400">
                        <span className={APP_ACCENT_TEXT[item.app] || "text-slate-600"}>
                          {item.app}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {item.countsTowardBadge
                            ? item.severity === "critical"
                              ? "Khẩn cấp"
                              : "Cần chú ý"
                            : "Thông tin"}
                        </span>
                        {item.dateLabel && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">{item.dateLabel}</span>
                          </>
                        )}
                      </div>

                      <p className="text-xs font-bold text-[var(--heading)] mt-0.5 leading-snug">
                        {maskVndAmountsIfPrivate(item.title, isPrivacyMode)}
                      </p>
                      <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300 mt-0.5 leading-snug tabular-nums">
                        {maskVndAmountsIfPrivate(item.description, isPrivacyMode)}
                      </p>

                      {item.action && <div className="mt-2">{renderActionButton(item)}</div>}
                    </div>

                    <button
                      type="button"
                      data-testid={`notif-dismiss-btn-${item.id}`}
                      onClick={() => {
                        haptic.light();
                        markNotificationRead(item.dismissId, item.secondaryDismissId);
                      }}
                      title="Đánh dấu đã đọc"
                      aria-label="Đánh dấu đã đọc"
                      className="p-1 text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 rounded cursor-pointer shrink-0"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

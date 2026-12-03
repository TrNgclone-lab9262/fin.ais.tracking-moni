"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Bell,
  BellOff,
  BellRing,
  Check,
  Repeat,
  RotateCcw,
  X,
} from "lucide-react";
import { useFinance } from "@/context/FinanceContext";
import { formatVNDMasked, getCurrentMonthKey } from "@/lib/formatters";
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

const APP_ACCENT_DOT: Record<string, string> = {
  SKYONE: "bg-indigo-500",
  GOLD: "bg-amber-500",
  INTERIOR: "bg-teal-500",
  FINANCE: "bg-blue-500",
};

export function UnifiedNotificationCenter() {
  const {
    selectedMonth,
    notifications,
    markNotificationRead,
    recurringRules,
    applyAllPendingRecurringRules,
    quickApplyRecurringNotification,
    quickPayInstallmentNotification,
    quickRecordUndo,
    undoLastQuickRecord,
    browserNotifStatus,
    browserNotifEnabled,
    enableBrowserNotifications,
    disableBrowserNotifications,
    unifiedEcosystemAlerts,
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

  const totalNotifCount = notifications.length + unifiedEcosystemAlerts.length;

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
        {totalNotifCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-0.5 bg-rose-500 text-white rounded-full text-[10px] font-bold flex items-center justify-center border-2 border-white dark:border-slate-900 tabular-nums">
            {totalNotifCount > 9 ? "9+" : totalNotifCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div
          role="dialog"
          aria-label="Trung tâm thông báo gia đình"
          data-testid="unified-notification-popover"
          className="absolute right-0 mt-2 w-80 sm:w-[400px] bg-[var(--surface)] rounded-xl shadow-2xl border border-[var(--border-subtle)] py-3 z-50 animate-in fade-in slide-in-from-top-2"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="px-4 pb-2.5 border-b border-[var(--border-hairline)] flex items-center justify-between gap-2">
            <div>
              <span className="text-sm font-extrabold text-[var(--heading)] flex items-center gap-2 tabular-nums">
                <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
                <span>Trung tâm Thông báo ({totalNotifCount})</span>
              </span>
              <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
                Hợp nhất Thu Chi · SKYONE · Kho Vàng · Nội Thất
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

          {/* Hiện lại các thẻ nhắc nổi đã tạm ẩn trong phiên */}
          {activeSnoozedCount > 0 && (
            <div className="mx-3 mt-2.5 p-2 rounded-lg bg-amber-50/80 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 flex items-center justify-between gap-2">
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
          <div className="mx-3 mt-2.5 p-2 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-[var(--border-hairline)] flex items-center justify-between gap-2">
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
              className="mx-3 mt-2 p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-[11px] font-semibold flex items-center justify-between gap-2"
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
            <div className="mx-3 mt-2 p-2.5 rounded-lg bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800 flex items-center justify-between gap-2">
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

          {/* Cảnh báo Hệ sinh thái 4 Phân hệ */}
          {unifiedEcosystemAlerts.length > 0 && (
            <div className="mx-3 mt-2 rounded-lg border border-[var(--border-subtle)] bg-slate-50/70 dark:bg-slate-800/40 p-2 space-y-1.5">
              <div className="flex items-center justify-between px-1">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 tabular-nums">
                  Cảnh báo Hệ sinh thái ({unifiedEcosystemAlerts.length})
                </span>
              </div>
              <div className="max-h-44 overflow-y-auto space-y-1.5">
                {unifiedEcosystemAlerts.slice(0, 8).map((alert) => (
                  <div
                    key={alert.id}
                    className="rounded-md bg-[var(--surface)] border border-[var(--border-hairline)] p-2 flex items-start justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                            APP_ACCENT_DOT[alert.app] || "bg-slate-400"
                          }`}
                        />
                        <span
                          className={`text-[10px] font-extrabold uppercase tracking-wide shrink-0 ${
                            APP_ACCENT_TEXT[alert.app] || "text-slate-600"
                          }`}
                        >
                          {alert.app}
                        </span>
                        <span className="text-slate-300 dark:text-slate-600">·</span>
                        <p className="text-[11px] font-bold text-[var(--heading)] truncate">
                          {maskVndAmountsIfPrivate(alert.title, isPrivacyMode)}
                        </p>
                      </div>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2 tabular-nums">
                        {maskVndAmountsIfPrivate(alert.description, isPrivacyMode)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setIsOpen(false);
                        navigateToEcosystemAlert(alert);
                      }}
                      className="px-2 py-1 rounded-md bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-[10px] font-bold whitespace-nowrap shrink-0 cursor-pointer hover:opacity-90"
                    >
                      {alert.actionLabel}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Danh sách thông báo Thu Chi & Kỳ trả góp */}
          <div className="max-h-64 overflow-y-auto divide-y divide-[var(--border-hairline)] p-2">
            {notifications.length === 0 ? (
              <p className="py-5 text-center text-xs text-slate-400 font-medium">
                Không còn thông báo nào chưa đọc
              </p>
            ) : (
              notifications.map((notif) => (
                <div
                  key={notif.id}
                  className="p-3 hover:bg-slate-50 dark:hover:bg-slate-800/70 rounded-lg transition-colors flex items-start gap-2.5"
                >
                  <span
                    className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${
                      notif.type === "danger"
                        ? "bg-rose-500"
                        : notif.type === "warning"
                        ? "bg-amber-500"
                        : "bg-blue-500"
                    }`}
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold text-[var(--heading)]">
                      {maskVndAmountsIfPrivate(notif.title, isPrivacyMode)}
                    </p>
                    <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300 mt-0.5 tabular-nums">
                      {maskVndAmountsIfPrivate(notif.message, isPrivacyMode)}
                    </p>
                    <div className="flex items-center justify-between gap-2 mt-1.5">
                      <span className="text-[10px] text-slate-400 tabular-nums">{notif.date}</span>
                      {notif.actionType === "APPLY_RECURRING" && notif.recurringRuleId && (
                        <button
                          type="button"
                          data-testid={`notif-apply-btn-${notif.recurringRuleId}`}
                          onClick={() =>
                            handleApplySingleNotification(notif.recurringRuleId!, notif.monthKey)
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <Repeat className="w-3 h-3" />
                          <span>Ghi sổ nhanh</span>
                        </button>
                      )}
                      {notif.actionType === "PAY_INSTALLMENT" &&
                        notif.installmentPeriod !== undefined && (
                          <button
                            type="button"
                            data-testid={`notif-installment-btn-${notif.installmentPeriod}`}
                            onClick={() =>
                              handlePayInstallmentNotification(notif.installmentPeriod!)
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <Repeat className="w-3 h-3" />
                            <span>Ghi sổ nhanh</span>
                          </button>
                        )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => markNotificationRead(notif.id)}
                    title="Đánh dấu đã đọc"
                    className="p-1 text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 rounded cursor-pointer shrink-0"
                  >
                    <Check className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

"use client";

import React, { useMemo, useState } from "react";
import { X, Bell, Check, Repeat, AlertTriangle, BellRing, BellOff, RotateCcw } from "lucide-react";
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

interface MobileNotificationSheetProps {
  isOpen: boolean;
  onClose: () => void;
}

export function MobileNotificationSheet({
  isOpen,
  onClose,
}: MobileNotificationSheetProps) {
  const {
    notifications,
    markNotificationRead,
    recurringRules,
    selectedMonth,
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

  const [appliedMsg, setAppliedMsg] = useState<string | null>(null);
  const haptic = useHaptic();

  const activeSnoozedCount = useMemo(() => {
    if (snoozedToastIds.length === 0) return 0;
    const set = new Set(snoozedToastIds);
    return floatingToastItems.filter((item) => set.has(item.id)).length;
  }, [floatingToastItems, snoozedToastIds]);

  if (!isOpen) return null;

  const activeMonth = selectedMonth === "ALL" ? getCurrentMonthKey() : selectedMonth;
  const pendingCount = recurringRules.filter(
    (r) => r.isActive && r.lastAppliedMonth !== activeMonth
  ).length;
  const totalCount = notifications.length + unifiedEcosystemAlerts.length;

  const showFeedback = (msg: string) => {
    setAppliedMsg(msg);
    window.setTimeout(() => setAppliedMsg(null), 4500);
  };

  const handleApplySingleRecurring = (ruleId: string, monthKey?: string) => {
    const targetMonth = monthKey || activeMonth;
    const tx = quickApplyRecurringNotification(ruleId, targetMonth);
    if (tx) {
      haptic.success();
      showFeedback(`Đã ghi sổ nhanh "${tx.note || "khoản định kỳ"}" cho kỳ ${targetMonth}.`);
    }
  };

  const handlePaySingleInstallment = (period: number) => {
    const ok = quickPayInstallmentNotification(period);
    if (ok) {
      haptic.success();
      showFeedback(`Đã ghi sổ nhanh kỳ trả góp #${period}.`);
    }
  };

  const handleApplyAllRecurring = () => {
    const count = applyAllPendingRecurringRules(activeMonth);
    if (count > 0) {
      haptic.success();
      showFeedback(`Đã ghi sổ ${count} giao dịch định kỳ cho kỳ ${activeMonth}.`);
    }
  };

  const handleToggleBrowserPush = async () => {
    if (browserNotifEnabled) {
      disableBrowserNotifications();
      showFeedback("Đã tắt thông báo đẩy trình duyệt.");
      return;
    }
    const granted = await enableBrowserNotifications();
    if (granted) {
      haptic.success();
      showFeedback("Đã bật thông báo đẩy nhắc chi định kỳ & ngân sách.");
    } else if (browserNotifStatus === "unsupported") {
      showFeedback("Trình duyệt này không hỗ trợ thông báo đẩy.");
    } else {
      showFeedback("Quyền thông báo đang bị chặn trong cài đặt trình duyệt.");
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end justify-center pt-safe md:hidden animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Trung tâm thông báo gia đình"
        className="w-full bg-white dark:bg-slate-900 rounded-t-3xl shadow-2xl border-t border-slate-200 dark:border-slate-800 max-h-[84vh] pb-safe flex flex-col animate-in slide-in-from-bottom duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mt-3 mb-1" />

        <div className="px-5 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <h3 className="text-sm font-extrabold text-[#172B4D] dark:text-slate-100 tabular-nums">
                Trung tâm Thông báo ({totalCount})
              </h3>
            </div>
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-0.5">
              Thu Chi · SKYONE · Kho Vàng · Nội Thất
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng thông báo"
            className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto space-y-3">
          {/* Hiện lại thẻ nhắc nổi đã tạm ẩn trong phiên */}
          {activeSnoozedCount > 0 && (
            <div className="p-3 rounded-2xl bg-amber-50/80 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-amber-900 dark:text-amber-200 tabular-nums">
                Đang tạm ẩn {activeSnoozedCount} thẻ nhắc nổi
              </span>
              <button
                type="button"
                onClick={() => {
                  haptic.light();
                  restoreSnoozedToasts();
                  showFeedback("Đã bật lại các thẻ nhắc nổi trên màn hình.");
                }}
                className="min-h-[34px] px-3 py-1 rounded-xl bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-200 text-xs font-extrabold whitespace-nowrap cursor-pointer shrink-0"
              >
                Hiện lại
              </button>
            </div>
          )}

          {/* Toggle thông báo đẩy trình duyệt */}
          <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              {browserNotifEnabled ? (
                <BellRing className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              ) : (
                <BellOff className="w-4 h-4 text-slate-400 shrink-0" />
              )}
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                  Thông báo đẩy trình duyệt
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {browserNotifStatus === "unsupported"
                    ? "Trình duyệt chưa hỗ trợ Notification API"
                    : browserNotifStatus === "denied"
                    ? "Quyền thông báo đang bị chặn"
                    : browserNotifEnabled
                    ? "Đang bật · Nhắc định kỳ trước 3 ngày & ngân sách"
                    : "Nhắc chi định kỳ & ngân sách vượt ngưỡng"}
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={browserNotifStatus === "unsupported"}
              onClick={() => void handleToggleBrowserPush()}
              className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 ${
                browserNotifEnabled
                  ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                  : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
              }`}
            >
              {browserNotifEnabled ? "Đang bật" : "Bật đẩy"}
            </button>
          </div>

          {(appliedMsg || quickRecordUndo) && (
            <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Check className="w-4 h-4 shrink-0" />
                <span className="truncate">
                  {appliedMsg ||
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
                      showFeedback("Đã hoàn tác giao dịch vừa ghi sổ.");
                    }
                  }}
                  className="min-h-[34px] px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-600 text-emerald-800 dark:text-emerald-200 text-[11px] font-extrabold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Hoàn tác</span>
                </button>
              )}
            </div>
          )}

          {pendingCount > 0 && (
            <div className="p-3.5 rounded-2xl bg-blue-50 dark:bg-blue-500/15 border border-blue-200 dark:border-blue-500/30 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs font-extrabold text-[#1E3A8A] dark:text-blue-300 tabular-nums">
                  {pendingCount} giao dịch định kỳ chờ ghi sổ
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
                  Áp dụng nhanh cho kỳ {activeMonth}
                </p>
              </div>
              <button
                type="button"
                onClick={handleApplyAllRecurring}
                className="min-h-[40px] px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Repeat className="w-3.5 h-3.5" />
                <span>Ghi sổ hết</span>
              </button>
            </div>
          )}

          {/* Cảnh báo Hợp nhất 4 Sub-App */}
          {unifiedEcosystemAlerts.length > 0 && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300 tabular-nums">
                  Cảnh báo Hệ sinh thái ({unifiedEcosystemAlerts.length})
                </span>
              </div>
              <div className="space-y-2">
                {unifiedEcosystemAlerts.slice(0, 8).map((alert) => (
                  <div
                    key={alert.id}
                    className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700 p-2.5 flex items-start justify-between gap-2.5"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                            APP_ACCENT_DOT[alert.app] || "bg-slate-400"
                          }`}
                        />
                        <span
                          className={`text-[10px] font-extrabold uppercase tracking-wide ${
                            APP_ACCENT_TEXT[alert.app] || "text-slate-600"
                          }`}
                        >
                          {alert.app}
                        </span>
                        <span className="text-slate-300 dark:text-slate-600">·</span>
                        <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                          {maskVndAmountsIfPrivate(alert.title, isPrivacyMode)}
                        </p>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug tabular-nums">
                        {maskVndAmountsIfPrivate(alert.description, isPrivacyMode)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        navigateToEcosystemAlert(alert);
                      }}
                      className="min-h-[36px] px-2.5 py-1 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {alert.actionLabel}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {notifications.length === 0 ? (
            <div className="py-8 text-center space-y-2">
              <AlertTriangle className="w-6 h-6 text-slate-300 dark:text-slate-600 mx-auto" />
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                Không còn thông báo nào chưa đọc.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {notifications.map((n) => (
                <div key={n.id} className="py-3 flex items-start gap-3">
                  <span
                    className={`w-2.5 h-2.5 rounded-full mt-1.5 shrink-0 ${
                      n.type === "danger"
                        ? "bg-rose-500"
                        : n.type === "warning"
                        ? "bg-amber-500"
                        : "bg-blue-500"
                    }`}
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                      {maskVndAmountsIfPrivate(n.title, isPrivacyMode)}
                    </p>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed tabular-nums">
                      {maskVndAmountsIfPrivate(n.message, isPrivacyMode)}
                    </p>
                    <div className="flex items-center justify-between gap-2 mt-2">
                      <span className="text-[10px] text-slate-400 dark:text-slate-500 tabular-nums">
                        {n.date}
                      </span>
                      {n.actionType === "APPLY_RECURRING" && n.recurringRuleId && (
                        <button
                          type="button"
                          onClick={() => handleApplySingleRecurring(n.recurringRuleId!, n.monthKey)}
                          className="min-h-[40px] px-3 py-1 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <Repeat className="w-3.5 h-3.5" />
                          <span>Ghi sổ nhanh</span>
                        </button>
                      )}
                      {n.actionType === "PAY_INSTALLMENT" && n.installmentPeriod !== undefined && (
                        <button
                          type="button"
                          onClick={() => handlePaySingleInstallment(n.installmentPeriod!)}
                          className="min-h-[40px] px-3 py-1 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <Repeat className="w-3.5 h-3.5" />
                          <span>Ghi sổ nhanh</span>
                        </button>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      haptic.light();
                      markNotificationRead(n.id);
                    }}
                    aria-label="Đánh dấu đã đọc"
                    className="min-w-[40px] min-h-[40px] rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-emerald-500/20 text-slate-500 dark:text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 flex items-center justify-center transition-all active:scale-95 cursor-pointer shrink-0"
                  >
                    <Check className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

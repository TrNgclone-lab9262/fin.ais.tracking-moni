"use client";

import React, { useState } from "react";
import {
  Bell,
  Plus,
  Calendar,
  X,
  AlertTriangle,
  RotateCcw,
  Camera,
  Check,
  BellRing,
  BellOff,
  Repeat,
} from "lucide-react";
import { useFinance, NavTab } from "@/context/FinanceContext";
import { getCurrentMonthKey, getMonthDisplayLabel } from "@/lib/formatters";
import { useHaptic } from "@/src/hooks/useHaptic";
import { UnifiedTopBar } from "@/components/shell/UnifiedTopBar";

interface TopBarProps {
  onOpenAddModal: () => void;
  onOpenBackupModal: () => void;
  onOpenResetConfirm: () => void;
  onOpenScanner?: () => void;
}

export function TopBar({
  onOpenAddModal,
  onOpenBackupModal,
  onOpenResetConfirm,
  onOpenScanner,
}: TopBarProps) {
  const {
    selectedMonth,
    setSelectedMonth,
    availableMonths,
    notifications,
    markNotificationRead,
    activeTab,
    activePerspective,
    setActivePerspective,
    settings,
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
  } = useFinance();

  const [showNotifications, setShowNotifications] = useState(false);
  const [notifFeedback, setNotifFeedback] = useState<string | null>(null);
  const haptic = useHaptic();

  const activeMonthKey = selectedMonth === "ALL" ? getCurrentMonthKey() : selectedMonth;
  const pendingRecurringCount = recurringRules.filter(
    (r) => r.isActive && r.lastAppliedMonth !== activeMonthKey
  ).length;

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

  const tabTitles: Record<NavTab, string> = {
    overview: "Tổng quan tổ ấm (My Home)",
    transactions: "Sổ giao dịch gia đình",
    accounts: "Tài khoản & Thẻ tín dụng",
    planning: "Kế hoạch & Ngân sách tổ ấm",
    debts_invest: "Nợ & Đầu tư gia đình",
    data_admin: "Quản trị Dữ liệu (Data Studio)",
    guide: "Cẩm nang tài chính tổ ấm",
    settings: "Cài đặt & Tùy biến",
  };

  const totalNotifCount = notifications.length + unifiedEcosystemAlerts.length;

  const centerSlot = (
    <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-lg border border-[var(--border-subtle)] shrink-0">
      <button
        type="button"
        onClick={() => setActivePerspective("ALL")}
        className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
          activePerspective === "ALL"
            ? "bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-300 shadow-xs"
            : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
        }`}
      >
        <span>My Home</span>
      </button>
      <button
        type="button"
        onClick={() => setActivePerspective("HUSBAND")}
        className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
          activePerspective === "HUSBAND"
            ? "bg-blue-600 text-white shadow-xs"
            : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
        }`}
      >
        <span>{settings.husbandName}</span>
      </button>
      <button
        type="button"
        onClick={() => setActivePerspective("WIFE")}
        className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
          activePerspective === "WIFE"
            ? "bg-emerald-600 text-white shadow-xs"
            : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
        }`}
      >
        <span>{settings.wifeName}</span>
      </button>
    </div>
  );

  const domainActions = (
    <>
      {/* Bộ chọn tháng */}
      <div className="h-9 flex items-center bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 px-2.5 rounded-lg text-xs font-semibold border border-[var(--border-subtle)] shrink-0">
        <Calendar className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 mr-1.5 shrink-0" />
        <select
          value={selectedMonth}
          onChange={(e) => setSelectedMonth(e.target.value)}
          aria-label="Chọn tháng"
          className="bg-transparent border-none outline-none cursor-pointer pr-1 font-semibold text-slate-800 dark:text-slate-100 text-xs [&>option]:bg-white [&>option]:text-slate-900 dark:[&>option]:bg-slate-900 dark:[&>option]:text-slate-100"
        >
          <option value="ALL">Toàn thời gian</option>
          {availableMonths.map((m) => (
            <option key={m} value={m}>
              {getMonthDisplayLabel(m)}
            </option>
          ))}
        </select>
      </div>

      {/* Quét hóa đơn AI */}
      {onOpenScanner && (
        <button
          type="button"
          onClick={() => {
            haptic.light();
            onOpenScanner();
          }}
          title="Quét hóa đơn thông minh bằng Gemini Vision AI"
          className="h-9 inline-flex items-center gap-1.5 px-3 text-xs font-bold text-indigo-700 dark:text-indigo-200 bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 border border-indigo-200 dark:border-indigo-800 rounded-lg transition-colors cursor-pointer active:scale-95 whitespace-nowrap shrink-0"
        >
          <Camera className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
          <span className="hidden 2xl:inline">Quét hóa đơn AI</span>
          <span className="2xl:hidden">Quét AI</span>
        </button>
      )}

      {/* Thêm giao dịch */}
      <button
        type="button"
        onClick={() => {
          haptic.light();
          onOpenAddModal();
        }}
        className="h-9 inline-flex items-center gap-1.5 px-3.5 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 active:bg-blue-800 rounded-lg transition-colors active:scale-95 cursor-pointer whitespace-nowrap shrink-0"
      >
        <Plus className="w-4 h-4" />
        <span className="hidden sm:inline">Thêm giao dịch</span>
        <span className="sm:hidden">Thêm</span>
      </button>

      {/* Mẫu demo */}
      <button
        type="button"
        onClick={onOpenResetConfirm}
        title="Nạp lại bộ dữ liệu mẫu gia đình chuẩn"
        aria-label="Nạp lại bộ dữ liệu mẫu gia đình chuẩn"
        className="hidden xl:inline-flex items-center justify-center w-9 h-9 text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-[var(--border-subtle)] rounded-lg transition-colors cursor-pointer shrink-0"
      >
        <RotateCcw className="w-4 h-4" />
      </button>

      {/* Chuông Thông Báo */}
      <div className="relative">
        <button
          type="button"
          onClick={() => setShowNotifications(!showNotifications)}
          aria-label="Cảnh báo và nhắc nhở"
          className="relative inline-flex items-center justify-center w-9 h-9 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-[var(--border-subtle)] text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
          title="Cảnh báo & Nhắc nhở"
        >
          <Bell className="w-4 h-4" />
          {totalNotifCount > 0 && (
            <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-0.5 bg-rose-500 text-white rounded-full text-[10px] font-bold flex items-center justify-center border-2 border-white dark:border-slate-900 tabular-nums">
              {totalNotifCount > 9 ? "9+" : totalNotifCount}
            </span>
          )}
        </button>

        {showNotifications && (
          <div
            className="absolute right-0 mt-2 w-80 sm:w-96 bg-[var(--surface)] rounded-xl shadow-xl border border-[var(--border-subtle)] py-3 z-50 animate-in fade-in slide-in-from-top-2"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-2 border-b border-[var(--border-hairline)] flex items-center justify-between">
              <span className="text-sm font-bold text-[var(--heading)] flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-500" />
                Cảnh báo gia đình ({notifications.length})
              </span>
              <button
                type="button"
                onClick={() => setShowNotifications(false)}
                aria-label="Đóng bảng thông báo"
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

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
                    {notifFeedback || `Đã ghi sổ nhanh: ${quickRecordUndo?.label}`}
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

            {unifiedEcosystemAlerts.length > 0 && (
              <div className="mx-3 mt-2 rounded-lg border border-[var(--border-subtle)] bg-slate-50/70 dark:bg-slate-800/40 p-2 space-y-1.5">
                <div className="flex items-center justify-between px-1">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Cảnh báo Hệ sinh thái ({unifiedEcosystemAlerts.length})
                  </span>
                </div>
                <div className="max-h-40 overflow-y-auto space-y-1.5">
                  {unifiedEcosystemAlerts.slice(0, 6).map((alert) => {
                    const appBadgeCls =
                      alert.app === "SKYONE"
                        ? "bg-indigo-100 text-indigo-700 dark:bg-indigo-900/50 dark:text-indigo-300"
                        : alert.app === "GOLD"
                        ? "bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300"
                        : alert.app === "INTERIOR"
                        ? "bg-teal-100 text-teal-800 dark:bg-teal-900/50 dark:text-teal-300"
                        : "bg-blue-100 text-blue-700 dark:bg-blue-900/50 dark:text-blue-300";
                    return (
                      <div
                        key={alert.id}
                        className="rounded-md bg-[var(--surface)] border border-[var(--border-hairline)] p-2 flex items-start justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold ${appBadgeCls}`}>
                              {alert.app}
                            </span>
                            <p className="text-[11px] font-bold text-[var(--heading)] truncate">
                              {alert.title}
                            </p>
                          </div>
                          <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">
                            {alert.description}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setShowNotifications(false);
                            navigateToEcosystemAlert(alert);
                          }}
                          className="px-2 py-1 rounded-md bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-[10px] font-bold whitespace-nowrap shrink-0 cursor-pointer hover:opacity-90"
                        >
                          {alert.actionLabel}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="max-h-72 overflow-y-auto divide-y divide-[var(--border-hairline)] p-2">
              {notifications.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-400 font-medium">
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
                      <p className="text-xs font-bold text-[var(--heading)]">{notif.title}</p>
                      <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300 mt-0.5">
                        {notif.message}
                      </p>
                      <div className="flex items-center justify-between gap-2 mt-1.5">
                        <span className="text-[10px] text-slate-400 tabular-nums">
                          {notif.date}
                        </span>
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
    </>
  );

  return (
    <UnifiedTopBar
      appId="FINANCE"
      title={tabTitles[activeTab]}
      centerSlot={centerSlot}
      domainActions={domainActions}
      onOpenBackupModal={onOpenBackupModal}
      themeToggleTestId="desktop-theme-toggle"
    />
  );
}

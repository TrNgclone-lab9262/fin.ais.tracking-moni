"use client";

import React from "react";
import { Menu, Sun, Moon, Eye, EyeOff, Lock, RefreshCw, Bell } from "lucide-react";
import { useFinance } from "@/context/FinanceContext";
import { usePWAUpdate } from "@/context/PWAUpdateContext";
import { EcosystemAppId } from "@/lib/appRegistry";
import { AppSwitcherWaffle } from "@/components/common/AppSwitcherWaffle";
import { useHaptic } from "@/src/hooks/useHaptic";
import { SUB_APP_THEMES } from "./subAppTheme";

interface UnifiedMobileHeaderProps {
  appId: EcosystemAppId;
  brandTitle: string;
  brandSubtitle?: string;
  hideTitleOnExtraCompact?: boolean;
  onOpenDrawer: () => void;
  onOpenNotifications?: () => void;
  centerSlot?: React.ReactNode;
  domainActions?: React.ReactNode;
  themeToggleTestId?: string;
}

export function UnifiedMobileHeader({
  appId,
  brandTitle,
  brandSubtitle,
  hideTitleOnExtraCompact = false,
  onOpenDrawer,
  onOpenNotifications,
  centerSlot,
  domainActions,
  themeToggleTestId,
}: UnifiedMobileHeaderProps) {
  const {
    isCloudConnected,
    isSyncing,
    pendingOutboxCount,
    themeMode,
    toggleThemeMode,
    isPrivacyMode,
    togglePrivacyMode,
    hasPasscodeProtection,
    lockApp,
    notifications,
    unifiedEcosystemAlerts,
  } = useFinance();

  const totalAlertCount = notifications.length + unifiedEcosystemAlerts.length;
  const { hasUpdate } = usePWAUpdate();
  const haptic = useHaptic();
  const theme = SUB_APP_THEMES[appId];
  const BrandIconSvg = theme.IconSvg;

  return (
    <header className="sticky top-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-[var(--border-subtle)] pt-safe shadow-xs transition-colors">
      <div className="h-14 px-2.5 flex items-center justify-between gap-1.5">
        {/* Left: Hamburger + Waffle + Brand Lockup */}
        <div className="flex items-center gap-1.5 min-w-0">
          <button
            type="button"
            onClick={() => {
              haptic.light();
              onOpenDrawer();
            }}
            aria-label={hasUpdate ? "Mở menu ứng dụng (Có bản cập nhật mới)" : "Mở menu ứng dụng"}
            className="relative w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-[var(--border-subtle)] text-slate-700 dark:text-slate-200 flex items-center justify-center transition-all active:scale-95 cursor-pointer shrink-0"
          >
            <Menu className="w-4 h-4" />
            {hasUpdate && (
              <span
                className={`absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full ring-2 ring-white dark:ring-slate-900 ${theme.mobileUpdateDot}`}
                title="Có bản cập nhật mới"
              />
            )}
          </button>

          <AppSwitcherWaffle variant="compact" align="left" />

          <div
            className={`items-center gap-1.5 min-w-0 ${
              hideTitleOnExtraCompact ? "hidden min-[420px]:flex" : "flex"
            }`}
          >
            <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 border border-[var(--border-hairline)] flex items-center justify-center shrink-0">
              <BrandIconSvg className="w-5 h-5" />
            </div>
            <div
              className={`min-w-0 ${
                hideTitleOnExtraCompact ? "hidden min-[460px]:block" : "block"
              }`}
            >
              <span className="font-display font-extrabold text-xs text-[var(--heading)] block truncate leading-tight">
                {brandTitle}
              </span>
              {brandSubtitle && (
                <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 block truncate leading-tight">
                  {brandSubtitle}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Center Optional Slot */}
        {centerSlot && <div className="shrink-0">{centerSlot}</div>}

        {/* Right: Optional Domain Icons + Unified Bell + Theme + Privacy + Lock + Live Sync Indicator */}
        <div className="flex items-center gap-1 shrink-0">
          {domainActions}

          {onOpenNotifications && (
            <button
              type="button"
              data-testid="mobile-unified-notification-bell-btn"
              onClick={() => {
                haptic.light();
                onOpenNotifications();
              }}
              aria-label="Trung tâm thông báo"
              title="Trung tâm thông báo 4 phân hệ"
              className="relative w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 border border-[var(--border-subtle)] flex items-center justify-center transition-all active:scale-95 cursor-pointer shrink-0"
            >
              <Bell className="w-3.5 h-3.5" />
              {totalAlertCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[15px] h-[15px] px-0.5 rounded-full bg-rose-500 text-white text-[9px] font-extrabold flex items-center justify-center border border-white dark:border-slate-900 tabular-nums">
                  {totalAlertCount > 9 ? "9+" : totalAlertCount}
                </span>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={(e) => {
              haptic.light();
              toggleThemeMode(e);
            }}
            data-testid={themeToggleTestId}
            aria-label={themeMode === "dark" ? "Chuyển sang Light Mode" : "Chuyển sang Dark Mode"}
            title={themeMode === "dark" ? "Chuyển sang Light Mode" : "Chuyển sang Dark Mode"}
            className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all active:scale-95 cursor-pointer border ${
              themeMode === "dark"
                ? "bg-slate-800 text-amber-300 border-slate-700"
                : "bg-slate-100 text-slate-700 border-[var(--border-subtle)]"
            }`}
          >
            {themeMode === "dark" ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
          </button>

          <button
            type="button"
            onClick={() => {
              haptic.light();
              togglePrivacyMode();
            }}
            aria-label={isPrivacyMode ? "Hiện số tiền" : "Ẩn số tiền nhạy cảm"}
            title={isPrivacyMode ? "Hiện số tiền" : "Ẩn số tiền nhạy cảm"}
            className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all active:scale-95 cursor-pointer border ${
              isPrivacyMode
                ? "bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800"
                : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-[var(--border-subtle)]"
            }`}
          >
            {isPrivacyMode ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
          </button>

          <button
            type="button"
            onClick={() => {
              haptic.medium();
              lockApp();
            }}
            aria-label="Khóa ứng dụng"
            title="Khóa ứng dụng (/login)"
            className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all active:scale-95 cursor-pointer border ${
              hasPasscodeProtection
                ? "bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-300 border-blue-200 dark:border-blue-800"
                : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-[var(--border-subtle)]"
            }`}
          >
            <Lock className="w-3.5 h-3.5" />
          </button>

          {/* Live Sync Indicator */}
          <div className="hidden min-[400px]:flex items-center pl-0.5">
            {isSyncing ? (
              <RefreshCw
                className="w-3 h-3 text-blue-600 dark:text-blue-400 animate-spin"
                aria-label="Đang đồng bộ Cloud"
              />
            ) : isCloudConnected && pendingOutboxCount > 0 ? (
              <span
                className="w-2 h-2 rounded-full bg-amber-500 ring-2 ring-amber-100 dark:ring-amber-900"
                title={`Đang chờ đẩy ${pendingOutboxCount} thay đổi lên Cloud`}
              />
            ) : isCloudConnected ? (
              <span
                className="w-2 h-2 rounded-full bg-emerald-500 ring-2 ring-emerald-100 dark:ring-emerald-900"
                title="Cloud Sync đang hoạt động"
              />
            ) : (
              <span
                className="w-2 h-2 rounded-full bg-slate-400 dark:bg-slate-500"
                title="Lưu cục bộ (Local-first)"
              />
            )}
          </div>
        </div>
      </div>
    </header>
  );
}

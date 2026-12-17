"use client";

import React, { useState } from "react";
import { Menu, RefreshCw, Bell, CloudOff } from "lucide-react";
import {
  useFinanceAnalytics,
  useFinanceCloud,
  useFinanceShell,
} from "@/context/FinanceContext";
import { usePWAUpdate } from "@/context/PWAUpdateContext";
import { EcosystemAppId } from "@/lib/appRegistry";
import { AppSwitcherWaffle } from "@/components/common/AppSwitcherWaffle";
import { CloudAuthModal } from "@/components/auth/CloudAuthModal";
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
}: UnifiedMobileHeaderProps) {
  const {
    isSupabaseEnvReady,
    cloudUser,
    isCloudConnected,
    isSyncing,
    lastSyncedAt,
    pendingOutboxCount,
    syncWithCloud,
  } = useFinanceCloud();
  const { openSystemHub } = useFinanceShell();
  const { unifiedInbox } = useFinanceAnalytics();

  const [isCloudAuthOpen, setIsCloudAuthOpen] = useState(false);
  const totalAlertCount = unifiedInbox.actionableCount;
  const { hasUpdate } = usePWAUpdate();
  const haptic = useHaptic();
  const theme = SUB_APP_THEMES[appId];
  const BrandIconSvg = theme.IconSvg;

  const handleSyncTap = () => {
    haptic.light();
    if (isCloudConnected) {
      void syncWithCloud();
    } else if (isSupabaseEnvReady) {
      setIsCloudAuthOpen(true);
    } else {
      openSystemHub("familyhub");
    }
  };

  const syncAriaLabel = isSyncing
    ? "Đang đồng bộ Cloud"
    : isCloudConnected && pendingOutboxCount > 0
      ? `Chạm để đồng bộ ${pendingOutboxCount} thay đổi lên Cloud`
      : isCloudConnected
        ? lastSyncedAt
          ? `Cloud Sync · Chạm để đồng bộ (Lần cuối: ${lastSyncedAt.toLocaleTimeString("vi-VN")})`
          : "Cloud Sync · Chạm để đồng bộ lại"
        : isSupabaseEnvReady
          ? cloudUser
            ? "Chạm để ghép FamilyHub"
            : "Chạm để đăng nhập Cloud"
          : "Lưu cục bộ (Local-first) · Chạm để mở FamilyHub";

  return (
    <>
      <header className="sticky top-0 z-30 bg-[#FFFFFF] dark:bg-[#0B1220] border-b border-[var(--border-subtle)] pt-safe shadow-xs transition-colors">
        <div className="h-14 px-2 sm:px-3 flex items-center justify-between gap-1.5 sm:gap-2">
          {/* Left: Hamburger + Waffle + Brand Lockup */}
          <div className="flex items-center gap-1 sm:gap-1.5 min-w-0">
            <button
              type="button"
              onClick={() => {
                haptic.light();
                onOpenDrawer();
              }}
              aria-label={hasUpdate ? "Mở menu ứng dụng (Có bản cập nhật mới)" : "Mở menu ứng dụng"}
              className="relative w-9 h-9 min-w-[36px] min-h-[36px] sm:w-10 sm:h-10 sm:min-w-[40px] sm:min-h-[40px] rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-[var(--border-subtle)] text-slate-700 dark:text-slate-200 flex items-center justify-center transition-all active:scale-95 cursor-pointer shrink-0"
            >
              <Menu className="w-4 h-4" />
              {hasUpdate && (
                <span
                  className={`absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full ring-2 ring-white dark:ring-[#0B1220] ${theme.mobileUpdateDot}`}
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
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-slate-100 dark:bg-slate-800 border border-[var(--border-hairline)] flex items-center justify-center shrink-0">
                <BrandIconSvg className="w-4.5 h-4.5 sm:w-5 sm:h-5" />
              </div>
              <div
                className={`min-w-0 ${
                  hideTitleOnExtraCompact ? "hidden min-[460px]:block" : "block"
                }`}
              >
                <span className="font-display font-extrabold text-xs sm:text-[13px] text-[var(--heading)] block truncate leading-tight">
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

          {/* Right: Domain Actions + Unified Bell + Tappable Cloud Sync */}
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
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
                className="relative w-9 h-9 min-w-[36px] min-h-[36px] sm:w-10 sm:h-10 sm:min-w-[40px] sm:min-h-[40px] rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 border border-[var(--border-subtle)] flex items-center justify-center transition-all active:scale-95 cursor-pointer shrink-0"
              >
                <Bell className="w-4 h-4" />
                {totalAlertCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[16px] h-[16px] px-0.5 rounded-full bg-rose-500 text-white text-[9px] font-extrabold flex items-center justify-center border border-white dark:border-[#0B1220] tabular-nums">
                    {totalAlertCount > 9 ? "9+" : totalAlertCount}
                  </span>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={handleSyncTap}
              disabled={isSyncing}
              data-testid="mobile-cloud-sync-btn"
              aria-label={syncAriaLabel}
              title={syncAriaLabel}
              className="relative w-9 h-9 min-w-[36px] min-h-[36px] sm:w-10 sm:h-10 sm:min-w-[40px] sm:min-h-[40px] rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-[var(--border-subtle)] flex items-center justify-center transition-all active:scale-95 cursor-pointer shrink-0 disabled:opacity-70"
            >
              {isSyncing ? (
                <RefreshCw className="w-4 h-4 text-blue-600 dark:text-blue-400 animate-spin" />
              ) : isCloudConnected ? (
                <>
                  <RefreshCw
                    className={`w-4 h-4 ${
                      pendingOutboxCount > 0
                        ? "text-amber-600 dark:text-amber-400"
                        : "text-emerald-600 dark:text-emerald-400"
                    }`}
                  />
                  <span
                    className={`absolute top-1.5 right-1.5 w-2 h-2 rounded-full ring-2 ring-white dark:ring-[#0B1220] ${
                      pendingOutboxCount > 0 ? "bg-amber-500" : "bg-emerald-500"
                    }`}
                  />
                </>
              ) : (
                <CloudOff
                  className={`w-4 h-4 ${
                    isSupabaseEnvReady
                      ? "text-blue-600 dark:text-blue-400"
                      : "text-slate-500 dark:text-slate-400"
                  }`}
                />
              )}
            </button>
          </div>
        </div>
      </header>

      <CloudAuthModal
        isOpen={isCloudAuthOpen}
        onClose={() => setIsCloudAuthOpen(false)}
        onOpenFamilyHub={() => openSystemHub("familyhub")}
      />
    </>
  );
}

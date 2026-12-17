"use client";

import React, { useState } from "react";
import {
  RefreshCw,
  CloudOff,
  Download,
  Sun,
  Moon,
  Eye,
  EyeOff,
  Lock,
} from "lucide-react";
import { useFinanceCloud, useFinanceShell } from "@/context/FinanceContext";
import { EcosystemAppId } from "@/lib/appRegistry";
import { CloudAuthModal } from "@/components/auth/CloudAuthModal";
import { UnifiedNotificationCenter } from "@/components/notifications/UnifiedNotificationCenter";
import { SUB_APP_THEMES } from "./subAppTheme";

interface UnifiedTopBarProps {
  appId: EcosystemAppId;
  title: string;
  subtitle?: React.ReactNode;
  centerSlot?: React.ReactNode;
  domainActions?: React.ReactNode;
  onOpenBackupModal: () => void;
  showBackupLabel?: boolean;
  themeToggleTestId?: string;
}

export function UnifiedTopBar({
  appId,
  title,
  subtitle,
  centerSlot,
  domainActions,
  onOpenBackupModal,
  showBackupLabel = false,
  themeToggleTestId,
}: UnifiedTopBarProps) {
  const {
    isSupabaseEnvReady,
    cloudUser,
    isCloudConnected,
    isSyncing,
    lastSyncedAt,
    pendingOutboxCount,
    syncWithCloud,
  } = useFinanceCloud();
  const {
    themeMode,
    toggleThemeMode,
    isPrivacyMode,
    togglePrivacyMode,
    hasPasscodeProtection,
    lockApp,
    openSystemHub,
  } = useFinanceShell();

  const [isCloudAuthOpen, setIsCloudAuthOpen] = useState(false);
  const theme = SUB_APP_THEMES[appId];

  const handleOpenFamilyHub = () => {
    openSystemHub("familyhub");
  };

  return (
    <header className="sticky top-0 z-20 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-[var(--border-subtle)] pt-safe shadow-xs transition-colors">
      <div className="px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-18 sm:h-20 gap-3">
          {/* Zone 1 (Left): Title + Cloud Sync Status + Clean Subtitle */}
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2.5 min-w-0">
                <h1 className="font-display text-base sm:text-lg xl:text-xl font-extrabold text-[var(--heading)] tracking-tight truncate">
                  {title}
                </h1>

                {isCloudConnected ? (
                  <button
                    type="button"
                    onClick={() => syncWithCloud()}
                    title={
                      lastSyncedAt
                        ? `Cloud Sync · Bấm để đồng bộ (Lần cuối: ${lastSyncedAt.toLocaleTimeString(
                            "vi-VN"
                          )})`
                        : "Cloud Sync · Bấm để đồng bộ lại"
                    }
                    className="hidden md:inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400 hover:text-emerald-700 dark:hover:text-emerald-300 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                  >
                    {isSyncing ? (
                      <RefreshCw className="w-3 h-3 text-blue-600 dark:text-blue-400 animate-spin" />
                    ) : (
                      <span
                        className={`w-2 h-2 rounded-full ${
                          pendingOutboxCount > 0 ? "bg-amber-500" : "bg-emerald-500"
                        }`}
                      />
                    )}
                    <span className="tabular-nums hidden xl:inline">
                      {isSyncing
                        ? "Đang đồng bộ…"
                        : pendingOutboxCount > 0
                        ? `Chờ đẩy (${pendingOutboxCount})`
                        : "Cloud Realtime"}
                    </span>
                    <span className="tabular-nums xl:hidden">
                      {isSyncing
                        ? "Đồng bộ…"
                        : pendingOutboxCount > 0
                        ? `Chờ (${pendingOutboxCount})`
                        : "Cloud"}
                    </span>
                  </button>
                ) : isSupabaseEnvReady ? (
                  <button
                    type="button"
                    onClick={() => setIsCloudAuthOpen(true)}
                    className="hidden md:inline-flex items-center gap-1.5 text-[11px] font-semibold text-blue-700 dark:text-blue-300 hover:underline cursor-pointer shrink-0 whitespace-nowrap"
                  >
                    <CloudOff className="w-3 h-3" />
                    <span className="hidden xl:inline">
                      {cloudUser ? "Ghép FamilyHub" : "Đăng nhập Cloud"}
                    </span>
                    <span className="xl:hidden">Cloud</span>
                  </button>
                ) : (
                  <span
                    title="Đang hoạt động chế độ lưu máy (Offline-first)"
                    className="hidden md:inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400 shrink-0 whitespace-nowrap"
                  >
                    <CloudOff className="w-3 h-3 text-slate-400" />
                    <span>Lưu máy</span>
                  </span>
                )}
              </div>

              {subtitle && (
                <div className="hidden lg:flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                  {subtitle}
                </div>
              )}
            </div>
          </div>

          {/* Zone 2 (Optional Center Slot) */}
          {centerSlot && <div className="shrink-0">{centerSlot}</div>}

          {/* Zone 3 (Right): Domain Actions + Unified Notification Bell + Utility Cluster */}
          <div className="flex items-center gap-2 shrink-0">
            {domainActions}

            <UnifiedNotificationCenter />

            <button
              type="button"
              onClick={onOpenBackupModal}
              title="Sao lưu & Khôi phục dữ liệu JSON"
              aria-label="Sao lưu & Khôi phục dữ liệu JSON"
              className={`inline-flex items-center justify-center h-9 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-[var(--border-subtle)] transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
                theme.focusRing
              } ${showBackupLabel ? "px-3 gap-1.5 text-xs font-semibold" : "w-9"}`}
            >
              <Download className="w-4 h-4" />
              {showBackupLabel && <span className="hidden 2xl:inline">Sao lưu</span>}
            </button>

            <button
              type="button"
              onClick={(e) => toggleThemeMode(e)}
              data-testid={themeToggleTestId}
              aria-label={themeMode === "dark" ? "Chuyển sang Light Mode" : "Chuyển sang Dark Mode"}
              title={themeMode === "dark" ? "Chuyển sang Light Mode" : "Chuyển sang Dark Mode"}
              className={`inline-flex items-center justify-center w-9 h-9 rounded-lg border transition-colors cursor-pointer shrink-0 ${
                theme.focusRing
              } ${
                themeMode === "dark"
                  ? "bg-slate-800 border-slate-700 text-amber-300 hover:bg-slate-700"
                  : "bg-slate-100 border-[var(--border-subtle)] text-slate-700 hover:bg-slate-200"
              }`}
            >
              {themeMode === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={togglePrivacyMode}
              aria-label={isPrivacyMode ? "Hiện số tiền" : "Ẩn số tiền nhạy cảm"}
              title={isPrivacyMode ? "Hiện số tiền" : "Ẩn số tiền nhạy cảm"}
              className={`inline-flex items-center justify-center w-9 h-9 rounded-lg border transition-colors cursor-pointer shrink-0 ${
                theme.focusRing
              } ${
                isPrivacyMode
                  ? "bg-amber-50 dark:bg-amber-950/60 border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300"
                  : "bg-slate-100 dark:bg-slate-800 border-[var(--border-subtle)] text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
              }`}
            >
              {isPrivacyMode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={lockApp}
              aria-label="Khóa ứng dụng"
              title={
                hasPasscodeProtection
                  ? "Khóa ứng dụng & mở màn hình /login"
                  : "Mở màn hình khóa /login để thiết lập mã bảo vệ"
              }
              className={`inline-flex items-center justify-center w-9 h-9 rounded-lg border transition-colors cursor-pointer shrink-0 ${
                theme.focusRing
              } ${
                hasPasscodeProtection
                  ? "bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800"
                  : "bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 border-[var(--border-subtle)]"
              }`}
            >
              <Lock className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      <CloudAuthModal
        isOpen={isCloudAuthOpen}
        onClose={() => setIsCloudAuthOpen(false)}
        onOpenFamilyHub={handleOpenFamilyHub}
      />
    </header>
  );
}

"use client";

import React, { Suspense, lazy } from "react";
import {
  Cloud,
  Database,
  HelpCircle,
  Lock,
  Settings,
  X,
} from "lucide-react";
import { useFinanceCloud, useFinanceShell } from "@/context/FinanceContext";
import { usePWAUpdate } from "@/context/PWAUpdateContext";
import { SystemHubTabId } from "@/types/finance";
import { EcosystemAppId } from "@/lib/appRegistry";
import { MotionDialog } from "@/components/common/MotionPrimitives";
import { ModuleChunkErrorBoundary } from "@/components/common/ModuleChunkErrorBoundary";

const LazySystemGeneralSettingsTab = lazy(() =>
  import("./SystemGeneralSettingsTab").then((m) => ({
    default: m.SystemGeneralSettingsTab,
  }))
);
const LazySystemSecurityTab = lazy(() =>
  import("./SystemSecurityTab").then((m) => ({
    default: m.SystemSecurityTab,
  }))
);
const LazySystemDataAdminTab = lazy(() =>
  import("./SystemDataAdminTab").then((m) => ({
    default: m.SystemDataAdminTab,
  }))
);
const LazySystemFamilyHubTab = lazy(() =>
  import("./SystemFamilyHubTab").then((m) => ({
    default: m.SystemFamilyHubTab,
  }))
);
const LazyGuideView = lazy(() =>
  import("@/components/views/GuideView").then((m) => ({
    default: m.GuideView,
  }))
);

function SystemTabLoadingFallback({ label }: { label: string }) {
  return (
    <div className="space-y-4 py-2">
      <div className="h-14 rounded-xl bg-slate-200/60 dark:bg-slate-800/60 animate-pulse" />
      <div className="h-64 rounded-xl bg-slate-200/45 dark:bg-slate-800/45 animate-pulse flex items-center justify-center">
        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
          {label}
        </span>
      </div>
    </div>
  );
}

interface SystemHubModalProps {
  onOpenBackupModal: () => void;
  onOpenResetConfirm: () => void;
}

const SYSTEM_TABS: {
  id: SystemHubTabId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: "settings", label: "Cài đặt chung", icon: Settings },
  { id: "security", label: "Bảo mật & Khóa", icon: Lock },
  { id: "data_admin", label: "Quản trị Dữ liệu", icon: Database },
  { id: "familyhub", label: "FamilyHub", icon: Cloud },
  { id: "guide", label: "Cẩm nang", icon: HelpCircle },
];

const APP_CONTEXT_BADGE: Record<
  EcosystemAppId | "LAUNCHER",
  { label: string; activeTabUnderline: string; activeTabText: string }
> = {
  FINANCE: {
    label: "Đang mở trên HOME MONI",
    activeTabUnderline: "border-blue-600 dark:border-blue-400",
    activeTabText: "text-blue-700 dark:text-blue-300",
  },
  SKYONE: {
    label: "Đang mở trên SKYONE LOAN",
    activeTabUnderline: "border-indigo-600 dark:border-indigo-400",
    activeTabText: "text-indigo-700 dark:text-indigo-300",
  },
  GOLD: {
    label: "Đang mở trên GOLD VAULT",
    activeTabUnderline: "border-amber-600 dark:border-amber-400",
    activeTabText: "text-amber-700 dark:text-amber-300",
  },
  INTERIOR: {
    label: "Đang mở trên SKYONE STUDIO",
    activeTabUnderline: "border-teal-600 dark:border-teal-400",
    activeTabText: "text-teal-700 dark:text-teal-300",
  },
  LAUNCHER: {
    label: "App Launcher",
    activeTabUnderline: "border-slate-800 dark:border-slate-200",
    activeTabText: "text-slate-900 dark:text-slate-100",
  },
};

export function SystemHubModal({
  onOpenBackupModal,
  onOpenResetConfirm,
}: SystemHubModalProps) {
  const { activeApp, systemHubState, closeSystemHub, setSystemHubTab } =
    useFinanceShell();
  const { failedOutboxCount } = useFinanceCloud();
  const { hasUpdate } = usePWAUpdate();

  const { isOpen, activeTab, targetCollection } = systemHubState;

  const contextMeta = APP_CONTEXT_BADGE[activeApp] || APP_CONTEXT_BADGE.LAUNCHER;
  const guideInitialApp: EcosystemAppId | "ALL" =
    activeApp === "FINANCE" ||
    activeApp === "SKYONE" ||
    activeApp === "GOLD" ||
    activeApp === "INTERIOR"
      ? activeApp
      : "ALL";

  return (
    <MotionDialog
      isOpen={isOpen}
      onClose={closeSystemHub}
      ariaLabel="Trung tâm Hệ thống HOME MONI"
      dataTestId="system-hub-modal"
      zIndexClass="z-[55]"
      wrapperClassName="md:p-4 lg:p-6"
      backdropClassName="bg-slate-950/60 backdrop-blur-xs"
      panelClassName="w-full h-full md:h-[88vh] md:max-w-6xl bg-[var(--background)] text-[var(--foreground)] md:rounded-2xl border-0 md:border md:border-[var(--border-subtle)] shadow-2xl flex flex-col overflow-hidden pt-safe pb-safe md:pt-0 md:pb-0"
    >
      {/* Sticky Header + 5 Single-Line Navigation Tabs */}
      <header className="bg-[var(--surface)] border-b border-[var(--border-subtle)] shrink-0">
        <div className="px-4 sm:px-6 pt-3.5 pb-2.5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-base sm:text-lg font-extrabold text-[var(--heading)] tracking-tight truncate">
                Trung tâm Hệ thống
              </h2>
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                · {contextMeta.label}
              </span>
            </div>
          </div>

          <button
            type="button"
            data-testid="system-hub-close-btn"
            onClick={closeSystemHub}
            aria-label="Đóng Trung tâm Hệ thống"
            title="Đóng (Esc)"
            className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav
          role="tablist"
          aria-label="Các mục trong Trung tâm Hệ thống"
          className="px-4 sm:px-6 flex items-center gap-1 sm:gap-2 overflow-x-auto no-scrollbar"
        >
          {SYSTEM_TABS.map((tab) => {
            const Icon = tab.icon;
            const isSelected = activeTab === tab.id;
            const showUpdateDot = tab.id === "settings" && hasUpdate;
            const showOutboxCount = tab.id === "familyhub" && failedOutboxCount > 0;

            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                data-testid={`system-hub-tab-${tab.id}`}
                onClick={() => setSystemHubTab(tab.id)}
                className={`min-h-[44px] px-3 sm:px-3.5 py-2 border-b-2 text-xs font-bold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isSelected
                    ? `${contextMeta.activeTabUnderline} ${contextMeta.activeTabText}`
                    : "border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{tab.label}</span>
                {showUpdateDot && (
                  <span
                    className="w-2 h-2 rounded-full bg-amber-500 shrink-0"
                    title="Có bản cập nhật mới"
                  />
                )}
                {showOutboxCount && (
                  <span className="px-1.5 py-0.5 rounded bg-rose-600 text-white text-[10px] font-black tabular-nums">
                    {failedOutboxCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Scrollable Content Region with Tab-level Lazy Loading & ErrorBoundary */}
      <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6">
        {activeTab === "settings" && (
          <ModuleChunkErrorBoundary moduleName="Cài đặt chung">
            <Suspense fallback={<SystemTabLoadingFallback label="Đang tải Cài đặt chung…" />}>
              <LazySystemGeneralSettingsTab
                onOpenBackupModal={onOpenBackupModal}
                onOpenResetConfirm={onOpenResetConfirm}
              />
            </Suspense>
          </ModuleChunkErrorBoundary>
        )}

        {activeTab === "security" && (
          <ModuleChunkErrorBoundary moduleName="Bảo mật & Khóa">
            <Suspense fallback={<SystemTabLoadingFallback label="Đang tải Bảo mật & Khóa…" />}>
              <LazySystemSecurityTab />
            </Suspense>
          </ModuleChunkErrorBoundary>
        )}

        {activeTab === "data_admin" && (
          <ModuleChunkErrorBoundary moduleName="Quản trị Dữ liệu">
            <Suspense fallback={<SystemTabLoadingFallback label="Đang tải Quản trị Dữ liệu…" />}>
              <LazySystemDataAdminTab initialCollection={targetCollection} />
            </Suspense>
          </ModuleChunkErrorBoundary>
        )}

        {activeTab === "familyhub" && (
          <ModuleChunkErrorBoundary moduleName="FamilyHub Cloud">
            <Suspense fallback={<SystemTabLoadingFallback label="Đang tải FamilyHub…" />}>
              <LazySystemFamilyHubTab />
            </Suspense>
          </ModuleChunkErrorBoundary>
        )}

        {activeTab === "guide" && (
          <ModuleChunkErrorBoundary moduleName="Cẩm nang hệ sinh thái">
            <Suspense fallback={<SystemTabLoadingFallback label="Đang tải Cẩm nang…" />}>
              <LazyGuideView embeddedMode initialSubApp={guideInitialApp} />
            </Suspense>
          </ModuleChunkErrorBoundary>
        )}
      </div>
    </MotionDialog>
  );
}

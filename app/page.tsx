"use client";

import React, { Suspense, lazy, useEffect, useState } from "react";
import { useFinance } from "@/context/FinanceContext";
import { getEcosystemAppByShortcutDigit } from "@/lib/appRegistry";
import { usePWAUpdate } from "@/context/PWAUpdateContext";
import { useResponsive } from "@/src/hooks/useResponsive";
import { Sidebar } from "@/components/common/Sidebar";
import { TopBar } from "@/components/common/TopBar";
import { MobileDrawer } from "@/components/common/MobileDrawer";
import { BottomNavBar } from "@/components/common/BottomNavBar";
import { MobileHeader } from "@/components/mobile/MobileHeader";
import { SkyOneSidebar } from "@/components/skyone/SkyOneSidebar";
import { SkyOneTopBar } from "@/components/skyone/SkyOneTopBar";
import { SkyOneMobileHeader } from "@/components/skyone/SkyOneMobileHeader";
import { SkyOneBottomNavBar } from "@/components/skyone/SkyOneBottomNavBar";
import { GoldSidebar } from "@/components/gold/GoldSidebar";
import { GoldTopBar } from "@/components/gold/GoldTopBar";
import { GoldMobileHeader } from "@/components/gold/GoldMobileHeader";
import { GoldBottomNavBar } from "@/components/gold/GoldBottomNavBar";
import { InteriorSidebar } from "@/components/interior/InteriorSidebar";
import { InteriorTopBar } from "@/components/interior/InteriorTopBar";
import { InteriorMobileHeader } from "@/components/interior/InteriorMobileHeader";
import { InteriorBottomNavBar } from "@/components/interior/InteriorBottomNavBar";

// 1. Primary Views (tải ngay để khung vỏ đầu tiên hiển thị tức thì)
import { OverviewView } from "@/components/views/OverviewView";
import { AccountsView } from "@/components/views/AccountsView";

type InferLazyComponentProps<T> = T extends (props: infer P) => React.ReactNode
  ? P
  : T extends new (props: infer P) => React.Component<unknown, unknown>
    ? P
    : Record<string, never>;

function lazyWithRetry<T extends React.JSXElementConstructor<never>>(
  importer: () => Promise<{ default: T }>
): React.ComponentType<InferLazyComponentProps<T>> {
  const loadWithRetry = async () => {
    try {
      return await importer();
    } catch (firstErr) {
      // Xóa cache SW cũ nếu có rồi thử tải lại module một lần trước khi báo lỗi
      try {
        if (typeof caches !== "undefined") {
          const keys = await caches.keys();
          await Promise.all(
            keys.filter((k) => k.startsWith("homemoni-pwa-")).map((k) => caches.delete(k))
          );
        }
      } catch {
        // ignore cache cleanup error
      }
      try {
        return await importer();
      } catch {
        throw firstErr;
      }
    }
  };

  return lazy(
    loadWithRetry as unknown as Parameters<typeof lazy>[0]
  ) as unknown as React.ComponentType<InferLazyComponentProps<T>>;
}

function ViewLoadingFallback({ label = "Đang tải phân hệ…" }: { label?: string }) {
  return (
    <div className="space-y-4 py-2">
      <div className="h-16 rounded-2xl bg-slate-200/60 dark:bg-slate-800/60 animate-pulse" />
      <div className="h-[340px] rounded-2xl bg-slate-200/50 dark:bg-slate-800/50 animate-pulse flex items-center justify-center">
        <div className="flex items-center gap-2.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
          <span className="w-4 h-4 rounded-full border-2 border-slate-400 border-t-transparent animate-spin" />
          <span>{label}</span>
        </div>
      </div>
    </div>
  );
}

const LazyInteriorStudioView = lazyWithRetry(
  () => import("@/components/views/InteriorStudioView")
);
const LazyTransactionsView = lazyWithRetry(() =>
  import("@/components/views/TransactionsView").then((m) => ({ default: m.TransactionsView }))
);
const LazyPlanningView = lazyWithRetry(() =>
  import("@/components/views/PlanningView").then((m) => ({ default: m.PlanningView }))
);
const LazyDebtsInvestView = lazyWithRetry(() =>
  import("@/components/views/DebtsInvestView").then((m) => ({ default: m.DebtsInvestView }))
);
const LazySkyOneLoanView = lazyWithRetry(() =>
  import("@/components/views/SkyOneLoanView").then((m) => ({ default: m.SkyOneLoanView }))
);
const LazyGoldVaultView = lazyWithRetry(() =>
  import("@/components/views/GoldVaultView").then((m) => ({ default: m.GoldVaultView }))
);
const LazyAppLauncherView = lazyWithRetry(() =>
  import("@/components/views/AppLauncherView").then((m) => ({ default: m.AppLauncherView }))
);
const LazySystemHubModal = lazyWithRetry(() =>
  import("@/components/system/SystemHubModal").then((m) => ({ default: m.SystemHubModal }))
);
const LazyExportImportModal = lazyWithRetry(() =>
  import("@/components/common/ExportImportModal").then((m) => ({ default: m.ExportImportModal }))
);
const LazyMonthlyPdfReportModal = lazyWithRetry(() =>
  import("@/components/reports/MonthlyPdfReportModal").then((m) => ({
    default: m.MonthlyPdfReportModal,
  }))
);
const LazyReceiptScannerModal = lazyWithRetry(() =>
  import("@/components/transactions/ReceiptScannerModal").then((m) => ({
    default: m.ReceiptScannerModal,
  }))
);
const LazyMobileNumpadSheet = lazyWithRetry(() =>
  import("@/components/mobile/sheets/MobileNumpadSheet").then((m) => ({
    default: m.MobileNumpadSheet,
  }))
);

import { ModuleChunkErrorBoundary } from "@/components/common/ModuleChunkErrorBoundary";

// 2. Mobile-Specific Views (Thu chi)
import { MobileOverviewView } from "@/components/mobile/views/MobileOverviewView";
import { MobileTransactionsView } from "@/components/mobile/views/MobileTransactionsView";
import { MobileAccountsView } from "@/components/mobile/views/MobileAccountsView";
import { MobilePlanningView } from "@/components/mobile/views/MobilePlanningView";

// 3. Modals & Action Sheets
import { TransactionFormModal } from "@/components/transactions/TransactionFormModal";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { PWAInstallBanner } from "@/components/common/PWAInstallBanner";
import { PWAUpdateBanner } from "@/components/common/PWAUpdateBanner";
import { ReleaseNotesModal } from "@/components/common/ReleaseNotesModal";
import { LoginGateView } from "@/components/auth/LoginGateView";
import {
  CloudGateScreen,
  PasswordRecoveryScreen,
} from "@/components/auth/CloudGateScreen";
import { PendingApprovalView } from "@/components/auth/PendingApprovalView";
import { StepUpAuthModal } from "@/components/auth/StepUpAuthModal";
import { QuickAuthGate } from "@/components/auth/QuickAuthGate";
import { MobileNotificationSheet } from "@/components/mobile/sheets/MobileNotificationSheet";
import { FloatingToastHost } from "@/components/notifications/FloatingToastHost";
import { ActiveTaskCompactPill } from "@/components/shell/ActiveTaskCompactPill";
import { LocalOnlyNoticeBanner } from "@/components/common/LocalOnlyNoticeBanner";
import { OfflineStatusIndicator } from "@/components/common/OfflineStatusIndicator";
import {
  MotionDirectionalTabPanel,
  useTabDirection,
} from "@/components/common/MotionPrimitives";
import type { ParsedReceiptResult } from "@/lib/geminiReceiptService";

const FINANCE_MOBILE_TAB_ORDER = [
  "overview",
  "transactions",
  "accounts",
  "planning",
  "debts_invest",
] as const;

export default function HomePage() {
  const {
    isLoaded,
    authGateStage,
    isPasswordRecoveryMode,
    activeApp,
    activeTab,
    activePerspective,
    resetToMockData,
    addTransaction,
    addTransactionsBatch,
    accounts,
    settings,
    isAppLocked,
    hasPasscodeProtection,
    switchSubApp,
    setOverviewTab,
    openAppLauncher,
    systemHubState,
    openSystemHub,
    transactionModalState,
    openAddTransactionModal,
    closeTransactionModal,
  } = useFinance();

  const {
    hasUpdate: hasPWAUpdate,
    isDismissedForSession: isUpdateDismissed,
    status: pwaUpdateStatus,
  } = usePWAUpdate();

  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isMobileNumpadOpen, setIsMobileNumpadOpen] = useState(false);
  const [isBackupModalOpen, setIsBackupModalOpen] = useState(false);
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState(false);
  const [isResetStepUpOpen, setIsResetStepUpOpen] = useState(false);
  const [isGlobalScannerOpen, setIsGlobalScannerOpen] = useState(false);
  const [isMobileNotifOpen, setIsMobileNotifOpen] = useState(false);
  const [isPdfReportOpen, setIsPdfReportOpen] = useState(false);

  const { isMobileShell } = useResponsive();
  const financeTabDirection = useTabDirection(
    FINANCE_MOBILE_TAB_ORDER,
    activeApp === "FINANCE" ? activeTab : "overview"
  );

  const isWorkspaceAccessible =
    authGateStage === "READY" || authGateStage === "LOCAL_ONLY_MODE";

  // Global Alt+1..4 sub-app switcher shortcut (chỉ hoạt động khi đã mở khóa và workspace sẵn sàng)
  useEffect(() => {
    if (!isLoaded || !isWorkspaceAccessible || isAppLocked) return;
    const handleGlobalSubAppShortcut = (event: KeyboardEvent) => {
      if (!event.altKey || event.ctrlKey || event.metaKey) return;
      const targetEl = event.target as HTMLElement | null;
      if (
        targetEl &&
        (targetEl.tagName === "INPUT" ||
          targetEl.tagName === "TEXTAREA" ||
          targetEl.tagName === "SELECT" ||
          targetEl.isContentEditable)
      ) {
        return;
      }
      if (
        event.key.toLowerCase() === "m" &&
        !document.querySelector('[data-testid="waffle-menu-trigger"]') &&
        activeApp !== "LAUNCHER"
      ) {
        event.preventDefault();
        openAppLauncher();
        return;
      }
      const targetApp = getEcosystemAppByShortcutDigit(event.key);
      if (targetApp && targetApp !== activeApp) {
        event.preventDefault();
        switchSubApp(targetApp, { restoreLastTab: true });
      }
    };
    window.addEventListener("keydown", handleGlobalSubAppShortcut);
    return () => window.removeEventListener("keydown", handleGlobalSubAppShortcut);
  }, [isLoaded, isWorkspaceAccessible, isAppLocked, activeApp, switchSubApp, openAppLauncher]);

  if (!isLoaded || authGateStage === "LOADING") {
    return (
      <div className="min-h-screen bg-[#0F172A] flex items-center justify-center p-6 text-white">
        <div className="text-center space-y-3">
          <div className="w-10 h-10 mx-auto rounded-full border-2 border-sky-400 border-t-transparent animate-spin" />
          <p className="text-xs font-bold tracking-wide text-slate-300">
            Đang xác thực phiên bảo mật HOME MONI…
          </p>
        </div>
      </div>
    );
  }

  if (isPasswordRecoveryMode) {
    return <PasswordRecoveryScreen />;
  }

  if (authGateStage === "UNAUTHENTICATED" || authGateStage === "NEEDS_HOUSEHOLD") {
    return <CloudGateScreen />;
  }

  if (
    authGateStage === "PENDING_APPROVAL" ||
    authGateStage === "REJECTED" ||
    authGateStage === "SUSPENDED"
  ) {
    return <PendingApprovalView />;
  }

  if (isAppLocked) {
    return <LoginGateView />;
  }

  const renderMainView = (mobileViewport: boolean) => {
    if (activeApp === "GOLD") {
      return (
        <ModuleChunkErrorBoundary moduleName="Kho Vàng & Tài sản">
          <Suspense fallback={<ViewLoadingFallback label="Đang tải Kho Vàng & Tài sản…" />}>
            <LazyGoldVaultView />
          </Suspense>
        </ModuleChunkErrorBoundary>
      );
    }

    if (activeApp === "INTERIOR") {
      return (
        <ModuleChunkErrorBoundary moduleName="SKYONE 3D Interior">
          <Suspense
            fallback={
              <div className="space-y-4">
                <div className="h-20 rounded-xl bg-slate-200/70 dark:bg-slate-800/70 animate-pulse" />
                <div className="h-[520px] rounded-xl bg-slate-200/70 dark:bg-slate-800/70 animate-pulse flex items-center justify-center text-xs font-bold text-slate-500">
                  Đang khởi tạo không gian nội thất 3D…
                </div>
              </div>
            }
          >
            <LazyInteriorStudioView />
          </Suspense>
        </ModuleChunkErrorBoundary>
      );
    }

    if (activeApp === "SKYONE") {
      return (
        <ModuleChunkErrorBoundary moduleName="SKYONE Loan Hub">
          <Suspense fallback={<ViewLoadingFallback label="Đang tải SKYONE Loan Hub…" />}>
            <LazySkyOneLoanView />
          </Suspense>
        </ModuleChunkErrorBoundary>
      );
    }

    const financeView = (() => {
      switch (activeTab) {
        case "overview":
          return mobileViewport ? (
            <MobileOverviewView
              onOpenPdfReport={() => setIsPdfReportOpen(true)}
              onOpenNumpad={() => setIsMobileNumpadOpen(true)}
            />
          ) : (
            <OverviewView
              onOpenPdfReport={() => setIsPdfReportOpen(true)}
              onOpenAddModal={() => openAddTransactionModal()}
            />
          );
        case "transactions":
          return mobileViewport ? (
            <MobileTransactionsView onOpenAddModal={() => setIsMobileNumpadOpen(true)} />
          ) : (
            <ModuleChunkErrorBoundary moduleName="Sổ giao dịch">
              <Suspense fallback={<ViewLoadingFallback label="Đang tải Sổ giao dịch…" />}>
                <LazyTransactionsView />
              </Suspense>
            </ModuleChunkErrorBoundary>
          );
        case "accounts":
          return (
            <QuickAuthGate viewId="accounts">
              {mobileViewport ? <MobileAccountsView /> : <AccountsView />}
            </QuickAuthGate>
          );
        case "planning":
          return mobileViewport ? (
            <MobilePlanningView />
          ) : (
            <ModuleChunkErrorBoundary moduleName="Kế hoạch & Ngân sách">
              <Suspense fallback={<ViewLoadingFallback label="Đang tải Kế hoạch & Ngân sách…" />}>
                <LazyPlanningView />
              </Suspense>
            </ModuleChunkErrorBoundary>
          );
        case "debts_invest":
          return (
            <QuickAuthGate viewId="debts_invest">
              <ModuleChunkErrorBoundary moduleName="Công nợ & Đầu tư">
                <Suspense fallback={<ViewLoadingFallback label="Đang tải Công nợ & Đầu tư…" />}>
                  <LazyDebtsInvestView />
                </Suspense>
              </ModuleChunkErrorBoundary>
            </QuickAuthGate>
          );
        default:
          return mobileViewport ? (
            <MobileOverviewView
              onOpenPdfReport={() => setIsPdfReportOpen(true)}
              onOpenNumpad={() => setIsMobileNumpadOpen(true)}
            />
          ) : (
            <OverviewView
              onOpenPdfReport={() => setIsPdfReportOpen(true)}
              onOpenAddModal={() => openAddTransactionModal()}
            />
          );
      }
    })();

    if (mobileViewport) {
      return (
        <MotionDirectionalTabPanel tabKey={activeTab} direction={financeTabDirection}>
          {financeView}
        </MotionDirectionalTabPanel>
      );
    }

    return financeView;
  };

  const handleApplyGlobalReceipt = (receipt: ParsedReceiptResult) => {
    try {
      const targetMember = activePerspective === "WIFE" ? "WIFE" : "HUSBAND";
      const preferredAcc =
        accounts.find((a) => a.owner === targetMember && a.type !== "CREDIT_CARD") || accounts[0];
      addTransaction({
        amount: receipt.amount,
        date: receipt.date || new Date().toISOString().slice(0, 10),
        type: "EXPENSE",
        categoryId: receipt.suggestedCategoryId || "cat_expense_food",
        accountId: preferredAcc?.id || "acc_husband_vietinbank",
        memberId: targetMember,
        scope: "FAMILY",
        note: `${receipt.merchantName}${receipt.notes ? " - " + receipt.notes : ""}`,
      });
    } catch {
      console.warn("Lỗi thêm giao dịch từ hóa đơn");
    }
  };

  const showUpdateBanner =
    pwaUpdateStatus === "UPDATING" ||
    pwaUpdateStatus === "JUST_UPDATED" ||
    (hasPWAUpdate && !isUpdateDismissed);

  const renderDesktopSidebar = () => {
    if (activeApp === "SKYONE") return <SkyOneSidebar />;
    if (activeApp === "GOLD") return <GoldSidebar />;
    if (activeApp === "INTERIOR") return <InteriorSidebar />;
    return <Sidebar />;
  };

  const renderDesktopTopBar = () => {
    if (activeApp === "SKYONE") {
      return <SkyOneTopBar onOpenBackupModal={() => setIsBackupModalOpen(true)} />;
    }
    if (activeApp === "GOLD") {
      return <GoldTopBar onOpenBackupModal={() => setIsBackupModalOpen(true)} />;
    }
    if (activeApp === "INTERIOR") {
      return <InteriorTopBar onOpenBackupModal={() => setIsBackupModalOpen(true)} />;
    }
    return (
      <TopBar
        onOpenAddModal={() => openAddTransactionModal()}
        onOpenBackupModal={() => setIsBackupModalOpen(true)}
        onOpenResetConfirm={() => setIsResetConfirmOpen(true)}
        onOpenScanner={() => setIsGlobalScannerOpen(true)}
      />
    );
  };

  const renderMobileHeader = () => {
    if (activeApp === "SKYONE") {
      return (
        <SkyOneMobileHeader
          onOpenDrawer={() => setIsMobileMenuOpen(true)}
          onOpenNotifications={() => setIsMobileNotifOpen(true)}
        />
      );
    }
    if (activeApp === "GOLD") {
      return (
        <GoldMobileHeader
          onOpenDrawer={() => setIsMobileMenuOpen(true)}
          onOpenNotifications={() => setIsMobileNotifOpen(true)}
        />
      );
    }
    if (activeApp === "INTERIOR") {
      return (
        <InteriorMobileHeader
          onOpenDrawer={() => setIsMobileMenuOpen(true)}
          onOpenNotifications={() => setIsMobileNotifOpen(true)}
        />
      );
    }
    return (
      <MobileHeader
        onOpenDrawer={() => setIsMobileMenuOpen(true)}
        onOpenScanner={() => setIsGlobalScannerOpen(true)}
        onOpenNotifications={() => setIsMobileNotifOpen(true)}
      />
    );
  };

  const renderMobileBottomNav = () => {
    if (activeApp === "SKYONE") return <SkyOneBottomNavBar />;
    if (activeApp === "GOLD") return <GoldBottomNavBar />;
    if (activeApp === "INTERIOR") return <InteriorBottomNavBar />;
    return <BottomNavBar onOpenAddModal={() => setIsMobileNumpadOpen(true)} />;
  };

  const localOnlyBanner =
    authGateStage === "LOCAL_ONLY_MODE" ? (
      <LocalOnlyNoticeBanner
        onOpenBackupModal={() => setIsBackupModalOpen(true)}
        onOpenFamilyHub={() => openSystemHub("familyhub")}
      />
    ) : null;

  const offlineStatusBanner = (
    <OfflineStatusIndicator onOpenBackupModal={() => setIsBackupModalOpen(true)} />
  );

  return (
    <>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[9999] focus:px-4 focus:py-2.5 focus:rounded-xl focus:bg-[#1E3A8A] focus:text-white focus:text-xs focus:font-bold focus:shadow-xl focus:outline-none focus:ring-2 focus:ring-white"
      >
        Chuyển nhanh tới nội dung chính
      </a>

      {showUpdateBanner ? <PWAUpdateBanner /> : <PWAInstallBanner />}

      {activeApp === "LAUNCHER" ? (
        <div className="min-h-screen bg-[var(--background)] flex flex-col">
          {offlineStatusBanner}
          {localOnlyBanner}
          <div className="flex-1">
            <ModuleChunkErrorBoundary moduleName="Hệ sinh thái HOME MONI">
              <Suspense
                fallback={
                  <div className="min-h-screen bg-[var(--background)] flex items-center justify-center p-6">
                    <ViewLoadingFallback label="Đang mở Hệ sinh thái HOME MONI…" />
                  </div>
                }
              >
                <LazyAppLauncherView
                  onOpenBackupModal={() => setIsBackupModalOpen(true)}
                  onQuickAction={(action) => {
                    if (action === "GOLD_PRICES") {
                      switchSubApp("GOLD", { goldTab: "PRICES" });
                      return;
                    }
                    if (action === "AI_CFO") {
                      switchSubApp("FINANCE", { financeTab: "overview" });
                      setOverviewTab("ANALYTICS");
                      return;
                    }
                    if (action === "SCAN_RECEIPT") {
                      switchSubApp("FINANCE", { financeTab: "overview" });
                      setOverviewTab("CASHFLOW");
                      setIsGlobalScannerOpen(true);
                      return;
                    }
                    switchSubApp("FINANCE", { financeTab: "overview" });
                    setOverviewTab("CASHFLOW");
                    if (isMobileShell) {
                      setIsMobileNumpadOpen(true);
                    } else {
                      openAddTransactionModal();
                    }
                  }}
                />
              </Suspense>
            </ModuleChunkErrorBoundary>
          </div>
        </div>
      ) : !isMobileShell ? (
        /* 1. UNIFIED DESKTOP SHELL (>= 768px) */
        <div className="flex min-h-screen bg-[var(--background)] text-[var(--foreground)] font-sans antialiased transition-colors duration-200">
          {renderDesktopSidebar()}
          <div className="flex-1 flex flex-col min-w-0">
            {renderDesktopTopBar()}
            {offlineStatusBanner}
            {localOnlyBanner}
            <main
              id="main-content"
              tabIndex={-1}
              className="flex-1 w-full min-w-0 px-4 sm:px-6 lg:px-8 py-6 lg:py-8 outline-none"
            >
              {renderMainView(false)}
            </main>
          </div>
        </div>
      ) : (
        /* 2. UNIFIED MOBILE SHELL (< 768px) */
        <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)] font-sans antialiased pb-safe-main transition-colors duration-200">
          {renderMobileHeader()}
          {offlineStatusBanner}
          {localOnlyBanner}

          <main id="main-content" tabIndex={-1} className="p-3.5 space-y-4 outline-none">
            {renderMainView(true)}
          </main>

          {renderMobileBottomNav()}
        </div>
      )}

      {/* 3. FLOATING ACTION TOAST & LIVE ACTIVE-TASK COMPACT PILL */}
      <ActiveTaskCompactPill />
      <FloatingToastHost
        onOpenNotifications={() => {
          if (isMobileShell) {
            setIsMobileNotifOpen(true);
          } else if (typeof window !== "undefined") {
            window.dispatchEvent(new CustomEvent("homemoni:open-notifications"));
          }
        }}
      />

      {/* 4. FINANCE-SCOPED MODALS & SHEETS */}
      {activeApp === "FINANCE" && (
        <>
          {isGlobalScannerOpen && (
            <ModuleChunkErrorBoundary
              moduleName="Quét hóa đơn AI"
              variant="modal"
              onClose={() => setIsGlobalScannerOpen(false)}
            >
              <Suspense fallback={null}>
                <LazyReceiptScannerModal
                  isOpen={isGlobalScannerOpen}
                  onClose={() => setIsGlobalScannerOpen(false)}
                  onApplyReceipt={handleApplyGlobalReceipt}
                  onApplyTransactions={(batch) => addTransactionsBatch(batch)}
                />
              </Suspense>
            </ModuleChunkErrorBoundary>
          )}

          {isMobileNumpadOpen && (
            <ModuleChunkErrorBoundary
              moduleName="Nhập nhanh giao dịch"
              variant="modal"
              onClose={() => setIsMobileNumpadOpen(false)}
            >
              <Suspense fallback={null}>
                <LazyMobileNumpadSheet
                  isOpen={isMobileNumpadOpen}
                  onClose={() => setIsMobileNumpadOpen(false)}
                />
              </Suspense>
            </ModuleChunkErrorBoundary>
          )}

          <TransactionFormModal
            isOpen={transactionModalState.isOpen}
            onClose={closeTransactionModal}
            defaultType={transactionModalState.defaultType}
            editTransaction={transactionModalState.editTransaction}
          />
        </>
      )}

      {/* 5. SHARED SYSTEM MODALS, NOTIFICATION SHEET & DRAWER */}
      <MobileNotificationSheet
        isOpen={isMobileNotifOpen}
        onClose={() => setIsMobileNotifOpen(false)}
      />

      <MobileDrawer
        isOpen={isMobileMenuOpen}
        onClose={() => setIsMobileMenuOpen(false)}
      />

      {systemHubState.isOpen && (
        <ModuleChunkErrorBoundary moduleName="Trung tâm Hệ thống" variant="modal">
          <Suspense fallback={null}>
            <LazySystemHubModal
              onOpenBackupModal={() => setIsBackupModalOpen(true)}
              onOpenResetConfirm={() => setIsResetConfirmOpen(true)}
            />
          </Suspense>
        </ModuleChunkErrorBoundary>
      )}

      {isBackupModalOpen && (
        <ModuleChunkErrorBoundary
          moduleName="Sao lưu & Đồng bộ"
          variant="modal"
          onClose={() => setIsBackupModalOpen(false)}
        >
          <Suspense fallback={null}>
            <LazyExportImportModal
              isOpen={isBackupModalOpen}
              onClose={() => setIsBackupModalOpen(false)}
              onOpenResetDemo={() => setIsResetConfirmOpen(true)}
              onOpenPdfReport={() => setIsPdfReportOpen(true)}
            />
          </Suspense>
        </ModuleChunkErrorBoundary>
      )}

      {isPdfReportOpen && (
        <ModuleChunkErrorBoundary
          moduleName="Báo cáo PDF tháng"
          variant="modal"
          onClose={() => setIsPdfReportOpen(false)}
        >
          <Suspense fallback={null}>
            <LazyMonthlyPdfReportModal
              isOpen={isPdfReportOpen}
              onClose={() => setIsPdfReportOpen(false)}
            />
          </Suspense>
        </ModuleChunkErrorBoundary>
      )}

      <ReleaseNotesModal />

      <ConfirmDialog
        isOpen={isResetConfirmOpen}
        title="Đặt lại toàn bộ sổ sách về trạng thái trống?"
        message="Hệ thống sẽ xóa dữ liệu giao dịch hiện tại trong Tổ ấm và đưa sổ sách về trạng thái khởi đầu sạch. Hành động này sẽ đồng bộ lên Cloud nếu đang kết nối."
        confirmLabel="Đặt lại sổ trống"
        cancelLabel="Hủy"
        isDanger={true}
        onConfirm={() => {
          setIsResetConfirmOpen(false);
          if (settings.requireAuthForDangerActions && hasPasscodeProtection) {
            setIsResetStepUpOpen(true);
          } else {
            resetToMockData();
          }
        }}
        onCancel={() => setIsResetConfirmOpen(false)}
      />

      <StepUpAuthModal
        isOpen={isResetStepUpOpen}
        title="Xác thực đặt lại sổ sách"
        description="Thao tác này sẽ đưa sổ sách Tổ ấm về trạng thái trống. Nhập mã Code hoặc Face ID để xác nhận."
        onVerified={() => {
          setIsResetStepUpOpen(false);
          resetToMockData();
        }}
        onCancel={() => setIsResetStepUpOpen(false)}
      />
    </>
  );
}

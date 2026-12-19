"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Sun,
  Moon,
  Lock,
  Download,
  RefreshCw,
  CloudOff,
  AlertTriangle,
  Clock,
  LayoutGrid,
  Eye,
  EyeOff,
  Zap,
  Bot,
  Coins,
  ScanLine,
} from "lucide-react";
import { useFinance } from "@/context/FinanceContext";
import {
  APP_ECOSYSTEM_REGISTRY,
  EcosystemAppId,
  computeEcosystemAlertBadges,
  computeShortestCarouselDelta,
  wrapCarouselIndex,
} from "@/lib/appRegistry";
import {
  FinanceAppIconSvg,
  SkyOneAppIconSvg,
  GoldAppIconSvg,
  InteriorAppIconSvg,
} from "@/components/common/SubAppIcons";
import { CloudAuthModal } from "@/components/auth/CloudAuthModal";
import { computeGoldPortfolioMetrics, formatChiWeight } from "@/lib/goldEngine";
import { calculateScenarioBoq } from "@/lib/interiorBoqEngine";
import { generateMortgageSchedule } from "@/lib/mortgageEngine";
import { formatShortVNDMasked } from "@/lib/formatters";
import { UnifiedNetWorthBanner } from "@/components/dashboard/UnifiedNetWorthBanner";
import { useResponsive } from "@/src/hooks/useResponsive";

export type LauncherQuickAction = "QUICK_ENTRY" | "AI_CFO" | "GOLD_PRICES" | "SCAN_RECEIPT";

interface AppLauncherViewProps {
  onOpenBackupModal: () => void;
  onQuickAction?: (action: LauncherQuickAction) => void;
}

const APP_ICON_MAP: Record<
  EcosystemAppId,
  React.ComponentType<{ className?: string }>
> = {
  FINANCE: FinanceAppIconSvg,
  SKYONE: SkyOneAppIconSvg,
  GOLD: GoldAppIconSvg,
  INTERIOR: InteriorAppIconSvg,
};

const ACCENT_STYLES: Record<
  "blue" | "indigo" | "amber" | "teal",
  {
    activeBorder: string;
    metricText: string;
    ctaText: string;
    dotBg: string;
    iconGlow: string;
    quickJumpText: string;
  }
> = {
  blue: {
    activeBorder: "border-blue-500/75 dark:border-blue-400/70 ring-1 ring-blue-500/20",
    metricText: "text-blue-700 dark:text-blue-300",
    ctaText: "text-[#1E3A8A] dark:text-blue-400",
    dotBg: "bg-blue-600 dark:bg-blue-400",
    iconGlow: "bg-blue-50/70 dark:bg-blue-950/40 border-blue-200/70 dark:border-blue-800/60",
    quickJumpText: "text-[#1E3A8A] dark:text-blue-300",
  },
  amber: {
    activeBorder: "border-amber-500/75 dark:border-amber-400/70 ring-1 ring-amber-500/20",
    metricText: "text-amber-700 dark:text-amber-300",
    ctaText: "text-amber-800 dark:text-amber-300",
    dotBg: "bg-amber-500 dark:bg-amber-400",
    iconGlow: "bg-amber-50/70 dark:bg-amber-950/40 border-amber-200/70 dark:border-amber-800/60",
    quickJumpText: "text-amber-800 dark:text-amber-300",
  },
  indigo: {
    activeBorder: "border-indigo-500/75 dark:border-indigo-400/70 ring-1 ring-indigo-500/20",
    metricText: "text-indigo-700 dark:text-indigo-300",
    ctaText: "text-[#312E81] dark:text-indigo-300",
    dotBg: "bg-indigo-600 dark:bg-indigo-400",
    iconGlow: "bg-indigo-50/70 dark:bg-indigo-950/40 border-indigo-200/70 dark:border-indigo-800/60",
    quickJumpText: "text-[#312E81] dark:text-indigo-300",
  },
  teal: {
    activeBorder: "border-teal-500/75 dark:border-teal-400/70 ring-1 ring-teal-500/20",
    metricText: "text-teal-700 dark:text-teal-300",
    ctaText: "text-teal-800 dark:text-teal-300",
    dotBg: "bg-teal-600 dark:bg-teal-400",
    iconGlow: "bg-teal-50/70 dark:bg-teal-950/40 border-teal-200/70 dark:border-teal-800/60",
    quickJumpText: "text-teal-800 dark:text-teal-300",
  },
};

export function AppLauncherView({
  onOpenBackupModal,
  onQuickAction,
}: AppLauncherViewProps) {
  const {
    settings,
    summary,
    todaySpentInfo,
    skyoneLoan,
    goldPortfolio,
    interiorStudio,
    budgetSummary,
    isPrivacyMode,
    togglePrivacyMode,
    switchSubApp,
    openSystemHub,
    themeMode,
    toggleThemeMode,
    isSupabaseEnvReady,
    cloudUser,
    isCloudConnected,
    isSyncing,
    lastSyncedAt,
    pendingOutboxCount,
    syncWithCloud,
    hasPasscodeProtection,
    lockApp,
  } = useFinance();

  const { isMobile, isTablet } = useResponsive();
  const prefersReducedMotion = useReducedMotion();

  const [isCloudAuthModalOpen, setIsCloudAuthModalOpen] = useState(false);
  const [virtualIndex, setVirtualIndex] = useState<number>(0);
  const [dragOffset, setDragOffset] = useState<number>(0);
  const [isDragging, setIsDragging] = useState<boolean>(false);

  const pointerStateRef = useRef<{
    active: boolean;
    pointerId: number | null;
    startX: number;
    startY: number;
    startTime: number;
    lockedHorizontal: boolean | null;
  }>({
    active: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    startTime: 0,
    lockedHorizontal: null,
  });
  const suppressClickUntilRef = useRef<number>(0);

  const totalCards = APP_ECOSYSTEM_REGISTRY.length;
  const activeIndex = wrapCarouselIndex(virtualIndex, totalCards);

  const ecosystemBadges = useMemo(
    () =>
      computeEcosystemAlertBadges({
        skyoneLoan,
        goldPortfolio,
        interiorStudio,
        budgetItems: budgetSummary.items,
      }),
    [skyoneLoan, goldPortfolio, interiorStudio, budgetSummary.items]
  );

  const goldMetrics = useMemo(
    () => computeGoldPortfolioMetrics(goldPortfolio),
    [goldPortfolio]
  );

  const skyoneSchedule = useMemo(
    () => generateMortgageSchedule(skyoneLoan),
    [skyoneLoan]
  );

  const activeInteriorSummary = useMemo(() => {
    const activeScenario =
      interiorStudio.scenarios.find((s) => s.id === interiorStudio.activeScenarioId) ||
      interiorStudio.scenarios[0];
    if (!activeScenario) return null;
    return {
      scenario: activeScenario,
      boq: calculateScenarioBoq(activeScenario),
    };
  }, [interiorStudio]);

  const liveMetricsByApp = useMemo<Record<EcosystemAppId, string>>(() => {
    const monthlyExpenseStr = formatShortVNDMasked(summary.monthlyExpense, isPrivacyMode);
    const financeLine =
      budgetSummary.dailyAllowance > 0
        ? `Chi tháng ${monthlyExpenseStr} · Còn hôm nay ${formatShortVNDMasked(
            Math.max(0, budgetSummary.dailyAllowance - todaySpentInfo.amount),
            isPrivacyMode
          )}`
        : `Chi tháng ${monthlyExpenseStr} · Thu tháng ${formatShortVNDMasked(
            summary.monthlyIncome,
            isPrivacyMode
          )}`;

    const goldLine = `${formatChiWeight(
      goldMetrics.totalRemainingChi,
      isPrivacyMode
    )} · Bid ${formatShortVNDMasked(goldMetrics.totalLiquidationValueBid, isPrivacyMode)}`;

    let skyoneLine = "Hợp đồng vay căn hộ BIDV";
    if (skyoneSchedule.remainingBalance <= 0) {
      skyoneLine = "Đã tất toán · Vốn chủ 100%";
    } else if (skyoneSchedule.nextUnpaidInstallment) {
      skyoneLine = `Còn ${skyoneSchedule.unpaidCount} kỳ · Kỳ tới ${formatShortVNDMasked(
        skyoneSchedule.nextUnpaidInstallment.totalPayment,
        isPrivacyMode
      )}`;
    } else {
      skyoneLine = `Dư nợ ${formatShortVNDMasked(
        skyoneSchedule.remainingBalance,
        isPrivacyMode
      )} · Đáo hạn 08/2028`;
    }

    let interiorLine = "Chưa có kịch bản thiết kế";
    if (activeInteriorSummary) {
      const boqTotalStr = formatShortVNDMasked(
        activeInteriorSummary.boq.grandTotalWithContingency,
        isPrivacyMode
      );
      interiorLine =
        activeInteriorSummary.boq.budgetStatus === "OVER_BUDGET"
          ? `${activeInteriorSummary.scenario.shortLabel} · BOQ ${boqTotalStr} / trần ${formatShortVNDMasked(
              activeInteriorSummary.boq.targetBudgetMaxVnd,
              isPrivacyMode
            )}`
          : `${activeInteriorSummary.scenario.shortLabel} · BOQ ${boqTotalStr}`;
    }

    return {
      FINANCE: financeLine,
      GOLD: goldLine,
      SKYONE: skyoneLine,
      INTERIOR: interiorLine,
    };
  }, [
    summary.monthlyExpense,
    summary.monthlyIncome,
    budgetSummary.dailyAllowance,
    todaySpentInfo.amount,
    goldMetrics.totalRemainingChi,
    goldMetrics.totalLiquidationValueBid,
    skyoneSchedule,
    activeInteriorSummary,
    isPrivacyMode,
  ]);

  const handleOpenSubApp = useCallback(
    (appId: EcosystemAppId) => {
      switchSubApp(appId, { restoreLastTab: true });
    },
    [switchSubApp]
  );

  const stepBy = useCallback(
    (delta: number) => {
      if (delta === 0) return;
      setVirtualIndex((prev) => prev + delta);
    },
    []
  );

  const selectIndex = useCallback(
    (targetIndex: number) => {
      const normalizedTarget = wrapCarouselIndex(targetIndex, totalCards);
      const delta = computeShortestCarouselDelta(activeIndex, normalizedTarget, totalCards);
      if (delta !== 0) {
        stepBy(delta);
      }
    },
    [activeIndex, stepBy, totalCards]
  );

  // Điều hướng bàn phím ArrowLeft / ArrowRight liên tục 2 chiều (tôn trọng các input & Alt shortcuts)
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (isCloudAuthModalOpen) return;
      if (event.altKey || event.ctrlKey || event.metaKey) return;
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

      if (event.key === "ArrowLeft") {
        event.preventDefault();
        stepBy(-1);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        stepBy(1);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isCloudAuthModalOpen, stepBy]);

  const dragUnitPx = isMobile ? 160 : isTablet ? 210 : 240;
  const step1Px = isMobile ? 82 : isTablet ? 172 : 208;
  const step2Px = isMobile ? 52 : isTablet ? 92 : 114;

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    pointerStateRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startTime: performance.now(),
      lockedHorizontal: null,
    };
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const state = pointerStateRef.current;
    if (!state.active || state.pointerId !== e.pointerId) return;

    const dx = e.clientX - state.startX;
    const dy = e.clientY - state.startY;

    if (state.lockedHorizontal === null) {
      if (Math.hypot(dx, dy) < 8) return;
      if (Math.abs(dx) > Math.abs(dy) * 1.1) {
        state.lockedHorizontal = true;
        setIsDragging(true);
      } else {
        state.lockedHorizontal = false;
        state.active = false;
        return;
      }
    }

    if (state.lockedHorizontal) {
      setDragOffset(Math.max(-dragUnitPx * 1.75, Math.min(dragUnitPx * 1.75, dx)));
    }
  };

  const finishStagePointer = (e: React.PointerEvent<HTMLDivElement>) => {
    const state = pointerStateRef.current;
    if (!state.active || state.pointerId !== e.pointerId) return;

    const dx = e.clientX - state.startX;
    const dt = Math.max(16, performance.now() - state.startTime);
    const velocity = dx / dt;
    const wasLockedHorizontal = state.lockedHorizontal === true;

    pointerStateRef.current.active = false;
    pointerStateRef.current.pointerId = null;
    pointerStateRef.current.lockedHorizontal = null;

    if (wasLockedHorizontal) {
      suppressClickUntilRef.current = performance.now() + 90;
      if (Math.abs(dx) >= dragUnitPx * 1.35) {
        const multiSteps = Math.max(-2, Math.min(2, Math.round(-dx / dragUnitPx)));
        stepBy(multiSteps);
      } else if (dx <= -42 || velocity <= -0.35) {
        stepBy(1);
      } else if (dx >= 42 || velocity >= 0.35) {
        stepBy(-1);
      }
    }

    setIsDragging(false);
    setDragOffset(0);
  };

  const handleCardClick = (relOffset: number, appId: EcosystemAppId) => {
    if (performance.now() < suppressClickUntilRef.current) return;
    if (relOffset === 0) {
      handleOpenSubApp(appId);
    } else {
      stepBy(relOffset);
    }
  };

  const activeAppDef = APP_ECOSYSTEM_REGISTRY[activeIndex] || APP_ECOSYSTEM_REGISTRY[0];
  const dragProgressDelta = dragOffset / dragUnitPx;
  const visibleVirtualSlots = useMemo(
    () => [-3, -2, -1, 0, 1, 2, 3].map((rel) => virtualIndex + rel),
    [virtualIndex]
  );

  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)] flex flex-col transition-colors duration-200">
      {/* Top Utility Header (Mobile: tối giản · Desktop: đầy đủ) */}
      <header className="bg-[#FFFFFF] dark:bg-[#0B1220] md:bg-white/95 md:dark:bg-slate-900/95 md:backdrop-blur-md border-b border-[var(--border-subtle)] sticky top-0 z-30 pt-safe">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-[#0F172A] dark:bg-blue-600 text-white flex items-center justify-center shrink-0">
              <LayoutGrid className="w-4 h-4" />
            </div>
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-display text-base sm:text-lg font-black tracking-tight text-[var(--heading)] whitespace-nowrap shrink-0">
                HOME MONI
              </span>
              <span
                className="hidden sm:inline text-slate-300 dark:text-slate-700"
                aria-hidden="true"
              >
                ·
              </span>
              <span className="hidden sm:inline text-xs font-semibold text-slate-500 dark:text-slate-400 truncate">
                {settings.husbandName} &amp; {settings.wifeName}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isCloudConnected ? (
              <button
                type="button"
                onClick={() => syncWithCloud()}
                title={
                  lastSyncedAt
                    ? `Cloud Sync · Bấm để đồng bộ (Lần cuối: ${lastSyncedAt.toLocaleTimeString("vi-VN")})`
                    : "Cloud Sync · Bấm để đồng bộ"
                }
                className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 cursor-pointer whitespace-nowrap shrink-0"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? "animate-spin" : ""}`} />
                <span>
                  {isSyncing
                    ? "Đang đồng bộ..."
                    : pendingOutboxCount > 0
                      ? `Chờ đẩy (${pendingOutboxCount})`
                      : "Cloud Sync"}
                </span>
              </button>
            ) : isSupabaseEnvReady ? (
              <button
                type="button"
                onClick={() => setIsCloudAuthModalOpen(true)}
                className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 cursor-pointer whitespace-nowrap shrink-0"
              >
                <CloudOff className="w-3.5 h-3.5" />
                <span>{cloudUser ? "Ghép Tổ ấm" : "Đăng nhập Cloud"}</span>
              </button>
            ) : (
              <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700 whitespace-nowrap shrink-0">
                <CloudOff className="w-3.5 h-3.5" />
                <span>Local</span>
              </span>
            )}

            <button
              type="button"
              onClick={onOpenBackupModal}
              title="Sao lưu & Khôi phục JSON"
              aria-label="Sao lưu & Khôi phục JSON"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-[#DCE4EE] dark:border-slate-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Sao lưu</span>
            </button>

            <button
              type="button"
              onClick={(e) => {
                toggleThemeMode(e);
              }}
              data-testid="launcher-theme-toggle"
              aria-label={themeMode === "dark" ? "Chuyển sang Light Mode" : "Chuyển sang Dark Mode"}
              title={themeMode === "dark" ? "Chuyển sang Light Mode" : "Chuyển sang Dark Mode"}
              className="w-9 h-9 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-[#DCE4EE] dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-amber-300 transition-colors cursor-pointer shrink-0"
            >
              {themeMode === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => {
                togglePrivacyMode();
              }}
              data-testid="launcher-privacy-toggle"
              aria-label={isPrivacyMode ? "Hiện số tiền" : "Ẩn số tiền nhạy cảm"}
              title={isPrivacyMode ? "Bấm để hiện số tiền trong phiên này" : "Ẩn số tiền nhạy cảm"}
              className={`w-9 h-9 rounded-lg border flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                isPrivacyMode
                  ? "bg-amber-50 dark:bg-amber-950/60 border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/60"
                  : "bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border-[#DCE4EE] dark:border-slate-700 text-slate-600 dark:text-slate-300"
              }`}
            >
              {isPrivacyMode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>

            {hasPasscodeProtection && (
              <button
                type="button"
                onClick={() => {
                  lockApp();
                }}
                aria-label="Khóa ứng dụng"
                title="Khóa ứng dụng (/login)"
                className="w-9 h-9 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-[#DCE4EE] dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 transition-colors cursor-pointer shrink-0"
              >
                <Lock className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Unified Hub */}
      <main
        id="main-content"
        tabIndex={-1}
        className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-3 sm:py-7 flex flex-col justify-between sm:justify-center outline-none"
      >
        <div className="space-y-3 sm:space-y-5">
          {/* Desktop/Tablet Title */}
          <div className="hidden sm:block text-center space-y-1">
            <h1 className="font-display text-2xl lg:text-3xl font-black text-[var(--heading)] tracking-tight text-balance">
              Chọn không gian làm việc
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              Hệ sinh thái tài chính hợp nhất 4 phân hệ chuyên sâu của gia đình.
            </p>
          </div>

          {/* Tổng Gia Sản Hộ Gia Đình Hợp Nhất (Mobile mặc định thu gọn 4 khối, bấm để mở rộng) */}
          <UnifiedNetWorthBanner
            compact
            showPrivacyToggle
            collapsibleBreakdownOnMobile
          />

          {/* Thao tác nhanh 1 chạm */}
          <section aria-label="Thao tác nhanh" className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {(
              [
                {
                  id: "QUICK_ENTRY" as const,
                  label: "Ghi nhanh 3s",
                  icon: Zap,
                  toneCls:
                    "bg-blue-50/90 dark:bg-blue-950/50 border-blue-200/80 dark:border-blue-800/70 text-[#1E3A8A] dark:text-blue-200 hover:bg-blue-100/80 dark:hover:bg-blue-900/50",
                  iconCls: "text-blue-600 dark:text-blue-400",
                },
                {
                  id: "AI_CFO" as const,
                  label: "Hỏi AI CFO",
                  icon: Bot,
                  toneCls:
                    "bg-indigo-50/90 dark:bg-indigo-950/50 border-indigo-200/80 dark:border-indigo-800/70 text-[#312E81] dark:text-indigo-200 hover:bg-indigo-100/80 dark:hover:bg-indigo-900/50",
                  iconCls: "text-indigo-600 dark:text-indigo-400",
                },
                {
                  id: "GOLD_PRICES" as const,
                  label: "Giá Vàng 9999",
                  icon: Coins,
                  toneCls:
                    "bg-amber-50/90 dark:bg-amber-950/50 border-amber-200/80 dark:border-amber-800/70 text-amber-900 dark:text-amber-200 hover:bg-amber-100/80 dark:hover:bg-amber-900/50",
                  iconCls: "text-amber-600 dark:text-amber-400",
                },
                {
                  id: "SCAN_RECEIPT" as const,
                  label: "Quét hóa đơn",
                  icon: ScanLine,
                  toneCls:
                    "bg-emerald-50/90 dark:bg-emerald-950/50 border-emerald-200/80 dark:border-emerald-800/70 text-emerald-900 dark:text-emerald-200 hover:bg-emerald-100/80 dark:hover:bg-emerald-900/50",
                  iconCls: "text-emerald-600 dark:text-emerald-400",
                },
              ] as const
            ).map((qa) => {
              const QaIcon = qa.icon;
              return (
                <button
                  key={qa.id}
                  type="button"
                  data-testid={`launcher-qa-${qa.id.toLowerCase()}`}
                  onClick={() => {
                    if (onQuickAction) {
                      onQuickAction(qa.id);
                    } else if (qa.id === "GOLD_PRICES") {
                      switchSubApp("GOLD", { goldTab: "PRICES" });
                    } else {
                      switchSubApp("FINANCE", { financeTab: "overview" });
                    }
                  }}
                  className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs font-extrabold inline-flex items-center justify-center gap-2 transition-colors tap-spring cursor-pointer ${qa.toneCls}`}
                >
                  <QaIcon className={`w-4 h-4 shrink-0 ${qa.iconCls}`} />
                  <span className="truncate">{qa.label}</span>
                </button>
              );
            })}
          </section>

          {/* Unified Depth Peek Carousel Stage (Mobile & Desktop share identical visual language) */}
          <section
            aria-label="Danh sách phân hệ HOME MONI"
            className="pt-1 sm:pt-2"
          >
            <div
              onPointerDown={handleStagePointerDown}
              onPointerMove={handleStagePointerMove}
              onPointerUp={finishStagePointer}
              onPointerCancel={finishStagePointer}
              className="relative -mx-4 sm:mx-0 h-[258px] sm:h-[292px] flex items-center justify-center overflow-hidden select-none touch-pan-y [perspective:1200px]"
            >
              {/* Desktop/Tablet Prev Button (Continuous Loop) */}
              <button
                type="button"
                onClick={() => stepBy(-1)}
                aria-label="Chuyển sang phân hệ trước"
                className="hidden sm:flex absolute left-1 lg:left-2 z-40 w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl bg-[var(--surface)]/95 hover:bg-[var(--surface)] border border-[var(--border-subtle)] text-slate-700 dark:text-slate-200 shadow-sm items-center justify-center transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>

              {/* Desktop/Tablet Next Button (Continuous Loop) */}
              <button
                type="button"
                onClick={() => stepBy(1)}
                aria-label="Chuyển sang phân hệ tiếp theo"
                className="hidden sm:flex absolute right-1 lg:right-2 z-40 w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl bg-[var(--surface)]/95 hover:bg-[var(--surface)] border border-[var(--border-subtle)] text-slate-700 dark:text-slate-200 shadow-sm items-center justify-center transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                <ChevronRight className="w-5 h-5" />
              </button>

              {visibleVirtualSlots.map((slot) => {
                const index = wrapCarouselIndex(slot, totalCards);
                const app = APP_ECOSYSTEM_REGISTRY[index];
                const IconComponent = APP_ICON_MAP[app.id];
                const accent = ACCENT_STYLES[app.accentTone];
                const appBadge = ecosystemBadges[app.id];
                const displayTitle = app.id === "SKYONE" ? skyoneLoan.projectName : app.title;

                const relOffset = slot - virtualIndex;
                const progressOffset = relOffset + dragProgressDelta;
                const absDist = Math.abs(progressOffset);
                const sign = progressOffset >= 0 ? 1 : -1;

                const translateX =
                  absDist <= 1
                    ? progressOffset * step1Px
                    : sign * (step1Px + (absDist - 1) * step2Px);

                const scale = Math.max(0.56, 1 - absDist * 0.14);
                const opacity =
                  absDist <= 2
                    ? Math.max(0.26, 1 - absDist * 0.37)
                    : Math.max(0, 0.26 * (1 - (absDist - 2) / 0.65));
                const rotateY =
                  prefersReducedMotion || isMobile
                    ? 0
                    : Math.max(-9, Math.min(9, -progressOffset * 4.5));
                const blurPx =
                  prefersReducedMotion || absDist < 0.15
                    ? 0
                    : Math.min(1.5, absDist * 0.65);
                const zIndex = 30 - Math.round(absDist * 10);
                const isCenter = relOffset === 0;
                const isCanonicalSlot = relOffset >= -1 && relOffset <= 2;
                const isEdgeBuffer = absDist > 2.2;

                return (
                  <motion.button
                    key={slot}
                    type="button"
                    data-testid={
                      isCanonicalSlot ? `launcher-card-${app.testIdKey}` : undefined
                    }
                    aria-current={isCenter ? "true" : undefined}
                    aria-hidden={!isCanonicalSlot ? true : undefined}
                    tabIndex={!isCanonicalSlot ? -1 : undefined}
                    onClick={() => handleCardClick(relOffset, app.id)}
                    initial={false}
                    animate={{
                      x: translateX,
                      scale,
                      opacity,
                      rotateY,
                      filter: blurPx > 0 ? `blur(${blurPx.toFixed(2)}px)` : "blur(0px)",
                    }}
                    transition={
                      isDragging
                        ? { duration: 0 }
                        : prefersReducedMotion
                          ? { duration: 0.12 }
                          : { type: "spring", stiffness: 360, damping: 32, mass: 0.8 }
                    }
                    style={{ zIndex }}
                    className={`group absolute w-[min(74vw,288px)] sm:w-[348px] lg:w-[376px] h-[238px] sm:h-[268px] rounded-2xl border p-5 sm:p-6 text-center flex flex-col items-center justify-between focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                      isEdgeBuffer ? "pointer-events-none" : "cursor-pointer"
                    } ${
                      isCenter
                        ? `bg-[var(--surface)] ${accent.activeBorder} shadow-lg shadow-slate-900/8 dark:shadow-black/40`
                        : "bg-[var(--surface-muted)] border-[var(--border-subtle)] shadow-sm hover:brightness-105"
                    }`}
                  >
                    {/* Shortcut Keycap (Desktop/Tablet only) */}
                    <kbd
                      aria-label={`Phím tắt ${app.shortcutLabel}`}
                      className="hidden sm:inline-block absolute top-3.5 right-3.5 px-1.5 py-0.5 text-[10px] font-mono font-bold text-slate-400 dark:text-slate-500 bg-[var(--surface-muted)] border border-[var(--border-hairline)] rounded"
                    >
                      {app.shortcutLabel}
                    </kbd>

                    {/* Icon + Title + Concise Description + Unified Live Metric + Alert */}
                    <div className="flex flex-col items-center space-y-2.5 sm:space-y-3 w-full min-w-0">
                      <motion.div
                        animate={{
                          scale: isCenter && !prefersReducedMotion ? 1.04 : 0.96,
                        }}
                        transition={
                          prefersReducedMotion
                            ? { duration: 0.1 }
                            : { type: "spring", stiffness: 380, damping: 26 }
                        }
                        className={`w-14 h-14 sm:w-16 sm:h-16 rounded-2xl border flex items-center justify-center shrink-0 transition-colors ${
                          isCenter
                            ? accent.iconGlow
                            : "bg-[var(--surface)] border-[var(--border-hairline)]"
                        }`}
                      >
                        <IconComponent className="w-10 h-10 sm:w-12 sm:h-12" />
                      </motion.div>

                      <div className="space-y-1 w-full min-w-0">
                        <h2 className="font-display text-base sm:text-xl font-black text-[var(--heading)] text-balance truncate">
                          {displayTitle}
                        </h2>
                        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-snug line-clamp-2">
                          {app.launcherDescription}
                        </p>
                      </div>

                      <div className="space-y-1 w-full min-w-0">
                        <p
                          className={`text-xs font-bold tabular-nums truncate ${accent.metricText}`}
                        >
                          {liveMetricsByApp[app.id]}
                        </p>

                        {appBadge ? (
                          <p
                            data-testid={`launcher-badge-${app.testIdKey}`}
                            className={`inline-flex items-center justify-center gap-1 text-[11px] font-bold tabular-nums max-w-full ${
                              appBadge.severity === "danger"
                                ? "text-rose-700 dark:text-rose-300"
                                : "text-amber-700 dark:text-amber-300"
                            }`}
                          >
                            {appBadge.severity === "danger" ? (
                              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                            ) : (
                              <Clock className="w-3.5 h-3.5 shrink-0" />
                            )}
                            <span className="truncate">
                              {isMobile ? appBadge.compactLabel : appBadge.detailLabel}
                            </span>
                          </p>
                        ) : (
                          <p
                            aria-hidden="true"
                            className="text-[11px] text-transparent select-none"
                          >
                            ·
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Clear Action Affordance */}
                    <span
                      className={`inline-flex items-center gap-1.5 text-xs font-bold whitespace-nowrap shrink-0 transition-transform duration-150 ${
                        isCenter
                          ? `${accent.ctaText} group-hover:translate-x-0.5`
                          : "text-slate-400 dark:text-slate-500"
                      }`}
                    >
                      <span>{isCenter ? app.ctaLabel : "Chạm để chọn"}</span>
                      {isCenter && <ArrowRight className="w-3.5 h-3.5" />}
                    </span>
                  </motion.button>
                );
              })}
            </div>

            {/* Morphing Pagination Dots */}
            <div
              className="flex items-center justify-center gap-1.5 mt-1"
              aria-label="Vị trí phân hệ đang chọn"
            >
              {APP_ECOSYSTEM_REGISTRY.map((app, index) => {
                const isSelected = index === activeIndex;
                const dotColor = ACCENT_STYLES[app.accentTone].dotBg;
                return (
                  <button
                    key={app.id}
                    type="button"
                    onClick={() => selectIndex(index)}
                    aria-label={`Chọn ${app.title}`}
                    aria-pressed={isSelected}
                    className="min-w-[28px] min-h-[32px] flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-md"
                  >
                    <motion.span
                      animate={{
                        width: isSelected ? 22 : 6,
                        opacity: isSelected ? 1 : 0.45,
                      }}
                      transition={
                        prefersReducedMotion
                          ? { duration: 0.1 }
                          : { type: "spring", stiffness: 420, damping: 30 }
                      }
                      className={`h-1.5 rounded-full block ${
                        isSelected ? dotColor : "bg-slate-400 dark:bg-slate-600"
                      }`}
                    />
                  </button>
                );
              })}
            </div>

            {/* Quick-Jump Segmented Control (1 chạm tới thẻ 1..4 + chỉ báo cảnh báo thật) */}
            <div className="mt-1.5 flex justify-center">
              <div
                role="tablist"
                aria-label="Chuyển nhanh giữa 4 phân hệ"
                className="inline-grid grid-cols-4 gap-1 p-1 rounded-xl bg-[var(--surface-muted)] border border-[var(--border-subtle)] w-full max-w-md sm:max-w-lg"
              >
                {APP_ECOSYSTEM_REGISTRY.map((app, index) => {
                  const isSelected = index === activeIndex;
                  const appBadge = ecosystemBadges[app.id];
                  const accent = ACCENT_STYLES[app.accentTone];

                  return (
                    <button
                      key={app.id}
                      type="button"
                      role="tab"
                      aria-selected={isSelected}
                      data-testid={`launcher-quickjump-${app.testIdKey}`}
                      onClick={() => selectIndex(index)}
                      className={`relative min-h-[38px] sm:min-h-[40px] px-2 rounded-lg text-[11px] sm:text-xs font-bold transition-colors cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                        isSelected
                          ? accent.quickJumpText
                          : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
                      }`}
                    >
                      {isSelected && (
                        <motion.span
                          layoutId="launcher-quickjump-pill"
                          transition={
                            prefersReducedMotion
                              ? { duration: 0.1 }
                              : { type: "spring", stiffness: 420, damping: 32 }
                          }
                          className="absolute inset-0 rounded-lg bg-[var(--surface)] border border-[var(--border-subtle)] shadow-2xs"
                        />
                      )}
                      <span className="relative z-10 truncate">{app.shortTitle}</span>
                      {appBadge && (
                        <span
                          title={appBadge.compactLabel}
                          aria-label={appBadge.compactLabel}
                          className={`relative z-10 w-1.5 h-1.5 rounded-full shrink-0 ${
                            appBadge.severity === "danger" ? "bg-rose-500" : "bg-amber-500"
                          }`}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>
        </div>

        {/* Quiet Shared Workspace Links */}
        <footer className="mt-4 sm:mt-8 pt-3 sm:pt-4 border-t border-[var(--border-hairline)] flex flex-wrap items-center justify-center sm:justify-between gap-2 sm:gap-3 text-xs text-slate-500 dark:text-slate-400">
          <span className="hidden sm:inline">
            Dùng <kbd className="font-mono font-bold">Alt+1..4</kbd> mở nhanh{" "}
            <span className="text-slate-400 dark:text-slate-600">·</span>{" "}
            <kbd className="font-mono font-bold">← / →</kbd> đổi thẻ ({activeAppDef.shortTitle}){" "}
            <span className="text-slate-400 dark:text-slate-600">·</span>{" "}
            <kbd className="font-mono font-bold">Alt+M</kbd> lưới 9 chấm.
          </span>
          <div className="flex items-center justify-center sm:justify-end gap-3 sm:gap-5 font-semibold w-full sm:w-auto">
            <button
              type="button"
              onClick={() => {
                openSystemHub("data_admin");
              }}
              className="min-h-[44px] sm:min-h-0 px-1.5 inline-flex items-center hover:text-[#0F172A] dark:hover:text-slate-100 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              Quản trị Dữ liệu
            </button>
            <button
              type="button"
              onClick={() => {
                openSystemHub("settings");
              }}
              className="min-h-[44px] sm:min-h-0 px-1.5 inline-flex items-center hover:text-[#0F172A] dark:hover:text-slate-100 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              Cài đặt &amp; Bảo mật
            </button>
            <button
              type="button"
              onClick={() => {
                openSystemHub("guide");
              }}
              className="min-h-[44px] sm:min-h-0 px-1.5 inline-flex items-center hover:text-[#0F172A] dark:hover:text-slate-100 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              Cẩm nang tổ ấm
            </button>
          </div>
        </footer>
      </main>

      <CloudAuthModal
        isOpen={isCloudAuthModalOpen}
        onClose={() => setIsCloudAuthModalOpen(false)}
        onOpenFamilyHub={() => openSystemHub("familyhub")}
      />
    </div>
  );
}

"use client";

import React, { useEffect, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Settings,
  ArrowUpRight,
} from "lucide-react";
import { EcosystemAppId } from "@/lib/appRegistry";
import { useFinance } from "@/context/FinanceContext";
import { usePWAUpdate } from "@/context/PWAUpdateContext";
import { useResponsive } from "@/src/hooks/useResponsive";
import { APP_VERSION } from "@/constants/appVersion";
import { AppSwitcherWaffle } from "@/components/common/AppSwitcherWaffle";
import { SUB_APP_THEMES } from "./subAppTheme";

export interface UnifiedSidebarNavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  isActive: boolean;
  onClick: () => void;
  testId?: string;
  badge?: {
    text: string;
    variant: "warning" | "danger" | "info";
  };
}

export interface UnifiedSidebarGroup {
  title?: string;
  items: UnifiedSidebarNavItem[];
}

export interface UnifiedSidebarBridge {
  label: string;
  dotClass: string;
  onClick: () => void;
}

interface UnifiedSidebarProps {
  appId: EcosystemAppId;
  brandTitle?: string;
  brandSubtitle?: string;
  liveMetricCard?: React.ReactNode;
  groups: UnifiedSidebarGroup[];
  bridges?: UnifiedSidebarBridge[];
  navAriaLabel?: string;
}

const SIDEBAR_COLLAPSED_STORAGE_KEY = "HOME_MONI_SIDEBAR_COLLAPSED";

export function UnifiedSidebar({
  appId,
  brandTitle,
  brandSubtitle,
  liveMetricCard,
  groups,
  bridges,
  navAriaLabel,
}: UnifiedSidebarProps) {
  const { openSystemHub } = useFinance();
  const { hasUpdate } = usePWAUpdate();
  const { isCompact } = useResponsive();
  const theme = SUB_APP_THEMES[appId];
  const BrandIconSvg = theme.IconSvg;

  const [isCollapsed, setIsCollapsed] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(SIDEBAR_COLLAPSED_STORAGE_KEY);
      if (saved !== null) {
        setIsCollapsed(saved === "true");
      } else {
        setIsCollapsed(isCompact);
      }
    } catch {
      setIsCollapsed(isCompact);
    }
  }, [isCompact]);

  const toggleCollapse = () => {
    const nextState = !isCollapsed;
    setIsCollapsed(nextState);
    try {
      localStorage.setItem(SIDEBAR_COLLAPSED_STORAGE_KEY, String(nextState));
    } catch {
      // ignore storage quota errors
    }
  };

  const handleOpenSettings = () => {
    openSystemHub("settings");
  };

  return (
    <aside
      className={`hidden md:flex flex-col sticky top-0 h-screen pt-safe pb-safe select-none transition-all duration-200 relative z-30 shrink-0 ${
        theme.sidebarBg
      } ${theme.sidebarBorder} text-white ${isCollapsed ? "w-20" : "w-64"}`}
    >
      {/* Floating Edge Collapse Toggle */}
      <button
        type="button"
        onClick={toggleCollapse}
        aria-label={isCollapsed ? "Mở rộng thanh bên" : "Thu gọn thanh bên"}
        title={isCollapsed ? "Mở rộng menu" : "Thu gọn menu"}
        className={`absolute -right-3.5 top-7 z-40 w-7 h-7 rounded-full border-2 border-white dark:border-slate-900 flex items-center justify-center shadow-md hover:scale-105 active:scale-95 transition-transform cursor-pointer ${theme.sidebarCollapseBtn}`}
      >
        {isCollapsed ? (
          <ChevronRight className="w-4 h-4" />
        ) : (
          <ChevronLeft className="w-4 h-4" />
        )}
      </button>

      {/* 1. Brand Header */}
      <div
        className={`h-20 flex items-center px-4 shrink-0 ${theme.sidebarHeaderBorder} ${
          isCollapsed ? "justify-center" : "justify-between"
        }`}
      >
        <div className="flex items-center gap-3 overflow-hidden">
          <div
            className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${theme.sidebarIconBox}`}
          >
            <BrandIconSvg className="w-7 h-7" />
          </div>
          {!isCollapsed && (
            <div className="min-w-0">
              <span className="font-display font-extrabold text-base tracking-tight text-white block truncate leading-tight">
                {brandTitle || theme.brandTitle}
              </span>
              <span
                className={`text-[11px] font-semibold block truncate mt-0.5 ${theme.sidebarSubtitleText}`}
              >
                {brandSubtitle || theme.brandSubtitle}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Scrollable Middle Region */}
      <div className="flex-1 min-h-0 overflow-y-auto flex flex-col">
        {/* 2. Live Metric Card (Expanded Mode Only) */}
        {!isCollapsed && liveMetricCard && (
          <div className={`mx-3.5 mt-3.5 p-3.5 rounded-xl shrink-0 ${theme.sidebarLiveCard}`}>
            {liveMetricCard}
          </div>
        )}

        {/* 3. Unified 1-Line Navigation Groups */}
        <nav
          aria-label={navAriaLabel || `Điều hướng ${brandTitle || theme.brandTitle}`}
          className="px-3 py-4 space-y-5 flex-1"
        >
          {groups.map((group, gIdx) => (
            <div key={gIdx} className="space-y-1">
              {!isCollapsed && group.title && (
                <h4
                  className={`px-3 text-[10px] font-bold uppercase tracking-wider mb-1.5 ${theme.sidebarSectionLabel}`}
                >
                  {group.title}
                </h4>
              )}

              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.id} className="relative group">
                    <button
                      type="button"
                      data-testid={item.testId}
                      onClick={item.onClick}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-[13px] font-semibold transition-colors duration-150 cursor-pointer ${
                        theme.focusRing
                      } ${
                        item.isActive ? theme.sidebarNavActive : theme.sidebarNavInactive
                      } ${isCollapsed ? "justify-center px-0" : ""}`}
                    >
                      <Icon
                        className={`w-[18px] h-[18px] shrink-0 ${
                          item.isActive
                            ? theme.sidebarNavIconActive
                            : theme.sidebarNavIconInactive
                        }`}
                      />
                      {!isCollapsed && (
                        <span className="truncate flex-1 text-left whitespace-nowrap">
                          {item.label}
                        </span>
                      )}
                      {!isCollapsed && item.badge && (
                        <span
                          className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md shrink-0 tabular-nums ${
                            item.badge.variant === "danger"
                              ? "bg-rose-500 text-white"
                              : item.badge.variant === "warning"
                              ? "bg-amber-400 text-stone-950"
                              : "bg-white/15 text-white"
                          }`}
                        >
                          {item.badge.text}
                        </span>
                      )}
                    </button>

                    {isCollapsed && (
                      <div className="absolute left-full top-1/2 -translate-y-1/2 ml-3 px-3 py-2 bg-slate-900/95 backdrop-blur-md text-white text-xs font-semibold rounded-lg shadow-xl whitespace-nowrap opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity duration-150 z-50 border border-slate-700/70 flex items-center gap-2">
                        <span>{item.label}</span>
                        {item.badge && (
                          <span
                            className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md tabular-nums ${
                              item.badge.variant === "danger"
                                ? "bg-rose-500 text-white"
                                : item.badge.variant === "warning"
                                ? "bg-amber-400 text-stone-950"
                                : "bg-white/20 text-white"
                            }`}
                          >
                            {item.badge.text}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </nav>

        {/* 4. Ecosystem Cross-App Bridges (3 Bridges on All 4 Sub-Apps, Expanded Only) */}
        {!isCollapsed && bridges && bridges.length > 0 && (
          <div className="px-3.5 pb-3.5 space-y-1.5 shrink-0">
            <p
              className={`text-[10px] font-bold uppercase tracking-wider px-1 ${theme.sidebarSectionLabel}`}
            >
              Liên thông hệ sinh thái
            </p>
            {bridges.map((bridge, idx) => (
              <button
                key={idx}
                type="button"
                onClick={bridge.onClick}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${theme.focusRing} ${theme.sidebarBridgeBtn}`}
              >
                <span className="flex items-center gap-2 min-w-0">
                  <span className={`w-2 h-2 rounded-full shrink-0 ${bridge.dotClass}`} />
                  <span className="truncate">{bridge.label}</span>
                </span>
                <ArrowUpRight className="w-3.5 h-3.5 shrink-0 opacity-75" />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* 5. Unified 2-Tier Footer: [9-dot App Switcher + Settings Icon] + [Brand & Version] */}
      {!isCollapsed ? (
        <div className={`p-3 space-y-2 shrink-0 text-[11px] ${theme.sidebarFooterBg}`}>
          <div className="flex items-center gap-2">
            <AppSwitcherWaffle
              variant="sidebar"
              placement="top"
              align="left"
              triggerClassName={theme.sidebarFooterBtn}
            />
            <button
              type="button"
              data-testid="sidebar-open-system-hub-btn"
              onClick={handleOpenSettings}
              title="Trung tâm Hệ thống & Cài đặt"
              aria-label="Trung tâm Hệ thống & Cài đặt"
              className={`relative w-9 h-9 rounded-lg flex items-center justify-center shrink-0 transition-colors cursor-pointer ${theme.focusRing} ${theme.sidebarFooterBtn}`}
            >
              <Settings className="w-4 h-4" />
              {hasUpdate && (
                <span
                  className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-amber-400"
                  aria-hidden="true"
                />
              )}
            </button>
          </div>

          <div
            className={`flex items-center justify-between text-[10px] px-1 ${theme.sidebarFooterMuted}`}
          >
            <span>{brandTitle || theme.brandTitle}</span>
            <span className="tabular-nums">v{APP_VERSION}</span>
          </div>
        </div>
      ) : (
        <div
          className={`p-3 flex flex-col items-center gap-2 shrink-0 ${theme.sidebarFooterBg}`}
        >
          <AppSwitcherWaffle
            variant="sidebar-collapsed"
            placement="top"
            align="left"
            triggerClassName={theme.sidebarFooterBtn}
          />
          <button
            type="button"
            data-testid="sidebar-open-system-hub-btn"
            onClick={handleOpenSettings}
            title="Trung tâm Hệ thống & Cài đặt"
            aria-label="Trung tâm Hệ thống & Cài đặt"
            className={`relative w-9 h-9 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${theme.focusRing} ${theme.sidebarFooterBtn}`}
          >
            <Settings className="w-4 h-4" />
            {hasUpdate && (
              <span
                className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-amber-400"
                aria-hidden="true"
              />
            )}
          </button>
        </div>
      )}
    </aside>
  );
}

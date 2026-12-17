"use client";

import React, { useMemo } from "react";
import { AlertTriangle, ArrowUpRight, Check, Clock } from "lucide-react";
import {
  APP_ECOSYSTEM_REGISTRY,
  EcosystemAppId,
  computeEcosystemAlertBadges,
} from "@/lib/appRegistry";
import {
  useFinanceAnalytics,
  useFinanceEcosystem,
  useFinanceShell,
} from "@/context/FinanceContext";
import { ECOSYSTEM_APP_ICON_MAP } from "@/components/common/SubAppIcons";
import { useHaptic } from "@/src/hooks/useHaptic";
import { SUB_APP_THEMES } from "./subAppTheme";

interface EcosystemSwitcherListProps {
  appId: EcosystemAppId;
  variant: "sidebar" | "drawer";
  onAfterSelect?: () => void;
}

export function EcosystemSwitcherList({
  appId,
  variant,
  onAfterSelect,
}: EcosystemSwitcherListProps) {
  const { switchSubApp } = useFinanceShell();
  const { skyoneLoan, goldPortfolio, interiorStudio } = useFinanceEcosystem();
  const { budgetSummary } = useFinanceAnalytics();
  const haptic = useHaptic();
  const theme = SUB_APP_THEMES[appId];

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

  const isDrawer = variant === "drawer";

  const handleSelectApp = (targetId: EcosystemAppId, isActive: boolean) => {
    if (isDrawer) {
      haptic.light();
    }
    if (!isActive) {
      switchSubApp(targetId, { restoreLastTab: true });
    }
    if (isDrawer) {
      onAfterSelect?.();
    }
  };

  return (
    <div
      className={isDrawer ? "px-3 pt-2 pb-3 space-y-1.5" : "px-3.5 pb-3.5 space-y-1.5 shrink-0"}
      data-testid={isDrawer ? "drawer-ecosystem-switcher" : "sidebar-ecosystem-switcher"}
    >
      <div className="flex items-center justify-between px-1">
        <p
          className={`text-[10px] font-bold uppercase tracking-wider ${theme.sidebarSectionLabel}`}
        >
          Hệ sinh thái
        </p>
        {!isDrawer && (
          <span
            className={`text-[10px] font-mono tabular-nums opacity-70 ${theme.sidebarSectionLabel}`}
          >
            Alt+1..4
          </span>
        )}
      </div>

      <div
        role="navigation"
        aria-label="Chuyển đổi 4 phân hệ HOME MONI"
        className={`rounded-xl p-1 space-y-0.5 ${theme.sidebarEcosystemContainer}`}
      >
        {APP_ECOSYSTEM_REGISTRY.map((app) => {
          const IconComponent = ECOSYSTEM_APP_ICON_MAP[app.id];
          const isActive = app.id === appId;
          const appBadge = !isActive ? ecosystemBadges[app.id] : null;
          const showDangerBadge = appBadge?.severity === "danger";
          const showWarningBadge = appBadge?.severity === "warning";

          return (
            <button
              key={app.id}
              type="button"
              onClick={() => handleSelectApp(app.id, isActive)}
              aria-current={isActive ? "page" : undefined}
              data-testid={`${isDrawer ? "drawer" : "sidebar"}-ecosystem-item-${app.testIdKey}`}
              title={
                isActive
                  ? `${app.title} (Đang mở)`
                  : `${app.title} (${app.shortcutLabel})${appBadge ? ` · ${appBadge.detailLabel}` : ""}`
              }
              className={`group w-full flex items-center justify-between gap-2 rounded-lg transition-colors duration-150 ${theme.focusRing} ${
                isDrawer ? "px-3 py-2 min-h-[44px] text-[13px]" : "px-2.5 py-2 text-xs font-semibold"
              } ${
                isActive
                  ? `${theme.sidebarEcosystemItemActive} ${isDrawer ? "cursor-pointer" : "cursor-default"}`
                  : `${theme.sidebarEcosystemItemInactive} cursor-pointer`
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0 flex-1">
                <span className="w-5 h-5 rounded-md bg-white/10 dark:bg-slate-800/90 flex items-center justify-center shrink-0">
                  <IconComponent className="w-4 h-4" />
                </span>
                <span className="text-left truncate whitespace-nowrap">
                  {app.sidebarTitle}
                </span>
              </span>

              {isActive ? (
                <span
                  className={`inline-flex items-center gap-1 text-[10px] font-bold whitespace-nowrap shrink-0 ${theme.sidebarEcosystemActiveText}`}
                >
                  <Check className="w-3 h-3 shrink-0" />
                  <span>Đang mở</span>
                </span>
              ) : appBadge && (showDangerBadge || showWarningBadge) ? (
                <span
                  aria-label={appBadge.detailLabel}
                  className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold tabular-nums whitespace-nowrap shrink-0 ${
                    showDangerBadge
                      ? "bg-rose-500/20 text-rose-200 dark:text-rose-300"
                      : "bg-amber-400/20 text-amber-200 dark:text-amber-300"
                  }`}
                >
                  {showDangerBadge ? (
                    <AlertTriangle className="w-3 h-3 shrink-0" />
                  ) : (
                    <Clock className="w-3 h-3 shrink-0" />
                  )}
                  <span>{appBadge.count}</span>
                </span>
              ) : isDrawer ? (
                <ArrowUpRight className="w-3.5 h-3.5 shrink-0 opacity-60 group-hover:opacity-100 transition-opacity" />
              ) : (
                <kbd className="text-[10px] font-mono opacity-0 group-hover:opacity-75 group-focus-visible:opacity-75 transition-opacity shrink-0">
                  {app.shortcutLabel}
                </kbd>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

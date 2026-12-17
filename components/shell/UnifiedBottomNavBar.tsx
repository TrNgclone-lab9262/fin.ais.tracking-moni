"use client";

import React from "react";
import { EcosystemAppId } from "@/lib/appRegistry";
import { useHaptic } from "@/src/hooks/useHaptic";
import { SUB_APP_THEMES } from "./subAppTheme";

export interface UnifiedBottomNavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  isActive: boolean;
  onClick: () => void;
  testId?: string;
}

interface UnifiedBottomNavBarProps {
  appId: EcosystemAppId;
  ariaLabel: string;
  items: UnifiedBottomNavItem[];
}

export function UnifiedBottomNavBar({
  appId,
  ariaLabel,
  items,
}: UnifiedBottomNavBarProps) {
  const haptic = useHaptic();
  const theme = SUB_APP_THEMES[appId];
  const gridColsClass = items.length === 4 ? "grid-cols-4" : "grid-cols-5";

  return (
    <nav
      aria-label={ariaLabel}
      className={`fixed bottom-0 inset-x-0 z-40 md:hidden bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-[var(--border-subtle)] px-1.5 pt-1.5 pb-safe-nav grid ${gridColsClass} gap-1 shadow-lg transition-colors`}
    >
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <button
            key={item.id}
            type="button"
            data-testid={item.testId}
            aria-current={item.isActive ? "page" : undefined}
            onClick={() => {
              haptic.light();
              item.onClick();
            }}
            className={`flex flex-col items-center justify-center gap-0.5 py-1 px-1 rounded-lg min-h-[44px] transition-all active:scale-95 cursor-pointer ${
              item.isActive
                ? theme.mobileBottomActiveText
                : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 font-semibold"
            }`}
          >
            <div
              className={`p-1 rounded-md transition-colors ${
                item.isActive ? theme.mobileBottomActivePill : ""
              }`}
            >
              <Icon className="w-4 h-4" />
            </div>
            <span className="text-[10px] tracking-tight whitespace-nowrap truncate max-w-full">
              {item.label}
            </span>
          </button>
        );
      })}
    </nav>
  );
}

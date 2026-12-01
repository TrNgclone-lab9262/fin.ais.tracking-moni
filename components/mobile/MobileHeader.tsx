"use client";

import React from "react";
import { Camera, Bell } from "lucide-react";
import { useFinance, PerspectiveMode } from "@/context/FinanceContext";
import { useHaptic } from "@/src/hooks/useHaptic";
import { UnifiedMobileHeader } from "@/components/shell/UnifiedMobileHeader";

interface MobileHeaderProps {
  onOpenDrawer: () => void;
  onOpenScanner?: () => void;
  onOpenNotifications?: () => void;
}

export function MobileHeader({
  onOpenDrawer,
  onOpenScanner,
  onOpenNotifications,
}: MobileHeaderProps) {
  const {
    activePerspective,
    setActivePerspective,
    notifications,
    unifiedEcosystemAlerts,
    settings,
  } = useFinance();

  const totalAlertCount = notifications.length + unifiedEcosystemAlerts.length;
  const haptic = useHaptic();

  const perspectives: { id: PerspectiveMode; label: string }[] = [
    { id: "ALL", label: "Chung" },
    { id: "HUSBAND", label: settings.husbandName },
    { id: "WIFE", label: settings.wifeName },
  ];

  const centerSlot = (
    <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg border border-[var(--border-subtle)] shrink-0">
      {perspectives.map((p) => {
        const isActive = activePerspective === p.id;
        return (
          <button
            key={p.id}
            type="button"
            onClick={() => {
              haptic.light();
              setActivePerspective(p.id);
            }}
            className={`px-1.5 py-1 rounded-md text-[10px] font-bold transition-colors active:scale-95 cursor-pointer whitespace-nowrap ${
              isActive
                ? "bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-300 shadow-xs"
                : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
            }`}
          >
            {p.label}
          </button>
        );
      })}
    </div>
  );

  const domainActions = (
    <>
      {onOpenNotifications && (
        <button
          type="button"
          onClick={() => {
            haptic.light();
            onOpenNotifications();
          }}
          aria-label="Thông báo & cảnh báo"
          title="Cảnh báo gia đình"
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

      {onOpenScanner && (
        <button
          type="button"
          onClick={() => {
            haptic.light();
            onOpenScanner();
          }}
          aria-label="Quét hóa đơn bằng AI"
          title="Quét hóa đơn thông minh"
          className="w-8 h-8 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 active:bg-indigo-100 text-indigo-600 dark:text-indigo-300 flex items-center justify-center transition-all active:scale-95 cursor-pointer border border-indigo-200/80 dark:border-indigo-800 shrink-0"
        >
          <Camera className="w-3.5 h-3.5" />
        </button>
      )}
    </>
  );

  return (
    <UnifiedMobileHeader
      appId="FINANCE"
      brandTitle="MONI"
      hideTitleOnExtraCompact
      onOpenDrawer={onOpenDrawer}
      centerSlot={centerSlot}
      domainActions={domainActions}
      themeToggleTestId="mobile-theme-toggle"
    />
  );
}

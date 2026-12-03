"use client";

import React from "react";
import { Camera } from "lucide-react";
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
  const { activePerspective, setActivePerspective, settings } = useFinance();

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

  const domainActions = onOpenScanner ? (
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
  ) : null;

  return (
    <UnifiedMobileHeader
      appId="FINANCE"
      brandTitle="MONI"
      hideTitleOnExtraCompact
      onOpenDrawer={onOpenDrawer}
      onOpenNotifications={onOpenNotifications}
      centerSlot={centerSlot}
      domainActions={domainActions}
      themeToggleTestId="mobile-theme-toggle"
    />
  );
}

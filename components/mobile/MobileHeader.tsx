"use client";

import React from "react";
import { Camera } from "lucide-react";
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
  const domainActions = onOpenScanner ? (
    <button
      type="button"
      onClick={onOpenScanner}
      aria-label="Quét hóa đơn bằng AI"
      title="Quét hóa đơn thông minh"
      className="w-10 h-10 min-w-[40px] min-h-[40px] rounded-lg bg-indigo-50 dark:bg-indigo-950/60 active:bg-indigo-100 text-indigo-600 dark:text-indigo-300 flex items-center justify-center tap-spring cursor-pointer border border-indigo-200/80 dark:border-indigo-800 shrink-0"
    >
      <Camera className="w-4 h-4" />
    </button>
  ) : null;

  return (
    <UnifiedMobileHeader
      appId="FINANCE"
      brandTitle="MONI"
      hideTitleOnExtraCompact={false}
      onOpenDrawer={onOpenDrawer}
      onOpenNotifications={onOpenNotifications}
      domainActions={domainActions}
    />
  );
}

"use client";

import React from "react";
import { useFinance } from "@/context/FinanceContext";
import { FullscreenToggle } from "@/components/common/FullscreenToggle";
import { UnifiedMobileHeader } from "@/components/shell/UnifiedMobileHeader";

interface InteriorMobileHeaderProps {
  onOpenDrawer: () => void;
  onOpenNotifications?: () => void;
}

export function InteriorMobileHeader({
  onOpenDrawer,
  onOpenNotifications,
}: InteriorMobileHeaderProps) {
  const { interiorStudio } = useFinance();
  const activeScenario =
    interiorStudio.scenarios.find((s) => s.id === interiorStudio.activeScenarioId) ||
    interiorStudio.scenarios[0];

  const domainActions = (
    <FullscreenToggle
      variant="icon"
      size="default"
      className="w-10 h-10 min-w-[40px] min-h-[40px]"
      titleEnter="Toàn màn hình ứng dụng"
      titleExit="Thoát toàn màn hình"
    />
  );

  return (
    <UnifiedMobileHeader
      appId="INTERIOR"
      brandTitle="SKYONE 3D"
      brandSubtitle={`${interiorStudio.apartmentCode || "Căn hộ"} · ${activeScenario.shortLabel}`}
      onOpenDrawer={onOpenDrawer}
      onOpenNotifications={onOpenNotifications}
      domainActions={domainActions}
    />
  );
}

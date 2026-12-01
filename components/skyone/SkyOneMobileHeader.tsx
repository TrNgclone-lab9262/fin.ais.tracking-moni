"use client";

import React from "react";
import { useFinance } from "@/context/FinanceContext";
import { UnifiedMobileHeader } from "@/components/shell/UnifiedMobileHeader";

interface SkyOneMobileHeaderProps {
  onOpenDrawer: () => void;
}

export function SkyOneMobileHeader({ onOpenDrawer }: SkyOneMobileHeaderProps) {
  const { skyoneLoan } = useFinance();

  return (
    <UnifiedMobileHeader
      appId="SKYONE"
      brandTitle="SKYONE"
      brandSubtitle={skyoneLoan.unitCode}
      onOpenDrawer={onOpenDrawer}
    />
  );
}

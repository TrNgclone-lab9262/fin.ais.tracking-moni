"use client";

import React from "react";
import { UnifiedMobileHeader } from "@/components/shell/UnifiedMobileHeader";

interface GoldMobileHeaderProps {
  onOpenDrawer: () => void;
  onOpenNotifications?: () => void;
}

export function GoldMobileHeader({
  onOpenDrawer,
  onOpenNotifications,
}: GoldMobileHeaderProps) {
  return (
    <UnifiedMobileHeader
      appId="GOLD"
      brandTitle="Kho Vàng 9999"
      brandSubtitle="Nhẫn trơn · Giá Bid"
      onOpenDrawer={onOpenDrawer}
      onOpenNotifications={onOpenNotifications}
    />
  );
}

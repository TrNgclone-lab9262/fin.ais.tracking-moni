"use client";

import React from "react";
import { Coins, Layers, TrendingUp, Target, Scale } from "lucide-react";
import { useFinanceShell } from "@/context/FinanceContext";
import { UnifiedBottomNavBar } from "@/components/shell/UnifiedBottomNavBar";

export function GoldBottomNavBar() {
  const { goldTab, setGoldTab } = useFinanceShell();

  return (
    <UnifiedBottomNavBar
      appId="GOLD"
      ariaLabel="Điều hướng Kho Vàng di động"
      items={[
        {
          id: "OVERVIEW",
          label: "Kho Vàng",
          icon: Coins,
          isActive: goldTab === "OVERVIEW",
          onClick: () => setGoldTab("OVERVIEW"),
        },
        {
          id: "LOTS",
          label: "Sổ Lô",
          icon: Layers,
          isActive: goldTab === "LOTS",
          onClick: () => setGoldTab("LOTS"),
        },
        {
          id: "PRICES",
          label: "Bảng Giá",
          icon: TrendingUp,
          isActive: goldTab === "PRICES",
          onClick: () => setGoldTab("PRICES"),
        },
        {
          id: "DCA",
          label: "DCA",
          icon: Target,
          isActive: goldTab === "DCA",
          onClick: () => setGoldTab("DCA"),
        },
        {
          id: "SIMULATOR",
          label: "Bán 2027",
          icon: Scale,
          isActive: goldTab === "SIMULATOR",
          onClick: () => setGoldTab("SIMULATOR"),
        },
      ]}
    />
  );
}

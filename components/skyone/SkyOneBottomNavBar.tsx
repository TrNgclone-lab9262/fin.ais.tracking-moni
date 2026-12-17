"use client";

import React from "react";
import {
  TrendingDown,
  Compass,
  Calendar,
  Calculator,
  SlidersHorizontal,
} from "lucide-react";
import { useFinanceShell } from "@/context/FinanceContext";
import { UnifiedBottomNavBar } from "@/components/shell/UnifiedBottomNavBar";

export function SkyOneBottomNavBar() {
  const { skyoneTab, setSkyoneTab } = useFinanceShell();

  return (
    <UnifiedBottomNavBar
      appId="SKYONE"
      ariaLabel="Điều hướng SKYONE di động"
      items={[
        {
          id: "OVERVIEW",
          label: "Tổng quan",
          icon: TrendingDown,
          isActive: skyoneTab === "OVERVIEW",
          onClick: () => setSkyoneTab("OVERVIEW"),
          testId: "skyone-mobile-tab-overview",
        },
        {
          id: "ADVISOR",
          label: "Cố vấn",
          icon: Compass,
          isActive: skyoneTab === "ADVISOR",
          onClick: () => setSkyoneTab("ADVISOR"),
          testId: "skyone-mobile-tab-advisor",
        },
        {
          id: "SCHEDULE",
          label: "Lịch trả",
          icon: Calendar,
          isActive: skyoneTab === "SCHEDULE",
          onClick: () => setSkyoneTab("SCHEDULE"),
          testId: "skyone-mobile-tab-schedule",
        },
        {
          id: "PREPAYMENT",
          label: "Trả trước",
          icon: Calculator,
          isActive: skyoneTab === "PREPAYMENT",
          onClick: () => setSkyoneTab("PREPAYMENT"),
          testId: "skyone-mobile-tab-prepayment",
        },
        {
          id: "CONTRACT",
          label: "Hợp đồng",
          icon: SlidersHorizontal,
          isActive: skyoneTab === "CONTRACT",
          onClick: () => setSkyoneTab("CONTRACT"),
          testId: "skyone-mobile-tab-contract",
        },
      ]}
    />
  );
}

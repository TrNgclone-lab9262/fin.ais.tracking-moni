"use client";

import React from "react";
import { Box, ClipboardList, ShieldCheck, CheckSquare } from "lucide-react";
import { useFinance } from "@/context/FinanceContext";
import { UnifiedBottomNavBar } from "@/components/shell/UnifiedBottomNavBar";

export function InteriorBottomNavBar() {
  const { interiorTab, setInteriorTab } = useFinance();

  return (
    <UnifiedBottomNavBar
      appId="INTERIOR"
      ariaLabel="Điều hướng SKYONE 3D di động"
      items={[
        {
          id: "STUDIO",
          label: "3D Studio",
          icon: Box,
          isActive: interiorTab === "STUDIO",
          onClick: () => setInteriorTab("STUDIO"),
        },
        {
          id: "BOQ",
          label: "Dự toán",
          icon: ClipboardList,
          isActive: interiorTab === "BOQ",
          onClick: () => setInteriorTab("BOQ"),
        },
        {
          id: "READINESS",
          label: "Nhận nhà",
          icon: ShieldCheck,
          isActive: interiorTab === "READINESS",
          onClick: () => setInteriorTab("READINESS"),
        },
        {
          id: "CHECKLIST",
          label: "Nghiệm thu",
          icon: CheckSquare,
          isActive: interiorTab === "CHECKLIST",
          onClick: () => setInteriorTab("CHECKLIST"),
        },
      ]}
    />
  );
}

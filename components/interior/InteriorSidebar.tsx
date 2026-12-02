"use client";

import React, { useMemo } from "react";
import { Box, ClipboardList, ShieldCheck, CheckSquare } from "lucide-react";
import { useFinance } from "@/context/FinanceContext";
import { calculateScenarioBoq } from "@/lib/interiorBoqEngine";
import { formatShortVNDMasked } from "@/lib/formatters";
import {
  UnifiedSidebar,
  UnifiedSidebarBridge,
  UnifiedSidebarGroup,
} from "@/components/shell/UnifiedSidebar";

export function InteriorSidebar() {
  const {
    interiorTab,
    setInteriorTab,
    interiorStudio,
    isPrivacyMode,
    switchSubApp,
  } = useFinance();

  const activeScenario = useMemo(
    () =>
      interiorStudio.scenarios.find((s) => s.id === interiorStudio.activeScenarioId) ||
      interiorStudio.scenarios[0],
    [interiorStudio]
  );

  const boq = useMemo(() => calculateScenarioBoq(activeScenario), [activeScenario]);

  const checklistDone = useMemo(
    () => interiorStudio.handoverChecklist.filter((c) => c.checked).length,
    [interiorStudio.handoverChecklist]
  );

  const groups: UnifiedSidebarGroup[] = [
    {
      title: "Thiết kế & Dự toán",
      items: [
        {
          id: "STUDIO",
          label: "Không gian 3D & 2D",
          icon: Box,
          isActive: interiorTab === "STUDIO",
          onClick: () => setInteriorTab("STUDIO"),
          badge: { text: `PA-${activeScenario.code}`, variant: "info" },
        },
        {
          id: "BOQ",
          label: "Dự toán BOQ & Mua sắm",
          icon: ClipboardList,
          isActive: interiorTab === "BOQ",
          onClick: () => setInteriorTab("BOQ"),
          badge: {
            text: `${boq.rows.length}`,
            variant: boq.budgetStatus === "OVER_BUDGET" ? "warning" : "info",
          },
        },
      ],
    },
    {
      title: "Bàn giao Q3/2027",
      items: [
        {
          id: "READINESS",
          label: "Cầu Nối Nhận Nhà",
          icon: ShieldCheck,
          isActive: interiorTab === "READINESS",
          onClick: () => setInteriorTab("READINESS"),
        },
        {
          id: "CHECKLIST",
          label: "Nghiệm Thu Bàn Giao",
          icon: CheckSquare,
          isActive: interiorTab === "CHECKLIST",
          onClick: () => setInteriorTab("CHECKLIST"),
          badge: {
            text: `${checklistDone}/${interiorStudio.handoverChecklist.length}`,
            variant: "info",
          },
        },
      ],
    },
  ];

  const bridges: UnifiedSidebarBridge[] = [
    {
      label: "Thu Chi & Ngân Sách",
      dotClass: "bg-blue-400",
      onClick: () => switchSubApp("FINANCE", { financeTab: "overview" }),
    },
    {
      label: "Khoản vay BIDV SKYONE",
      dotClass: "bg-indigo-400",
      onClick: () => switchSubApp("SKYONE", { skyoneTab: "OVERVIEW" }),
    },
    {
      label: "Kho Vàng · Bán nhận nhà",
      dotClass: "bg-amber-400",
      onClick: () => switchSubApp("GOLD", { goldTab: "SIMULATOR" }),
    },
  ];

  const liveMetricCard = (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-[11px] text-teal-200/85 font-semibold">
        <span>
          Dự toán {activeScenario.code === "B" ? "PA-B Studio" : `PA-${activeScenario.code}`}
        </span>
        <span
          className={`font-bold ${
            boq.budgetStatus === "OVER_BUDGET" ? "text-rose-300" : "text-emerald-300"
          }`}
        >
          {boq.budgetStatus === "OVER_BUDGET" ? "Vượt 150tr" : "Trong khung"}
        </span>
      </div>
      <p className="font-display text-xl font-black text-white tabular-nums tracking-tight">
        {formatShortVNDMasked(boq.grandTotalWithContingency, isPrivacyMode)}
      </p>
      <div className="flex items-center justify-between text-[11px] pt-1.5 border-t border-teal-900/80 text-teal-200/80 tabular-nums">
        <span>Gỗ {formatShortVNDMasked(boq.woodFurnitureTotal, isPrivacyMode)}</span>
        <span>Điện {formatShortVNDMasked(boq.appliancesTotal, isPrivacyMode)}</span>
      </div>
    </div>
  );

  return (
    <UnifiedSidebar
      appId="INTERIOR"
      brandTitle="SKYONE STUDIO"
      brandSubtitle={`Nội thất 3D · ${interiorStudio.apartmentCode || "51m²"}`}
      liveMetricCard={liveMetricCard}
      groups={groups}
      bridges={bridges}
      navAriaLabel="Điều hướng SKYONE STUDIO"
    />
  );
}

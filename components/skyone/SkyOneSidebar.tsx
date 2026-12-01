"use client";

import React, { useMemo } from "react";
import {
  Building2,
  TrendingDown,
  Calendar,
  Calculator,
  SlidersHorizontal,
  Database,
  Settings,
  Compass,
} from "lucide-react";
import { useFinance } from "@/context/FinanceContext";
import { usePWAUpdate } from "@/context/PWAUpdateContext";
import { generateMortgageSchedule } from "@/lib/mortgageEngine";
import { formatShortVNDMasked } from "@/lib/formatters";
import {
  UnifiedSidebar,
  UnifiedSidebarBridge,
  UnifiedSidebarGroup,
} from "@/components/shell/UnifiedSidebar";

export function SkyOneSidebar() {
  const {
    skyoneTab,
    setSkyoneTab,
    skyoneLoan,
    isPrivacyMode,
    switchSubApp,
  } = useFinance();

  const { hasUpdate } = usePWAUpdate();
  const scheduleSummary = useMemo(() => generateMortgageSchedule(skyoneLoan), [skyoneLoan]);

  const urgentCount = useMemo(
    () =>
      scheduleSummary.rows.filter(
        (r) => r.status === "OVERDUE" || r.status === "DUE_SOON"
      ).length,
    [scheduleSummary.rows]
  );

  const paidPct = useMemo(() => {
    if (skyoneLoan.loanAmount <= 0) return 0;
    const paid = Math.max(0, skyoneLoan.loanAmount - scheduleSummary.remainingBalance);
    return Math.round((paid / skyoneLoan.loanAmount) * 1000) / 10;
  }, [skyoneLoan.loanAmount, scheduleSummary.remainingBalance]);

  const groups: UnifiedSidebarGroup[] = [
    {
      title: "Quản trị Khoản vay",
      items: [
        {
          id: "OVERVIEW",
          label: "Tổng quan & Stress-Test",
          icon: TrendingDown,
          isActive: skyoneTab === "OVERVIEW",
          onClick: () => setSkyoneTab("OVERVIEW"),
          testId: "skyone-nav-overview",
        },
        {
          id: "ADVISOR",
          label: "Cố vấn Chiến lược",
          icon: Compass,
          isActive: skyoneTab === "ADVISOR",
          onClick: () => setSkyoneTab("ADVISOR"),
          testId: "skyone-nav-advisor",
          badge: { text: "08/2028", variant: "info" },
        },
        {
          id: "SCHEDULE",
          label: "Lịch trả nợ & Dòng tiền",
          icon: Calendar,
          isActive: skyoneTab === "SCHEDULE",
          onClick: () => setSkyoneTab("SCHEDULE"),
          testId: "skyone-nav-schedule",
          badge:
            urgentCount > 0
              ? { text: `${urgentCount} kỳ`, variant: "warning" }
              : {
                  text: `${scheduleSummary.paidCount}/${scheduleSummary.totalScheduledMonths}`,
                  variant: "info",
                },
        },
        {
          id: "PREPAYMENT",
          label: "Trả gốc trước hạn",
          icon: Calculator,
          isActive: skyoneTab === "PREPAYMENT",
          onClick: () => setSkyoneTab("PREPAYMENT"),
          testId: "skyone-nav-prepayment",
        },
        {
          id: "CONTRACT",
          label: "Hợp đồng & Lãi suất",
          icon: SlidersHorizontal,
          isActive: skyoneTab === "CONTRACT",
          onClick: () => setSkyoneTab("CONTRACT"),
          testId: "skyone-nav-contract",
        },
      ],
    },
    {
      title: "Hệ thống & Quản trị",
      items: [
        {
          id: "DATA_ADMIN",
          label: "Quản trị Dữ liệu",
          icon: Database,
          isActive: skyoneTab === "DATA_ADMIN",
          onClick: () => setSkyoneTab("DATA_ADMIN"),
          testId: "skyone-nav-data_admin",
        },
        {
          id: "SETTINGS",
          label: "Cài đặt & Tùy biến",
          icon: Settings,
          isActive: skyoneTab === "SETTINGS",
          onClick: () => setSkyoneTab("SETTINGS"),
          testId: "skyone-nav-settings",
          badge: hasUpdate ? { text: "Bản mới", variant: "info" } : undefined,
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
      label: "Kho Vàng · Tất toán 08/2028",
      dotClass: "bg-amber-400",
      onClick: () => switchSubApp("GOLD", { goldTab: "SIMULATOR" }),
    },
    {
      label: "Nội thất & Nhận nhà Q3/2027",
      dotClass: "bg-teal-400",
      onClick: () => switchSubApp("INTERIOR", { interiorTab: "READINESS" }),
    },
  ];

  const liveMetricCard = (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-[11px] text-indigo-200 dark:text-slate-400 font-semibold">
        <span className="inline-flex items-center gap-1">
          <Building2 className="w-3 h-3" />
          Dư nợ gốc BIDV
        </span>
        <span className="font-bold text-emerald-300 tabular-nums">Đã trả {paidPct}%</span>
      </div>
      <p className="font-display text-xl font-black text-white tabular-nums tracking-tight">
        {formatShortVNDMasked(scheduleSummary.remainingBalance, isPrivacyMode)}
      </p>
      <div className="flex items-center justify-between text-[11px] pt-1.5 border-t border-white/10 text-indigo-200/85 dark:text-slate-400 tabular-nums">
        <span>
          {scheduleSummary.paidCount}/{scheduleSummary.totalScheduledMonths} kỳ
        </span>
        <span>{scheduleSummary.currentApplicableRate.toFixed(2)}%/năm</span>
      </div>
    </div>
  );

  return (
    <UnifiedSidebar
      appId="SKYONE"
      brandTitle="SKYONE LOAN"
      brandSubtitle={skyoneLoan.unitCode}
      liveMetricCard={liveMetricCard}
      groups={groups}
      bridges={bridges}
      navAriaLabel="Điều hướng SKYONE"
    />
  );
}

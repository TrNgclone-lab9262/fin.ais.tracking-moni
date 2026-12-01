"use client";

import React, { useMemo } from "react";
import { Coins, Layers, TrendingUp, Target, Scale } from "lucide-react";
import { useFinance } from "@/context/FinanceContext";
import { computeGoldPortfolioMetrics, formatChiWeight, formatLuongWeight } from "@/lib/goldEngine";
import { formatShortVNDMasked } from "@/lib/formatters";
import {
  UnifiedSidebar,
  UnifiedSidebarBridge,
  UnifiedSidebarGroup,
} from "@/components/shell/UnifiedSidebar";

export function GoldSidebar() {
  const {
    goldTab,
    setGoldTab,
    goldPortfolio,
    isPrivacyMode,
    switchSubApp,
  } = useFinance();

  const metrics = useMemo(
    () => computeGoldPortfolioMetrics(goldPortfolio),
    [goldPortfolio]
  );

  const activeLotsCount = useMemo(
    () => goldPortfolio.lots.filter((l) => l.remainingChi > 0).length,
    [goldPortfolio.lots]
  );

  const groups: UnifiedSidebarGroup[] = [
    {
      title: "Kho Tích Sản Vàng",
      items: [
        {
          id: "OVERVIEW",
          label: "Tổng quan Kho Vàng",
          icon: Coins,
          isActive: goldTab === "OVERVIEW",
          onClick: () => setGoldTab("OVERVIEW"),
        },
        {
          id: "LOTS",
          label: "Sổ Lô & Giá Vốn",
          icon: Layers,
          isActive: goldTab === "LOTS",
          onClick: () => setGoldTab("LOTS"),
          badge: activeLotsCount > 0 ? { text: `${activeLotsCount} lô`, variant: "info" } : undefined,
        },
        {
          id: "PRICES",
          label: "Bảng Giá & Spread",
          icon: TrendingUp,
          isActive: goldTab === "PRICES",
          onClick: () => setGoldTab("PRICES"),
        },
      ],
    },
    {
      title: "Chiến lược Thanh khoản",
      items: [
        {
          id: "DCA",
          label: "Kế hoạch DCA",
          icon: Target,
          isActive: goldTab === "DCA",
          onClick: () => setGoldTab("DCA"),
        },
        {
          id: "SIMULATOR",
          label: "Mô phỏng Bán 2027",
          icon: Scale,
          isActive: goldTab === "SIMULATOR",
          onClick: () => setGoldTab("SIMULATOR"),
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
      label: "Cố vấn Vay SKYONE 08/2028",
      dotClass: "bg-indigo-400",
      onClick: () => switchSubApp("SKYONE", { skyoneTab: "ADVISOR" }),
    },
    {
      label: "Dự toán Nội thất Q3/2027",
      dotClass: "bg-teal-400",
      onClick: () => switchSubApp("INTERIOR", { interiorTab: "READINESS" }),
    },
  ];

  const liveMetricCard = (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-[11px] text-stone-400 font-semibold">
        <span>Thanh khoản thực (Bid)</span>
        <span className="text-amber-400 font-bold tabular-nums">
          {formatChiWeight(metrics.totalRemainingChi, isPrivacyMode)}
        </span>
      </div>
      <p className="font-display text-xl font-black text-white tabular-nums tracking-tight">
        {formatShortVNDMasked(metrics.totalLiquidationValueBid, isPrivacyMode)}
      </p>
      <div className="flex items-center justify-between text-[11px] pt-1.5 border-t border-stone-800">
        <span className="text-stone-400 tabular-nums">
          {formatLuongWeight(metrics.totalRemainingChi, isPrivacyMode)}
        </span>
        <span
          className={`font-bold tabular-nums ${
            metrics.unrealizedPnl >= 0 ? "text-emerald-400" : "text-rose-400"
          }`}
        >
          {metrics.unrealizedPnl >= 0 ? "+" : ""}
          {metrics.unrealizedPnlPct.toFixed(1)}%
        </span>
      </div>
    </div>
  );

  return (
    <UnifiedSidebar
      appId="GOLD"
      brandTitle="GOLD VAULT"
      brandSubtitle="Kho Tích Sản · Nhẫn 9999"
      liveMetricCard={liveMetricCard}
      groups={groups}
      bridges={bridges}
      navAriaLabel="Điều hướng GOLD VAULT"
    />
  );
}

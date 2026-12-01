"use client";

import React from "react";
import {
  Home,
  ArrowLeftRight,
  CreditCard,
  Target,
  Coins,
  Database,
  HelpCircle,
  Settings,
} from "lucide-react";
import { useFinance } from "@/context/FinanceContext";
import { usePWAUpdate } from "@/context/PWAUpdateContext";
import { formatShortVNDMasked } from "@/lib/formatters";
import {
  UnifiedSidebar,
  UnifiedSidebarBridge,
  UnifiedSidebarGroup,
} from "@/components/shell/UnifiedSidebar";

export function Sidebar() {
  const {
    activeTab,
    setActiveTab,
    summary,
    isPrivacyMode,
    husbandCreditCard,
    wifeCreditCard,
    budgetSummary,
    debts,
    switchSubApp,
  } = useFinance();

  const { hasUpdate } = usePWAUpdate();

  const creditCardWarning =
    (husbandCreditCard && husbandCreditCard.usagePercentage > 30) ||
    (wifeCreditCard && wifeCreditCard.usagePercentage > 30);

  const budgetOverLimit = budgetSummary.items.some((i) => i.percentage >= 100);
  const activeDebtsCount = debts.filter((d) => d.status === "ACTIVE").length;

  const groups: UnifiedSidebarGroup[] = [
    {
      title: "Dòng tiền tổ ấm",
      items: [
        {
          id: "overview",
          label: "Tổng quan tổ ấm",
          icon: Home,
          isActive: activeTab === "overview",
          onClick: () => setActiveTab("overview"),
        },
        {
          id: "transactions",
          label: "Sổ giao dịch",
          icon: ArrowLeftRight,
          isActive: activeTab === "transactions",
          onClick: () => setActiveTab("transactions"),
        },
        {
          id: "accounts",
          label: "Tài khoản & Thẻ",
          icon: CreditCard,
          isActive: activeTab === "accounts",
          onClick: () => setActiveTab("accounts"),
          badge: creditCardWarning ? { text: ">30%", variant: "warning" } : undefined,
        },
      ],
    },
    {
      title: "Kế hoạch & Tích lũy",
      items: [
        {
          id: "planning",
          label: "Ngân sách & Mục tiêu",
          icon: Target,
          isActive: activeTab === "planning",
          onClick: () => setActiveTab("planning"),
          badge: budgetOverLimit ? { text: "Vượt trần", variant: "danger" } : undefined,
        },
        {
          id: "debts_invest",
          label: "Khoản nợ & Đầu tư",
          icon: Coins,
          isActive: activeTab === "debts_invest",
          onClick: () => setActiveTab("debts_invest"),
          badge: activeDebtsCount > 0 ? { text: `${activeDebtsCount}`, variant: "info" } : undefined,
        },
      ],
    },
    {
      title: "Hệ thống & Quản trị",
      items: [
        {
          id: "data_admin",
          label: "Quản trị Dữ liệu",
          icon: Database,
          isActive: activeTab === "data_admin",
          onClick: () => setActiveTab("data_admin"),
        },
        {
          id: "guide",
          label: "Cẩm nang tổ ấm",
          icon: HelpCircle,
          isActive: activeTab === "guide",
          onClick: () => setActiveTab("guide"),
        },
        {
          id: "settings",
          label: "Cài đặt & Tùy biến",
          icon: Settings,
          isActive: activeTab === "settings",
          onClick: () => setActiveTab("settings"),
          badge: hasUpdate ? { text: "Bản mới", variant: "info" } : undefined,
        },
      ],
    },
  ];

  const bridges: UnifiedSidebarBridge[] = [
    {
      label: "Khoản vay BIDV SKYONE",
      dotClass: "bg-indigo-400",
      onClick: () => switchSubApp("SKYONE", { skyoneTab: "OVERVIEW" }),
    },
    {
      label: "Kho Vàng Tích Sản",
      dotClass: "bg-amber-400",
      onClick: () => switchSubApp("GOLD", { goldTab: "OVERVIEW" }),
    },
    {
      label: "Nội thất & Nhận nhà Q3/2027",
      dotClass: "bg-teal-400",
      onClick: () => switchSubApp("INTERIOR", { interiorTab: "READINESS" }),
    },
  ];

  const liveMetricCard = (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-[11px] text-blue-200 dark:text-slate-400 font-semibold">
        <span>Tài sản ròng tài chính</span>
        <span className="font-bold text-emerald-300 tabular-nums">
          {summary.savingsRate}% tiết kiệm
        </span>
      </div>
      <p className="font-display text-xl font-black text-white tabular-nums tracking-tight">
        {formatShortVNDMasked(summary.netWorth, isPrivacyMode)}
      </p>
      <div className="flex items-center justify-between text-[11px] pt-1.5 border-t border-white/10 text-blue-200/85 dark:text-slate-400 tabular-nums">
        <span>Ví {formatShortVNDMasked(summary.currentBalance, isPrivacyMode)}</span>
        <span>Thẻ {formatShortVNDMasked(summary.totalCreditDebt, isPrivacyMode)}</span>
      </div>
    </div>
  );

  return (
    <UnifiedSidebar
      appId="FINANCE"
      brandTitle="HOME MONI"
      brandSubtitle="Thu Chi & Ngân Sách Tổ Ấm"
      liveMetricCard={liveMetricCard}
      groups={groups}
      bridges={bridges}
      navAriaLabel="Điều hướng HOME MONI"
    />
  );
}

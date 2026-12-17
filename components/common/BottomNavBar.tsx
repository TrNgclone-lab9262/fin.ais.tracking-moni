"use client";

import React from "react";
import { Home, ArrowLeftRight, CreditCard, Target, Plus } from "lucide-react";
import { useFinanceShell, NavTab } from "@/context/FinanceContext";
import { useHaptic } from "@/src/hooks/useHaptic";
import { SUB_APP_THEMES } from "@/components/shell/subAppTheme";

interface BottomNavBarProps {
  onOpenAddModal: () => void;
}

export function BottomNavBar({ onOpenAddModal }: BottomNavBarProps) {
  const { activeTab, setActiveTab } = useFinanceShell();
  const haptic = useHaptic();
  const theme = SUB_APP_THEMES.FINANCE;

  const navItems: { id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: "overview", label: "Tổng quan", icon: Home },
    { id: "transactions", label: "Sổ GD", icon: ArrowLeftRight },
  ];

  const rightNavItems: { id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: "accounts", label: "Ví & Thẻ", icon: CreditCard },
    { id: "planning", label: "Tích lũy", icon: Target },
  ];

  const renderTabButton = (item: {
    id: NavTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }) => {
    const Icon = item.icon;
    const isActive = activeTab === item.id;
    return (
      <button
        key={item.id}
        type="button"
        aria-current={isActive ? "page" : undefined}
        onClick={() => {
          haptic.light();
          setActiveTab(item.id);
        }}
        className={`flex flex-col items-center gap-0.5 py-1 px-2.5 rounded-lg transition-all active:scale-95 min-h-[44px] min-w-[54px] justify-center cursor-pointer ${
          isActive
            ? theme.mobileBottomActiveText
            : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 font-semibold"
        }`}
      >
        <div
          className={`p-1 rounded-md transition-colors ${
            isActive ? theme.mobileBottomActivePill : ""
          }`}
        >
          <Icon className="w-4 h-4" />
        </div>
        <span className="text-[10px] tracking-tight whitespace-nowrap">{item.label}</span>
      </button>
    );
  };

  return (
    <nav
      aria-label="Điều hướng HOME MONI di động"
      className="fixed bottom-0 inset-x-0 z-40 md:hidden bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-[var(--border-subtle)] px-2.5 pt-1.5 pb-safe-nav flex items-center justify-between shadow-lg transition-colors"
    >
      <div className="flex items-center justify-around flex-1">{navItems.map(renderTabButton)}</div>

      {/* Nút FAB trung tâm: Nhập nhanh 3 giây */}
      <div className="relative -top-4 px-2">
        <button
          type="button"
          onClick={() => {
            haptic.light();
            onOpenAddModal();
          }}
          aria-label="Thêm giao dịch nhanh 3 giây"
          className="w-13 h-13 rounded-full bg-blue-600 hover:bg-blue-700 active:scale-95 text-white flex items-center justify-center shadow-lg shadow-blue-500/35 border-4 border-[var(--background)] transition-all cursor-pointer"
        >
          <Plus className="w-6 h-6 stroke-[2.5]" />
        </button>
      </div>

      <div className="flex items-center justify-around flex-1">
        {rightNavItems.map(renderTabButton)}
      </div>
    </nav>
  );
}

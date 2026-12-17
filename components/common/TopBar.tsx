"use client";

import React from "react";
import { Plus, Calendar, RotateCcw, Camera } from "lucide-react";
import {
  useFinanceAnalytics,
  useFinanceLedger,
  useFinanceShell,
  NavTab,
} from "@/context/FinanceContext";
import { getCurrentMonthKey, getMonthDisplayLabel } from "@/lib/formatters";
import { useHaptic } from "@/src/hooks/useHaptic";
import { UnifiedTopBar } from "@/components/shell/UnifiedTopBar";

interface TopBarProps {
  onOpenAddModal: () => void;
  onOpenBackupModal: () => void;
  onOpenResetConfirm: () => void;
  onOpenScanner?: () => void;
}

export function TopBar({
  onOpenAddModal,
  onOpenBackupModal,
  onOpenResetConfirm,
  onOpenScanner,
}: TopBarProps) {
  const { activeTab, activePerspective, setActivePerspective } = useFinanceShell();
  const { selectedMonth, setSelectedMonth, settings } = useFinanceLedger();
  const { availableMonths } = useFinanceAnalytics();

  const haptic = useHaptic();

  const tabTitles: Record<NavTab, string> = {
    overview: "Tổng quan tổ ấm (My Home)",
    transactions: "Sổ giao dịch gia đình",
    accounts: "Tài khoản & Thẻ tín dụng",
    planning: "Kế hoạch & Ngân sách tổ ấm",
    debts_invest: "Nợ & Đầu tư gia đình",
    data_admin: "Quản trị Dữ liệu (Data Studio)",
    guide: "Cẩm nang tài chính tổ ấm",
    settings: "Cài đặt & Tùy biến",
  };

  const centerSlot = (
    <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-lg border border-[var(--border-subtle)] shrink-0">
      <button
        type="button"
        onClick={() => setActivePerspective("ALL")}
        className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
          activePerspective === "ALL"
            ? "bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-300 shadow-xs"
            : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
        }`}
      >
        <span>My Home</span>
      </button>
      <button
        type="button"
        onClick={() => setActivePerspective("HUSBAND")}
        className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
          activePerspective === "HUSBAND"
            ? "bg-blue-600 text-white shadow-xs"
            : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
        }`}
      >
        <span>{settings.husbandName}</span>
      </button>
      <button
        type="button"
        onClick={() => setActivePerspective("WIFE")}
        className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
          activePerspective === "WIFE"
            ? "bg-emerald-600 text-white shadow-xs"
            : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
        }`}
      >
        <span>{settings.wifeName}</span>
      </button>
    </div>
  );

  const domainActions = (
    <>
      {/* Bộ chọn tháng */}
      <div className="h-9 flex items-center bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 px-2.5 rounded-lg text-xs font-semibold border border-[var(--border-subtle)] shrink-0">
        <Calendar className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 mr-1.5 shrink-0" />
        <select
          value={selectedMonth}
          onChange={(e) => setSelectedMonth(e.target.value)}
          aria-label="Chọn tháng"
          className="bg-transparent border-none outline-none cursor-pointer pr-1 font-semibold text-slate-800 dark:text-slate-100 text-xs [&>option]:bg-white [&>option]:text-slate-900 dark:[&>option]:bg-slate-900 dark:[&>option]:text-slate-100"
        >
          <option value="ALL">Toàn thời gian</option>
          {availableMonths.length === 0 && (
            <option value={getCurrentMonthKey()}>{getMonthDisplayLabel(getCurrentMonthKey())}</option>
          )}
          {availableMonths.map((m) => (
            <option key={m} value={m}>
              {getMonthDisplayLabel(m)}
            </option>
          ))}
        </select>
      </div>

      {/* Quét hóa đơn AI */}
      {onOpenScanner && (
        <button
          type="button"
          onClick={() => {
            haptic.light();
            onOpenScanner();
          }}
          title="Quét hóa đơn thông minh bằng Gemini Vision AI"
          className="h-9 inline-flex items-center gap-1.5 px-3 text-xs font-bold text-indigo-700 dark:text-indigo-200 bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 border border-indigo-200 dark:border-indigo-800 rounded-lg transition-colors cursor-pointer active:scale-95 whitespace-nowrap shrink-0"
        >
          <Camera className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
          <span className="hidden 2xl:inline">Quét hóa đơn AI</span>
          <span className="2xl:hidden">Quét AI</span>
        </button>
      )}

      {/* Thêm giao dịch */}
      <button
        type="button"
        onClick={() => {
          haptic.light();
          onOpenAddModal();
        }}
        className="h-9 inline-flex items-center gap-1.5 px-3.5 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 active:bg-blue-800 rounded-lg transition-colors active:scale-95 cursor-pointer whitespace-nowrap shrink-0"
      >
        <Plus className="w-4 h-4" />
        <span className="hidden sm:inline">Thêm giao dịch</span>
        <span className="sm:hidden">Thêm</span>
      </button>

      {/* Đặt lại sổ trống */}
      <button
        type="button"
        onClick={onOpenResetConfirm}
        title="Đặt lại sổ trống trên thiết bị"
        aria-label="Đặt lại sổ trống trên thiết bị"
        className="hidden xl:inline-flex items-center justify-center w-9 h-9 text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-[var(--border-subtle)] rounded-lg transition-colors cursor-pointer shrink-0"
      >
        <RotateCcw className="w-4 h-4" />
      </button>
    </>
  );

  return (
    <UnifiedTopBar
      appId="FINANCE"
      title={tabTitles[activeTab]}
      centerSlot={centerSlot}
      domainActions={domainActions}
      onOpenBackupModal={onOpenBackupModal}
      themeToggleTestId="desktop-theme-toggle"
    />
  );
}

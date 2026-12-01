"use client";

import React from "react";
import { Building2 } from "lucide-react";
import { useFinance } from "@/context/FinanceContext";
import { SkyOneRouteTab } from "@/types/finance";
import { UnifiedTopBar } from "@/components/shell/UnifiedTopBar";

interface SkyOneTopBarProps {
  onOpenBackupModal: () => void;
}

const SKYONE_TITLES: Record<SkyOneRouteTab, string> = {
  OVERVIEW: "Tổng quan & Stress-Test Khoản vay",
  ADVISOR: "Cố vấn Chiến lược Tài chính & BĐS",
  SCHEDULE: "Lịch trả nợ & Dòng tiền",
  PREPAYMENT: "Mô phỏng & Trả gốc trước hạn",
  CONTRACT: "Hợp đồng & Hồ sơ Pháp lý",
  DATA_ADMIN: "Quản trị Dữ liệu Hệ thống",
  SETTINGS: "Cài đặt & Bảo mật Tổ ấm",
};

export function SkyOneTopBar({ onOpenBackupModal }: SkyOneTopBarProps) {
  const { skyoneTab, skyoneLoan } = useFinance();

  const subtitle = (
    <>
      <span className="inline-flex items-center gap-1 font-semibold text-indigo-700 dark:text-indigo-300 whitespace-nowrap">
        <Building2 className="w-3.5 h-3.5" />
        {skyoneLoan.projectName}
      </span>
      <span aria-hidden="true">·</span>
      <span className="whitespace-nowrap font-medium text-slate-700 dark:text-slate-300">
        {skyoneLoan.unitCode.toLowerCase().startsWith("căn")
          ? skyoneLoan.unitCode
          : `Căn ${skyoneLoan.unitCode}`}
      </span>
      <span aria-hidden="true">·</span>
      <span className="truncate">{skyoneLoan.bankName}</span>
    </>
  );

  return (
    <UnifiedTopBar
      appId="SKYONE"
      title={SKYONE_TITLES[skyoneTab]}
      subtitle={subtitle}
      onOpenBackupModal={onOpenBackupModal}
      showBackupLabel
      themeToggleTestId="skyone-desktop-theme-toggle"
    />
  );
}

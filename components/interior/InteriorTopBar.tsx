"use client";

import React from "react";
import { useFinance } from "@/context/FinanceContext";
import { FullscreenToggle } from "@/components/common/FullscreenToggle";
import { InteriorRouteTab } from "@/types/finance";
import { UnifiedTopBar } from "@/components/shell/UnifiedTopBar";

interface InteriorTopBarProps {
  onOpenBackupModal: () => void;
}

const TAB_TITLES: Record<InteriorRouteTab, { title: string; subtitle: string }> = {
  STUDIO: {
    title: "Phối Cảnh Nội Thất 3D · A.12A.07",
    subtitle: "Loại A2 (51.0 m² thông thủy · 55.3 m² xây dựng) · So sánh PA-A & PA-B Dual Studio",
  },
  BOQ: {
    title: "Dự Toán BOQ & Tiến Độ Mua Sắm",
    subtitle: "Khung mục tiêu 100–150 triệu trọn gói nội thất gỗ + điện máy · Bếp & WC CĐT = 0 đ",
  },
  READINESS: {
    title: "Cầu Nối Tài Chính Nhận Nhà Q3/2027",
    subtitle: "Hợp nhất Tiền mặt + Thặng dư + Kho Vàng (Bid) vs PBT 2% + Sổ hồng 5% + BOQ Nội thất",
  },
  CHECKLIST: {
    title: "Danh Mục Nghiệm Thu Bàn Giao Phú Đông",
    subtitle: "Đối chiếu chuẩn 8 khu vực 01–08 từ Lecmax, Changyih đến trọn bộ Hafele",
  },
};

export function InteriorTopBar({ onOpenBackupModal }: InteriorTopBarProps) {
  const { interiorTab } = useFinance();
  const meta = TAB_TITLES[interiorTab] || TAB_TITLES.STUDIO;

  const domainActions = (
    <FullscreenToggle
      variant="icon"
      titleEnter="Toàn màn hình ứng dụng"
      titleExit="Thoát toàn màn hình (Esc)"
    />
  );

  return (
    <UnifiedTopBar
      appId="INTERIOR"
      title={meta.title}
      subtitle={meta.subtitle}
      domainActions={domainActions}
      onOpenBackupModal={onOpenBackupModal}
      showBackupLabel
    />
  );
}

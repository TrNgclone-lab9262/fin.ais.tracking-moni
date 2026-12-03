"use client";

import React, { useState } from "react";
import { RefreshCw } from "lucide-react";
import { useFinance } from "@/context/FinanceContext";
import { useActiveTasks } from "@/context/ActiveTaskContext";
import { GoldRouteTab } from "@/types/finance";
import { UnifiedTopBar } from "@/components/shell/UnifiedTopBar";

interface GoldTopBarProps {
  onOpenBackupModal: () => void;
}

const TAB_TITLES: Record<GoldRouteTab, { title: string; subtitle: string }> = {
  OVERVIEW: {
    title: "Kho Tích Sản Vàng & Phòng Vệ Tài Sản",
    subtitle: "Định giá thanh khoản thực nhận theo giá Bid · Ưu tiên Nhẫn trơn 9999",
  },
  LOTS: {
    title: "Sổ Lô Vàng & Kế Toán Giá Vốn",
    subtitle: "Theo dõi từng hóa đơn mua, giá vốn bình quân (WAC) và lịch sử bán FIFO / chỉ định lô",
  },
  PRICES: {
    title: "Bảng Giá Mua–Bán & Chênh Lệch Nội–Ngoại",
    subtitle: "Nhập nhanh thủ công hoặc cập nhật giá tham khảo từ máy chủ · So sánh XAU/USD",
  },
  DCA: {
    title: "Kế Hoạch Tích Lũy Vàng Đều Đặn (DCA)",
    subtitle: "Định lượng tiến độ dự phòng cho cột mốc nhận nhà Q3/2027 & tất toán 08/2028",
  },
  SIMULATOR: {
    title: "Mô Phỏng Bán Vàng Thanh Khoản Q3/2027",
    subtitle: "So sánh chiến lược bán lỗ spread ít nhất, tối ưu lãi thực và lượng vàng giữ lại",
  },
};

export function GoldTopBar({ onOpenBackupModal }: GoldTopBarProps) {
  const { goldTab, fetchReferenceGoldPrices } = useFinance();
  const { startTask, finishTask } = useActiveTasks();
  const [isRefreshingPrice, setIsRefreshingPrice] = useState(false);
  const [priceFeedback, setPriceFeedback] = useState<string | null>(null);

  const meta = TAB_TITLES[goldTab];

  const handleRefreshPrices = async () => {
    setIsRefreshingPrice(true);
    setPriceFeedback(null);
    startTask("gold-price-refresh", "Đang lấy giá Vàng tham khảo…", "gold");
    try {
      const res = await fetchReferenceGoldPrices(true);
      if (res.ok) {
        const doneLabel =
          res.mode === "LIVE_FEED" ? "Đã cập nhật theo XAU/USD" : "Đã nạp giá tham khảo VN";
        setPriceFeedback(doneLabel);
        finishTask("gold-price-refresh", doneLabel);
        window.setTimeout(() => setPriceFeedback(null), 4000);
      } else {
        setPriceFeedback(res.error || "Chưa lấy được giá");
        finishTask("gold-price-refresh");
        window.setTimeout(() => setPriceFeedback(null), 4000);
      }
    } catch {
      finishTask("gold-price-refresh");
    } finally {
      setIsRefreshingPrice(false);
    }
  };

  const domainActions = (
    <>
      {priceFeedback && (
        <span className="text-xs font-semibold text-amber-700 dark:text-amber-300 hidden xl:inline whitespace-nowrap">
          {priceFeedback}
        </span>
      )}
      <button
        type="button"
        onClick={handleRefreshPrices}
        disabled={isRefreshingPrice}
        className="h-9 inline-flex items-center gap-1.5 px-3 rounded-lg text-xs font-bold bg-amber-50 dark:bg-amber-950/50 hover:bg-amber-100 dark:hover:bg-amber-900/50 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
      >
        <RefreshCw className={`w-3.5 h-3.5 ${isRefreshingPrice ? "animate-spin" : ""}`} />
        <span>Lấy giá tham khảo</span>
      </button>
    </>
  );

  return (
    <UnifiedTopBar
      appId="GOLD"
      title={meta.title}
      subtitle={meta.subtitle}
      domainActions={domainActions}
      onOpenBackupModal={onOpenBackupModal}
      showBackupLabel
    />
  );
}

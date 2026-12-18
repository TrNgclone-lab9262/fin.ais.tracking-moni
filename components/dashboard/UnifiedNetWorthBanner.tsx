"use client";

import React, { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  ArrowUpRight,
  Building2,
  ChevronDown,
  Coins,
  Eye,
  EyeOff,
  Landmark,
  Layers,
  Wallet,
} from "lucide-react";
import { useFinance } from "@/context/FinanceContext";
import { formatVNDMasked } from "@/lib/formatters";
import { HorizontalCardCarousel } from "@/components/common/MotionPrimitives";

interface UnifiedNetWorthBannerProps {
  compact?: boolean;
  headerAction?: React.ReactNode;
  showPrivacyToggle?: boolean;
  collapsibleBreakdownOnMobile?: boolean;
}

export function UnifiedNetWorthBanner({
  compact = false,
  headerAction,
  showPrivacyToggle = false,
  collapsibleBreakdownOnMobile = false,
}: UnifiedNetWorthBannerProps) {
  const { unifiedNetWorth, isPrivacyMode, togglePrivacyMode, switchSubApp } = useFinance();
  const [includeRealEstate, setIncludeRealEstate] = useState<boolean>(true);
  const [isBreakdownExpanded, setIsBreakdownExpanded] = useState<boolean>(false);
  const prefersReducedMotion = useReducedMotion();

  const displayTotal = includeRealEstate
    ? unifiedNetWorth.totalHouseholdNetWorthVnd
    : unifiedNetWorth.liquidNetWorthVnd;

  // Tính tỷ trọng thanh cấu trúc tương ứng với chế độ đang chọn
  const denom = includeRealEstate
    ? Math.max(1, unifiedNetWorth.grossAssetsVnd)
    : Math.max(
        1,
        Math.max(0, unifiedNetWorth.liquidCashVnd) +
          unifiedNetWorth.otherInvestmentsVnd +
          unifiedNetWorth.goldBidValueVnd +
          unifiedNetWorth.receivablesVnd
      );

  const cashPct = Math.round((Math.max(0, unifiedNetWorth.liquidCashVnd) / denom) * 100);
  const invPct = Math.round((unifiedNetWorth.otherInvestmentsVnd / denom) * 100);
  const goldPct = Math.round((unifiedNetWorth.goldBidValueVnd / denom) * 100);
  const realEstatePct = includeRealEstate
    ? Math.max(0, 100 - cashPct - invPct - goldPct)
    : 0;

  const renderBreakdownCards = (carouselOnMobile: boolean) => {
    const slideCls = carouselOnMobile
      ? "max-sm:w-[76%] max-sm:shrink-0 max-sm:snap-start tap-spring-sm"
      : "tap-spring-sm";
    return (
      <>
        <button
          type="button"
          onClick={() => switchSubApp("FINANCE", { financeTab: "accounts" })}
          className={`group text-left rounded-xl bg-white/[0.06] hover:bg-white/[0.11] border border-white/10 px-3 py-2.5 cursor-pointer ${slideCls}`}
        >
          <div className="flex items-center justify-between text-[11px] text-slate-300">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              Tiền &amp; Ví
            </span>
            <Wallet className="w-3.5 h-3.5 text-emerald-300 opacity-75 group-hover:opacity-100" />
          </div>
          <p className="mt-1 text-sm font-semibold tabular-nums text-white">
            {formatVNDMasked(unifiedNetWorth.liquidCashVnd, isPrivacyMode)}
          </p>
          <p className="text-[11px] text-slate-400 tabular-nums truncate">
            Nợ thẻ &amp; ngắn hạn: -{formatVNDMasked(unifiedNetWorth.totalShortTermLiabilitiesVnd, isPrivacyMode)}
          </p>
        </button>

        <button
          type="button"
          onClick={() => switchSubApp("FINANCE", { financeTab: "debts_invest" })}
          className={`group text-left rounded-xl bg-white/[0.06] hover:bg-white/[0.11] border border-white/10 px-3 py-2.5 cursor-pointer ${slideCls}`}
        >
          <div className="flex items-center justify-between text-[11px] text-slate-300">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-sky-400" />
              Đầu tư khác
            </span>
            <Landmark className="w-3.5 h-3.5 text-sky-300 opacity-75 group-hover:opacity-100" />
          </div>
          <p className="mt-1 text-sm font-semibold tabular-nums text-white">
            {formatVNDMasked(unifiedNetWorth.otherInvestmentsVnd, isPrivacyMode)}
          </p>
          <p className="text-[11px] text-slate-400 tabular-nums truncate">
            Cho vay chờ thu: {formatVNDMasked(unifiedNetWorth.receivablesVnd, isPrivacyMode)}
          </p>
        </button>

        <button
          type="button"
          onClick={() => switchSubApp("GOLD", { goldTab: "OVERVIEW" })}
          className={`group text-left rounded-xl bg-white/[0.06] hover:bg-white/[0.11] border border-white/10 px-3 py-2.5 cursor-pointer ${slideCls}`}
        >
          <div className="flex items-center justify-between text-[11px] text-slate-300">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-amber-400" />
              Kho Vàng (Bid)
            </span>
            <Coins className="w-3.5 h-3.5 text-amber-300 opacity-75 group-hover:opacity-100" />
          </div>
          <p className="mt-1 text-sm font-semibold tabular-nums text-white">
            {formatVNDMasked(unifiedNetWorth.goldBidValueVnd, isPrivacyMode)}
          </p>
          <p className="text-[11px] text-amber-200/80 inline-flex items-center gap-0.5 tabular-nums">
            Tỷ trọng {goldPct}% <ArrowUpRight className="w-3 h-3" />
          </p>
        </button>

        <button
          type="button"
          onClick={() => switchSubApp("SKYONE", { skyoneTab: "OVERVIEW" })}
          className={`group text-left rounded-xl bg-white/[0.06] hover:bg-white/[0.11] border border-white/10 px-3 py-2.5 cursor-pointer ${slideCls}`}
        >
          <div className="flex items-center justify-between text-[11px] text-slate-300">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-indigo-400" />
              Vốn chủ SKYONE
            </span>
            <Building2 className="w-3.5 h-3.5 text-indigo-300 opacity-75 group-hover:opacity-100" />
          </div>
          <p className="mt-1 text-sm font-semibold tabular-nums text-white">
            {formatVNDMasked(unifiedNetWorth.skyoneEquityVnd, isPrivacyMode)}
          </p>
          <p className="text-[11px] text-slate-400 tabular-nums truncate">
            Dư nợ BIDV: {formatVNDMasked(unifiedNetWorth.skyoneRemainingDebtVnd, isPrivacyMode)}
          </p>
        </button>
      </>
    );
  };

  return (
    <section
      aria-label="Tổng Gia Sản Hợp Nhất 4 Sub-App"
      className={`rounded-2xl border border-[var(--border-subtle)] bg-gradient-to-br from-slate-900 via-slate-900 to-emerald-950 text-white shadow-xs ${
        collapsibleBreakdownOnMobile
          ? "p-3.5 sm:p-4"
          : compact
            ? "p-4"
            : "p-5"
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5 sm:gap-3">
        <div className="space-y-1 flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-medium text-emerald-300/90 min-w-0">
              <Layers className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Tổng Gia Sản Hộ Gia Đình Hợp Nhất</span>
            </div>
            {headerAction && <div className="shrink-0">{headerAction}</div>}
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <p
              className={`font-display ${
                compact ? "text-2xl" : "text-3xl"
              } font-extrabold tracking-tight tabular-nums text-white`}
            >
              {formatVNDMasked(displayTotal, isPrivacyMode)}
            </p>
            {showPrivacyToggle && (
              <button
                type="button"
                onClick={togglePrivacyMode}
                data-testid="launcher-banner-privacy-toggle"
                aria-label={isPrivacyMode ? "Hiện số tiền" : "Ẩn số tiền"}
                title={isPrivacyMode ? "Bấm để hiện số tiền" : "Ẩn số tiền"}
                className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center text-slate-200 hover:text-white tap-spring cursor-pointer shrink-0"
              >
                {isPrivacyMode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            )}
            <span className="text-[11px] sm:text-xs text-slate-300/80 tabular-nums">
              {includeRealEstate ? "(Gồm vốn chủ BĐS SKYONE)" : "(Tài sản thanh khoản ngay)"}
            </span>
          </div>
        </div>

        {/* Toggle Chế độ */}
        <div
          role="tablist"
          aria-label="Chế độ xem tổng tài sản"
          className="inline-flex rounded-xl bg-white/10 p-1 self-start shrink-0 border border-white/10"
        >
          <button
            type="button"
            role="tab"
            aria-selected={!includeRealEstate}
            onClick={() => setIncludeRealEstate(false)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium tap-spring cursor-pointer whitespace-nowrap shrink-0 ${
              !includeRealEstate
                ? "bg-white text-slate-900 shadow-sm"
                : "text-slate-200 hover:text-white"
            }`}
          >
            Thanh khoản ngay
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={includeRealEstate}
            onClick={() => setIncludeRealEstate(true)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium tap-spring cursor-pointer whitespace-nowrap shrink-0 ${
              includeRealEstate
                ? "bg-emerald-400 text-slate-950 shadow-sm"
                : "text-slate-200 hover:text-white"
            }`}
          >
            Tổng gia sản (+ BĐS)
          </button>
        </div>
      </div>

      {/* Thanh phân bổ tỷ trọng */}
      <div className={`${collapsibleBreakdownOnMobile ? "mt-3 sm:mt-4" : "mt-4"} space-y-2`}>
        <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden flex">
          {cashPct > 0 && (
            <div
              className="bg-emerald-400 h-full transition-all duration-300"
              style={{ width: `${cashPct}%` }}
              title={`Tiền & Ví: ${cashPct}%`}
            />
          )}
          {invPct > 0 && (
            <div
              className="bg-sky-400 h-full transition-all duration-300"
              style={{ width: `${invPct}%` }}
              title={`Đầu tư khác: ${invPct}%`}
            />
          )}
          {goldPct > 0 && (
            <div
              className="bg-amber-400 h-full transition-all duration-300"
              style={{ width: `${goldPct}%` }}
              title={`Kho Vàng (Bid): ${goldPct}%`}
            />
          )}
          {includeRealEstate && realEstatePct > 0 && (
            <div
              className="bg-indigo-400 h-full transition-all duration-300"
              style={{ width: `${realEstatePct}%` }}
              title={`Vốn chủ BĐS SKYONE: ${realEstatePct}%`}
            />
          )}
        </div>

        {/* 4 Khối tài sản + Nợ ngắn hạn */}
        {collapsibleBreakdownOnMobile ? (
          <>
            {/* Tablet & Desktop (>= 640px): luôn bung đầy đủ */}
            <div className="hidden sm:grid sm:grid-cols-2 lg:grid-cols-4 gap-2 pt-1">
              {renderBreakdownCards(false)}
            </div>

            {/* Mobile (< 640px): thu gọn mặc định, bấm để mở rộng */}
            <div className="sm:hidden">
              <button
                type="button"
                data-testid="launcher-banner-breakdown-toggle"
                aria-expanded={isBreakdownExpanded}
                onClick={() => setIsBreakdownExpanded((prev) => !prev)}
                className="w-full min-h-[40px] px-2.5 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.11] border border-white/10 flex items-center justify-between text-xs font-semibold text-slate-200 tap-spring cursor-pointer"
              >
                <span className="truncate">
                  {isBreakdownExpanded ? "Thu gọn 4 khối tài sản" : "Chi tiết 4 khối tài sản"}
                </span>
                <ChevronDown
                  className={`w-4 h-4 text-emerald-300 transition-transform duration-150 shrink-0 ${
                    isBreakdownExpanded ? "rotate-180" : ""
                  }`}
                />
              </button>

              <AnimatePresence initial={false}>
                {isBreakdownExpanded && (
                  <motion.div
                    initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                    transition={{
                      duration: prefersReducedMotion ? 0.1 : 0.18,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    className="grid grid-cols-2 gap-2 pt-2"
                  >
                    {renderBreakdownCards(false)}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </>
        ) : (
          <HorizontalCardCarousel
            itemCount={4}
            ariaLabel="4 khối tài sản gia đình"
            slideLabels={["Tiền & Ví", "Đầu tư khác", "Kho Vàng", "Vốn chủ SKYONE"]}
            trackClassName="sm:grid sm:grid-cols-2 lg:grid-cols-4 sm:gap-2 sm:overflow-visible sm:pb-0 pt-1"
            dotsClassName="sm:hidden"
            dotVariant="onDark"
          >
            {renderBreakdownCards(true)}
          </HorizontalCardCarousel>
        )}
      </div>
    </section>
  );
}

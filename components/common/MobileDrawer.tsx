"use client";

import React from "react";
import {
  X,
  Home,
  ArrowLeftRight,
  CreditCard,
  Target,
  Coins,
  Database,
  HelpCircle,
  Settings,
  Heart,
  Lock,
  TrendingDown,
  Calendar,
  Calculator,
  SlidersHorizontal,
  Compass,
  Layers,
  Box,
  ClipboardCheck,
  TrendingUp,
  Scale,
  Wallet,
  LayoutGrid,
} from "lucide-react";
import { useFinance, NavTab } from "@/context/FinanceContext";
import { usePWAUpdate } from "@/context/PWAUpdateContext";
import { APP_VERSION } from "@/constants/appVersion";
import { GoldRouteTab, InteriorRouteTab, SkyOneRouteTab } from "@/types/finance";
import { useHaptic } from "@/src/hooks/useHaptic";
import { EcosystemAppId } from "@/lib/appRegistry";
import { SUB_APP_THEMES } from "@/components/shell/subAppTheme";

interface MobileDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

export function MobileDrawer({ isOpen, onClose }: MobileDrawerProps) {
  const {
    activeApp,
    activeTab,
    setActiveTab,
    skyoneTab,
    setSkyoneTab,
    goldTab,
    setGoldTab,
    interiorTab,
    setInteriorTab,
    activePerspective,
    setActivePerspective,
    isCloudConnected,
    husbandCreditCard,
    wifeCreditCard,
    debts,
    settings,
    openAppLauncher,
    switchSubApp,
    lockApp,
  } = useFinance();

  const { hasUpdate } = usePWAUpdate();
  const haptic = useHaptic();

  if (!isOpen) return null;

  const resolvedAppId: EcosystemAppId =
    activeApp === "SKYONE" || activeApp === "GOLD" || activeApp === "INTERIOR"
      ? activeApp
      : "FINANCE";
  const theme = SUB_APP_THEMES[resolvedAppId];
  const BrandIconSvg = theme.IconSvg;

  const creditCardWarning =
    (husbandCreditCard && husbandCreditCard.usagePercentage > 30) ||
    (wifeCreditCard && wifeCreditCard.usagePercentage > 30);

  const activeDebtsCount = debts.filter((d) => d.status === "ACTIVE").length;

  const navItems: {
    id: NavTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: string;
    badgeColor?: string;
  }[] = [
    { id: "overview", label: "Tổng quan tổ ấm", icon: Home },
    { id: "transactions", label: "Sổ giao dịch", icon: ArrowLeftRight },
    {
      id: "accounts",
      label: "Tài khoản & Thẻ",
      icon: CreditCard,
      badge: creditCardWarning ? ">30%" : undefined,
      badgeColor: "bg-amber-400 text-amber-950",
    },
    { id: "planning", label: "Ngân sách & Mục tiêu", icon: Target },
    {
      id: "debts_invest",
      label: "Khoản nợ & Đầu tư",
      icon: Coins,
      badge: activeDebtsCount > 0 ? `${activeDebtsCount}` : undefined,
      badgeColor: "bg-blue-600 text-white",
    },
    { id: "data_admin", label: "Quản trị Dữ liệu", icon: Database },
    { id: "guide", label: "Cẩm nang tổ ấm", icon: HelpCircle },
    {
      id: "settings",
      label: "Cài đặt & Tùy biến",
      icon: Settings,
      badge: hasUpdate ? "Bản mới" : undefined,
      badgeColor: "bg-sky-300 text-blue-950",
    },
  ];

  const skyoneNavItems: {
    id: SkyOneRouteTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: "OVERVIEW", label: "Tổng quan & Stress-Test", icon: TrendingDown },
    { id: "ADVISOR", label: "Cố vấn Chiến lược", icon: Compass },
    { id: "SCHEDULE", label: "Lịch trả nợ & Dòng tiền", icon: Calendar },
    { id: "PREPAYMENT", label: "Trả gốc trước hạn", icon: Calculator },
    { id: "CONTRACT", label: "Hợp đồng & Lãi suất", icon: SlidersHorizontal },
    { id: "DATA_ADMIN", label: "Quản trị Dữ liệu", icon: Database },
    { id: "SETTINGS", label: "Cài đặt chung", icon: Settings },
  ];

  const goldNavItems: {
    id: GoldRouteTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: "OVERVIEW", label: "Tổng quan Kho Vàng", icon: Coins },
    { id: "LOTS", label: "Sổ Lô & Giá Vốn", icon: Layers },
    { id: "PRICES", label: "Bảng Giá & Spread", icon: TrendingUp },
    { id: "DCA", label: "Kế hoạch DCA", icon: Target },
    { id: "SIMULATOR", label: "Mô phỏng Bán 2027", icon: Scale },
  ];

  const interiorNavItems: {
    id: InteriorRouteTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: "STUDIO", label: "Không gian 3D & 2D", icon: Box },
    { id: "BOQ", label: "Dự toán BOQ & Mua sắm", icon: Calculator },
    { id: "READINESS", label: "Cầu Nối Nhận Nhà", icon: Wallet },
    { id: "CHECKLIST", label: "Nghiệm Thu A.12A.07", icon: ClipboardCheck },
  ];

  const activeNavList =
    resolvedAppId === "SKYONE"
      ? skyoneNavItems.map((i) => ({
          ...i,
          isActive: skyoneTab === i.id,
          onSelect: () => {
            haptic.light();
            setSkyoneTab(i.id);
            onClose();
          },
          badge: undefined,
          badgeColor: undefined,
        }))
      : resolvedAppId === "GOLD"
        ? goldNavItems.map((i) => ({
            ...i,
            isActive: goldTab === i.id,
            onSelect: () => {
              haptic.light();
              setGoldTab(i.id);
              onClose();
            },
            badge: undefined,
            badgeColor: undefined,
          }))
        : resolvedAppId === "INTERIOR"
          ? interiorNavItems.map((i) => ({
              ...i,
              isActive: interiorTab === i.id,
              onSelect: () => {
                haptic.light();
                setInteriorTab(i.id);
                onClose();
              },
              badge: undefined,
              badgeColor: undefined,
            }))
          : navItems.map((i) => ({
              ...i,
              isActive: activeTab === i.id,
              onSelect: () => {
                haptic.light();
                setActiveTab(i.id);
                onClose();
              },
            }));

  const showQuickSettingsShortcut = resolvedAppId === "GOLD" || resolvedAppId === "INTERIOR";

  return (
    <div className="fixed inset-0 z-50 flex md:hidden animate-in fade-in duration-200">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-xs transition-opacity"
        onClick={onClose}
      />

      {/* Drawer Content */}
      <div
        className={`relative w-full max-w-[320px] text-white h-full pt-safe pb-safe shadow-2xl flex flex-col justify-between z-10 animate-in slide-in-from-left duration-200 select-none ${theme.drawerBg}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="overflow-y-auto flex-1">
          {/* Brand Header */}
          <div className="h-18 flex items-center justify-between px-4 border-b border-white/15">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${theme.sidebarIconBox}`}
              >
                <BrandIconSvg className="w-7 h-7" />
              </div>
              <div className="min-w-0">
                <span className="font-display font-extrabold text-base tracking-tight block leading-tight truncate">
                  {theme.brandTitle}
                </span>
                <span
                  className={`text-[11px] font-semibold block truncate mt-0.5 ${theme.sidebarSubtitleText}`}
                >
                  {theme.brandSubtitle}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                haptic.light();
                onClose();
              }}
              aria-label="Đóng menu"
              className="w-9 h-9 rounded-lg text-white/80 hover:text-white hover:bg-white/15 flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Family Mini Profile & Perspective Switcher */}
          <div className={`p-3.5 mx-3 my-3 rounded-xl space-y-2.5 ${theme.drawerCardBg}`}>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-white flex items-center gap-1.5 truncate">
                <span>{settings.husbandName}</span>
                <Heart className="w-3.5 h-3.5 text-rose-400 fill-rose-400 shrink-0" />
                <span>{settings.wifeName}</span>
              </span>
              <span className="text-[10px] text-emerald-300 font-bold shrink-0">
                {isCloudConnected ? "Cloud Sync" : "Local-First"}
              </span>
            </div>

            <div className={`grid grid-cols-3 gap-1 p-1 rounded-lg text-xs font-bold ${theme.drawerSwitchContainer}`}>
              {(
                [
                  { id: "ALL", label: "Chung" },
                  { id: "HUSBAND", label: settings.husbandName },
                  { id: "WIFE", label: settings.wifeName },
                ] as const
              ).map((p) => {
                const isSelected = activePerspective === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      haptic.light();
                      setActivePerspective(p.id);
                    }}
                    className={`py-1.5 px-1 rounded-md truncate transition-all active:scale-95 cursor-pointer ${
                      isSelected ? theme.drawerSwitchActive : theme.drawerSwitchInactive
                    }`}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Unified 1-Line Navigation Links */}
          <nav className="px-3 py-1 space-y-1">
            {activeNavList.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={item.onSelect}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-[13px] font-semibold transition-all active:scale-[0.98] cursor-pointer min-h-[44px] ${
                    item.isActive ? theme.drawerNavActive : theme.drawerNavInactive
                  }`}
                >
                  <Icon
                    className={`w-[18px] h-[18px] shrink-0 ${
                      item.isActive ? theme.drawerNavIconActive : theme.drawerNavIconInactive
                    }`}
                  />
                  <span className="flex-1 text-left truncate whitespace-nowrap">{item.label}</span>
                  {item.badge && (
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-md shrink-0 tabular-nums ${
                        item.badgeColor || "bg-white/20 text-white"
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Unified Footer */}
        <div className={`p-3.5 text-[11px] space-y-2 shrink-0 ${theme.sidebarFooterBg}`}>
          {showQuickSettingsShortcut && (
            <button
              type="button"
              onClick={() => {
                haptic.light();
                onClose();
                switchSubApp("FINANCE", { financeTab: "settings" });
              }}
              className={`w-full min-h-[40px] py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer ${theme.sidebarFooterBtn}`}
            >
              <Settings className="w-3.5 h-3.5" />
              <span>Cài đặt &amp; Quản trị</span>
            </button>
          )}

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                haptic.light();
                onClose();
                openAppLauncher();
              }}
              className={`min-h-[40px] py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${theme.sidebarFooterBtn}`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>App Launcher</span>
            </button>
            <button
              type="button"
              onClick={() => {
                haptic.medium();
                onClose();
                lockApp();
              }}
              className={`min-h-[40px] py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${theme.sidebarFooterBtn}`}
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Khóa app</span>
            </button>
          </div>

          <div className={`flex items-center justify-between px-1 ${theme.sidebarFooterMuted}`}>
            <span>{theme.brandTitle}</span>
            <span className="tabular-nums">v{APP_VERSION}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

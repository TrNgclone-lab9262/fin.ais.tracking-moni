"use client";

import React from "react";
import { EcosystemAppId } from "@/lib/appRegistry";
import {
  FinanceAppIconSvg,
  SkyOneAppIconSvg,
  GoldAppIconSvg,
  InteriorAppIconSvg,
} from "@/components/common/SubAppIcons";

export interface SubAppVisualTheme {
  id: EcosystemAppId;
  brandTitle: string;
  brandSubtitle: string;
  IconSvg: React.ComponentType<{ className?: string }>;
  // Desktop Sidebar
  sidebarBg: string;
  sidebarBorder: string;
  sidebarHeaderBorder: string;
  sidebarIconBox: string;
  sidebarSubtitleText: string;
  sidebarSectionLabel: string;
  sidebarLiveCard: string;
  sidebarNavActive: string;
  sidebarNavInactive: string;
  sidebarNavIconActive: string;
  sidebarNavIconInactive: string;
  sidebarCollapseBtn: string;
  sidebarFooterBg: string;
  sidebarFooterBtn: string;
  sidebarEcosystemContainer: string;
  sidebarEcosystemItemActive: string;
  sidebarEcosystemActiveText: string;
  sidebarEcosystemItemInactive: string;
  sidebarFooterMuted: string;
  // Mobile Drawer
  drawerBg: string;
  drawerHeaderBg: string;
  drawerCardBg: string;
  drawerNavActive: string;
  drawerNavInactive: string;
  drawerNavIconActive: string;
  drawerNavIconInactive: string;
  drawerSwitchContainer: string;
  drawerSwitchActive: string;
  drawerSwitchInactive: string;
  // Mobile Header & Bottom Nav
  mobileUpdateDot: string;
  mobileBottomActiveText: string;
  mobileBottomActivePill: string;
  // TopBar / Focus Ring
  focusRing: string;
  // Overview Hero KPI Card (#1)
  heroCardGradient: string;
  heroLabelText: string;
  heroSubtext: string;
  heroIconBox: string;
}

export const SUB_APP_THEMES: Record<EcosystemAppId, SubAppVisualTheme> = {
  FINANCE: {
    id: "FINANCE",
    brandTitle: "HOME MONI",
    brandSubtitle: "Quản lý Thu Chi Tổ Ấm",
    IconSvg: FinanceAppIconSvg,
    sidebarBg:
      "bg-gradient-to-b from-[#1E3A8A] via-[#1D4ED8] to-[#172554] dark:from-[#0F172A] dark:via-[#111827] dark:to-[#090F1D]",
    sidebarBorder: "border-r border-blue-900/40 dark:border-slate-800 shadow-xl shadow-blue-950/20",
    sidebarHeaderBorder: "border-b border-blue-800/40 dark:border-slate-800",
    sidebarIconBox: "bg-white/12 border border-white/20",
    sidebarSubtitleText: "text-blue-200 dark:text-slate-400",
    sidebarSectionLabel: "text-blue-200/70 dark:text-slate-400",
    sidebarLiveCard: "bg-blue-950/45 dark:bg-slate-900/90 border border-blue-400/20 dark:border-slate-800",
    sidebarNavActive: "bg-white dark:bg-blue-600 text-blue-950 dark:text-white font-extrabold shadow-sm",
    sidebarNavInactive: "text-blue-100 dark:text-slate-300 hover:bg-white/10 hover:text-white",
    sidebarNavIconActive: "text-blue-700 dark:text-white",
    sidebarNavIconInactive: "text-blue-200 dark:text-slate-400 group-hover:text-white",
    sidebarCollapseBtn: "bg-blue-600 hover:bg-blue-500 text-white",
    sidebarFooterBg: "border-t border-blue-800/40 dark:border-slate-800 bg-black/20 dark:bg-black/25",
    sidebarFooterBtn:
      "bg-white/10 hover:bg-white/20 text-white border border-white/10 dark:bg-slate-800/80 dark:hover:bg-slate-800 dark:text-slate-100 dark:border-slate-700/80",
    sidebarEcosystemContainer:
      "bg-blue-950/35 border border-blue-400/15 dark:bg-slate-900/75 dark:border-slate-800",
    sidebarEcosystemItemActive:
      "bg-white/15 text-white font-bold dark:bg-blue-500/20 dark:text-blue-100",
    sidebarEcosystemActiveText: "text-blue-200 dark:text-blue-300",
    sidebarEcosystemItemInactive:
      "text-blue-100/90 hover:bg-white/10 hover:text-white dark:text-slate-300 dark:hover:bg-slate-800/80 dark:hover:text-white",
    sidebarFooterMuted: "text-blue-200/80 dark:text-slate-400",
    drawerBg:
      "bg-[#1E3A8A] dark:bg-[#0F172A] bg-gradient-to-b from-[#1E3A8A] via-[#1D4ED8] to-[#172554] dark:from-[#0F172A] dark:via-[#111827] dark:to-[#090F1D]",
    drawerHeaderBg: "bg-[#1E3A8A] dark:bg-[#0F172A]",
    drawerCardBg: "bg-blue-950/40 dark:bg-slate-900/70 border border-blue-700/40 dark:border-slate-800",
    drawerNavActive: "bg-white dark:bg-blue-600 text-blue-950 dark:text-white font-extrabold shadow-sm",
    drawerNavInactive: "text-blue-100 dark:text-slate-300 hover:bg-white/10 hover:text-white",
    drawerNavIconActive: "text-blue-700 dark:text-white",
    drawerNavIconInactive: "text-blue-200 dark:text-slate-400",
    drawerSwitchContainer: "bg-blue-900/45 dark:bg-slate-800/80",
    drawerSwitchActive: "bg-white dark:bg-blue-600 text-blue-900 dark:text-white shadow-xs",
    drawerSwitchInactive: "text-blue-200 dark:text-slate-300 hover:text-white",
    mobileUpdateDot: "bg-blue-600",
    mobileBottomActiveText: "text-blue-600 dark:text-blue-400 font-bold",
    mobileBottomActivePill: "bg-blue-50 dark:bg-blue-950/70 text-blue-600 dark:text-blue-400",
    focusRing: "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500",
    heroCardGradient: "bg-gradient-to-br from-[#172B4D] via-[#1E3A8A] to-[#2563EB]",
    heroLabelText: "text-blue-100",
    heroSubtext: "text-blue-100/90",
    heroIconBox: "bg-white/15 text-white border border-white/20",
  },

  SKYONE: {
    id: "SKYONE",
    brandTitle: "SKYONE LOAN",
    brandSubtitle: "Khoản vay Căn hộ BIDV",
    IconSvg: SkyOneAppIconSvg,
    sidebarBg:
      "bg-gradient-to-b from-[#1E1B4B] via-[#312E81] to-[#0F172A] dark:from-[#0F172A] dark:via-[#111827] dark:to-[#090F1D]",
    sidebarBorder: "border-r border-indigo-900/40 dark:border-slate-800 shadow-xl shadow-indigo-950/25",
    sidebarHeaderBorder: "border-b border-indigo-800/40 dark:border-slate-800",
    sidebarIconBox: "bg-white/12 border border-white/20",
    sidebarSubtitleText: "text-indigo-200 dark:text-slate-400",
    sidebarSectionLabel: "text-indigo-200/70 dark:text-slate-400",
    sidebarLiveCard: "bg-indigo-950/50 dark:bg-slate-900/90 border border-indigo-400/25 dark:border-slate-800",
    sidebarNavActive: "bg-white dark:bg-indigo-600 text-indigo-950 dark:text-white font-extrabold shadow-sm",
    sidebarNavInactive: "text-indigo-100 dark:text-slate-300 hover:bg-white/10 hover:text-white",
    sidebarNavIconActive: "text-indigo-700 dark:text-white",
    sidebarNavIconInactive: "text-indigo-200 dark:text-slate-400 group-hover:text-white",
    sidebarCollapseBtn: "bg-indigo-600 hover:bg-indigo-500 text-white",
    sidebarFooterBg: "border-t border-indigo-800/40 dark:border-slate-800 bg-black/20 dark:bg-black/25",
    sidebarFooterBtn:
      "bg-white/10 hover:bg-white/20 text-white border border-white/10 dark:bg-slate-800/80 dark:hover:bg-slate-800 dark:text-slate-100 dark:border-slate-700/80",
    sidebarEcosystemContainer:
      "bg-indigo-950/40 border border-indigo-400/20 dark:bg-slate-900/75 dark:border-slate-800",
    sidebarEcosystemItemActive:
      "bg-white/15 text-white font-bold dark:bg-indigo-500/20 dark:text-indigo-100",
    sidebarEcosystemActiveText: "text-indigo-200 dark:text-indigo-300",
    sidebarEcosystemItemInactive:
      "text-indigo-100/90 hover:bg-white/10 hover:text-white dark:text-slate-300 dark:hover:bg-slate-800/80 dark:hover:text-white",
    sidebarFooterMuted: "text-indigo-200/80 dark:text-slate-400",
    drawerBg:
      "bg-[#1E1B4B] dark:bg-[#0F172A] bg-gradient-to-b from-[#1E1B4B] via-[#312E81] to-[#0F172A] dark:from-[#0F172A] dark:via-[#111827] dark:to-[#090F1D]",
    drawerHeaderBg: "bg-[#1E1B4B] dark:bg-[#0F172A]",
    drawerCardBg: "bg-indigo-950/45 dark:bg-slate-900/70 border border-indigo-700/40 dark:border-slate-800",
    drawerNavActive: "bg-white dark:bg-indigo-600 text-indigo-950 dark:text-white font-extrabold shadow-sm",
    drawerNavInactive: "text-indigo-100 dark:text-slate-300 hover:bg-white/10 hover:text-white",
    drawerNavIconActive: "text-indigo-700 dark:text-white",
    drawerNavIconInactive: "text-indigo-200 dark:text-slate-400",
    drawerSwitchContainer: "bg-indigo-900/45 dark:bg-slate-800/80",
    drawerSwitchActive: "bg-white dark:bg-indigo-600 text-indigo-950 dark:text-white shadow-xs",
    drawerSwitchInactive: "text-indigo-200 dark:text-slate-300 hover:text-white",
    mobileUpdateDot: "bg-indigo-600",
    mobileBottomActiveText: "text-indigo-700 dark:text-indigo-300 font-bold",
    mobileBottomActivePill: "bg-indigo-50 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300",
    focusRing: "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500",
    heroCardGradient: "bg-gradient-to-br from-[#1E1B4B] via-[#312E81] to-[#4338CA]",
    heroLabelText: "text-indigo-100",
    heroSubtext: "text-indigo-100/90",
    heroIconBox: "bg-white/15 text-white border border-white/20",
  },

  GOLD: {
    id: "GOLD",
    brandTitle: "GOLD VAULT",
    brandSubtitle: "Kho Tích Sản · Nhẫn 9999",
    IconSvg: GoldAppIconSvg,
    sidebarBg:
      "bg-gradient-to-b from-[#292524] via-[#1C1917] to-[#171412] dark:from-[#0F172A] dark:via-[#111827] dark:to-[#090F1D]",
    sidebarBorder: "border-r border-stone-800/90 dark:border-slate-800 shadow-xl shadow-stone-950/30",
    sidebarHeaderBorder: "border-b border-stone-800/80 dark:border-slate-800",
    sidebarIconBox: "bg-amber-500/15 border border-amber-500/30",
    sidebarSubtitleText: "text-amber-300/90 dark:text-slate-400",
    sidebarSectionLabel: "text-stone-400 dark:text-slate-400",
    sidebarLiveCard: "bg-stone-900/90 dark:bg-slate-900/90 border border-amber-500/25 dark:border-slate-800",
    sidebarNavActive: "bg-amber-500 text-stone-950 font-extrabold shadow-sm",
    sidebarNavInactive: "text-stone-300 dark:text-slate-300 hover:bg-white/10 hover:text-white",
    sidebarNavIconActive: "text-stone-950",
    sidebarNavIconInactive: "text-amber-400/90 group-hover:text-amber-300",
    sidebarCollapseBtn: "bg-amber-500 hover:bg-amber-400 text-stone-950",
    sidebarFooterBg: "border-t border-stone-800/80 dark:border-slate-800 bg-black/20 dark:bg-black/25",
    sidebarFooterBtn:
      "bg-stone-800/90 hover:bg-stone-800 text-slate-100 border border-stone-700/80 dark:bg-slate-800/80 dark:hover:bg-slate-800 dark:text-slate-100 dark:border-slate-700/80",
    sidebarEcosystemContainer:
      "bg-stone-900/75 border border-stone-700/60 dark:bg-slate-900/75 dark:border-slate-800",
    sidebarEcosystemItemActive:
      "bg-amber-500/20 text-amber-100 font-bold dark:bg-amber-500/20 dark:text-amber-100",
    sidebarEcosystemActiveText: "text-amber-300 dark:text-amber-300",
    sidebarEcosystemItemInactive:
      "text-stone-200/90 hover:bg-white/10 hover:text-white dark:text-slate-300 dark:hover:bg-slate-800/80 dark:hover:text-white",
    sidebarFooterMuted: "text-stone-400 dark:text-slate-400",
    drawerBg:
      "bg-[#451A03] dark:bg-[#0F172A] bg-gradient-to-b from-[#451A03] via-[#78350F] to-[#1C1917] dark:from-[#0F172A] dark:via-[#111827] dark:to-[#090F1D]",
    drawerHeaderBg: "bg-[#451A03] dark:bg-[#0F172A]",
    drawerCardBg: "bg-stone-950/55 dark:bg-slate-900/70 border border-amber-500/30 dark:border-slate-800",
    drawerNavActive: "bg-amber-400 text-stone-950 font-extrabold shadow-sm",
    drawerNavInactive: "text-amber-100/90 dark:text-slate-300 hover:bg-white/10 hover:text-white",
    drawerNavIconActive: "text-stone-950",
    drawerNavIconInactive: "text-amber-300",
    drawerSwitchContainer: "bg-black/30 dark:bg-slate-800/80",
    drawerSwitchActive: "bg-amber-400 text-stone-950 shadow-xs",
    drawerSwitchInactive: "text-amber-200 dark:text-slate-300 hover:text-white",
    mobileUpdateDot: "bg-amber-500",
    mobileBottomActiveText: "text-amber-700 dark:text-amber-400 font-bold",
    mobileBottomActivePill: "bg-amber-50 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300",
    focusRing: "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500",
    heroCardGradient: "bg-gradient-to-br from-[#3B1503] via-[#6D2E0A] to-[#9A4209]",
    heroLabelText: "text-amber-50",
    heroSubtext: "text-amber-50/95",
    heroIconBox: "bg-white/15 text-amber-50 border border-white/20",
  },

  INTERIOR: {
    id: "INTERIOR",
    brandTitle: "SKYONE STUDIO",
    brandSubtitle: "Nội thất 3D · SKYONE",
    IconSvg: InteriorAppIconSvg,
    sidebarBg:
      "bg-gradient-to-b from-[#134E4A] via-[#0F2426] to-[#0B1B1D] dark:from-[#0F172A] dark:via-[#111827] dark:to-[#090F1D]",
    sidebarBorder: "border-r border-teal-950/90 dark:border-slate-800 shadow-xl shadow-teal-950/30",
    sidebarHeaderBorder: "border-b border-teal-900/60 dark:border-slate-800",
    sidebarIconBox: "bg-teal-500/15 border border-teal-400/30",
    sidebarSubtitleText: "text-teal-200/90 dark:text-slate-400",
    sidebarSectionLabel: "text-teal-200/70 dark:text-slate-400",
    sidebarLiveCard: "bg-[#0F292B]/85 dark:bg-slate-900/90 border border-teal-400/25 dark:border-slate-800",
    sidebarNavActive: "bg-teal-500 text-slate-950 font-extrabold shadow-sm",
    sidebarNavInactive: "text-slate-200 dark:text-slate-300 hover:bg-white/10 hover:text-white",
    sidebarNavIconActive: "text-slate-950",
    sidebarNavIconInactive: "text-teal-300 dark:text-teal-400 group-hover:text-teal-200",
    sidebarCollapseBtn: "bg-teal-500 hover:bg-teal-400 text-slate-950",
    sidebarFooterBg: "border-t border-teal-900/60 dark:border-slate-800 bg-black/20 dark:bg-black/25",
    sidebarFooterBtn:
      "bg-white/10 hover:bg-white/20 text-slate-100 border border-white/10 dark:bg-slate-800/80 dark:hover:bg-slate-800 dark:text-slate-100 dark:border-slate-700/80",
    sidebarEcosystemContainer:
      "bg-teal-950/55 border border-teal-800/60 dark:bg-slate-900/75 dark:border-slate-800",
    sidebarEcosystemItemActive:
      "bg-teal-500/20 text-teal-50 font-bold dark:bg-teal-500/20 dark:text-teal-100",
    sidebarEcosystemActiveText: "text-teal-300 dark:text-teal-300",
    sidebarEcosystemItemInactive:
      "text-slate-200/90 hover:bg-white/10 hover:text-white dark:text-slate-300 dark:hover:bg-slate-800/80 dark:hover:text-white",
    sidebarFooterMuted: "text-teal-200/75 dark:text-slate-400",
    drawerBg:
      "bg-[#134E4A] dark:bg-[#0F172A] bg-gradient-to-b from-[#134E4A] via-[#115E59] to-[#0F172A] dark:from-[#0F172A] dark:via-[#111827] dark:to-[#090F1D]",
    drawerHeaderBg: "bg-[#134E4A] dark:bg-[#0F172A]",
    drawerCardBg: "bg-teal-950/50 dark:bg-slate-900/70 border border-teal-500/30 dark:border-slate-800",
    drawerNavActive: "bg-teal-400 text-slate-950 font-extrabold shadow-sm",
    drawerNavInactive: "text-teal-100/90 dark:text-slate-300 hover:bg-white/10 hover:text-white",
    drawerNavIconActive: "text-slate-950",
    drawerNavIconInactive: "text-teal-300",
    drawerSwitchContainer: "bg-black/30 dark:bg-slate-800/80",
    drawerSwitchActive: "bg-teal-400 text-slate-950 shadow-xs",
    drawerSwitchInactive: "text-teal-200 dark:text-slate-300 hover:text-white",
    mobileUpdateDot: "bg-teal-600",
    mobileBottomActiveText: "text-teal-700 dark:text-teal-400 font-bold",
    mobileBottomActivePill: "bg-teal-50 dark:bg-teal-500/20 text-teal-700 dark:text-teal-300",
    focusRing: "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500",
    heroCardGradient: "bg-gradient-to-br from-[#0F2426] via-[#115E59] to-[#0D9488]",
    heroLabelText: "text-teal-100",
    heroSubtext: "text-teal-100/90",
    heroIconBox: "bg-white/15 text-teal-100 border border-white/20",
  },
};

"use client";

import React from "react";
import { EcosystemAppId } from "@/lib/appRegistry";
import { SUB_APP_THEMES } from "./subAppTheme";

interface KpiHeroCardProps {
  appId: EcosystemAppId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: React.ReactNode;
  value: React.ReactNode;
  subtitle?: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
}

/**
 * Thẻ KPI Hero #1 đồng nhất trên toàn bộ 4 Sub-App:
 * Mang dải gradient thương hiệu riêng của từng app nhưng dùng chung typography, bo góc và khoảng đệm.
 */
export function KpiHeroCard({
  appId,
  label,
  icon: Icon,
  badge,
  value,
  subtitle,
  footer,
  className = "",
}: KpiHeroCardProps) {
  const theme = SUB_APP_THEMES[appId];

  return (
    <div
      className={`relative overflow-hidden rounded-xl p-4 sm:p-5 text-white shadow-xs flex flex-col justify-between gap-2.5 ${theme.heroCardGradient} ${className}`}
    >
      <div className="absolute -right-4 -bottom-4 w-24 h-24 bg-white/8 rounded-full blur-xl pointer-events-none" />
      <div className="flex items-center justify-between gap-2 relative">
        <span
          className={`text-xs font-bold flex items-center gap-1.5 min-w-0 truncate ${theme.heroLabelText}`}
        >
          <Icon className="w-4 h-4 shrink-0" />
          <span className="truncate">{label}</span>
        </span>
        {badge ? (
          <span className="text-[11px] font-bold text-white/95 shrink-0 tabular-nums">
            {badge}
          </span>
        ) : (
          <span
            aria-hidden="true"
            className={`hidden sm:flex w-7 h-7 rounded-lg items-center justify-center shrink-0 ${theme.heroIconBox}`}
          >
            <Icon className="w-3.5 h-3.5" />
          </span>
        )}
      </div>

      <div className="relative space-y-1.5">
        <div className="font-display text-2xl sm:text-[26px] font-black tracking-tight text-white tabular-nums leading-tight">
          {value}
        </div>
        {footer}
        {subtitle && (
          <p className={`text-[11px] font-medium tabular-nums truncate ${theme.heroSubtext}`}>
            {subtitle}
          </p>
        )}
      </div>
    </div>
  );
}

interface KpiStatCardProps {
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  iconToneClass?: string;
  metaRight?: React.ReactNode;
  value: React.ReactNode;
  valueToneClass?: string;
  subtitle?: React.ReactNode;
  footer?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}

/**
 * Thẻ KPI Chuẩn (#2..#4) dùng chung bề mặt, viền hairline và typography đồng nhất cho mọi sub-app.
 */
export function KpiStatCard({
  label,
  icon: Icon,
  iconToneClass = "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300",
  metaRight,
  value,
  valueToneClass = "text-[var(--heading)]",
  subtitle,
  footer,
  action,
  className = "",
}: KpiStatCardProps) {
  return (
    <div
      className={`relative rounded-xl p-3.5 sm:p-5 bg-[var(--surface)] border border-[var(--border-subtle)] shadow-xs flex flex-col justify-between gap-2 min-w-0 ${className}`}
    >
      <div className="flex items-center justify-between gap-1.5 min-w-0">
        <span className="text-[11px] sm:text-xs font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1.5 sm:gap-2 min-w-0">
          <span
            className={`w-6 h-6 sm:w-7 sm:h-7 rounded-lg flex items-center justify-center shrink-0 ${iconToneClass}`}
          >
            <Icon className="w-3.5 h-3.5" />
          </span>
          <span className="truncate">{label}</span>
        </span>
        {metaRight && (
          <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 shrink-0 tabular-nums whitespace-nowrap">
            {metaRight}
          </span>
        )}
      </div>

      <div className="space-y-1 min-w-0">
        <div className="flex items-center justify-between gap-2 min-w-0">
          <div
            className={`font-display text-lg sm:text-2xl font-black tracking-tight tabular-nums leading-tight truncate ${valueToneClass}`}
          >
            {value}
          </div>
          {action}
        </div>
        {footer}
        {subtitle && (
          <p className="text-[10.5px] sm:text-[11px] text-slate-500 dark:text-slate-400 font-medium tabular-nums truncate">
            {subtitle}
          </p>
        )}
      </div>
    </div>
  );
}

interface PageActionStripProps {
  icon: React.ComponentType<{ className?: string }>;
  iconToneClass: string;
  title: string;
  mobileTitle?: string;
  subtitle?: React.ReactNode;
  actions?: React.ReactNode;
  actionsClassName?: string;
}

/**
 * Thanh tiêu đề & hành động đầu trang đồng nhất cho các tab Tổng quan / Workspace.
 */
export function PageActionStrip({
  icon: Icon,
  iconToneClass,
  title,
  mobileTitle,
  subtitle,
  actions,
  actionsClassName,
}: PageActionStripProps) {
  return (
    <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-3 bg-[var(--surface)] rounded-xl px-4 sm:px-5 py-3.5 border border-[var(--border-subtle)] shadow-xs overflow-hidden">
      <div className="flex items-center gap-3 min-w-0 flex-1">
        <div
          className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${iconToneClass}`}
        >
          <Icon className="w-4 h-4" />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-sm sm:text-base font-extrabold text-[var(--heading)] leading-snug">
            {mobileTitle ? (
              <>
                <span className="sm:hidden">{mobileTitle}</span>
                <span className="hidden sm:inline">{title}</span>
              </>
            ) : (
              title
            )}
          </h2>
          {subtitle && (
            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed mt-0.5 break-words">
              {subtitle}
            </p>
          )}
        </div>
      </div>

      {actions && (
        <div
          className={
            actionsClassName ||
            "w-full sm:w-auto flex flex-wrap items-center gap-2"
          }
        >
          {actions}
        </div>
      )}
    </div>
  );
}

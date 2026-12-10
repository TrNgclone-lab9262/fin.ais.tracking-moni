"use client";

import React from "react";
import { Home, User, Users } from "lucide-react";

export type MemberRoleKey = "HUSBAND" | "WIFE" | "SHARED" | "ALL" | string;

interface MemberBadgeProps {
  member: MemberRoleKey;
  husbandName?: string;
  wifeName?: string;
  sharedLabel?: string;
  size?: "xs" | "sm" | "md";
  inheritColor?: boolean;
  className?: string;
}

const SIZE_ICON_CLS: Record<"xs" | "sm" | "md", string> = {
  xs: "w-3 h-3",
  sm: "w-3.5 h-3.5",
  md: "w-4 h-4",
};

export function MemberBadge({
  member,
  husbandName = "Chồng",
  wifeName = "Vợ",
  sharedLabel = "Quỹ chung",
  size = "sm",
  inheritColor = false,
  className = "",
}: MemberBadgeProps) {
  const iconSize = SIZE_ICON_CLS[size];

  let label = sharedLabel;
  let Icon = Users;
  let colorCls = "text-indigo-600 dark:text-indigo-400";

  if (member === "HUSBAND") {
    label = husbandName;
    Icon = User;
    colorCls = "text-blue-600 dark:text-blue-400";
  } else if (member === "WIFE") {
    label = wifeName;
    Icon = User;
    colorCls = "text-rose-600 dark:text-rose-400";
  } else if (member === "ALL") {
    label = "Cả nhà";
    Icon = Users;
    colorCls = "text-slate-600 dark:text-slate-300";
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 min-w-0 font-semibold ${className}`}
    >
      <Icon
        aria-hidden="true"
        className={`${iconSize} shrink-0 ${inheritColor ? "text-current" : colorCls}`}
      />
      <span className="truncate">{label}</span>
    </span>
  );
}

interface ScopeBadgeProps {
  scope: "SHARED" | "PRIVATE";
  label?: string;
  size?: "xs" | "sm" | "md";
  inheritColor?: boolean;
  className?: string;
}

export function ScopeBadge({
  scope,
  label,
  size = "sm",
  inheritColor = false,
  className = "",
}: ScopeBadgeProps) {
  const iconSize = SIZE_ICON_CLS[size];
  const isShared = scope === "SHARED";
  const Icon = isShared ? Home : User;
  const resolvedLabel = label ?? (isShared ? "Chung" : "Riêng");
  const colorCls = isShared
    ? "text-blue-600 dark:text-blue-400"
    : "text-slate-500 dark:text-slate-400";

  return (
    <span className={`inline-flex items-center gap-1 font-semibold ${className}`}>
      <Icon
        aria-hidden="true"
        className={`${iconSize} shrink-0 ${inheritColor ? "text-current" : colorCls}`}
      />
      <span>{resolvedLabel}</span>
    </span>
  );
}

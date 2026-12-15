"use client";

import React from "react";

export type ToolbarAccentTone = "blue" | "amber" | "emerald" | "teal";

export interface ToolbarIconButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  icon: React.ComponentType<{ className?: string }>;
  tooltip: string;
  active?: boolean;
  accentTone?: ToolbarAccentTone;
  badgeCount?: number;
  showActiveDot?: boolean;
  testId?: string;
}

const ACTIVE_TONE_CLASSES: Record<ToolbarAccentTone, string> = {
  blue: "border-blue-300 dark:border-blue-700 bg-blue-50/90 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300",
  amber:
    "border-amber-300 dark:border-amber-700 bg-amber-50/90 dark:bg-amber-950/60 text-amber-800 dark:text-amber-200",
  emerald:
    "border-emerald-300 dark:border-emerald-700 bg-emerald-50/90 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300",
  teal: "border-teal-300 dark:border-teal-700 bg-teal-50/90 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300",
};

const BADGE_TONE_CLASSES: Record<ToolbarAccentTone, string> = {
  blue: "bg-blue-600 text-white",
  amber: "bg-amber-600 text-white",
  emerald: "bg-emerald-600 text-white",
  teal: "bg-teal-600 text-white",
};

const DOT_TONE_CLASSES: Record<ToolbarAccentTone, string> = {
  blue: "bg-blue-600 dark:bg-blue-400",
  amber: "bg-amber-500 dark:bg-amber-400",
  emerald: "bg-emerald-600 dark:bg-emerald-400",
  teal: "bg-teal-600 dark:bg-teal-400",
};

export const ToolbarIconButton = React.forwardRef<
  HTMLButtonElement,
  ToolbarIconButtonProps
>(function ToolbarIconButton(
  {
    icon: Icon,
    tooltip,
    active = false,
    accentTone = "blue",
    badgeCount,
    showActiveDot = false,
    testId,
    className = "",
    type = "button",
    ...rest
  },
  ref
) {
  return (
    <button
      ref={ref}
      type={type}
      title={tooltip}
      aria-label={rest["aria-label"] || tooltip}
      data-testid={testId}
      className={`relative inline-flex items-center justify-center w-[34px] h-[34px] rounded-lg border transition-colors shrink-0 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
        active
          ? ACTIVE_TONE_CLASSES[accentTone]
          : "border-[#DCE4EE] dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white"
      } ${className}`}
      {...rest}
    >
      <Icon className="w-4 h-4 shrink-0" />
      {typeof badgeCount === "number" && badgeCount > 0 && (
        <span
          className={`absolute -top-1.5 -right-1.5 min-w-[16px] h-4 px-1 rounded-full text-[9px] font-extrabold leading-4 text-center tabular-nums shadow-xs ${BADGE_TONE_CLASSES[accentTone]}`}
        >
          {badgeCount}
        </span>
      )}
      {(!badgeCount || badgeCount <= 0) && showActiveDot && (
        <span
          aria-hidden="true"
          className={`absolute top-1 right-1 w-1.5 h-1.5 rounded-full ${DOT_TONE_CLASSES[accentTone]}`}
        />
      )}
    </button>
  );
});

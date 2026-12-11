"use client";

import React from "react";

export interface QuickStatusTabItem {
  id: string;
  label: string;
  count?: number;
}

export type QuickStatusAccentTone = "blue" | "teal" | "amber" | "indigo" | "slate";

export interface QuickStatusTabsProps {
  items: QuickStatusTabItem[];
  activeId: string;
  onChange: (id: string) => void;
  accentTone?: QuickStatusAccentTone;
  ariaLabel?: string;
  rightSlot?: React.ReactNode;
  className?: string;
}

const ACTIVE_TAB_CLASSES: Record<QuickStatusAccentTone, string> = {
  blue: "border-blue-600 dark:border-blue-400 text-blue-700 dark:text-blue-300",
  teal: "border-teal-600 dark:border-teal-400 text-teal-700 dark:text-teal-300",
  amber: "border-amber-600 dark:border-amber-400 text-amber-800 dark:text-amber-300",
  indigo: "border-indigo-600 dark:border-indigo-400 text-indigo-700 dark:text-indigo-300",
  slate: "border-slate-900 dark:border-slate-200 text-slate-900 dark:text-white",
};

const ACTIVE_COUNT_CLASSES: Record<QuickStatusAccentTone, string> = {
  blue: "text-blue-600 dark:text-blue-300",
  teal: "text-teal-600 dark:text-teal-300",
  amber: "text-amber-700 dark:text-amber-300",
  indigo: "text-indigo-600 dark:text-indigo-300",
  slate: "text-slate-800 dark:text-slate-200",
};

export function QuickStatusTabs({
  items,
  activeId,
  onChange,
  accentTone = "blue",
  ariaLabel = "Lọc nhanh theo trạng thái",
  rightSlot,
  className = "",
}: QuickStatusTabsProps) {
  return (
    <div
      className={`flex items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 ${className}`}
    >
      <div
        role="tablist"
        aria-label={ariaLabel}
        className="flex items-center gap-1 overflow-x-auto no-scrollbar min-w-0 flex-1"
      >
        {items.map((item) => {
          const isActive = item.id === activeId;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onChange(item.id)}
              className={`min-h-[38px] px-3 py-2 text-xs font-bold border-b-2 -mb-px whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                isActive
                  ? ACTIVE_TAB_CLASSES[accentTone]
                  : "border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:border-slate-300 dark:hover:border-slate-700"
              }`}
            >
              <span>{item.label}</span>
              {typeof item.count === "number" && (
                <span
                  className={`text-[11px] font-extrabold tabular-nums ${
                    isActive
                      ? ACTIVE_COUNT_CLASSES[accentTone]
                      : "text-slate-400 dark:text-slate-500"
                  }`}
                >
                  {item.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {rightSlot && <div className="shrink-0 pb-1.5">{rightSlot}</div>}
    </div>
  );
}

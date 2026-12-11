"use client";

import React from "react";
import { RotateCcw, X } from "lucide-react";

export interface ActiveFilterChipItem {
  id: string;
  label: string;
  value: string;
  onRemove: () => void;
}

export interface ActiveFilterChipsProps {
  chips: ActiveFilterChipItem[];
  onClearAll?: () => void;
  clearAllLabel?: string;
  accentTone?: "blue" | "teal" | "amber" | "indigo";
  className?: string;
}

const CHIP_TONE_CLASSES: Record<
  NonNullable<ActiveFilterChipsProps["accentTone"]>,
  string
> = {
  blue: "border-blue-200 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/40 text-blue-800 dark:text-blue-200 hover:border-rose-300 dark:hover:border-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/40 hover:text-rose-700 dark:hover:text-rose-300",
  teal: "border-teal-200 dark:border-teal-800 bg-teal-50/70 dark:bg-teal-950/40 text-teal-800 dark:text-teal-200 hover:border-rose-300 dark:hover:border-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/40 hover:text-rose-700 dark:hover:text-rose-300",
  amber:
    "border-amber-200 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 hover:border-rose-300 dark:hover:border-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/40 hover:text-rose-700 dark:hover:text-rose-300",
  indigo:
    "border-indigo-200 dark:border-indigo-800 bg-indigo-50/70 dark:bg-indigo-950/40 text-indigo-800 dark:text-indigo-200 hover:border-rose-300 dark:hover:border-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/40 hover:text-rose-700 dark:hover:text-rose-300",
};

export function ActiveFilterChips({
  chips,
  onClearAll,
  clearAllLabel = "Đặt lại tất cả",
  accentTone = "blue",
  className = "",
}: ActiveFilterChipsProps) {
  if (chips.length === 0) return null;

  return (
    <div
      className={`flex flex-wrap items-center gap-1.5 pt-2.5 border-t border-slate-100 dark:border-slate-800 text-[11px] ${className}`}
    >
      <span className="font-bold text-slate-500 dark:text-slate-400 mr-0.5">
        Đang lọc:
      </span>

      {chips.map((chip) => (
        <button
          key={chip.id}
          type="button"
          onClick={chip.onRemove}
          title={`Bỏ lọc ${chip.label}: ${chip.value}`}
          className={`min-h-[28px] inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md border font-semibold transition-colors cursor-pointer ${CHIP_TONE_CLASSES[accentTone]}`}
        >
          <span className="text-slate-500 dark:text-slate-400 font-medium">
            {chip.label}:
          </span>
          <span className="font-bold truncate max-w-[180px]">{chip.value}</span>
          <X className="w-3 h-3 shrink-0 opacity-75" />
        </button>
      ))}

      {onClearAll && chips.length > 1 && (
        <button
          type="button"
          onClick={onClearAll}
          className="min-h-[28px] inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 font-bold transition-colors cursor-pointer ml-auto sm:ml-1"
        >
          <RotateCcw className="w-3 h-3 shrink-0" />
          <span>{clearAllLabel}</span>
        </button>
      )}
    </div>
  );
}

"use client";

import React from "react";
import { Rows3 } from "lucide-react";
import {
  TABLE_DENSITY_META,
  TABLE_DENSITY_ORDER,
  TableDensity,
} from "./tableDensity";

export interface DensitySwitcherProps {
  value: TableDensity;
  onChange: (density: TableDensity) => void;
  compact?: boolean;
  className?: string;
}

export function DensitySwitcher({
  value,
  onChange,
  compact = false,
  className = "",
}: DensitySwitcherProps) {
  return (
    <div
      role="group"
      aria-label="Mật độ hiển thị bảng"
      className={`inline-flex items-center gap-0.5 rounded-lg border border-[#DCE4EE] dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 p-0.5 ${className}`}
    >
      {!compact && (
        <span
          aria-hidden="true"
          className="hidden sm:inline-flex items-center gap-1 pl-2 pr-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400"
        >
          <Rows3 className="w-3.5 h-3.5" />
        </span>
      )}
      {TABLE_DENSITY_ORDER.map((id) => {
        const meta = TABLE_DENSITY_META[id];
        const active = value === id;
        return (
          <button
            key={id}
            type="button"
            onClick={() => onChange(id)}
            aria-pressed={active}
            title={`Mật độ ${meta.label} (${meta.heightLabel})`}
            className={`px-2 py-1 rounded-md text-[11px] font-bold transition-colors whitespace-nowrap cursor-pointer ${
              active
                ? "bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-300 shadow-2xs border border-[#DCE4EE] dark:border-slate-700"
                : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white border border-transparent"
            }`}
          >
            {compact ? meta.heightLabel : meta.label}
          </button>
        );
      })}
    </div>
  );
}

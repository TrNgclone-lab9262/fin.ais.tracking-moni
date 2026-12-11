"use client";

import React from "react";
import { Inbox, Plus, RotateCcw, SearchX } from "lucide-react";

export type EmptyStateAccentTone = "blue" | "teal" | "amber" | "indigo" | "slate";

const PRIMARY_BTN_CLASSES: Record<EmptyStateAccentTone, string> = {
  blue: "bg-blue-600 hover:bg-blue-700 text-white",
  teal: "bg-teal-600 hover:bg-teal-700 text-white",
  amber: "bg-amber-600 hover:bg-amber-700 text-white",
  indigo: "bg-indigo-600 hover:bg-indigo-700 text-white",
  slate: "bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 text-white",
};

export interface TableEmptyStateProps {
  mode: "empty" | "filtered";
  title?: string;
  description?: string;
  searchQuery?: string;
  onResetFilters?: () => void;
  resetLabel?: string;
  primaryAction?: {
    label: string;
    onClick: () => void;
    disabled?: boolean;
  };
  accentTone?: EmptyStateAccentTone;
  icon?: React.ComponentType<{ className?: string }>;
  compact?: boolean;
  className?: string;
}

export function TableEmptyState({
  mode,
  title,
  description,
  searchQuery,
  onResetFilters,
  resetLabel = "Đặt lại bộ lọc",
  primaryAction,
  accentTone = "blue",
  icon,
  compact = false,
  className = "",
}: TableEmptyStateProps) {
  const isFiltered = mode === "filtered";
  const Icon = icon || (isFiltered ? SearchX : Inbox);

  const resolvedTitle =
    title ||
    (isFiltered
      ? "Không tìm thấy kết quả phù hợp"
      : "Chưa có dữ liệu nào");

  const resolvedDescription =
    description ||
    (isFiltered
      ? searchQuery?.trim()
        ? `Không có bản ghi nào khớp với từ khóa "${searchQuery.trim()}" và bộ lọc hiện tại.`
        : "Không có bản ghi nào khớp với các điều kiện lọc đang bật."
      : "Bắt đầu thêm bản ghi đầu tiên để theo dõi số liệu chi tiết tại đây.");

  return (
    <div
      className={`${compact ? "py-6" : "py-10"} px-4 flex flex-col items-center justify-center text-center ${className}`}
    >
      <div
        className={`${
          compact ? "w-9 h-9 mb-2.5" : "w-11 h-11 mb-3"
        } rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 flex items-center justify-center text-slate-400 dark:text-slate-500`}
      >
        <Icon className={compact ? "w-4 h-4" : "w-5 h-5"} />
      </div>

      <p className="text-sm font-bold text-slate-800 dark:text-slate-100">
        {resolvedTitle}
      </p>
      <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mt-1 leading-relaxed">
        {resolvedDescription}
      </p>

      {(onResetFilters || primaryAction) && (
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          {isFiltered && onResetFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              className="min-h-[36px] px-3.5 py-1.5 rounded-lg border border-[#DCE4EE] dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" />
              <span>{resetLabel}</span>
            </button>
          )}

          {primaryAction && (!isFiltered || !onResetFilters) && (
            <button
              type="button"
              disabled={primaryAction.disabled}
              onClick={primaryAction.onClick}
              className={`min-h-[36px] px-4 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 shadow-xs disabled:opacity-45 cursor-pointer transition-colors ${PRIMARY_BTN_CLASSES[accentTone]}`}
            >
              <Plus className="w-3.5 h-3.5 shrink-0" />
              <span>{primaryAction.label}</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}

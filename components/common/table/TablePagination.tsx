"use client";

import React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  buildPaginationPages,
  TABLE_PAGE_SIZE_OPTIONS,
  TablePageSize,
} from "./tablePagination";

export type PaginationAccentTone = "blue" | "teal" | "amber" | "indigo" | "slate";

const ACTIVE_PAGE_CLASSES: Record<PaginationAccentTone, string> = {
  blue: "bg-blue-600 text-white border-blue-600",
  teal: "bg-teal-600 text-white border-teal-600",
  amber: "bg-amber-600 text-white border-amber-600",
  indigo: "bg-indigo-600 text-white border-indigo-600",
  slate: "bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 border-slate-900 dark:border-slate-100",
};

export interface TablePaginationProps {
  totalItems: number;
  currentPage: number;
  totalPages: number;
  pageSize: TablePageSize;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: TablePageSize) => void;
  itemLabel?: string;
  accentTone?: PaginationAccentTone;
  ariaLabel?: string;
  alwaysShow?: boolean;
  className?: string;
}

export function TablePagination({
  totalItems,
  currentPage,
  totalPages,
  pageSize,
  onPageChange,
  onPageSizeChange,
  itemLabel = "bản ghi",
  accentTone = "blue",
  ariaLabel = "Phân trang bảng dữ liệu",
  alwaysShow = false,
  className = "",
}: TablePaginationProps) {
  if (totalItems === 0) return null;
  if (!alwaysShow && totalItems <= TABLE_PAGE_SIZE_OPTIONS[0] && totalPages <= 1) {
    return null;
  }

  const displayStart = (currentPage - 1) * pageSize + 1;
  const displayEnd = Math.min(currentPage * pageSize, totalItems);
  const pages = buildPaginationPages(currentPage, totalPages);

  return (
    <div
      className={`px-4 py-3 border-t border-slate-100 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-900/60 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400 ${className}`}
    >
      <div className="flex flex-wrap items-center gap-3 tabular-nums">
        <span>
          Hiển thị{" "}
          <strong className="text-slate-800 dark:text-slate-100">
            {displayStart}–{displayEnd}
          </strong>{" "}
          / {totalItems} {itemLabel}
        </span>

        <label className="inline-flex items-center gap-1.5">
          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            Hiển thị:
          </span>
          <select
            value={pageSize}
            onChange={(e) => onPageSizeChange(Number(e.target.value) as TablePageSize)}
            aria-label="Số dòng mỗi trang"
            className="min-h-[30px] px-2 py-0.5 rounded-lg border border-[#DCE4EE] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer outline-none focus:border-blue-500"
          >
            {TABLE_PAGE_SIZE_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt} dòng/trang
              </option>
            ))}
          </select>
        </label>
      </div>

      {totalPages > 1 && (
        <nav aria-label={ariaLabel} className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Trang trước"
            disabled={currentPage <= 1}
            onClick={() => onPageChange(Math.max(1, currentPage - 1))}
            className="min-w-[32px] h-8 px-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 disabled:opacity-35 disabled:cursor-not-allowed hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          {pages.map((item, idx) =>
            item === "ellipsis" ? (
              <span
                key={`ellipsis-${idx}`}
                aria-hidden="true"
                className="w-7 h-8 flex items-center justify-center font-bold text-slate-400 select-none"
              >
                …
              </span>
            ) : (
              <button
                key={item}
                type="button"
                aria-current={currentPage === item ? "page" : undefined}
                onClick={() => onPageChange(item)}
                className={`min-w-[32px] h-8 px-2 rounded-lg border font-bold text-xs tabular-nums cursor-pointer transition-colors ${
                  currentPage === item
                    ? ACTIVE_PAGE_CLASSES[accentTone]
                    : "border-transparent hover:border-slate-200 dark:hover:border-slate-700 hover:bg-white dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300"
                }`}
              >
                {item}
              </button>
            )
          )}

          <button
            type="button"
            aria-label="Trang sau"
            disabled={currentPage >= totalPages}
            onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
            className="min-w-[32px] h-8 px-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 disabled:opacity-35 disabled:cursor-not-allowed hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer transition-colors"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </nav>
      )}
    </div>
  );
}

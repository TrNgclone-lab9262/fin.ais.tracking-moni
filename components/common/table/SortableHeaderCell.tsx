"use client";

import React from "react";
import { ArrowUpDown, ChevronDown, ChevronUp } from "lucide-react";

export type SortDirection = "asc" | "desc";

export interface SortableHeaderCellProps {
  label: string;
  unitLabel?: string;
  align?: "left" | "right";
  sortable?: boolean;
  active?: boolean;
  direction?: SortDirection;
  sortPriority?: number;
  onSort?: () => void;
  title?: string;
  paddingClassName?: string;
  className?: string;
  style?: React.CSSProperties;
  children?: React.ReactNode;
}

export function SortableHeaderCell({
  label,
  unitLabel,
  align = "left",
  sortable = true,
  active = false,
  direction = "asc",
  sortPriority,
  onSort,
  title,
  paddingClassName = "py-3 px-3.5",
  className = "",
  style,
  children,
}: SortableHeaderCellProps) {
  const ariaSort: "ascending" | "descending" | "none" = !sortable
    ? "none"
    : !active
    ? "none"
    : direction === "asc"
    ? "ascending"
    : "descending";

  const alignClass = align === "right" ? "text-right" : "text-left";
  const flexAlignClass =
    align === "right" ? "justify-end ml-auto" : "justify-start";

  const content = (
    <span className="inline-flex items-baseline gap-1 min-w-0">
      <span className="truncate">{label}</span>
      {unitLabel && (
        <span className="text-[10px] font-medium normal-case tracking-normal text-slate-400 dark:text-slate-500 shrink-0">
          {unitLabel}
        </span>
      )}
    </span>
  );

  return (
    <th
      aria-sort={sortable ? ariaSort : undefined}
      style={style}
      className={`${paddingClassName} ${alignClass} select-none whitespace-nowrap ${className}`}
    >
      {sortable && onSort ? (
        <button
          type="button"
          onClick={onSort}
          title={title || `Sắp xếp theo ${label}`}
          className={`inline-flex items-center gap-1 ${flexAlignClass} cursor-pointer transition-colors hover:text-[#172B4D] dark:hover:text-slate-100 ${
            active ? "text-blue-700 dark:text-blue-300" : ""
          }`}
        >
          {content}
          {!active ? (
            <ArrowUpDown
              aria-hidden="true"
              className="w-3 h-3 text-slate-400 dark:text-slate-500 shrink-0"
            />
          ) : direction === "asc" ? (
            <ChevronUp
              aria-hidden="true"
              className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0"
            />
          ) : (
            <ChevronDown
              aria-hidden="true"
              className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0"
            />
          )}
          {active && typeof sortPriority === "number" && sortPriority > 0 && (
            <span className="text-[9px] font-extrabold tabular-nums">
              {sortPriority}
            </span>
          )}
        </button>
      ) : (
        <div className={`inline-flex items-center ${flexAlignClass}`}>
          {content}
        </div>
      )}
      {children}
    </th>
  );
}

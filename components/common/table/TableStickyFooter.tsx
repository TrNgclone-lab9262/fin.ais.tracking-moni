"use client";

import React from "react";

export interface TableStickyFooterProps {
  children: React.ReactNode;
  className?: string;
}

export function TableStickyFooter({
  children,
  className = "",
}: TableStickyFooterProps) {
  return (
    <tfoot
      className={`sticky bottom-0 z-10 bg-slate-50/95 dark:bg-slate-800/95 backdrop-blur-xs border-t-2 border-[#DCE4EE] dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 tabular-nums ${className}`}
    >
      {children}
    </tfoot>
  );
}

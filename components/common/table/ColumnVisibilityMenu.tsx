"use client";

import React, { useEffect, useRef, useState } from "react";
import { Check, Columns3, RotateCcw } from "lucide-react";

export interface TableColumnToggleItem {
  id: string;
  label: string;
  visible: boolean;
  hideable?: boolean;
}

export interface ColumnVisibilityMenuProps {
  columns: TableColumnToggleItem[];
  onToggleColumn: (id: string) => void;
  onResetColumns: () => void;
  buttonLabel?: string;
  className?: string;
}

export function ColumnVisibilityMenu({
  columns,
  onToggleColumn,
  onResetColumns,
  buttonLabel = "Cột hiển thị",
  className = "",
}: ColumnVisibilityMenuProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const hiddenCount = columns.filter((c) => !c.visible).length;

  return (
    <div ref={containerRef} className={`relative inline-block ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="menu"
        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
          open || hiddenCount > 0
            ? "border-blue-300 dark:border-blue-700 bg-blue-50/70 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300"
            : "border-[#DCE4EE] dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
        }`}
      >
        <Columns3 className="w-3.5 h-3.5 shrink-0" />
        <span>{buttonLabel}</span>
        {hiddenCount > 0 && (
          <span className="px-1.5 py-0.5 rounded bg-blue-600 text-white text-[10px] font-extrabold tabular-nums">
            -{hiddenCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Tùy chỉnh cột hiển thị"
          className="absolute right-0 mt-1.5 z-30 w-56 rounded-xl border border-[#DCE4EE] dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl py-1.5"
        >
          <div className="px-3 py-1.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Cột dữ liệu
            </span>
            <button
              type="button"
              onClick={() => {
                onResetColumns();
              }}
              className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Mặc định</span>
            </button>
          </div>

          <div className="max-h-64 overflow-y-auto py-1">
            {columns.map((col) => {
              const canHide = col.hideable !== false;
              return (
                <button
                  key={col.id}
                  type="button"
                  role="menuitemcheckbox"
                  aria-checked={col.visible}
                  disabled={!canHide}
                  onClick={() => {
                    if (canHide) onToggleColumn(col.id);
                  }}
                  className={`w-full px-3 py-1.5 text-left text-xs flex items-center justify-between gap-2 transition-colors ${
                    !canHide
                      ? "opacity-50 cursor-not-allowed text-slate-500 dark:text-slate-400"
                      : "cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                  }`}
                >
                  <span className="truncate font-semibold">{col.label}</span>
                  <span
                    className={`w-4 h-4 rounded flex items-center justify-center shrink-0 border ${
                      col.visible
                        ? "bg-blue-600 border-blue-600 text-white"
                        : "border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800"
                    }`}
                  >
                    {col.visible && <Check className="w-3 h-3" />}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

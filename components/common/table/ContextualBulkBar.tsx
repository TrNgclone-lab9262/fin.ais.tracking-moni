"use client";

import React, { useEffect } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CheckSquare, X } from "lucide-react";

interface ContextualBulkBarProps {
  selectedCount: number;
  entityLabel: string;
  summary?: React.ReactNode;
  totalMatchingCount?: number;
  onSelectAllMatching?: () => void;
  onClearSelection: () => void;
  clearOnEscape?: boolean;
  testId?: string;
  accentColorClassName?: string;
  children?: React.ReactNode;
}

/**
 * Floating Contextual Bulk Action Bar rendered ONLY when selectedCount > 0.
 * Shared across FINANCE, SKYONE, GOLD, and INTERIOR operational tables.
 */
export function ContextualBulkBar({
  selectedCount,
  entityLabel,
  summary,
  totalMatchingCount,
  onSelectAllMatching,
  onClearSelection,
  clearOnEscape = true,
  testId = "contextual-bulk-bar",
  accentColorClassName = "bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800",
  children,
}: ContextualBulkBarProps) {
  useEffect(() => {
    if (!clearOnEscape || selectedCount === 0) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      // Only clear selection when no dialog/modal is currently open above the table
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT") &&
        (target as HTMLInputElement).type !== "checkbox"
      ) {
        return;
      }
      onClearSelection();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [clearOnEscape, selectedCount, onClearSelection]);

  const canSelectAllMatching =
    Boolean(onSelectAllMatching) &&
    typeof totalMatchingCount === "number" &&
    totalMatchingCount > selectedCount;

  return (
    <AnimatePresence>
      {selectedCount > 0 && (
        <motion.div
          key={testId}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 20 }}
          transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
          data-testid={testId}
          role="region"
          aria-label={`Thanh thao tác hàng loạt cho ${selectedCount} ${entityLabel}`}
          className="fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom,0px))] md:bottom-4 left-1/2 -translate-x-1/2 z-[42] max-w-[96vw] rounded-xl border border-[#DCE4EE] dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md shadow-2xl px-3.5 py-2.5 flex flex-wrap items-center gap-2.5 text-xs tabular-nums"
        >
          {/* Left: Count Badge + Aggregated Summary + Optional Select All Matching */}
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border font-extrabold whitespace-nowrap ${accentColorClassName}`}
            >
              <CheckSquare className="w-3.5 h-3.5 shrink-0" />
              <span>
                Đã chọn {selectedCount} {entityLabel}
              </span>
            </span>

            {summary && (
              <div className="flex flex-wrap items-center gap-1.5 text-slate-600 dark:text-slate-300">
                {summary}
              </div>
            )}

            {canSelectAllMatching && (
              <button
                type="button"
                onClick={onSelectAllMatching}
                className="px-2 py-1 rounded-md text-[11px] font-bold text-blue-700 dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-950/60 underline-offset-2 hover:underline cursor-pointer whitespace-nowrap"
              >
                Chọn tất cả {totalMatchingCount} đang lọc
              </button>
            )}
          </div>

          <span
            aria-hidden="true"
            className="hidden sm:inline-block h-5 w-px bg-slate-200 dark:bg-slate-700 shrink-0"
          />

          {/* Right: Contextual Actions + Clear Selection */}
          <div className="flex flex-wrap items-center gap-1.5 shrink-0 ml-auto">
            {children}

            <button
              type="button"
              onClick={onClearSelection}
              aria-label="Bỏ chọn tất cả"
              title="Bỏ chọn tất cả (Esc)"
              className="min-h-[34px] px-2.5 py-1 rounded-lg border border-[#DCE4EE] dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>Bỏ chọn</span>
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

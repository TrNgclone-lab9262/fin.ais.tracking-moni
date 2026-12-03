"use client";

import React from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, X } from "lucide-react";
import { formatVNDMasked } from "@/lib/formatters";

interface ScheduleBulkActionBarProps {
  selectedCount: number;
  selectedTotalPayment: number;
  isPrivacyMode: boolean;
  onConfirmSelected: () => void;
  onClearSelection: () => void;
}

export function ScheduleBulkActionBar({
  selectedCount,
  selectedTotalPayment,
  isPrivacyMode,
  onConfirmSelected,
  onClearSelection,
}: ScheduleBulkActionBarProps) {
  return (
    <AnimatePresence>
      {selectedCount > 0 && (
        <motion.div
          key="schedule-bulk-action-bar"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 20 }}
          transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
          data-testid="schedule-bulk-action-bar"
          className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[42] max-w-[95vw] rounded-xl border border-[#DCE4EE] dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md shadow-2xl px-3.5 py-2 flex flex-wrap items-center gap-3 text-xs tabular-nums"
        >
          <div className="flex items-center gap-2 whitespace-nowrap">
            <span className="font-extrabold text-slate-900 dark:text-slate-100">
              Đã chọn {selectedCount} kỳ
            </span>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
              ·
            </span>
            <span className="text-slate-600 dark:text-slate-300">
              Tổng đóng{" "}
              <strong className="text-slate-900 dark:text-slate-100">
                {formatVNDMasked(selectedTotalPayment, isPrivacyMode)}
              </strong>
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              data-testid="bulk-confirm-periods-btn"
              onClick={onConfirmSelected}
              className="min-h-[34px] px-3.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Xác nhận đóng {selectedCount} kỳ</span>
            </button>

            <button
              type="button"
              onClick={onClearSelection}
              aria-label="Bỏ chọn tất cả"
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

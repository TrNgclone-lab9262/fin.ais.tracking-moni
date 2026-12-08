"use client";

import React from "react";
import { Check } from "lucide-react";
import { formatVNDMasked } from "@/lib/formatters";
import { ContextualBulkBar } from "@/components/common/table";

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
    <ContextualBulkBar
      selectedCount={selectedCount}
      entityLabel="kỳ"
      testId="schedule-bulk-action-bar"
      accentColorClassName="bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800"
      onClearSelection={onClearSelection}
      summary={
        <>
          <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
            ·
          </span>
          <span>
            Tổng đóng{" "}
            <strong className="text-slate-900 dark:text-slate-100">
              {formatVNDMasked(selectedTotalPayment, isPrivacyMode)}
            </strong>
          </span>
        </>
      }
    >
      <button
        type="button"
        data-testid="bulk-confirm-periods-btn"
        onClick={onConfirmSelected}
        className="min-h-[34px] px-3.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
      >
        <Check className="w-3.5 h-3.5" />
        <span>Xác nhận đóng {selectedCount} kỳ</span>
      </button>
    </ContextualBulkBar>
  );
}

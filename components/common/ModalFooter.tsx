"use client";

import React from "react";
import { Loader2 } from "lucide-react";

export type ModalFooterTone = "primary" | "amber" | "teal" | "emerald" | "danger";

const TONE_CLS: Record<ModalFooterTone, string> = {
  primary: "bg-blue-600 hover:bg-blue-700 text-white",
  amber: "bg-amber-600 hover:bg-amber-700 text-white",
  teal: "bg-teal-600 hover:bg-teal-700 text-white",
  emerald: "bg-emerald-600 hover:bg-emerald-700 text-white",
  danger: "bg-rose-600 hover:bg-rose-700 text-white",
};

interface ModalFooterProps {
  onCancel: () => void;
  cancelLabel?: string;
  confirmLabel: string;
  confirmType?: "submit" | "button";
  onConfirm?: () => void;
  tone?: ModalFooterTone;
  disabled?: boolean;
  isSubmitting?: boolean;
  leadingIcon?: React.ReactNode;
  fullWidthOnMobile?: boolean;
  className?: string;
}

export function ModalFooter({
  onCancel,
  cancelLabel = "Hủy",
  confirmLabel,
  confirmType = "submit",
  onConfirm,
  tone = "primary",
  disabled = false,
  isSubmitting = false,
  leadingIcon,
  fullWidthOnMobile = false,
  className = "",
}: ModalFooterProps) {
  return (
    <div
      className={`flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800 ${className}`}
    >
      <button
        type="button"
        onClick={onCancel}
        className={`${
          fullWidthOnMobile ? "flex-1 sm:flex-none" : ""
        } min-h-[42px] px-4 py-2 rounded-lg text-xs font-bold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap`}
      >
        {cancelLabel}
      </button>
      <button
        type={confirmType}
        onClick={confirmType === "button" ? onConfirm : undefined}
        disabled={disabled || isSubmitting}
        className={`${
          fullWidthOnMobile ? "flex-1 sm:flex-none" : ""
        } min-h-[42px] inline-flex items-center justify-center gap-1.5 px-5 py-2 rounded-lg text-xs font-extrabold shadow-xs transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed ${TONE_CLS[tone]}`}
      >
        {isSubmitting ? (
          <Loader2 className="w-4 h-4 animate-spin shrink-0" />
        ) : (
          leadingIcon && <span className="shrink-0 flex items-center">{leadingIcon}</span>
        )}
        <span>{confirmLabel}</span>
      </button>
    </div>
  );
}

"use client";

import React, { useRef, useState } from "react";
import { Check, X } from "lucide-react";

interface InlineConfirmButtonsProps {
  onConfirm: () => void;
  onCancel: () => void;
  confirmLabel?: string;
  cancelLabel?: string;
}

/**
 * Compact ✓ / ✕ micro-buttons used during active inline cell editing.
 * Uses onMouseDown preventDefault to avoid blur race conditions.
 */
export function InlineConfirmButtons({
  onConfirm,
  onCancel,
  confirmLabel = "Lưu thay đổi (Enter)",
  cancelLabel = "Hủy chỉnh sửa (Esc)",
}: InlineConfirmButtonsProps) {
  return (
    <span className="inline-flex items-center gap-0.5 shrink-0">
      <button
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onClick={(e) => {
          e.stopPropagation();
          onConfirm();
        }}
        title={confirmLabel}
        aria-label={confirmLabel}
        className="w-6 h-6 rounded bg-emerald-600 hover:bg-emerald-700 text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
      >
        <Check className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onClick={(e) => {
          e.stopPropagation();
          onCancel();
        }}
        title={cancelLabel}
        aria-label={cancelLabel}
        className="w-6 h-6 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-300 flex items-center justify-center transition-colors cursor-pointer shrink-0"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </span>
  );
}

export interface InlineEditableCellProps {
  value: string | number;
  displayContent: React.ReactNode;
  onCommit: (nextRawValue: string) => boolean | void;
  inputType?: "number" | "text" | "date";
  align?: "left" | "right";
  min?: number;
  max?: number;
  step?: number | string;
  disabled?: boolean;
  isSavedFlash?: boolean;
  ariaLabel: string;
  editHintTitle?: string;
  inputWidthClassName?: string;
  accentClassName?: string;
  unitSuffix?: string;
  testId?: string;
}

export function InlineEditableCell({
  value,
  displayContent,
  onCommit,
  inputType = "number",
  align = "right",
  min,
  max,
  step,
  disabled = false,
  isSavedFlash = false,
  ariaLabel,
  editHintTitle = "Bấm để sửa tại chỗ (Enter/✓ để lưu · Esc để hủy)",
  inputWidthClassName = "w-28",
  accentClassName = "border-teal-500 ring-teal-500/20",
  unitSuffix,
  testId,
}: InlineEditableCellProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const skipNextBlurCommitRef = useRef(false);

  const openEditor = () => {
    if (disabled) return;
    setDraft(String(value));
    skipNextBlurCommitRef.current = false;
    setIsEditing(true);
  };

  const handleConfirm = () => {
    skipNextBlurCommitRef.current = true;
    onCommit(draft);
    setIsEditing(false);
  };

  const handleCancel = () => {
    skipNextBlurCommitRef.current = true;
    setDraft(String(value));
    setIsEditing(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      handleCancel();
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      handleConfirm();
    }
  };

  if (disabled) {
    return (
      <div
        className={`inline-flex items-center gap-1 ${
          align === "right" ? "justify-end" : "justify-start"
        }`}
      >
        {displayContent}
      </div>
    );
  }

  if (isEditing) {
    return (
      <div
        data-no-row-peek="true"
        className={`inline-flex items-center gap-1 ${
          align === "right" ? "justify-end" : "justify-start"
        }`}
      >
        <div className="relative inline-flex items-center">
          <input
            autoFocus
            type={inputType}
            min={min}
            max={max}
            step={step}
            aria-label={ariaLabel}
            data-testid={testId}
            value={draft}
            onFocus={(e) => {
              if (inputType !== "date") e.target.select();
            }}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={() => {
              if (!skipNextBlurCommitRef.current) {
                onCommit(draft);
              }
              skipNextBlurCommitRef.current = false;
              setIsEditing(false);
            }}
            onKeyDown={handleKeyDown}
            className={`${inputWidthClassName} h-7 px-2 rounded-md border bg-white dark:bg-slate-900 text-xs font-bold text-slate-900 dark:text-slate-100 tabular-nums outline-none ring-2 ${accentClassName} ${
              align === "right" ? "text-right" : "text-left"
            } ${unitSuffix ? "pr-6" : ""}`}
          />
          {unitSuffix && (
            <span className="pointer-events-none absolute right-2 text-[10px] font-semibold text-slate-400">
              {unitSuffix}
            </span>
          )}
        </div>
        <InlineConfirmButtons onConfirm={handleConfirm} onCancel={handleCancel} />
      </div>
    );
  }

  return (
    <button
      type="button"
      data-no-row-peek="true"
      onClick={(e) => {
        e.stopPropagation();
        openEditor();
      }}
      title={editHintTitle}
      aria-label={ariaLabel}
      data-testid={testId ? `${testId}-trigger` : undefined}
      className={`group/editcell inline-flex items-center gap-1.5 rounded-md px-1.5 py-0.5 -mx-1.5 transition-all duration-200 cursor-text ${
        isSavedFlash
          ? "bg-emerald-50 dark:bg-emerald-950/60 ring-1 ring-emerald-400/70 dark:ring-emerald-600/70"
          : "hover:bg-slate-100/80 dark:hover:bg-slate-800/80"
      }`}
    >
      {isSavedFlash && (
        <Check
          className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0"
          aria-label="Đã lưu"
        />
      )}
      <span
        className={`border-b border-dashed ${
          isSavedFlash
            ? "border-emerald-500/80"
            : "border-slate-300 dark:border-slate-600 group-hover/editcell:border-teal-500 dark:group-hover/editcell:border-teal-400"
        }`}
      >
        {displayContent}
      </span>
    </button>
  );
}

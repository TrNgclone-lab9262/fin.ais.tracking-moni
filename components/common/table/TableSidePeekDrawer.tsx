"use client";

import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { AlertCircle, Check, ChevronLeft, ChevronRight, X } from "lucide-react";
import { useDialogA11y } from "@/src/hooks/useDialogA11y";
import { DetailPeekMode } from "@/types/finance";

export interface TableSidePeekDrawerProps {
  isOpen: boolean;
  title: string;
  subtitle?: React.ReactNode;
  onClose: () => void;
  peekMode?: DetailPeekMode;
  isSplitEmbedded?: boolean;
  canGoPrev?: boolean;
  canGoNext?: boolean;
  onGoPrev?: () => void;
  onGoNext?: () => void;
  prevAriaLabel?: string;
  nextAriaLabel?: string;
  closeAriaLabel?: string;
  closeTestId?: string;
  isDirty?: boolean;
  onDiscardChanges?: () => void;
  savedNotice?: string | null;
  footerLeft?: React.ReactNode;
  footerRight?: React.ReactNode;
  testId?: string;
  ariaLabel?: string;
  widthClassName?: string;
  children: React.ReactNode;
}

/**
 * Shared right-side Quick-View / Edit Form Drawer for operational tables.
 * Combines read-only audit metadata, editable form inputs, Prev/Next row stepping,
 * and dirty-state close protection without blocking browser alerts.
 */
export function TableSidePeekDrawer({
  isOpen,
  title,
  subtitle,
  onClose,
  peekMode = "SIDE",
  isSplitEmbedded = false,
  canGoPrev = false,
  canGoNext = false,
  onGoPrev,
  onGoNext,
  prevAriaLabel = "Dòng trước",
  nextAriaLabel = "Dòng sau",
  closeAriaLabel = "Đóng chi tiết",
  closeTestId = "side-peek-close-btn",
  isDirty = false,
  onDiscardChanges,
  savedNotice = null,
  footerLeft,
  footerRight,
  testId = "table-side-peek",
  ariaLabel,
  widthClassName = "max-w-lg",
  children,
}: TableSidePeekDrawerProps) {
  const [pendingAction, setPendingAction] = useState<"CLOSE" | "PREV" | "NEXT" | null>(
    null
  );
  const overlayPanelRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!isDirty) {
      setPendingAction(null);
    }
  }, [isDirty]);

  useEffect(() => {
    if (!isOpen) {
      setPendingAction(null);
    }
  }, [isOpen]);

  const requestAction = (action: "CLOSE" | "PREV" | "NEXT") => {
    if (isDirty) {
      setPendingAction(action);
      return;
    }
    if (action === "CLOSE") onClose();
    else if (action === "PREV") onGoPrev?.();
    else if (action === "NEXT") onGoNext?.();
  };

  useEffect(() => {
    if (!isOpen || typeof window === "undefined") return;
    if (!onGoPrev && !onGoNext) return;
    const handleStepKey = (e: KeyboardEvent) => {
      if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === "ArrowLeft" && canGoPrev) {
        e.preventDefault();
        requestAction("PREV");
      } else if (e.key === "ArrowRight" && canGoNext) {
        e.preventDefault();
        requestAction("NEXT");
      }
    };
    window.addEventListener("keydown", handleStepKey);
    return () => window.removeEventListener("keydown", handleStepKey);
  });

  useDialogA11y({
    isOpen: isOpen && !isSplitEmbedded,
    onClose: () => requestAction("CLOSE"),
    containerRef: overlayPanelRef,
  });

  const confirmDiscardAndProceed = () => {
    const action = pendingAction;
    setPendingAction(null);
    onDiscardChanges?.();
    if (action === "CLOSE") onClose();
    else if (action === "PREV") onGoPrev?.();
    else if (action === "NEXT") onGoNext?.();
  };

  const hasNavigation = Boolean(onGoPrev || onGoNext);

  const panelBody = (
    <div
      data-testid={testId}
      className="flex flex-col h-full bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100"
    >
      {/* Header */}
      <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-2 bg-slate-50/70 dark:bg-slate-800/50 shrink-0">
        <div className="min-w-0">
          {subtitle && (
            <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums mb-0.5">
              {subtitle}
            </div>
          )}
          <h3 className="text-base font-black text-slate-900 dark:text-slate-100 tabular-nums truncate">
            {title}
          </h3>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {hasNavigation && (
            <>
              <button
                type="button"
                disabled={!canGoPrev}
                onClick={() => requestAction("PREV")}
                title={`${prevAriaLabel} trong danh sách (Alt + ←)`}
                aria-label={prevAriaLabel}
                className="p-1.5 rounded-lg border border-[#DCE4EE] dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                disabled={!canGoNext}
                onClick={() => requestAction("NEXT")}
                title={`${nextAriaLabel} trong danh sách (Alt + →)`}
                aria-label={nextAriaLabel}
                className="p-1.5 rounded-lg border border-[#DCE4EE] dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => requestAction("CLOSE")}
            title="Đóng chi tiết (Esc)"
            aria-label={closeAriaLabel}
            data-testid={closeTestId}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-700/70 cursor-pointer ml-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Inline Saved Confirmation or Unsaved Guard Banner */}
      {pendingAction && isDirty ? (
        <div
          role="alert"
          className="px-4 sm:px-5 py-2.5 bg-amber-50 dark:bg-amber-950/50 border-b border-amber-200 dark:border-amber-800 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0"
        >
          <span className="inline-flex items-center gap-1.5 font-bold text-amber-900 dark:text-amber-200">
            <AlertCircle className="w-3.5 h-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
            <span>Bạn có thay đổi chưa lưu.</span>
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPendingAction(null)}
              className="px-2.5 py-1 rounded-md border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900 text-amber-900 dark:text-amber-200 font-bold whitespace-nowrap cursor-pointer"
            >
              Tiếp tục sửa
            </button>
            <button
              type="button"
              onClick={confirmDiscardAndProceed}
              className="px-2.5 py-1 rounded-md bg-rose-600 hover:bg-rose-700 text-white font-bold whitespace-nowrap cursor-pointer"
            >
              Bỏ thay đổi
            </button>
          </div>
        </div>
      ) : savedNotice ? (
        <div
          role="status"
          className="px-4 sm:px-5 py-2 bg-emerald-50 dark:bg-emerald-950/50 border-b border-emerald-200 dark:border-emerald-800 flex items-center gap-1.5 text-xs font-bold text-emerald-800 dark:text-emerald-300 shrink-0"
        >
          <Check className="w-3.5 h-3.5 shrink-0" />
          <span>{savedNotice}</span>
        </div>
      ) : null}

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5 text-xs">
        {children}
      </div>

      {/* Footer */}
      {(footerLeft || footerRight) && (
        <div className="px-4 sm:px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            {footerLeft}
          </div>
          <div className="flex items-center gap-2 ml-auto shrink-0">
            {footerRight}
          </div>
        </div>
      )}
    </div>
  );

  if (isSplitEmbedded) {
    return (
      <AnimatePresence>
        {isOpen && (
          <motion.aside
            key="side-peek-split"
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 24 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            aria-label={ariaLabel || title}
            className="w-full lg:w-[390px] xl:w-[430px] shrink-0 rounded-xl border border-[#DCE4EE] dark:border-slate-800 overflow-hidden h-full shadow-xs"
          >
            {panelBody}
          </motion.aside>
        )}
      </AnimatePresence>
    );
  }

  if (peekMode === "CENTER") {
    return (
      <AnimatePresence>
        {isOpen && (
          <motion.div
            key="center-peek-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="fixed inset-0 z-[50] flex items-center justify-center p-3 sm:p-6 bg-slate-950/55 backdrop-blur-xs"
            onClick={() => requestAction("CLOSE")}
          >
            <motion.aside
              ref={overlayPanelRef}
              tabIndex={-1}
              role="dialog"
              aria-modal="true"
              data-table-center-peek="true"
              initial={{ opacity: 0, scale: 0.97, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 8 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              aria-label={ariaLabel || title}
              onClick={(e) => e.stopPropagation()}
              className="outline-none w-full max-w-2xl lg:max-w-3xl h-[min(90dvh,780px)] rounded-2xl border border-[#DCE4EE] dark:border-slate-700 shadow-2xl overflow-hidden"
            >
              {panelBody}
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
    );
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="side-peek-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="fixed inset-0 z-[45] flex justify-end bg-black/35 backdrop-blur-[1px]"
          onClick={() => requestAction("CLOSE")}
        >
          <motion.aside
            ref={overlayPanelRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            data-table-side-peek="true"
            initial={{ opacity: 0, x: 40 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 40 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            aria-label={ariaLabel || title}
            onClick={(e) => e.stopPropagation()}
            className={`outline-none w-full ${widthClassName} h-full border-l border-[#DCE4EE] dark:border-slate-800 shadow-2xl`}
          >
            {panelBody}
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

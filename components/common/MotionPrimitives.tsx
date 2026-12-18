"use client";

import React, { useRef } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useDialogA11y } from "@/src/hooks/useDialogA11y";

const EASE_STANDARD: [number, number, number, number] = [0.16, 1, 0.3, 1];

interface MotionDialogProps {
  isOpen: boolean;
  onClose: () => void;
  ariaLabel?: string;
  ariaLabelledBy?: string;
  zIndexClass?: string;
  backdropClassName?: string;
  panelClassName?: string;
  wrapperClassName?: string;
  mobileVariant?: "dialog" | "sheet" | "fullscreen";
  closeOnBackdropClick?: boolean;
  closeOnEscape?: boolean;
  dataTestId?: string;
  children: React.ReactNode;
}

export function MotionDialog({
  isOpen,
  onClose,
  ariaLabel,
  ariaLabelledBy,
  zIndexClass = "z-[55]",
  backdropClassName = "bg-slate-950/60 backdrop-blur-xs",
  panelClassName = "w-full max-w-lg bg-white dark:bg-slate-900 rounded-xl shadow-2xl border border-[#DCE4EE] dark:border-slate-800 overflow-hidden",
  wrapperClassName,
  mobileVariant = "dialog",
  closeOnBackdropClick = true,
  closeOnEscape = true,
  dataTestId,
  children,
}: MotionDialogProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const prefersReducedMotion = useReducedMotion();

  useDialogA11y({
    isOpen,
    onClose,
    containerRef: panelRef,
    closeOnEscape,
  });

  const resolvedWrapperClass =
    wrapperClassName ??
    (mobileVariant === "sheet"
      ? "p-0 sm:p-4 pt-safe sm:pb-safe items-end sm:items-center"
      : mobileVariant === "fullscreen"
        ? "p-0 sm:p-4 items-stretch sm:items-center"
        : "p-4 pt-safe pb-safe items-center");

  const resolvedMobilePanelClass =
    mobileVariant === "sheet"
      ? "max-sm:rounded-t-[24px] max-sm:rounded-b-none max-sm:border-x-0 max-sm:border-b-0 max-sm:max-h-[94dvh]"
      : mobileVariant === "fullscreen"
        ? "max-sm:max-w-none max-sm:h-[100dvh] max-sm:max-h-[100dvh] max-sm:rounded-none max-sm:border-0"
        : "";

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="motion-dialog-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: prefersReducedMotion ? 0 : 0.16, ease: EASE_STANDARD }}
          className={`fixed inset-0 ${zIndexClass} flex justify-center ${resolvedWrapperClass} ${backdropClassName}`}
          onClick={closeOnBackdropClick ? onClose : undefined}
          data-testid={dataTestId}
        >
          <motion.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-label={ariaLabel}
            aria-labelledby={ariaLabelledBy}
            tabIndex={-1}
            initial={
              prefersReducedMotion
                ? { opacity: 0 }
                : mobileVariant === "sheet"
                  ? { opacity: 0, y: 24 }
                  : { opacity: 0, scale: 0.96, y: 8 }
            }
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={
              prefersReducedMotion
                ? { opacity: 0 }
                : mobileVariant === "sheet"
                  ? { opacity: 0, y: 24 }
                  : { opacity: 0, scale: 0.96, y: 6 }
            }
            transition={{ duration: prefersReducedMotion ? 0 : 0.18, ease: EASE_STANDARD }}
            className={`outline-none ${panelClassName} ${resolvedMobilePanelClass}`}
            onClick={(e) => e.stopPropagation()}
          >
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

interface MotionSheetProps {
  isOpen: boolean;
  onClose: () => void;
  ariaLabel?: string;
  ariaLabelledBy?: string;
  zIndexClass?: string;
  backdropClassName?: string;
  panelClassName?: string;
  wrapperClassName?: string;
  closeOnBackdropClick?: boolean;
  closeOnEscape?: boolean;
  dataTestId?: string;
  children: React.ReactNode;
}

export function MotionSheet({
  isOpen,
  onClose,
  ariaLabel,
  ariaLabelledBy,
  zIndexClass = "z-[55]",
  backdropClassName = "bg-[#0B132B]/60 backdrop-blur-xs",
  panelClassName = "w-full max-w-lg mx-auto bg-white dark:bg-slate-900 rounded-t-[28px] shadow-2xl border-t border-slate-200 dark:border-slate-800 max-h-[90dvh] overflow-y-auto flex flex-col",
  wrapperClassName = "pt-safe",
  closeOnBackdropClick = true,
  closeOnEscape = true,
  dataTestId,
  children,
}: MotionSheetProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const prefersReducedMotion = useReducedMotion();

  useDialogA11y({
    isOpen,
    onClose,
    containerRef: panelRef,
    closeOnEscape,
  });

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="motion-sheet-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: prefersReducedMotion ? 0 : 0.16, ease: EASE_STANDARD }}
          className={`fixed inset-0 ${zIndexClass} flex flex-col justify-end ${wrapperClassName} ${backdropClassName}`}
          onClick={closeOnBackdropClick ? onClose : undefined}
          data-testid={dataTestId}
        >
          <motion.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-label={ariaLabel}
            aria-labelledby={ariaLabelledBy}
            tabIndex={-1}
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: "100%" }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: "100%" }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.22, ease: EASE_STANDARD }}
            className={`outline-none ${panelClassName}`}
            onClick={(e) => e.stopPropagation()}
          >
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

interface MotionDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  ariaLabel?: string;
  zIndexClass?: string;
  wrapperClassName?: string;
  panelClassName?: string;
  children: React.ReactNode;
}

export function MotionDrawer({
  isOpen,
  onClose,
  ariaLabel = "Menu điều hướng",
  zIndexClass = "z-50",
  wrapperClassName = "fixed inset-0 flex md:hidden",
  panelClassName = "relative w-full max-w-[320px] h-full shadow-2xl flex flex-col justify-between z-10 select-none",
  children,
}: MotionDrawerProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const prefersReducedMotion = useReducedMotion();

  useDialogA11y({
    isOpen,
    onClose,
    containerRef: panelRef,
    closeOnEscape: true,
  });

  return (
    <AnimatePresence>
      {isOpen && (
        <div className={`${wrapperClassName} ${zIndexClass}`}>
          <motion.div
            key="motion-drawer-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.18, ease: EASE_STANDARD }}
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            onClick={onClose}
          />
          <motion.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-label={ariaLabel}
            tabIndex={-1}
            initial={prefersReducedMotion ? { opacity: 0 } : { x: "-100%" }}
            animate={{ opacity: 1, x: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { x: "-100%" }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.22, ease: EASE_STANDARD }}
            className={`outline-none ${panelClassName}`}
            onClick={(e) => e.stopPropagation()}
          >
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

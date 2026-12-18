"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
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

/**
 * Tính hướng chuyển tab (+1 tiến sang phải, -1 lùi sang trái, 0 giữ nguyên)
 * dựa trên thứ tự tab trong thanh điều hướng.
 */
export function useTabDirection(order: readonly string[], activeKey: string): number {
  const prevKeyRef = useRef<string>(activeKey);
  const prevIdx = order.indexOf(prevKeyRef.current);
  const nextIdx = order.indexOf(activeKey);
  const direction =
    prevIdx !== -1 && nextIdx !== -1 && prevIdx !== nextIdx
      ? nextIdx > prevIdx
        ? 1
        : -1
      : 0;

  useEffect(() => {
    prevKeyRef.current = activeKey;
  }, [activeKey]);

  return direction;
}

const DIRECTIONAL_TAB_VARIANTS = {
  enter: (dir: number) => ({
    opacity: 0,
    x: dir === 0 ? 0 : dir > 0 ? 16 : -16,
  }),
  center: {
    opacity: 1,
    x: 0,
  },
  exit: (dir: number) => ({
    opacity: 0,
    x: dir === 0 ? 0 : dir > 0 ? -10 : 10,
  }),
};

interface MotionDirectionalTabPanelProps {
  tabKey: string;
  direction: number;
  className?: string;
  role?: React.AriaRole;
  ariaLabel?: string;
  children: React.ReactNode;
}

export function MotionDirectionalTabPanel({
  tabKey,
  direction,
  className,
  role,
  ariaLabel,
  children,
}: MotionDirectionalTabPanelProps) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <AnimatePresence mode="wait" initial={false} custom={direction}>
      <motion.div
        key={tabKey}
        custom={direction}
        role={role}
        aria-label={ariaLabel}
        variants={
          prefersReducedMotion
            ? {
                enter: { opacity: 0 },
                center: { opacity: 1 },
                exit: { opacity: 0 },
              }
            : DIRECTIONAL_TAB_VARIANTS
        }
        initial="enter"
        animate="center"
        exit="exit"
        transition={{
          opacity: { duration: prefersReducedMotion ? 0 : 0.14, ease: EASE_STANDARD },
          x: { duration: prefersReducedMotion ? 0 : 0.16, ease: EASE_STANDARD },
        }}
        className={className}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}

interface HorizontalCardCarouselProps {
  itemCount: number;
  ariaLabel: string;
  slideLabels?: string[];
  className?: string;
  trackClassName?: string;
  dotsClassName?: string;
  dotVariant?: "default" | "onDark";
  children: React.ReactNode;
}

export function HorizontalCardCarousel({
  itemCount,
  ariaLabel,
  slideLabels,
  className = "",
  trackClassName = "",
  dotsClassName = "",
  dotVariant = "default",
  children,
}: HorizontalCardCarouselProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const prefersReducedMotion = useReducedMotion();

  const handleScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el || itemCount <= 1) return;

    const kids = Array.from(el.children) as HTMLElement[];
    if (kids.length === 0) return;

    // Nếu đã cuộn tới mép cuối bên phải thì chọn slide cuối
    if (el.scrollLeft + el.clientWidth >= el.scrollWidth - 6) {
      setActiveIndex(kids.length - 1);
      return;
    }

    const viewportCenter = el.scrollLeft + el.clientWidth / 2;
    let bestIdx = 0;
    let bestDist = Number.POSITIVE_INFINITY;

    kids.forEach((child, idx) => {
      const childCenter = child.offsetLeft + child.offsetWidth / 2;
      const dist = Math.abs(childCenter - viewportCenter);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = idx;
      }
    });

    setActiveIndex(bestIdx);
  }, [itemCount]);

  useEffect(() => {
    if (activeIndex >= itemCount && itemCount > 0) {
      setActiveIndex(0);
    }
  }, [activeIndex, itemCount]);

  const scrollToSlide = (idx: number) => {
    const el = scrollRef.current;
    if (!el) return;
    const child = el.children[idx] as HTMLElement | undefined;
    if (!child) return;

    el.scrollTo({
      left: Math.max(0, child.offsetLeft - 4),
      behavior: prefersReducedMotion ? "auto" : "smooth",
    });
    setActiveIndex(idx);
  };

  return (
    <div
      role="region"
      aria-roledescription="carousel"
      aria-label={ariaLabel}
      className={className}
    >
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className={`flex gap-2.5 overflow-x-auto snap-x snap-mandatory no-scrollbar scroll-smooth pb-0.5 ${trackClassName}`}
      >
        {children}
      </div>

      {itemCount > 1 && (
        <div
          className={`flex items-center justify-center gap-0.5 pt-1.5 ${dotsClassName}`}
          aria-label={`Chỉ báo trang ${ariaLabel}`}
        >
          {Array.from({ length: itemCount }).map((_, idx) => {
            const isActive = idx === activeIndex;
            const label = slideLabels?.[idx]
              ? `Xem ${slideLabels[idx]}`
              : `Chuyển tới thẻ ${idx + 1}`;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => scrollToSlide(idx)}
                aria-label={label}
                aria-current={isActive ? "true" : undefined}
                className="min-w-[26px] min-h-[24px] flex items-center justify-center cursor-pointer tap-spring"
              >
                <span
                  className={`h-1.5 rounded-full transition-all duration-200 ${
                    isActive
                      ? dotVariant === "onDark"
                        ? "w-5 bg-emerald-400"
                        : "w-5 bg-blue-600 dark:bg-blue-400"
                      : dotVariant === "onDark"
                        ? "w-1.5 bg-white/30 hover:bg-white/50"
                        : "w-1.5 bg-slate-300 dark:bg-slate-600 hover:bg-slate-400"
                  }`}
                />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

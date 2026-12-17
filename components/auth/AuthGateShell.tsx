"use client";

import React, { useEffect } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Check, ShieldCheck } from "lucide-react";

interface AuthGateShellProps {
  mode?: "fullscreen" | "embedded";
  maxWidthClass?: string;
  brandSubtitle?: string;
  brandIcon?: React.ReactNode;
  headerRight?: React.ReactNode;
  mobileContextStrip?: React.ReactNode;
  footer?: React.ReactNode;
  customBackground?: React.ReactNode;
  hasDarkWallpaper?: boolean;
  children: React.ReactNode;
}

/**
 * Shared dual Light/Dark atmospheric backdrop & shell for Auth gates
 * (CloudGateScreen, PendingApprovalView, PasswordRecoveryScreen, LoginGateView, QuickAuthGate).
 */
export function AuthGateShell({
  mode = "fullscreen",
  maxWidthClass = "max-w-lg",
  brandSubtitle = "Tài chính & Tổ ấm Riêng tư",
  brandIcon,
  headerRight,
  mobileContextStrip,
  footer,
  customBackground,
  hasDarkWallpaper = false,
  children,
}: AuthGateShellProps) {
  useEffect(() => {
    if (mode !== "fullscreen" || !hasDarkWallpaper || typeof document === "undefined") {
      return;
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    const prevContent = metaTheme?.getAttribute("content") ?? null;
    if (metaTheme) {
      metaTheme.setAttribute("content", "#0B1220");
    }
    return () => {
      if (metaTheme && prevContent) {
        const isDocDark = document.documentElement.classList.contains("dark");
        metaTheme.setAttribute("content", isDocDark ? "#0B1220" : "#F6F8FB");
      }
    };
  }, [mode, hasDarkWallpaper]);

  if (mode === "embedded") {
    return <div className="w-full max-w-md mx-auto my-6 sm:my-10">{children}</div>;
  }

  const headerTextPrimary = hasDarkWallpaper
    ? "text-white"
    : "text-[#172B4D] dark:text-white";
  const headerTextSecondary = hasDarkWallpaper
    ? "text-slate-200/95"
    : "text-slate-600 dark:text-slate-300";
  const headerBadgeCls = hasDarkWallpaper
    ? "bg-white/12 border-white/20 text-sky-200"
    : "bg-white dark:bg-slate-900 border-[#DCE4EE] dark:border-white/15 text-[#1E3A8A] dark:text-sky-300 shadow-xs";
  const mobileHeaderSurfaceCls = hasDarkWallpaper
    ? "bg-[#0B1220] border-b border-white/12 md:bg-transparent md:border-b-0"
    : "bg-[#F6F8FB] dark:bg-[#0B1220] border-b border-[#DCE4EE] dark:border-white/12 md:bg-transparent md:dark:bg-transparent md:border-b-0";

  return (
    <div
      className={`relative min-h-[100dvh] w-full overflow-x-hidden flex flex-col md:justify-center ${
        hasDarkWallpaper
          ? "bg-[#0B1220] text-white"
          : "bg-gradient-to-br from-[#F1F5F9] via-[#E8EFF8] to-[#DCE8FA] dark:from-[#0B1120] dark:via-[#0F172A] dark:to-[#172554] text-[#172B4D] dark:text-slate-100"
      }`}
    >
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[9999] focus:px-4 focus:py-2.5 focus:rounded-xl focus:bg-[#1E3A8A] focus:text-white focus:text-xs focus:font-bold focus:shadow-xl focus:outline-none focus:ring-2 focus:ring-white"
      >
        Chuyển nhanh tới nội dung chính
      </a>
      {customBackground ? (
        customBackground
      ) : (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_top_left,_rgba(37,99,235,0.10),_transparent_55%),radial-gradient(ellipse_at_bottom_right,_rgba(15,118,110,0.08),_transparent_55%)] dark:bg-[radial-gradient(ellipse_at_top_left,_rgba(37,99,235,0.18),_transparent_55%),radial-gradient(ellipse_at_bottom_right,_rgba(15,118,110,0.12),_transparent_55%)]"
        />
      )}

      <div
        className={`relative z-10 w-full ${maxWidthClass} mx-auto flex-1 md:flex-none flex flex-col md:justify-center md:px-6 lg:px-8 md:py-8 md:gap-5 pb-safe`}
      >
        <header
          className={`sticky top-0 z-30 md:static w-full pt-[calc(0.625rem+env(safe-area-inset-top,0px))] pb-2.5 px-4 sm:px-6 md:p-0 flex items-center justify-between gap-3 shrink-0 transition-colors ${mobileHeaderSurfaceCls}`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${headerBadgeCls}`}
            >
              {brandIcon || <ShieldCheck className="w-5 h-5" />}
            </div>
            <div className="min-w-0">
              <h1
                className={`font-display text-base sm:text-lg font-extrabold tracking-tight leading-tight truncate ${headerTextPrimary}`}
              >
                HOME MONI
              </h1>
              <p className={`text-[11px] sm:text-xs leading-tight truncate ${headerTextSecondary}`}>
                {brandSubtitle}
              </p>
            </div>
          </div>

          {headerRight && <div className="shrink-0">{headerRight}</div>}
        </header>

        {mobileContextStrip}

        <main
          id="main-content"
          tabIndex={-1}
          className="flex-1 md:flex-none flex flex-col justify-start md:block outline-none"
        >
          {children}
        </main>

        {footer}
      </div>
    </div>
  );
}

interface AuthCardSurfaceProps {
  children: React.ReactNode;
  className?: string;
  showMobileHandle?: boolean;
  bottomSheetOnMobile?: boolean;
  dataTestId?: string;
  surfaceRef?: React.Ref<HTMLElement>;
  onFocusCapture?: React.FocusEventHandler<HTMLElement>;
  onBlurCapture?: React.FocusEventHandler<HTMLElement>;
}

/**
 * Unified dual Light/Dark elevated card surface used across all Auth states.
 */
export function AuthCardSurface({
  children,
  className = "",
  showMobileHandle = false,
  bottomSheetOnMobile = false,
  dataTestId,
  surfaceRef,
  onFocusCapture,
  onBlurCapture,
}: AuthCardSurfaceProps) {
  const prefersReducedMotion = useReducedMotion() ?? false;

  return (
    <motion.section
      ref={surfaceRef}
      data-testid={dataTestId}
      onFocusCapture={onFocusCapture}
      onBlurCapture={onBlurCapture}
      initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: prefersReducedMotion ? 0.12 : 0.18, ease: [0.16, 1, 0.3, 1] }}
      className={`${
        bottomSheetOnMobile
          ? "rounded-t-3xl md:rounded-3xl border-t md:border pb-safe"
          : "rounded-2xl sm:rounded-3xl border"
      } bg-white/98 dark:bg-[#111C33]/96 text-[#172B4D] dark:text-slate-100 border-[#DCE4EE] dark:border-white/14 shadow-xl md:shadow-2xl ${className}`}
    >
      {showMobileHandle && bottomSheetOnMobile && (
        <div
          aria-hidden="true"
          className="w-10 h-1 rounded-full bg-slate-300 dark:bg-white/20 mx-auto mb-4 md:hidden"
        />
      )}
      {children}
    </motion.section>
  );
}

interface AuthStepperProps {
  currentStep: 1 | 2 | 3;
}

const AUTH_STEPS = [
  { step: 1, num: "01.", label: "Tài khoản" },
  { step: 2, num: "02.", label: "Phê duyệt" },
  { step: 3, num: "03.", label: "Tổ ấm" },
] as const;

export function AuthStepper({ currentStep }: AuthStepperProps) {
  return (
    <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
      {AUTH_STEPS.map((item, idx) => {
        const isDone = item.step < currentStep;
        const isCurrent = item.step === currentStep;
        return (
          <React.Fragment key={item.step}>
            {idx > 0 && (
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                ·
              </span>
            )}
            <span
              className={`inline-flex items-center gap-1 whitespace-nowrap ${
                isDone
                  ? "text-emerald-700 dark:text-emerald-300 font-semibold"
                  : isCurrent
                  ? "text-[#172B4D] dark:text-white font-bold"
                  : "text-slate-400 dark:text-slate-500"
              }`}
            >
              {isDone ? (
                <Check className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <span className="font-mono text-[11px]">{item.num}</span>
              )}
              <span>{item.label}</span>
            </span>
          </React.Fragment>
        );
      })}
    </div>
  );
}

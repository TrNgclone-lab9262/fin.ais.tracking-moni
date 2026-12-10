"use client";

import React, { useState, useRef, useEffect, useMemo } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  LayoutGrid,
  Check,
  AlertTriangle,
  Clock,
  X,
} from "lucide-react";
import { useFinance } from "@/context/FinanceContext";
import {
  APP_ECOSYSTEM_REGISTRY,
  EcosystemAppId,
  computeEcosystemAlertBadges,
} from "@/lib/appRegistry";
import { ECOSYSTEM_APP_ICON_MAP } from "@/components/common/SubAppIcons";

interface AppSwitcherWaffleProps {
  variant?: "default" | "compact" | "sidebar" | "sidebar-collapsed";
  align?: "left" | "right";
  placement?: "bottom" | "top";
  triggerClassName?: string;
}

function NineDotsWaffleSvg({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <circle cx="4" cy="4" r="1.65" />
      <circle cx="10" cy="4" r="1.65" />
      <circle cx="16" cy="4" r="1.65" />
      <circle cx="4" cy="10" r="1.65" />
      <circle cx="10" cy="10" r="1.65" />
      <circle cx="16" cy="10" r="1.65" />
      <circle cx="4" cy="16" r="1.65" />
      <circle cx="10" cy="16" r="1.65" />
      <circle cx="16" cy="16" r="1.65" />
    </svg>
  );
}

export function AppSwitcherWaffle({
  variant = "default",
  align = "left",
  placement = "bottom",
  triggerClassName,
}: AppSwitcherWaffleProps) {
  const {
    activeApp,
    switchSubApp,
    openAppLauncher,
    skyoneLoan,
    goldPortfolio,
    interiorStudio,
    budgetSummary,
    isAppLocked,
  } = useFinance();
  const [isOpen, setIsOpen] = useState(false);
  const prefersReducedMotion = useReducedMotion();
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const ecosystemBadges = useMemo(
    () =>
      computeEcosystemAlertBadges({
        skyoneLoan,
        goldPortfolio,
        interiorStudio,
        budgetItems: budgetSummary.items,
      }),
    [skyoneLoan, goldPortfolio, interiorStudio, budgetSummary.items]
  );

  const otherAppAlert = useMemo(() => {
    let highest: { severity: "danger" | "warning"; label: string } | null = null;
    for (const app of APP_ECOSYSTEM_REGISTRY) {
      if (app.id === activeApp) continue;
      const badge = ecosystemBadges[app.id];
      if (!badge || badge.severity === "info") continue;
      if (!highest || (badge.severity === "danger" && highest.severity !== "danger")) {
        highest = {
          severity: badge.severity,
          label: `${app.title}: ${badge.compactLabel}`,
        };
      }
    }
    return highest;
  }, [activeApp, ecosystemBadges]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.altKey && !event.ctrlKey && !event.metaKey && event.key.toLowerCase() === "m") {
        if (isAppLocked) return;
        const targetEl = event.target as HTMLElement | null;
        if (
          targetEl &&
          (targetEl.tagName === "INPUT" ||
            targetEl.tagName === "TEXTAREA" ||
            targetEl.tagName === "SELECT" ||
            targetEl.isContentEditable)
        ) {
          return;
        }
        event.preventDefault();
        setIsOpen((prev) => !prev);
        return;
      }

      if (!isOpen) return;

      if (event.key === "Escape") {
        event.preventDefault();
        setIsOpen(false);
        triggerRef.current?.focus();
        return;
      }

      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        const items = menuRef.current?.querySelectorAll<HTMLButtonElement>(
          '[role="menuitem"]'
        );
        if (!items || items.length === 0) return;

        event.preventDefault();
        const itemArray = Array.from(items);
        const currentIndex = itemArray.indexOf(
          document.activeElement as HTMLButtonElement
        );
        const nextIndex =
          event.key === "ArrowDown"
            ? (currentIndex + 1) % itemArray.length
            : (currentIndex - 1 + itemArray.length) % itemArray.length;
        itemArray[nextIndex]?.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, isAppLocked]);

  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen]);

  const handleOpenLauncher = () => {
    setIsOpen(false);
    openAppLauncher();
  };

  const handleSelectSubApp = (targetApp: EcosystemAppId) => {
    setIsOpen(false);
    if (activeApp !== targetApp) {
      switchSubApp(targetApp, { restoreLastTab: true });
    }
  };

  const isCompact = variant === "compact";
  const isSidebarExpanded = variant === "sidebar";
  const isSidebarCollapsed = variant === "sidebar-collapsed";
  const isSidebarVariant = isSidebarExpanded || isSidebarCollapsed;

  const buttonClass = isSidebarExpanded
    ? `relative w-full h-9 px-3 rounded-lg flex items-center justify-center gap-2 text-xs font-bold border transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
        triggerClassName || "bg-white/10 hover:bg-white/20 text-white border-white/10"
      }`
    : isSidebarCollapsed
      ? `relative w-9 h-9 rounded-lg flex items-center justify-center border transition-colors duration-150 cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
          triggerClassName || "bg-white/10 hover:bg-white/20 text-white border-white/10"
        }`
      : `relative flex items-center justify-center rounded-lg border transition-colors duration-150 cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
          isCompact ? "w-10 h-10 min-w-[40px] min-h-[40px]" : "w-9 h-9"
        } ${
          isOpen
            ? "bg-blue-50 dark:bg-slate-800 border-blue-400 dark:border-indigo-500 text-blue-700 dark:text-indigo-300"
            : "bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border-[#DCE4EE] dark:border-slate-700 text-slate-700 dark:text-slate-200"
        }`;

  return (
    <div
      ref={containerRef}
      className={isSidebarExpanded ? "relative flex-1 min-w-0" : "relative shrink-0"}
    >
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label="Mở App Switcher (Alt+M)"
        aria-expanded={isOpen}
        aria-haspopup="menu"
        data-testid="waffle-menu-trigger"
        title="Chuyển phân hệ / Về App Launcher (Alt+M · Alt+1..4)"
        className={buttonClass}
      >
        <NineDotsWaffleSvg
          className={isCompact || isSidebarVariant ? "w-4 h-4 shrink-0" : "w-[18px] h-[18px]"}
        />
        {isSidebarExpanded && (
          <span className="truncate whitespace-nowrap">Chuyển ứng dụng</span>
        )}
        {otherAppAlert && (
          <span
            title={otherAppAlert.label}
            className={`absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full ring-2 ring-white dark:ring-slate-900 ${
              otherAppAlert.severity === "danger" ? "bg-rose-500" : "bg-amber-400"
            }`}
          />
        )}
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            ref={menuRef}
            role="menu"
            aria-label="Chuyển đổi phân hệ ứng dụng"
            data-testid="waffle-menu-popover"
            initial={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, scale: 0.96, y: placement === "top" ? 6 : -6 }
            }
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, scale: 0.96, y: placement === "top" ? 6 : -6 }
            }
            transition={{ duration: prefersReducedMotion ? 0 : 0.16, ease: [0.16, 1, 0.3, 1] }}
            className={`absolute w-72 sm:w-80 bg-white dark:bg-slate-900 rounded-xl border border-[#DCE4EE] dark:border-slate-700 shadow-xl z-50 overflow-hidden ${
              placement === "top" ? "bottom-full mb-2" : "top-full mt-2"
            } ${align === "right" ? "right-0" : "left-0"}`}
          >
          {/* Header */}
          <div className="px-4 py-3 border-b border-[#E9EEF5] dark:border-slate-800 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-[#0F172A] dark:text-slate-100">
                App Switcher
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                Chuyển nhanh (Alt+1..4) hoặc về Launcher
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <kbd className="hidden sm:inline-block px-1.5 py-0.5 text-[10px] font-mono font-semibold text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 border border-[#DCE4EE] dark:border-slate-700 rounded">
                Alt+M
              </kbd>
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  triggerRef.current?.focus();
                }}
                aria-label="Đóng App Switcher"
                className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="p-2 space-y-1">
            {/* Về App Launcher */}
            <button
              type="button"
              role="menuitem"
              data-testid="waffle-item-launcher"
              onClick={handleOpenLauncher}
              className="w-full p-2.5 rounded-lg flex items-center gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              <div className="w-10 h-10 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-[#DCE4EE] dark:border-slate-700 flex items-center justify-center shrink-0">
                <LayoutGrid className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-[#0F172A] dark:text-slate-100">
                  App Launcher
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  Quay về trang chọn ứng dụng trung tâm
                </p>
              </div>
            </button>

            <div className="my-1 border-t border-[#E9EEF5] dark:border-slate-800" />

            {/* Render danh sách Sub-Apps từ Declarative Registry */}
            {APP_ECOSYSTEM_REGISTRY.map((app) => {
              const IconComponent = ECOSYSTEM_APP_ICON_MAP[app.id];
              const isActive = activeApp === app.id;
              const appBadge = ecosystemBadges[app.id];
              const activeStyles =
                app.accentTone === "indigo"
                  ? "bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-800"
                  : app.accentTone === "amber"
                    ? "bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800"
                    : app.accentTone === "teal"
                      ? "bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800"
                      : "bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800";
              const activeBadgeColor =
                app.accentTone === "indigo"
                  ? "text-indigo-700 dark:text-indigo-300"
                  : app.accentTone === "amber"
                    ? "text-amber-700 dark:text-amber-300"
                    : app.accentTone === "teal"
                      ? "text-teal-700 dark:text-teal-300"
                      : "text-blue-700 dark:text-blue-300";
              const displayTitle =
                app.id === "SKYONE" ? skyoneLoan.projectName : app.title;

              return (
                <button
                  key={app.id}
                  type="button"
                  role="menuitem"
                  data-testid={`waffle-item-${app.testIdKey}`}
                  onClick={() => handleSelectSubApp(app.id)}
                  className={`w-full p-2.5 rounded-lg flex items-center gap-3 text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                    isActive
                      ? activeStyles
                      : "hover:bg-slate-50 dark:hover:bg-slate-800/80 border border-transparent"
                  }`}
                >
                  <div className="w-10 h-10 rounded-lg bg-slate-50 dark:bg-slate-800 border border-[#E9EEF5] dark:border-slate-700 flex items-center justify-center shrink-0">
                    <IconComponent className="w-7 h-7" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-extrabold text-[#0F172A] dark:text-slate-100 truncate">
                        {displayTitle}
                      </p>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {isActive ? (
                          <span
                            className={`inline-flex items-center gap-1 text-[10px] font-bold whitespace-nowrap ${activeBadgeColor}`}
                          >
                            <Check className="w-3 h-3" />
                            Đang mở
                          </span>
                        ) : (
                          <kbd className="hidden sm:inline-block px-1 py-0.5 text-[9px] font-mono font-semibold text-slate-400 dark:text-slate-500 bg-slate-100 dark:bg-slate-800 border border-[#DCE4EE] dark:border-slate-700 rounded">
                            {app.shortcutLabel}
                          </kbd>
                        )}
                      </div>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {app.waffleSubtitle}
                    </p>
                    {appBadge && (
                      <p
                        className={`mt-1 inline-flex items-center gap-1 text-[10px] font-bold tabular-nums ${
                          appBadge.severity === "danger"
                            ? "text-rose-700 dark:text-rose-300"
                            : "text-amber-700 dark:text-amber-300"
                        }`}
                      >
                        {appBadge.severity === "danger" ? (
                          <AlertTriangle className="w-3 h-3 shrink-0" />
                        ) : (
                          <Clock className="w-3 h-3 shrink-0" />
                        )}
                        <span>{appBadge.compactLabel}</span>
                      </p>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

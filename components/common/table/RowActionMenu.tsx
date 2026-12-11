"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { MoreVertical } from "lucide-react";

export interface RowActionPrimary {
  label: string;
  icon?: React.ComponentType<{ className?: string }>;
  onClick: () => void;
  tone?: "default" | "blue" | "amber" | "emerald" | "teal";
  disabled?: boolean;
  title?: string;
  ariaLabel?: string;
  testId?: string;
}

export interface RowActionMenuItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  onClick: () => void;
  tone?: "default" | "danger" | "blue" | "amber" | "emerald" | "teal";
  disabled?: boolean;
  separatorBefore?: boolean;
  groupLabel?: string;
  testId?: string;
}

export interface RowActionMenuProps {
  primaryAction?: RowActionPrimary;
  menuItems: RowActionMenuItem[];
  menuAriaLabel?: string;
  /**
   * UX 1-2 button rule: if total actions <= autoInlineThreshold, render direct buttons
   * instead of hiding a single secondary item inside a kebab menu. Default: 2.
   */
  autoInlineThreshold?: number;
  className?: string;
}

const PRIMARY_TONE_CLASSES: Record<
  NonNullable<RowActionPrimary["tone"]>,
  string
> = {
  default:
    "border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700",
  blue:
    "border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/60",
  amber:
    "border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/50 text-amber-900 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-900/60",
  emerald:
    "border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/60",
  teal:
    "border border-teal-200 dark:border-teal-800 bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-300 hover:bg-teal-100 dark:hover:bg-teal-900/60",
};

const MENU_ITEM_TONE_CLASSES: Record<
  NonNullable<RowActionMenuItem["tone"]>,
  { row: string; icon: string }
> = {
  default: {
    row: "text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800",
    icon: "text-slate-500 dark:text-slate-400",
  },
  danger: {
    row: "text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40",
    icon: "text-rose-600 dark:text-rose-400",
  },
  blue: {
    row: "text-blue-700 dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-950/40",
    icon: "text-blue-600 dark:text-blue-400",
  },
  amber: {
    row: "text-amber-800 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40",
    icon: "text-amber-600 dark:text-amber-400",
  },
  emerald: {
    row: "text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40",
    icon: "text-emerald-600 dark:text-emerald-400",
  },
  teal: {
    row: "text-teal-700 dark:text-teal-300 hover:bg-teal-50 dark:hover:bg-teal-950/40",
    icon: "text-teal-600 dark:text-teal-400",
  },
};

interface FloatingCoords {
  top?: number;
  bottom?: number;
  right: number;
}

export function RowActionMenu({
  primaryAction,
  menuItems,
  menuAriaLabel = "Thao tác khác",
  autoInlineThreshold = 2,
  className = "",
}: RowActionMenuProps) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<FloatingCoords | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const totalActionsCount = (primaryAction ? 1 : 0) + menuItems.length;
  const shouldRenderDirectInline =
    autoInlineThreshold > 0 && totalActionsCount <= autoInlineThreshold;
  const enabledItems = menuItems.filter((item) => !item.disabled);

  const computeCoords = useCallback(() => {
    const btn = triggerRef.current;
    if (!btn || typeof window === "undefined") return;
    const rect = btn.getBoundingClientRect();
    const dividerCount = menuItems.filter((i, idx) => i.separatorBefore && idx > 0).length;
    const groupLabelCount = menuItems.filter((i) => Boolean(i.groupLabel)).length;
    const estimatedHeight =
      menuItems.length * 36 + dividerCount * 9 + groupLabelCount * 22 + 18;
    const spaceBelow = window.innerHeight - rect.bottom;
    const shouldFlipUp = spaceBelow < estimatedHeight && rect.top > estimatedHeight;
    const right = Math.max(8, window.innerWidth - rect.right);

    if (shouldFlipUp) {
      setCoords({
        bottom: Math.max(8, window.innerHeight - rect.top + 4),
        right,
      });
    } else {
      setCoords({
        top: Math.max(8, rect.bottom + 4),
        right,
      });
    }
  }, [menuItems]);

  useEffect(() => {
    if (!open) return;
    computeCoords();

    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
        return;
      }
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        const container = menuRef.current;
        if (!container) return;
        const buttons = Array.from(
          container.querySelectorAll<HTMLButtonElement>(
            'button[role="menuitem"]:not(:disabled)'
          )
        );
        if (buttons.length === 0) return;
        e.preventDefault();
        const activeIdx = buttons.indexOf(
          document.activeElement as HTMLButtonElement
        );
        const delta = e.key === "ArrowDown" ? 1 : -1;
        const nextIdx =
          activeIdx === -1
            ? delta === 1
              ? 0
              : buttons.length - 1
            : (activeIdx + delta + buttons.length) % buttons.length;
        buttons[nextIdx]?.focus();
      }
    };

    const handleViewportChange = () => {
      setOpen(false);
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("scroll", handleViewportChange, true);
    window.addEventListener("resize", handleViewportChange);

    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("scroll", handleViewportChange, true);
      window.removeEventListener("resize", handleViewportChange);
    };
  }, [open, computeCoords]);

  const PrimaryIcon = primaryAction?.icon;

  return (
    <div
      data-no-row-peek="true"
      onClick={(e) => e.stopPropagation()}
      className={`inline-flex items-center justify-end gap-1 ${className}`}
    >
      {primaryAction && (
        <button
          type="button"
          disabled={primaryAction.disabled}
          onClick={(e) => {
            e.stopPropagation();
            primaryAction.onClick();
          }}
          title={primaryAction.title || primaryAction.label}
          aria-label={primaryAction.ariaLabel || primaryAction.label}
          data-testid={primaryAction.testId}
          className={`min-h-[30px] inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-bold whitespace-nowrap transition-colors disabled:opacity-45 cursor-pointer ${
            PRIMARY_TONE_CLASSES[primaryAction.tone || "default"]
          }`}
        >
          {PrimaryIcon && <PrimaryIcon className="w-3 h-3 shrink-0" />}
          <span>{primaryAction.label}</span>
        </button>
      )}

      {shouldRenderDirectInline ? (
        menuItems.map((item) => {
          const ItemIcon = item.icon;
          const isDanger = item.tone === "danger";
          return (
            <button
              key={item.id}
              type="button"
              disabled={item.disabled}
              data-testid={item.testId}
              title={item.label}
              aria-label={item.label}
              onClick={(e) => {
                e.stopPropagation();
                if (item.disabled) return;
                item.onClick();
              }}
              className={`min-h-[30px] min-w-[30px] inline-flex items-center justify-center gap-1 rounded-md border transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer ${
                isDanger
                  ? "px-1.5 border-transparent text-slate-400 dark:text-slate-500 hover:border-rose-200 dark:hover:border-rose-900/60 hover:bg-rose-50 dark:hover:bg-rose-950/40 hover:text-rose-600 dark:hover:text-rose-400"
                  : "px-2 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 text-[11px] font-bold"
              }`}
            >
              <ItemIcon className="w-3.5 h-3.5 shrink-0" />
              {!isDanger && !primaryAction && <span>{item.label}</span>}
            </button>
          );
        })
      ) : (
        menuItems.length > 0 && (
          <button
            ref={triggerRef}
            type="button"
            disabled={enabledItems.length === 0}
            aria-haspopup="menu"
            aria-expanded={open}
            aria-label={menuAriaLabel}
            title={menuAriaLabel}
            onClick={(e) => {
              e.stopPropagation();
              setOpen((prev) => !prev);
            }}
            className={`min-h-[30px] min-w-[30px] inline-flex items-center justify-center rounded-md border transition-colors disabled:opacity-40 cursor-pointer ${
              open
                ? "border-slate-300 dark:border-slate-600 bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white"
                : "border-transparent text-slate-500 dark:text-slate-400 hover:border-slate-200 dark:hover:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100"
            }`}
          >
            <MoreVertical className="w-4 h-4" />
          </button>
        )
      )}

      {!shouldRenderDirectInline &&
        open &&
        coords &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            aria-label={menuAriaLabel}
            data-no-row-peek="true"
            onClick={(e) => e.stopPropagation()}
            style={{
              position: "fixed",
              top: coords.top !== undefined ? `${coords.top}px` : undefined,
              bottom: coords.bottom !== undefined ? `${coords.bottom}px` : undefined,
              right: `${coords.right}px`,
              zIndex: 80,
            }}
            className="min-w-[208px] max-w-[270px] rounded-xl border border-[#DCE4EE] dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl py-1.5 text-xs"
          >
            {menuItems.map((item, idx) => {
              const ItemIcon = item.icon;
              const toneStyle = MENU_ITEM_TONE_CLASSES[item.tone || "default"];
              return (
                <React.Fragment key={item.id}>
                  {item.separatorBefore && idx > 0 && (
                    <div
                      role="separator"
                      className="my-1 border-t border-slate-100 dark:border-slate-800"
                    />
                  )}
                  {item.groupLabel && (
                    <div className="px-3 pt-1 pb-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 select-none">
                      {item.groupLabel}
                    </div>
                  )}
                  <button
                    type="button"
                    role="menuitem"
                    disabled={item.disabled}
                    data-testid={item.testId}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (item.disabled) return;
                      setOpen(false);
                      item.onClick();
                    }}
                    className={`w-full px-3 py-2 text-left flex items-center gap-2.5 font-semibold transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer ${toneStyle.row}`}
                  >
                    <ItemIcon className={`w-3.5 h-3.5 shrink-0 ${toneStyle.icon}`} />
                    <span className="truncate">{item.label}</span>
                  </button>
                </React.Fragment>
              );
            })}
          </div>,
          document.body
        )}
    </div>
  );
}

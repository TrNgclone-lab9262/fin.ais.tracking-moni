"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Check,
  Keyboard,
  RotateCcw,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { DensitySwitcher } from "./DensitySwitcher";
import { TableColumnToggleItem } from "./ColumnVisibilityMenu";
import { DEFAULT_TABLE_DENSITY, TableDensity } from "./tableDensity";
import { TableShortcutItem } from "./TableShortcutsHelp";
import { ToolbarAccentTone, ToolbarIconButton } from "./ToolbarIconButton";

const DEFAULT_SHORTCUTS: TableShortcutItem[] = [
  { keys: ["/"], label: "Tìm nhanh trong bảng" },
  { keys: ["J", "K"], label: "Di chuyển lên / xuống từng dòng" },
  { keys: ["Enter"], label: "Mở chi tiết dòng đang chọn" },
  { keys: ["X"], label: "Chọn / bỏ chọn dòng hiện tại" },
  { keys: ["Shift", "Click"], label: "Chọn nhanh một dải dòng" },
  { keys: ["Alt", "← / →"], label: "Chuyển dòng trước / sau khi xem chi tiết" },
  { keys: ["Esc"], label: "Bỏ chọn / đóng khung xem nhanh" },
];

export interface TableDisplayOptionsPopoverProps {
  accentTone?: ToolbarAccentTone;
  tooltip?: string;
  density: TableDensity;
  onDensityChange: (density: TableDensity) => void;
  columns?: TableColumnToggleItem[];
  onToggleColumn?: (id: string) => void;
  onResetColumns?: () => void;
  customColumnsContent?: React.ReactNode;
  extraTopSection?: React.ReactNode;
  extraColumnsBadgeCount?: number;
  hasExtraActiveCustomization?: boolean;
  shortcutsItems?: TableShortcutItem[];
  showShortcutsSection?: boolean;
  isOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  testId?: string;
  className?: string;
}

export function TableDisplayOptionsPopover({
  accentTone = "blue",
  tooltip = "Tùy chỉnh hiển thị (Nhóm, Cột, Mật độ, Phím tắt)",
  density,
  onDensityChange,
  columns,
  onToggleColumn,
  onResetColumns,
  customColumnsContent,
  extraTopSection,
  extraColumnsBadgeCount,
  hasExtraActiveCustomization = false,
  shortcutsItems = DEFAULT_SHORTCUTS,
  showShortcutsSection = true,
  isOpen: controlledOpen,
  onOpenChange,
  testId = "table-display-options-btn",
  className = "",
}: TableDisplayOptionsPopoverProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const [viewMode, setViewMode] = useState<"OPTIONS" | "SHORTCUTS">("OPTIONS");
  const containerRef = useRef<HTMLDivElement | null>(null);

  const open = controlledOpen !== undefined ? controlledOpen : internalOpen;
  const setOpen = (next: boolean) => {
    setInternalOpen(next);
    onOpenChange?.(next);
    if (!next) {
      setViewMode("OPTIONS");
    }
  };

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const hiddenCount =
    extraColumnsBadgeCount !== undefined
      ? extraColumnsBadgeCount
      : columns
      ? columns.filter((c) => !c.visible).length
      : 0;
  const hasActiveCustomization =
    hiddenCount > 0 ||
    density !== DEFAULT_TABLE_DENSITY ||
    hasExtraActiveCustomization;

  return (
    <div ref={containerRef} className={`relative inline-block ${className}`}>
      <ToolbarIconButton
        icon={SlidersHorizontal}
        tooltip={tooltip}
        active={open || hasActiveCustomization}
        accentTone={accentTone}
        badgeCount={hiddenCount > 0 ? hiddenCount : undefined}
        showActiveDot={hasActiveCustomization && hiddenCount === 0}
        aria-expanded={open}
        aria-haspopup="dialog"
        testId={testId}
        onClick={() => setOpen(!open)}
      />

      {open && (
        <div
          role="dialog"
          aria-label="Tùy chỉnh hiển thị bảng dữ liệu"
          className="absolute right-0 top-full mt-1.5 z-40 w-80 max-w-[calc(100vw-24px)] rounded-xl border border-[#DCE4EE] dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl overflow-hidden text-xs"
        >
          <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/60">
            {viewMode === "SHORTCUTS" ? (
              <button
                type="button"
                onClick={() => setViewMode("OPTIONS")}
                className="inline-flex items-center gap-1.5 font-bold text-slate-700 dark:text-slate-200 hover:text-blue-600 dark:hover:text-blue-400 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Phím tắt Power User</span>
              </button>
            ) : (
              <span className="font-bold text-slate-900 dark:text-slate-100">
                Tùy chỉnh hiển thị
              </span>
            )}
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Đóng tùy chỉnh hiển thị"
              className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-700/60 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {viewMode === "SHORTCUTS" ? (
            <div className="p-3.5 space-y-2">
              <ul className="space-y-1.5">
                {shortcutsItems.map((item) => (
                  <li
                    key={item.label}
                    className="flex items-center justify-between gap-3 py-0.5 text-[11px]"
                  >
                    <span className="text-slate-600 dark:text-slate-300">
                      {item.label}
                    </span>
                    <span className="inline-flex items-center gap-1 shrink-0">
                      {item.keys.map((k, idx) => (
                        <React.Fragment key={`${item.label}-${k}`}>
                          {idx > 0 && (
                            <span className="text-slate-400 text-[10px]">/</span>
                          )}
                          <kbd className="px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-[10px] font-bold text-slate-700 dark:text-slate-200">
                            {k}
                          </kbd>
                        </React.Fragment>
                      ))}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {extraTopSection && <div className="p-3 space-y-2">{extraTopSection}</div>}

              <div className="p-3 space-y-1.5">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Mật độ dòng
                </div>
                <DensitySwitcher
                  value={density}
                  onChange={onDensityChange}
                  className="w-full justify-between"
                />
              </div>

              {customColumnsContent ? (
                <div>{customColumnsContent}</div>
              ) : (
                columns &&
                onToggleColumn && (
                  <div className="py-2">
                    <div className="px-3 pb-1.5 flex items-center justify-between gap-2">
                      <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Cột hiển thị
                      </span>
                      {onResetColumns && (
                        <button
                          type="button"
                          onClick={onResetColumns}
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>Mặc định</span>
                        </button>
                      )}
                    </div>
                    <div className="max-h-56 overflow-y-auto px-1">
                      {columns.map((col) => {
                        const canHide = col.hideable !== false;
                        return (
                          <button
                            key={col.id}
                            type="button"
                            disabled={!canHide}
                            onClick={() => {
                              if (canHide) onToggleColumn(col.id);
                            }}
                            className={`w-full px-2.5 py-1.5 rounded-lg text-left text-xs flex items-center justify-between gap-2 transition-colors ${
                              !canHide
                                ? "opacity-50 cursor-not-allowed text-slate-500 dark:text-slate-400"
                                : "cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                            }`}
                          >
                            <span className="truncate font-semibold">
                              {col.label}
                            </span>
                            <span
                              className={`w-4 h-4 rounded flex items-center justify-center shrink-0 border ${
                                col.visible
                                  ? "bg-blue-600 border-blue-600 text-white"
                                  : "border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800"
                              }`}
                            >
                              {col.visible && <Check className="w-3 h-3" />}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )
              )}

              {showShortcutsSection && (
                <div className="p-2 bg-slate-50/60 dark:bg-slate-800/40">
                  <button
                    type="button"
                    onClick={() => setViewMode("SHORTCUTS")}
                    className="w-full px-2.5 py-1.5 rounded-lg text-left text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white flex items-center justify-between gap-2 transition-colors cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <Keyboard className="w-3.5 h-3.5 text-slate-400" />
                      <span>Phím tắt thao tác nhanh</span>
                    </span>
                    <kbd className="px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-[10px] font-bold text-slate-500">
                      ?
                    </kbd>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

"use client";

import React, { useEffect, useRef, useState } from "react";
import { Keyboard, X } from "lucide-react";

export interface TableShortcutItem {
  keys: string[];
  label: string;
}

const DEFAULT_TABLE_SHORTCUTS: TableShortcutItem[] = [
  { keys: ["/"], label: "Tìm nhanh trong bảng" },
  { keys: ["J", "K"], label: "Di chuyển lên / xuống từng dòng" },
  { keys: ["Enter"], label: "Mở chi tiết dòng đang chọn" },
  { keys: ["X"], label: "Chọn / bỏ chọn dòng hiện tại" },
  { keys: ["Shift", "Click"], label: "Chọn nhanh một dải dòng" },
  { keys: ["Alt", "← / →"], label: "Chuyển dòng trước / sau khi xem chi tiết" },
  { keys: ["Esc"], label: "Bỏ chọn / đóng khung xem nhanh" },
];

export interface TableShortcutsHelpProps {
  items?: TableShortcutItem[];
  isOpen?: boolean;
  onOpenChange?: (next: boolean) => void;
  className?: string;
}

export function TableShortcutsHelp({
  items = DEFAULT_TABLE_SHORTCUTS,
  isOpen: controlledOpen,
  onOpenChange,
  className = "",
}: TableShortcutsHelpProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const isOpen = controlledOpen !== undefined ? controlledOpen : internalOpen;
  const setIsOpen = (next: boolean) => {
    if (controlledOpen === undefined) {
      setInternalOpen(next);
    }
    onOpenChange?.(next);
  };

  const anchorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handlePointer = (e: MouseEvent) => {
      if (anchorRef.current && !anchorRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handlePointer);
    window.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handlePointer);
      window.removeEventListener("keydown", handleEsc);
    };
  }, [isOpen]);

  return (
    <div ref={anchorRef} className={`relative hidden md:inline-block ${className}`}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        title="Phím tắt thao tác nhanh (?)"
        className={`min-h-[32px] px-2 py-1 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer transition-colors ${
          isOpen
            ? "bg-blue-50 dark:bg-blue-950/60 border-blue-300 dark:border-blue-700 text-blue-700 dark:text-blue-300"
            : "bg-white dark:bg-slate-900 border-[#DCE4EE] dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
        }`}
      >
        <Keyboard className="w-3.5 h-3.5 shrink-0" />
        <span className="hidden lg:inline">Phím tắt</span>
      </button>

      {isOpen && (
        <div
          role="dialog"
          aria-label="Danh sách phím tắt bảng dữ liệu"
          className="absolute right-0 top-full mt-1.5 z-[35] w-80 rounded-xl border border-[#DCE4EE] dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl p-3.5 space-y-2.5 text-xs"
        >
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
            <span className="font-extrabold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
              <Keyboard className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              <span>Phím tắt Power User</span>
            </span>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Đóng hướng dẫn phím tắt"
              className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <ul className="space-y-1.5">
            {items.map((item) => (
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
      )}
    </div>
  );
}

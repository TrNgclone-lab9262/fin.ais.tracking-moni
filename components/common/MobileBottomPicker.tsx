"use client";

import React, { useMemo, useState } from "react";
import { Check, ChevronDown, Search, X } from "lucide-react";
import { MotionSheet } from "@/components/common/MotionPrimitives";
import { useHaptic } from "@/src/hooks/useHaptic";

export interface MobilePickerOption {
  value: string;
  label: string;
  subtitle?: string;
  rightText?: string;
  icon?: React.ReactNode;
  disabled?: boolean;
}

interface MobileBottomPickerProps {
  title: string;
  value: string;
  options: MobilePickerOption[];
  onChange: (value: string) => void;
  placeholder?: string;
  leadingIcon?: React.ReactNode;
  searchable?: boolean;
  searchPlaceholder?: string;
  disabled?: boolean;
  triggerClassName?: string;
  ariaLabel?: string;
  zIndexClass?: string;
  "data-testid"?: string;
}

export function MobileBottomPicker({
  title,
  value,
  options,
  onChange,
  placeholder = "Chọn một mục...",
  leadingIcon,
  searchable,
  searchPlaceholder = "Tìm nhanh...",
  disabled = false,
  triggerClassName = "",
  ariaLabel,
  zIndexClass = "z-[70]",
  "data-testid": dataTestId,
}: MobileBottomPickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const haptic = useHaptic();

  const selectedOption = useMemo(
    () => options.find((opt) => opt.value === value) || null,
    [options, value]
  );

  const showSearch = searchable ?? options.length > 6;

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        (opt.subtitle && opt.subtitle.toLowerCase().includes(q)) ||
        (opt.rightText && opt.rightText.toLowerCase().includes(q))
    );
  }, [options, query]);

  const handleOpen = () => {
    if (disabled) return;
    haptic.light();
    setQuery("");
    setIsOpen(true);
  };

  const handleSelect = (opt: MobilePickerOption) => {
    if (opt.disabled) return;
    haptic.light();
    onChange(opt.value);
    setIsOpen(false);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleOpen}
        disabled={disabled}
        aria-label={ariaLabel || title}
        data-testid={dataTestId}
        className={`w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700/80 text-left flex items-center justify-between gap-2 transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${triggerClassName}`}
      >
        <span className="flex items-center gap-2 min-w-0 flex-1">
          {(selectedOption?.icon || leadingIcon) && (
            <span className="shrink-0 flex items-center text-blue-600 dark:text-blue-400">
              {selectedOption?.icon || leadingIcon}
            </span>
          )}
          <span className="min-w-0 flex-1">
            <span
              className={`block truncate text-sm font-bold ${
                selectedOption
                  ? "text-slate-800 dark:text-slate-100"
                  : "text-slate-400 dark:text-slate-500"
              }`}
            >
              {selectedOption ? selectedOption.label : placeholder}
            </span>
            {selectedOption?.rightText && (
              <span className="block truncate text-[11px] font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                {selectedOption.rightText}
              </span>
            )}
          </span>
        </span>
        <ChevronDown className="w-4 h-4 text-slate-400 dark:text-slate-500 shrink-0" />
      </button>

      <MotionSheet
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        ariaLabel={title}
        zIndexClass={zIndexClass}
        panelClassName="w-full max-w-lg mx-auto bg-white dark:bg-slate-900 rounded-t-[24px] shadow-2xl border-t border-slate-200 dark:border-slate-800 px-4 pt-2.5 pb-[calc(1rem+env(safe-area-inset-bottom,0px))] max-h-[80dvh] flex flex-col"
      >
        <div
          aria-hidden="true"
          className="w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-700 mx-auto mb-2.5 shrink-0"
        />

        <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100 dark:border-slate-800 shrink-0">
          <h4 className="text-sm font-extrabold text-slate-900 dark:text-slate-100 truncate">
            {title}
          </h4>
          <button
            type="button"
            onClick={() => setIsOpen(false)}
            aria-label={`Đóng ${title}`}
            className="w-10 h-10 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-400 flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {showSearch && (
          <div className="py-2.5 shrink-0">
            <div className="relative flex items-center">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={searchPlaceholder}
                className="w-full min-h-[42px] pl-9 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-base sm:text-sm font-medium text-slate-800 dark:text-slate-100 placeholder:text-slate-400 outline-none focus:border-blue-500"
              />
            </div>
          </div>
        )}

        <div className="overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80 py-1 -mx-1 px-1">
          {filteredOptions.length === 0 ? (
            <p className="py-8 text-center text-xs font-semibold text-slate-400 dark:text-slate-500">
              Không tìm thấy mục phù hợp
            </p>
          ) : (
            filteredOptions.map((opt) => {
              const isSelected = opt.value === value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  disabled={opt.disabled}
                  onClick={() => handleSelect(opt)}
                  className={`w-full min-h-[52px] px-3 py-2.5 rounded-xl flex items-center justify-between gap-3 text-left transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed my-0.5 ${
                    isSelected
                      ? "bg-blue-50 dark:bg-blue-500/15 border border-blue-200 dark:border-blue-500/30"
                      : "hover:bg-slate-50 dark:hover:bg-slate-800/70 border border-transparent"
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    {opt.icon && (
                      <span className="w-9 h-9 rounded-xl bg-white dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700 flex items-center justify-center shrink-0">
                        {opt.icon}
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <span
                        className={`block text-sm font-bold leading-snug ${
                          isSelected
                            ? "text-blue-700 dark:text-blue-300"
                            : "text-slate-800 dark:text-slate-100"
                        }`}
                      >
                        {opt.label}
                      </span>
                      {opt.subtitle && (
                        <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 leading-snug mt-0.5">
                          {opt.subtitle}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {opt.rightText && (
                      <span
                        className={`text-xs font-extrabold tabular-nums text-right ${
                          isSelected
                            ? "text-blue-700 dark:text-blue-300"
                            : "text-slate-600 dark:text-slate-300"
                        }`}
                      >
                        {opt.rightText}
                      </span>
                    )}
                    {isSelected && (
                      <span className="w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center shrink-0">
                        <Check className="w-3.5 h-3.5" />
                      </span>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>
      </MotionSheet>
    </>
  );
}

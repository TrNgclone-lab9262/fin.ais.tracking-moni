"use client";

import React, { useEffect, useRef } from "react";

interface SelectionHeaderCellProps {
  checked: boolean;
  indeterminate: boolean;
  disabled?: boolean;
  onToggleAll: () => void;
  ariaLabel?: string;
  title?: string;
  paddingClassName?: string;
  className?: string;
  style?: React.CSSProperties;
  accentClassName?: string;
}

export function SelectionHeaderCell({
  checked,
  indeterminate,
  disabled = false,
  onToggleAll,
  ariaLabel = "Chọn hoặc bỏ chọn tất cả dòng đang hiển thị",
  title = "Chọn tất cả đang hiển thị (hỗ trợ Shift+Click chọn dải dòng)",
  paddingClassName = "py-3 pl-3.5 pr-2",
  className = "",
  style,
  accentClassName = "accent-blue-600",
}: SelectionHeaderCellProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (inputRef.current) {
      inputRef.current.indeterminate = indeterminate && !checked;
    }
  }, [indeterminate, checked]);

  return (
    <th
      style={style}
      data-no-row-peek="true"
      onClick={(e) => e.stopPropagation()}
      className={`w-10 min-w-[40px] ${paddingClassName} ${className}`}
    >
      {!disabled && (
        <input
          ref={inputRef}
          type="checkbox"
          checked={checked}
          onChange={() => onToggleAll()}
          onClick={(e) => e.stopPropagation()}
          title={title}
          aria-label={ariaLabel}
          className={`w-4 h-4 rounded ${accentClassName} cursor-pointer align-middle`}
        />
      )}
    </th>
  );
}

interface SelectionRowCellProps {
  checked: boolean;
  disabled?: boolean;
  onToggle: (shiftKey: boolean) => void;
  ariaLabel: string;
  paddingClassName?: string;
  className?: string;
  style?: React.CSSProperties;
  accentClassName?: string;
  alignTop?: boolean;
}

export function SelectionRowCell({
  checked,
  disabled = false,
  onToggle,
  ariaLabel,
  paddingClassName = "py-3 pl-3.5 pr-2",
  className = "",
  style,
  accentClassName = "accent-blue-600",
  alignTop = false,
}: SelectionRowCellProps) {
  const lastShiftRef = useRef(false);

  return (
    <td
      style={style}
      data-no-row-peek="true"
      onClick={(e) => e.stopPropagation()}
      className={`w-10 min-w-[40px] ${alignTop ? "align-top" : "align-middle"} ${paddingClassName} ${className}`}
    >
      {!disabled && (
        <input
          type="checkbox"
          checked={checked}
          onMouseDown={(e) => {
            lastShiftRef.current = e.shiftKey;
          }}
          onKeyDown={(e) => {
            lastShiftRef.current = e.shiftKey;
          }}
          onClick={(e) => e.stopPropagation()}
          onChange={() => {
            const withShift = lastShiftRef.current;
            lastShiftRef.current = false;
            onToggle(withShift);
          }}
          aria-label={ariaLabel}
          className={`w-4 h-4 rounded ${accentClassName} cursor-pointer align-middle`}
        />
      )}
    </td>
  );
}

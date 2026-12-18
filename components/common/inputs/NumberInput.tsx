"use client";

import React, { useId } from "react";

export interface NumberInputProps {
  label?: string;
  value: string | number;
  onChange: (value: string) => void;
  placeholder?: string;
  name?: string;
  id?: string;
  min?: number | string;
  max?: number | string;
  step?: number | string;
  error?: string | null;
  helperText?: string;
  leadingIcon?: React.ReactNode;
  suffix?: string;
  disabled?: boolean;
  required?: boolean;
  readOnly?: boolean;
  autoFocus?: boolean;
  className?: string;
  inputClassName?: string;
  "data-testid"?: string;
}

export function NumberInput({
  label,
  value,
  onChange,
  placeholder,
  name,
  id,
  min,
  max,
  step,
  error,
  helperText,
  leadingIcon,
  suffix,
  disabled = false,
  required = false,
  readOnly = false,
  autoFocus = false,
  className = "",
  inputClassName = "",
  "data-testid": dataTestId,
}: NumberInputProps) {
  const generatedId = useId();
  const inputId = id || generatedId;
  const feedbackId = `${inputId}-feedback`;
  const hasError = Boolean(error);

  return (
    <div className={`space-y-1 ${className}`}>
      {label && (
        <label
          htmlFor={inputId}
          className="block text-xs font-bold text-slate-600 dark:text-slate-300"
        >
          {label}
          {required && (
            <span className="text-rose-600 dark:text-rose-400 ml-0.5" aria-hidden="true">
              *
            </span>
          )}
        </label>
      )}

      <div className="relative flex items-center">
        {leadingIcon && (
          <span
            aria-hidden="true"
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500 pointer-events-none flex items-center"
          >
            {leadingIcon}
          </span>
        )}

        <input
          id={inputId}
          name={name}
          type="number"
          inputMode="decimal"
          value={value}
          min={min}
          max={max}
          step={step}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          disabled={disabled}
          required={required}
          readOnly={readOnly}
          autoFocus={autoFocus}
          data-testid={dataTestId}
          aria-invalid={hasError || undefined}
          aria-describedby={hasError || helperText ? feedbackId : undefined}
          className={`w-full min-w-0 min-h-[44px] sm:min-h-[42px] bg-slate-50 dark:bg-slate-800 border rounded-lg py-2 text-base sm:text-sm font-bold tabular-nums text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none transition-colors disabled:opacity-60 disabled:cursor-not-allowed ${
            leadingIcon ? "pl-9" : "pl-3.5"
          } ${suffix ? "pr-12" : "pr-3.5"} ${
            hasError
              ? "border-rose-500 dark:border-rose-500 focus:border-rose-600"
              : "border-[#DCE4EE] dark:border-slate-700 focus:border-blue-600 dark:focus:border-blue-500"
          } ${inputClassName}`}
        />

        {suffix && (
          <span
            aria-hidden="true"
            className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-bold text-slate-400 dark:text-slate-500 pointer-events-none select-none"
          >
            {suffix}
          </span>
        )}
      </div>

      {(error || helperText) && (
        <p
          id={feedbackId}
          className={`text-[11px] font-medium ${
            hasError
              ? "text-rose-600 dark:text-rose-400"
              : "text-slate-500 dark:text-slate-400"
          }`}
        >
          {error || helperText}
        </p>
      )}
    </div>
  );
}

"use client";

import React, { useId } from "react";

export interface TextareaInputProps {
  label?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  name?: string;
  id?: string;
  rows?: number;
  error?: string | null;
  helperText?: string;
  disabled?: boolean;
  required?: boolean;
  readOnly?: boolean;
  maxLength?: number;
  className?: string;
  textareaClassName?: string;
  "data-testid"?: string;
}

export function TextareaInput({
  label,
  value,
  onChange,
  placeholder,
  name,
  id,
  rows = 3,
  error,
  helperText,
  disabled = false,
  required = false,
  readOnly = false,
  maxLength,
  className = "",
  textareaClassName = "",
  "data-testid": dataTestId,
}: TextareaInputProps) {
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

      <textarea
        id={inputId}
        name={name}
        rows={rows}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        disabled={disabled}
        required={required}
        readOnly={readOnly}
        maxLength={maxLength}
        data-testid={dataTestId}
        aria-invalid={hasError || undefined}
        aria-describedby={hasError || helperText ? feedbackId : undefined}
        className={`w-full min-w-0 bg-slate-50 dark:bg-slate-800 border rounded-lg px-3.5 py-2.5 text-base sm:text-sm font-medium text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none transition-colors resize-y disabled:opacity-60 disabled:cursor-not-allowed ${
          hasError
            ? "border-rose-500 dark:border-rose-500 focus:border-rose-600"
            : "border-[#DCE4EE] dark:border-slate-700 focus:border-blue-600 dark:focus:border-blue-500"
        } ${textareaClassName}`}
      />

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

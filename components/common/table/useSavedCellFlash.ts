"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export const DEFAULT_SAVED_FLASH_DURATION_MS = 1600;

export function createSavedFlashKey(
  rowId: string | number,
  field?: string
): string {
  return field ? `${String(rowId)}:${field}` : String(rowId);
}

/**
 * Tracks transient post-save confirmation flashes ("✓ Đã lưu") by cell/row key
 * with automatic per-key timeout cleanup.
 */
export function useSavedCellFlash(
  defaultDurationMs = DEFAULT_SAVED_FLASH_DURATION_MS
) {
  const [flashedKeys, setFlashedKeys] = useState<Record<string, boolean>>({});
  const timersRef = useRef<Map<string, number>>(new Map());

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((timerId) => window.clearTimeout(timerId));
      timers.clear();
    };
  }, []);

  const triggerFlash = useCallback(
    (key: string, durationMs = defaultDurationMs) => {
      const existing = timersRef.current.get(key);
      if (existing !== undefined) {
        window.clearTimeout(existing);
      }

      setFlashedKeys((prev) => (prev[key] ? prev : { ...prev, [key]: true }));

      const timerId = window.setTimeout(() => {
        timersRef.current.delete(key);
        setFlashedKeys((prev) => {
          if (!prev[key]) return prev;
          const next = { ...prev };
          delete next[key];
          return next;
        });
      }, durationMs);

      timersRef.current.set(key, timerId);
    },
    [defaultDurationMs]
  );

  const isFlashed = useCallback(
    (key: string) => Boolean(flashedKeys[key]),
    [flashedKeys]
  );

  const clearFlash = useCallback((key: string) => {
    const existing = timersRef.current.get(key);
    if (existing !== undefined) {
      window.clearTimeout(existing);
      timersRef.current.delete(key);
    }
    setFlashedKeys((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }, []);

  return {
    triggerFlash,
    isFlashed,
    clearFlash,
  };
}

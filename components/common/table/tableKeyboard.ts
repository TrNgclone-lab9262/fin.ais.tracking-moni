"use client";

import { RefObject, useCallback, useEffect, useState } from "react";

export function isEditableEventTarget(target: EventTarget | null): boolean {
  if (!target || typeof HTMLElement === "undefined") return false;
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") {
    return true;
  }
  if (target.isContentEditable) return true;
  return Boolean(target.closest('[contenteditable="true"]'));
}

export function hasActiveModalDialog(): boolean {
  if (typeof document === "undefined") return false;
  return Boolean(document.querySelector('[role="dialog"][aria-modal="true"]'));
}

/**
 * Pure helper computing the next focused row index for J/K or ArrowUp/ArrowDown navigation.
 */
export function nextKeyboardRowIndex(
  currentIndex: number,
  direction: "next" | "prev",
  totalItems: number
): number {
  if (totalItems <= 0) return -1;
  if (currentIndex < 0 || currentIndex >= totalItems) {
    return direction === "next" ? 0 : totalItems - 1;
  }
  if (direction === "next") {
    return currentIndex + 1 < totalItems ? currentIndex + 1 : 0;
  }
  return currentIndex - 1 >= 0 ? currentIndex - 1 : totalItems - 1;
}

export interface UseTableKeyboardNavigationOptions {
  rowIds: readonly string[];
  enabled?: boolean;
  searchInputRef?: RefObject<HTMLInputElement | null>;
  onOpenRow?: (rowId: string) => void;
  onToggleSelectRow?: (rowId: string) => void;
  onToggleShortcutsHelp?: () => void;
}

/**
 * Shared Power-User keyboard navigation hook for data tables:
 * - `/` focuses the table search input
 * - `j` / `ArrowDown` moves row focus down
 * - `k` / `ArrowUp` moves row focus up
 * - `Enter` or `o` opens the focused row (Peek / Edit)
 * - `x` toggles selection on the focused row
 * - `Escape` clears keyboard row focus
 * - `?` toggles the shortcut guide popover
 */
export function useTableKeyboardNavigation({
  rowIds,
  enabled = true,
  searchInputRef,
  onOpenRow,
  onToggleSelectRow,
  onToggleShortcutsHelp,
}: UseTableKeyboardNavigationOptions) {
  const [focusedRowId, setFocusedRowId] = useState<string | null>(null);

  useEffect(() => {
    if (focusedRowId && !rowIds.includes(focusedRowId)) {
      setFocusedRowId(null);
    }
  }, [rowIds, focusedRowId]);

  const clearFocusedRow = useCallback(() => {
    setFocusedRowId(null);
  }, []);

  useEffect(() => {
    if (!enabled || typeof window === "undefined") return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (hasActiveModalDialog()) return;

      const editable = isEditableEventTarget(e.target);

      // Inside search input: Escape blurs search cleanly so J/K navigation can resume
      if (editable) {
        if (
          e.key === "Escape" &&
          searchInputRef?.current &&
          e.target === searchInputRef.current
        ) {
          searchInputRef.current.blur();
        }
        return;
      }

      if (e.key === "/") {
        if (searchInputRef?.current) {
          e.preventDefault();
          searchInputRef.current.focus();
          searchInputRef.current.select();
        }
        return;
      }

      if (e.key === "?") {
        if (onToggleShortcutsHelp) {
          e.preventDefault();
          onToggleShortcutsHelp();
        }
        return;
      }

      if (e.key === "Escape") {
        if (focusedRowId) {
          setFocusedRowId(null);
        }
        return;
      }

      if (rowIds.length === 0) return;

      if (e.key === "j" || e.key === "ArrowDown") {
        e.preventDefault();
        const currIdx = focusedRowId ? rowIds.indexOf(focusedRowId) : -1;
        const nextIdx = nextKeyboardRowIndex(currIdx, "next", rowIds.length);
        if (nextIdx >= 0) {
          setFocusedRowId(rowIds[nextIdx]);
        }
        return;
      }

      if (e.key === "k" || e.key === "ArrowUp") {
        e.preventDefault();
        const currIdx = focusedRowId ? rowIds.indexOf(focusedRowId) : -1;
        const prevIdx = nextKeyboardRowIndex(currIdx, "prev", rowIds.length);
        if (prevIdx >= 0) {
          setFocusedRowId(rowIds[prevIdx]);
        }
        return;
      }

      if ((e.key === "Enter" || e.key === "o") && focusedRowId && onOpenRow) {
        e.preventDefault();
        onOpenRow(focusedRowId);
        return;
      }

      if (e.key === "x" && focusedRowId && onToggleSelectRow) {
        e.preventDefault();
        onToggleSelectRow(focusedRowId);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    enabled,
    rowIds,
    focusedRowId,
    searchInputRef,
    onOpenRow,
    onToggleSelectRow,
    onToggleShortcutsHelp,
  ]);

  return {
    focusedRowId,
    setFocusedRowId,
    clearFocusedRow,
  };
}

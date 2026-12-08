"use client";

import { useCallback, useMemo, useRef, useState } from "react";

/**
 * Pure helper to compute next selection array when toggling one row,
 * supporting Shift+Click contiguous range selection across `orderedVisibleIds`.
 */
export function computeRangeSelection(options: {
  currentSelectedIds: readonly string[];
  orderedVisibleIds: readonly string[];
  targetId: string;
  anchorId: string | null;
  shiftKey: boolean;
}): { nextSelectedIds: string[]; nextAnchorId: string } {
  const { currentSelectedIds, orderedVisibleIds, targetId, anchorId, shiftKey } =
    options;
  const currentSet = new Set(currentSelectedIds);

  if (shiftKey && anchorId) {
    const startIdx = orderedVisibleIds.indexOf(anchorId);
    const endIdx = orderedVisibleIds.indexOf(targetId);
    if (startIdx !== -1 && endIdx !== -1) {
      const from = Math.min(startIdx, endIdx);
      const to = Math.max(startIdx, endIdx);
      const shouldSelectRange = !currentSet.has(targetId);
      for (let i = from; i <= to; i += 1) {
        if (shouldSelectRange) {
          currentSet.add(orderedVisibleIds[i]);
        } else {
          currentSet.delete(orderedVisibleIds[i]);
        }
      }
      return {
        nextSelectedIds: Array.from(currentSet),
        nextAnchorId: targetId,
      };
    }
  }

  if (currentSet.has(targetId)) {
    currentSet.delete(targetId);
  } else {
    currentSet.add(targetId);
  }

  return {
    nextSelectedIds: Array.from(currentSet),
    nextAnchorId: targetId,
  };
}

/**
 * Pure helper to toggle all `visibleIds` on or off without disturbing selections
 * from other pages/views unless they are visible in the current slice.
 */
export function computeToggleAllSelection(
  currentSelectedIds: readonly string[],
  visibleIds: readonly string[]
): string[] {
  if (visibleIds.length === 0) return [...currentSelectedIds];
  const currentSet = new Set(currentSelectedIds);
  const allVisibleSelected = visibleIds.every((id) => currentSet.has(id));
  if (allVisibleSelected) {
    visibleIds.forEach((id) => currentSet.delete(id));
  } else {
    visibleIds.forEach((id) => currentSet.add(id));
  }
  return Array.from(currentSet);
}

/**
 * Shared Multi-Select hook supporting Shift+Click range selection, tri-state
 * header checkbox computation, and cross-page select-all helpers.
 */
export function useRowSelection(visibleIds: readonly string[]) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const lastAnchorRef = useRef<string | null>(null);

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  const selectedVisibleCount = useMemo(
    () => visibleIds.filter((id) => selectedSet.has(id)).length,
    [visibleIds, selectedSet]
  );

  const allVisibleSelected =
    visibleIds.length > 0 && selectedVisibleCount === visibleIds.length;
  const someVisibleSelected =
    selectedVisibleCount > 0 && selectedVisibleCount < visibleIds.length;

  const toggleRow = useCallback(
    (targetId: string, shiftKey = false) => {
      setSelectedIds((prev) => {
        const result = computeRangeSelection({
          currentSelectedIds: prev,
          orderedVisibleIds: visibleIds,
          targetId,
          anchorId: lastAnchorRef.current,
          shiftKey,
        });
        lastAnchorRef.current = result.nextAnchorId;
        return result.nextSelectedIds;
      });
    },
    [visibleIds]
  );

  const toggleAllVisible = useCallback(() => {
    setSelectedIds((prev) => computeToggleAllSelection(prev, visibleIds));
  }, [visibleIds]);

  const selectAllIds = useCallback((ids: readonly string[]) => {
    setSelectedIds(Array.from(new Set(ids)));
  }, []);

  const clearSelection = useCallback(() => {
    lastAnchorRef.current = null;
    setSelectedIds([]);
  }, []);

  const pruneToValidIds = useCallback((validIds: ReadonlySet<string>) => {
    setSelectedIds((prev) => {
      const next = prev.filter((id) => validIds.has(id));
      return next.length === prev.length ? prev : next;
    });
  }, []);

  return {
    selectedIds,
    selectedSet,
    selectedCount: selectedIds.length,
    selectedVisibleCount,
    allVisibleSelected,
    someVisibleSelected,
    isSelected: useCallback((id: string) => selectedSet.has(id), [selectedSet]),
    toggleRow,
    toggleAllVisible,
    selectAllIds,
    clearSelection,
    pruneToValidIds,
    setSelectedIds,
  };
}

"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { getScopedStorageKey } from "@/lib/storage";

export type TablePageSize = 10 | 25 | 50 | 100;

export const TABLE_PAGE_SIZE_OPTIONS: readonly TablePageSize[] = [10, 25, 50, 100];
export const DEFAULT_TABLE_PAGE_SIZE: TablePageSize = 25;

const PAGE_SIZE_STORAGE_PREFIX = "HOME_MONI_TABLE_PAGE_SIZE_V1";

export function isValidTablePageSize(value: unknown): value is TablePageSize {
  return value === 10 || value === 25 || value === 50 || value === 100;
}

function resolvePageSizeStorageKey(tableKey: string): string {
  const baseKey = `${PAGE_SIZE_STORAGE_PREFIX}::${tableKey}`;
  return getScopedStorageKey(baseKey) || baseKey;
}

export function readStoredTablePageSize(
  tableKey: string,
  fallback: TablePageSize = DEFAULT_TABLE_PAGE_SIZE
): TablePageSize {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(resolvePageSizeStorageKey(tableKey));
    if (!raw) return fallback;
    const parsed = Number(raw);
    if (isValidTablePageSize(parsed)) return parsed;
  } catch {
    // Ignore storage read failures
  }
  return fallback;
}

export function writeStoredTablePageSize(tableKey: string, pageSize: TablePageSize): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(resolvePageSizeStorageKey(tableKey), String(pageSize));
  } catch {
    // Ignore storage write failures
  }
}

export function buildPaginationPages(
  currentPage: number,
  totalPages: number
): (number | "ellipsis")[] {
  if (totalPages <= 1) return [1];
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, idx) => idx + 1);
  }
  const safeCurrent = Math.min(Math.max(1, currentPage), totalPages);
  const pages: (number | "ellipsis")[] = [1];
  const start = Math.max(2, safeCurrent - 1);
  const end = Math.min(totalPages - 1, safeCurrent + 1);

  if (start > 2) {
    pages.push("ellipsis");
  }
  for (let p = start; p <= end; p++) {
    pages.push(p);
  }
  if (end < totalPages - 1) {
    pages.push("ellipsis");
  }
  pages.push(totalPages);
  return pages;
}

export function computePaginationSlice(
  totalItems: number,
  currentPage: number,
  pageSize: TablePageSize
): {
  safePage: number;
  totalPages: number;
  startIndex: number;
  endIndex: number;
  displayStart: number;
  displayEnd: number;
} {
  const safeTotal = Math.max(0, totalItems);
  const totalPages = Math.max(1, Math.ceil(safeTotal / pageSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const startIndex = (safePage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, safeTotal);
  const displayStart = safeTotal === 0 ? 0 : startIndex + 1;
  const displayEnd = safeTotal === 0 ? 0 : endIndex;

  return {
    safePage,
    totalPages,
    startIndex,
    endIndex,
    displayStart,
    displayEnd,
  };
}

export function useTablePagination(
  tableKey: string,
  totalItems: number,
  defaultPageSize: TablePageSize = DEFAULT_TABLE_PAGE_SIZE
) {
  const [pageSize, setPageSizeState] = useState<TablePageSize>(() =>
    readStoredTablePageSize(tableKey, defaultPageSize)
  );
  const [currentPage, setCurrentPage] = useState<number>(1);

  useEffect(() => {
    setPageSizeState(readStoredTablePageSize(tableKey, defaultPageSize));
    setCurrentPage(1);
  }, [tableKey, defaultPageSize]);

  const slice = useMemo(
    () => computePaginationSlice(totalItems, currentPage, pageSize),
    [totalItems, currentPage, pageSize]
  );

  useEffect(() => {
    if (currentPage !== slice.safePage) {
      setCurrentPage(slice.safePage);
    }
  }, [currentPage, slice.safePage]);

  const setPageSize = useCallback(
    (next: TablePageSize) => {
      setPageSizeState(next);
      setCurrentPage(1);
      writeStoredTablePageSize(tableKey, next);
    },
    [tableKey]
  );

  return {
    currentPage: slice.safePage,
    setCurrentPage,
    pageSize,
    setPageSize,
    totalPages: slice.totalPages,
    startIndex: slice.startIndex,
    endIndex: slice.endIndex,
    displayStart: slice.displayStart,
    displayEnd: slice.displayEnd,
  };
}

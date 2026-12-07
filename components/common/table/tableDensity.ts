"use client";

import { useCallback, useEffect, useState } from "react";
import { getScopedStorageKey } from "@/lib/storage";

export type TableDensity = "CONDENSED" | "REGULAR" | "RELAXED";

export interface TableDensityConfig {
  id: TableDensity;
  label: string;
  heightLabel: string;
  rowHeightPx: 40 | 48 | 56;
  rowClassName: string;
  cellPaddingClass: string;
  headerPaddingClass: string;
  textSizeClass: string;
}

export const DEFAULT_TABLE_DENSITY: TableDensity = "REGULAR";

export const TABLE_DENSITY_ORDER: readonly TableDensity[] = [
  "CONDENSED",
  "REGULAR",
  "RELAXED",
];

export const TABLE_DENSITY_META: Record<TableDensity, TableDensityConfig> = {
  CONDENSED: {
    id: "CONDENSED",
    label: "Gọn",
    heightLabel: "40px",
    rowHeightPx: 40,
    rowClassName: "h-10",
    cellPaddingClass: "py-2 px-3",
    headerPaddingClass: "py-2 px-3",
    textSizeClass: "text-xs",
  },
  REGULAR: {
    id: "REGULAR",
    label: "Tiêu chuẩn",
    heightLabel: "48px",
    rowHeightPx: 48,
    rowClassName: "h-12",
    cellPaddingClass: "py-3 px-3.5",
    headerPaddingClass: "py-3 px-3.5",
    textSizeClass: "text-xs",
  },
  RELAXED: {
    id: "RELAXED",
    label: "Thoáng",
    heightLabel: "56px",
    rowHeightPx: 56,
    rowClassName: "h-14",
    cellPaddingClass: "py-4 px-4",
    headerPaddingClass: "py-3.5 px-4",
    textSizeClass: "text-[13px]",
  },
};

const DENSITY_STORAGE_PREFIX = "HOME_MONI_TABLE_DENSITY_V1";

function resolveDensityStorageKey(tableKey: string): string {
  const baseKey = `${DENSITY_STORAGE_PREFIX}::${tableKey}`;
  return getScopedStorageKey(baseKey) || baseKey;
}

export function isValidTableDensity(value: unknown): value is TableDensity {
  return value === "CONDENSED" || value === "REGULAR" || value === "RELAXED";
}

export function readStoredTableDensity(
  tableKey: string,
  fallback: TableDensity = DEFAULT_TABLE_DENSITY
): TableDensity {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(resolveDensityStorageKey(tableKey));
    if (isValidTableDensity(raw)) return raw;
  } catch {
    // Ignore storage read failures (private mode / quota)
  }
  return fallback;
}

export function writeStoredTableDensity(tableKey: string, density: TableDensity): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(resolveDensityStorageKey(tableKey), density);
  } catch {
    // Ignore storage write failures
  }
}

export function useTableDensity(
  tableKey: string,
  defaultDensity: TableDensity = DEFAULT_TABLE_DENSITY
): {
  density: TableDensity;
  setDensity: (next: TableDensity) => void;
  config: TableDensityConfig;
} {
  const [density, setDensityState] = useState<TableDensity>(() =>
    readStoredTableDensity(tableKey, defaultDensity)
  );

  useEffect(() => {
    setDensityState(readStoredTableDensity(tableKey, defaultDensity));
  }, [tableKey, defaultDensity]);

  const setDensity = useCallback(
    (next: TableDensity) => {
      setDensityState(next);
      writeStoredTableDensity(tableKey, next);
    },
    [tableKey]
  );

  return {
    density,
    setDensity,
    config: TABLE_DENSITY_META[density],
  };
}

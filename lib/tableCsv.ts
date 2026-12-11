"use client";

const CSV_FORMULA_PREFIX_RE = /^[=+\-@\t\r]/;

/**
 * Escapes a single CSV cell according to RFC-4180 while defending against
 * spreadsheet formula injection (CWE-1236).
 */
export function escapeCsvCellSafe(raw: unknown): string {
  const val = raw === null || raw === undefined ? "" : String(raw);
  const formulaSafe = CSV_FORMULA_PREFIX_RE.test(val) ? `'${val}` : val;
  if (/[",\r\n]/.test(formulaSafe)) {
    return `"${formulaSafe.replace(/"/g, '""')}"`;
  }
  return formulaSafe;
}

/**
 * Pure helper that builds a UTF-8 BOM CSV string from headers and row matrices.
 */
export function buildUtf8CsvContent(
  headers: readonly unknown[],
  rows: ReadonlyArray<readonly unknown[]>
): string {
  const headerLine = headers.map(escapeCsvCellSafe).join(",");
  const rowLines = rows.map((row) => row.map(escapeCsvCellSafe).join(","));
  return "\uFEFF" + [headerLine, ...rowLines].join("\r\n");
}

/**
 * Triggers a browser file download of a UTF-8 BOM CSV document.
 */
export function downloadUtf8Csv(
  filename: string,
  headers: readonly unknown[],
  rows: ReadonlyArray<readonly unknown[]>
): void {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  const csvContent = buildUtf8CsvContent(headers, rows);
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename.endsWith(".csv") ? filename : `${filename}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

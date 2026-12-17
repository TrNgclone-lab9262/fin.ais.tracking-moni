import { getScopedStorageKey } from "@/lib/storage";
import type { TableColumnToggleItem } from "@/components/common/table";

export type DebtColumnId =
  | "type"
  | "name"
  | "totalAmount"
  | "remaining"
  | "dueDate"
  | "interestRate"
  | "status";

export type InvestColumnId =
  | "name"
  | "type"
  | "amount"
  | "currentValue"
  | "roi"
  | "startDate"
  | "status";

export type DebtSortField = "name" | "totalAmount" | "remaining" | "dueDate" | "interestRate";
export type InvestSortField = "name" | "amount" | "currentValue" | "roi" | "startDate";

export const DEBTS_COLS_STORAGE_KEY = "HOME_MONI_TABLE_COLS_V2::debts";
export const INVEST_COLS_STORAGE_KEY = "HOME_MONI_TABLE_COLS_V2::investments";

export const DEFAULT_DEBT_COLUMNS: TableColumnToggleItem[] = [
  { id: "type", label: "Phân loại", visible: true, hideable: true },
  { id: "name", label: "Tên khoản nợ", visible: true, hideable: false },
  { id: "totalAmount", label: "Tổng giá trị", visible: true, hideable: true },
  { id: "remaining", label: "Còn lại & Tiến độ", visible: true, hideable: true },
  { id: "dueDate", label: "Đáo hạn", visible: true, hideable: true },
  { id: "interestRate", label: "Lãi suất", visible: true, hideable: true },
  { id: "status", label: "Trạng thái", visible: true, hideable: true },
];

export const DEFAULT_INVEST_COLUMNS: TableColumnToggleItem[] = [
  { id: "name", label: "Tên khoản đầu tư", visible: true, hideable: false },
  { id: "type", label: "Loại", visible: true, hideable: true },
  { id: "amount", label: "Số vốn gốc", visible: true, hideable: true },
  { id: "currentValue", label: "Giá trị hiện tại", visible: true, hideable: true },
  { id: "roi", label: "ROI thực tế", visible: true, hideable: true },
  { id: "startDate", label: "Ngày bắt đầu", visible: true, hideable: true },
  { id: "status", label: "Trạng thái", visible: true, hideable: true },
];

export const DEFAULT_DEBT_COL_VISIBILITY: Record<DebtColumnId, boolean> = {
  type: true,
  name: true,
  totalAmount: true,
  remaining: true,
  dueDate: true,
  interestRate: true,
  status: true,
};

export const DEFAULT_INVEST_COL_VISIBILITY: Record<InvestColumnId, boolean> = {
  name: true,
  type: true,
  amount: true,
  currentValue: true,
  roi: true,
  startDate: true,
  status: true,
};

export function readStoredCols<T extends string>(
  storageKey: string,
  defaults: Record<T, boolean>,
  requiredKey: T
): Record<T, boolean> {
  if (typeof window === "undefined") return defaults;
  try {
    const key = getScopedStorageKey(storageKey) || storageKey;
    const raw = window.localStorage.getItem(key);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<Record<T, boolean>>;
    const next = { ...defaults };
    for (const k of Object.keys(defaults) as T[]) {
      if (k === requiredKey) {
        next[k] = true;
      } else if (typeof parsed[k] === "boolean") {
        next[k] = parsed[k] as boolean;
      }
    }
    return next;
  } catch {
    return defaults;
  }
}

export function getInvestmentTypeLabel(type: string): string {
  switch (type) {
    case "GOLD":
      return "Vàng";
    case "SAVINGS":
      return "Tiết kiệm";
    case "STOCK":
      return "Chứng khoán";
    default:
      return "Khác";
  }
}

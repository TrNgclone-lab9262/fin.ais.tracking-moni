import { MortgageScheduleRow } from "@/lib/mortgageEngine";
import { formatDateVN, formatVNDMasked } from "@/lib/formatters";
import {
  DEFAULT_TABLE_DENSITY,
  isValidTableDensity,
  TableDensity,
} from "@/components/common/table/tableDensity";

export type ScheduleColumnId =
  | "period"
  | "dueDate"
  | "stage"
  | "appliedRate"
  | "openingBalance"
  | "principal"
  | "interest"
  | "totalPayment"
  | "closingBalance"
  | "status"
  | "actions";

export type ColumnPinSide = "none" | "left" | "right";

export type CalculateMode = "NONE" | "SUM" | "AVG" | "MIN" | "MAX" | "COUNT";

export type ScheduleGroupBy = "NONE" | "YEAR" | "STAGE" | "STATUS";

export type ScheduleSortField =
  | "period"
  | "dueDate"
  | "appliedRate"
  | "openingBalance"
  | "principal"
  | "interest"
  | "totalPayment"
  | "closingBalance";

export interface ScheduleSortRule {
  field: ScheduleSortField;
  direction: "asc" | "desc";
}

export type ScheduleFilterField =
  | "status"
  | "stage"
  | "year"
  | "rateMin"
  | "rateMax"
  | "interestGtPrincipal";

export interface ScheduleFilterRule {
  id: string;
  field: ScheduleFilterField;
  value: string;
}

export interface ScheduleColumnMeta {
  id: ScheduleColumnId;
  label: string;
  align: "left" | "right";
  defaultWidth: number;
  minWidth: number;
  maxWidth: number;
  hideable: boolean;
  allowedPins: ColumnPinSide[];
  allowedCalcs: CalculateMode[];
  defaultCalc: CalculateMode;
  sortField?: ScheduleSortField;
}

export interface ColumnPreference {
  id: ScheduleColumnId;
  visible: boolean;
  width: number;
  pin: ColumnPinSide;
}

export interface ScheduleTablePreferences {
  version: number;
  isExpanded: boolean;
  density: TableDensity;
  groupBy: ScheduleGroupBy;
  columns: ColumnPreference[];
  calculateModes: Record<ScheduleColumnId, CalculateMode>;
  collapsedGroups: string[];
}

export interface ScheduleSavedView {
  id: string;
  name: string;
  isRoot?: boolean;
  viewMode: "MONTHLY" | "YEARLY";
  filters: ScheduleFilterRule[];
  searchQuery: string;
  sortRules: ScheduleSortRule[];
  groupBy: ScheduleGroupBy;
  columns: ColumnPreference[];
  calculateModes: Record<ScheduleColumnId, CalculateMode>;
}

export interface ScheduleRowGroup {
  key: string;
  label: string;
  sublabel?: string;
  rows: MortgageScheduleRow[];
  principalSum: number;
  interestSum: number;
  totalPaymentSum: number;
  avgRate: number;
}

export type ScheduleQuickTabId = "ALL" | "PAID" | "UPCOMING";

export const SCHEDULE_PREFS_VERSION = 3;
export const SCHEDULE_VIEWS_VERSION = 2;

export const SCHEDULE_COLUMN_METAS: Record<ScheduleColumnId, ScheduleColumnMeta> = {
  period: {
    id: "period",
    label: "Kỳ",
    align: "left",
    defaultWidth: 92,
    minWidth: 76,
    maxWidth: 160,
    hideable: false,
    allowedPins: ["none", "left"],
    allowedCalcs: ["COUNT", "NONE"],
    defaultCalc: "COUNT",
    sortField: "period",
  },
  dueDate: {
    id: "dueDate",
    label: "Ngày trả",
    align: "left",
    defaultWidth: 112,
    minWidth: 96,
    maxWidth: 180,
    hideable: true,
    allowedPins: ["none", "left"],
    allowedCalcs: ["NONE", "COUNT"],
    defaultCalc: "NONE",
    sortField: "dueDate",
  },
  stage: {
    id: "stage",
    label: "Giai đoạn",
    align: "left",
    defaultWidth: 90,
    minWidth: 76,
    maxWidth: 150,
    hideable: true,
    allowedPins: ["none"],
    allowedCalcs: ["NONE"],
    defaultCalc: "NONE",
  },
  appliedRate: {
    id: "appliedRate",
    label: "Lãi suất",
    align: "right",
    defaultWidth: 88,
    minWidth: 74,
    maxWidth: 130,
    hideable: true,
    allowedPins: ["none"],
    allowedCalcs: ["AVG", "MIN", "MAX", "NONE"],
    defaultCalc: "AVG",
    sortField: "appliedRate",
  },
  openingBalance: {
    id: "openingBalance",
    label: "Dư đầu kỳ",
    align: "right",
    defaultWidth: 118,
    minWidth: 100,
    maxWidth: 180,
    hideable: true,
    allowedPins: ["none"],
    allowedCalcs: ["NONE", "MAX", "MIN"],
    defaultCalc: "NONE",
    sortField: "openingBalance",
  },
  principal: {
    id: "principal",
    label: "Trả Gốc",
    align: "right",
    defaultWidth: 122,
    minWidth: 104,
    maxWidth: 190,
    hideable: true,
    allowedPins: ["none"],
    allowedCalcs: ["SUM", "AVG", "MIN", "MAX", "NONE"],
    defaultCalc: "SUM",
    sortField: "principal",
  },
  interest: {
    id: "interest",
    label: "Trả Lãi",
    align: "right",
    defaultWidth: 122,
    minWidth: 104,
    maxWidth: 190,
    hideable: true,
    allowedPins: ["none"],
    allowedCalcs: ["SUM", "AVG", "MIN", "MAX", "NONE"],
    defaultCalc: "SUM",
    sortField: "interest",
  },
  totalPayment: {
    id: "totalPayment",
    label: "Tổng đóng",
    align: "right",
    defaultWidth: 126,
    minWidth: 108,
    maxWidth: 200,
    hideable: true,
    allowedPins: ["none"],
    allowedCalcs: ["SUM", "AVG", "MIN", "MAX", "NONE"],
    defaultCalc: "SUM",
    sortField: "totalPayment",
  },
  closingBalance: {
    id: "closingBalance",
    label: "Dư cuối kỳ",
    align: "right",
    defaultWidth: 120,
    minWidth: 100,
    maxWidth: 190,
    hideable: true,
    allowedPins: ["none"],
    allowedCalcs: ["NONE", "MIN", "MAX"],
    defaultCalc: "NONE",
    sortField: "closingBalance",
  },
  status: {
    id: "status",
    label: "Trạng thái",
    align: "left",
    defaultWidth: 118,
    minWidth: 100,
    maxWidth: 170,
    hideable: true,
    allowedPins: ["none"],
    allowedCalcs: ["NONE"],
    defaultCalc: "NONE",
  },
  actions: {
    id: "actions",
    label: "Thao tác",
    align: "right",
    defaultWidth: 56,
    minWidth: 48,
    maxWidth: 80,
    hideable: false,
    allowedPins: ["none", "right"],
    allowedCalcs: ["NONE"],
    defaultCalc: "NONE",
  },
};

export const DEFAULT_COLUMN_ORDER: ScheduleColumnId[] = [
  "period",
  "dueDate",
  "stage",
  "appliedRate",
  "openingBalance",
  "principal",
  "interest",
  "totalPayment",
  "closingBalance",
  "status",
  "actions",
];

export const SORT_FIELD_LABELS: Record<ScheduleSortField, string> = {
  period: "Kỳ",
  dueDate: "Ngày trả",
  appliedRate: "Lãi suất",
  openingBalance: "Dư đầu kỳ",
  principal: "Trả Gốc",
  interest: "Trả Lãi",
  totalPayment: "Tổng đóng",
  closingBalance: "Dư cuối kỳ",
};

export const FILTER_FIELD_LABELS: Record<ScheduleFilterField, string> = {
  status: "Trạng thái",
  stage: "Giai đoạn",
  year: "Năm vay",
  rateMin: "Lãi suất từ",
  rateMax: "Lãi suất tối đa",
  interestGtPrincipal: "Tiền lãi > Tiền gốc",
};

export function createDefaultColumns(): ColumnPreference[] {
  return DEFAULT_COLUMN_ORDER.map((id) => ({
    id,
    visible: true,
    width: SCHEDULE_COLUMN_METAS[id].defaultWidth,
    pin: id === "period" ? "left" : "none",
  }));
}

export function createDefaultCalculateModes(): Record<ScheduleColumnId, CalculateMode> {
  return DEFAULT_COLUMN_ORDER.reduce((acc, id) => {
    acc[id] = SCHEDULE_COLUMN_METAS[id].defaultCalc;
    return acc;
  }, {} as Record<ScheduleColumnId, CalculateMode>);
}

export function createDefaultSchedulePreferences(): ScheduleTablePreferences {
  return {
    version: SCHEDULE_PREFS_VERSION,
    isExpanded: false,
    density: DEFAULT_TABLE_DENSITY,
    groupBy: "NONE",
    columns: createDefaultColumns(),
    calculateModes: createDefaultCalculateModes(),
    collapsedGroups: [],
  };
}

export interface ScheduleViewTemplate {
  key: string;
  name: string;
  filters: ScheduleFilterRule[];
  groupBy: ScheduleGroupBy;
  sortRules: ScheduleSortRule[];
}

export const SCHEDULE_VIEW_TEMPLATES: ScheduleViewTemplate[] = [
  {
    key: "paid",
    name: "Kỳ đã đóng",
    filters: [{ id: "f_paid", field: "status", value: "PAID" }],
    groupBy: "NONE",
    sortRules: [],
  },
  {
    key: "upcoming",
    name: "Chưa đến kỳ",
    filters: [{ id: "f_upcoming", field: "status", value: "UPCOMING" }],
    groupBy: "NONE",
    sortRules: [],
  },
  {
    key: "floating",
    name: "Giai đoạn Thả nổi",
    filters: [{ id: "f_floating", field: "stage", value: "FLOATING" }],
    groupBy: "YEAR",
    sortRules: [],
  },
  {
    key: "grouped_year",
    name: "Nhóm theo Năm",
    filters: [],
    groupBy: "YEAR",
    sortRules: [],
  },
];

function getPrefsStorageKey(
  contractId: string,
  version = SCHEDULE_PREFS_VERSION
): string {
  return `skyone_schedule_table_prefs_v${version}_${contractId || "default"}`;
}

function getNotesStorageKey(contractId: string): string {
  return `skyone_schedule_period_notes_v1_${contractId || "default"}`;
}

function getViewsStorageKeyV3(contractId: string): string {
  return `skyone_schedule_views_v3_${contractId || "default"}`;
}

function getLegacyViewsStorageKeyV2(contractId: string): string {
  return `skyone_schedule_views_v2_${contractId || "default"}`;
}

function getActiveViewStorageKey(contractId: string): string {
  return `skyone_schedule_active_view_v3_${contractId || "default"}`;
}

export function sanitizeColumns(rawCols: unknown): ColumnPreference[] {
  const defaults = createDefaultColumns();
  if (!Array.isArray(rawCols)) return defaults;

  const parsedColsMap = new Map<ScheduleColumnId, ColumnPreference>();
  rawCols.forEach((col) => {
    if (col && typeof col === "object" && "id" in col) {
      const c = col as Partial<ColumnPreference>;
      if (c.id && SCHEDULE_COLUMN_METAS[c.id]) {
        const meta = SCHEDULE_COLUMN_METAS[c.id];
        const clampedWidth = Math.min(
          meta.maxWidth,
          Math.max(meta.minWidth, Number(c.width) || meta.defaultWidth)
        );
        const validPin = c.pin && meta.allowedPins.includes(c.pin) ? c.pin : "none";
        parsedColsMap.set(c.id, {
          id: c.id,
          visible: meta.hideable ? Boolean(c.visible) : true,
          width: clampedWidth,
          pin: validPin,
        });
      }
    }
  });

  const orderedColumns: ColumnPreference[] = [];
  rawCols.forEach((col) => {
    if (col && typeof col === "object" && "id" in col) {
      const id = (col as { id?: ScheduleColumnId }).id;
      if (id && parsedColsMap.has(id)) {
        orderedColumns.push(parsedColsMap.get(id)!);
        parsedColsMap.delete(id);
      }
    }
  });
  DEFAULT_COLUMN_ORDER.forEach((id) => {
    if (!orderedColumns.some((c) => c.id === id)) {
      const meta = SCHEDULE_COLUMN_METAS[id];
      orderedColumns.push({
        id,
        visible: true,
        width: meta.defaultWidth,
        pin: "none",
      });
    }
  });

  return orderedColumns;
}

export function sanitizeCalculateModes(
  rawCalcs: unknown
): Record<ScheduleColumnId, CalculateMode> {
  const defaults = createDefaultCalculateModes();
  if (!rawCalcs || typeof rawCalcs !== "object") return defaults;
  const obj = rawCalcs as Partial<Record<ScheduleColumnId, CalculateMode>>;
  DEFAULT_COLUMN_ORDER.forEach((id) => {
    const candidate = obj[id];
    if (candidate && SCHEDULE_COLUMN_METAS[id].allowedCalcs.includes(candidate)) {
      defaults[id] = candidate;
    }
  });
  return defaults;
}

export function loadSchedulePreferences(
  contractId: string
): ScheduleTablePreferences {
  const defaults = createDefaultSchedulePreferences();
  if (typeof window === "undefined") return defaults;

  try {
    const rawV3 = window.localStorage.getItem(
      getPrefsStorageKey(contractId, SCHEDULE_PREFS_VERSION)
    );
    if (!rawV3) return defaults;
    const parsed = JSON.parse(rawV3) as Partial<ScheduleTablePreferences>;
    if (!parsed || parsed.version !== SCHEDULE_PREFS_VERSION) {
      return defaults;
    }

    const validGroups: ScheduleGroupBy[] = ["NONE", "YEAR", "STAGE", "STATUS"];
    const groupBy = validGroups.includes(parsed.groupBy as ScheduleGroupBy)
      ? (parsed.groupBy as ScheduleGroupBy)
      : "NONE";

    return {
      version: SCHEDULE_PREFS_VERSION,
      isExpanded: Boolean(parsed.isExpanded),
      density: isValidTableDensity(parsed.density)
        ? parsed.density
        : DEFAULT_TABLE_DENSITY,
      groupBy,
      columns: sanitizeColumns(parsed.columns),
      calculateModes: sanitizeCalculateModes(parsed.calculateModes),
      collapsedGroups: Array.isArray(parsed.collapsedGroups)
        ? parsed.collapsedGroups.filter((k): k is string => typeof k === "string")
        : [],
    };
  } catch {
    return defaults;
  }
}

export function saveSchedulePreferences(
  contractId: string,
  prefs: ScheduleTablePreferences
): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      getPrefsStorageKey(contractId),
      JSON.stringify(prefs)
    );
  } catch {
    // Ignore storage quota errors
  }
}

const VALID_FILTER_FIELDS = new Set<ScheduleFilterField>([
  "status",
  "stage",
  "year",
  "rateMin",
  "rateMax",
  "interestGtPrincipal",
]);

function sanitizeFilters(rawFilters: unknown): ScheduleFilterRule[] {
  if (!Array.isArray(rawFilters)) return [];
  return rawFilters
    .filter((item): item is ScheduleFilterRule => {
      if (!item || typeof item !== "object") return false;
      const r = item as Partial<ScheduleFilterRule>;
      return (
        typeof r.id === "string" &&
        typeof r.value === "string" &&
        Boolean(r.field && VALID_FILTER_FIELDS.has(r.field))
      );
    })
    .map((r) => {
      if (r.field === "status") {
        const nextVal = r.value === "PAID" || r.value === "VERIFIED" ? "PAID" : "UPCOMING";
        return { ...r, value: nextVal };
      }
      return r;
    });
}

function sanitizeViewItem(item: unknown): ScheduleSavedView | null {
  if (!item || typeof item !== "object") return null;
  const v = item as Partial<ScheduleSavedView>;
  if (typeof v.id !== "string" || typeof v.name !== "string") return null;
  if (v.isRoot || v.id === "view_root") return null;
  const validGroups: ScheduleGroupBy[] = ["NONE", "YEAR", "STAGE", "STATUS"];
  return {
    id: v.id,
    name: v.name.trim() || "Góc nhìn",
    isRoot: false,
    viewMode: v.viewMode === "YEARLY" ? "YEARLY" : "MONTHLY",
    filters: sanitizeFilters(v.filters),
    searchQuery: typeof v.searchQuery === "string" ? v.searchQuery : "",
    sortRules: Array.isArray(v.sortRules) ? v.sortRules : [],
    groupBy: validGroups.includes(v.groupBy as ScheduleGroupBy)
      ? (v.groupBy as ScheduleGroupBy)
      : "NONE",
    columns: sanitizeColumns(v.columns),
    calculateModes: sanitizeCalculateModes(v.calculateModes),
  };
}

/**
 * Default auto state has 0 views (no pre-built "Bảng gốc" view).
 * Only user-created views are returned.
 */
export function loadScheduleViews(contractId: string): ScheduleSavedView[] {
  if (typeof window === "undefined") return [];

  try {
    const rawV3 = window.localStorage.getItem(getViewsStorageKeyV3(contractId));
    if (rawV3) {
      const parsed = JSON.parse(rawV3);
      if (Array.isArray(parsed)) {
        return parsed
          .map(sanitizeViewItem)
          .filter((x): x is ScheduleSavedView => x !== null);
      }
    }

    // Migrate only custom (non-root) user views from v2 if any
    const rawV2 = window.localStorage.getItem(getLegacyViewsStorageKeyV2(contractId));
    if (rawV2) {
      const parsedLegacy = JSON.parse(rawV2);
      if (Array.isArray(parsedLegacy)) {
        return parsedLegacy
          .map(sanitizeViewItem)
          .filter((x): x is ScheduleSavedView => x !== null);
      }
    }

    return [];
  } catch {
    return [];
  }
}

export function saveScheduleViews(
  contractId: string,
  views: ScheduleSavedView[]
): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      getViewsStorageKeyV3(contractId),
      JSON.stringify(views)
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function loadActiveViewId(contractId: string): string {
  if (typeof window === "undefined") return "";
  try {
    return window.localStorage.getItem(getActiveViewStorageKey(contractId)) || "";
  } catch {
    return "";
  }
}

export function saveActiveViewId(contractId: string, viewId: string): void {
  if (typeof window === "undefined") return;
  try {
    if (!viewId) {
      window.localStorage.removeItem(getActiveViewStorageKey(contractId));
    } else {
      window.localStorage.setItem(getActiveViewStorageKey(contractId), viewId);
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function loadPeriodNotes(contractId: string): Record<number, string> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(getNotesStorageKey(contractId));
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, string>;
    const result: Record<number, string> = {};
    Object.entries(parsed).forEach(([k, v]) => {
      const p = Number(k);
      if (Number.isFinite(p) && typeof v === "string" && v.trim()) {
        result[p] = v;
      }
    });
    return result;
  } catch {
    return {};
  }
}

export function savePeriodNotes(
  contractId: string,
  notes: Record<number, string>
): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      getNotesStorageKey(contractId),
      JSON.stringify(notes)
    );
  } catch {
    // Ignore storage quota errors
  }
}

export const CALCULATE_MODE_LABELS: Record<CalculateMode, string> = {
  NONE: "Không tính",
  SUM: "Tổng",
  AVG: "Trung bình",
  MIN: "Nhỏ nhất",
  MAX: "Lớn nhất",
  COUNT: "Đếm kỳ",
};

export const CALCULATE_MODE_SHORT: Record<CalculateMode, string> = {
  NONE: "",
  SUM: "Tổng",
  AVG: "TB",
  MIN: "Min",
  MAX: "Max",
  COUNT: "Số kỳ",
};

export function formatCalculateValue(
  rows: MortgageScheduleRow[],
  columnId: ScheduleColumnId,
  mode: CalculateMode,
  isPrivacyMode: boolean
): string {
  if (mode === "NONE" || rows.length === 0) return "";
  if (mode === "COUNT") return `${rows.length} kỳ`;

  const extractValue = (row: MortgageScheduleRow): number | null => {
    switch (columnId) {
      case "appliedRate":
        return row.appliedRate;
      case "openingBalance":
        return row.openingBalance;
      case "principal":
        return row.principal;
      case "interest":
        return row.interest;
      case "totalPayment":
        return row.totalPayment;
      case "closingBalance":
        return row.closingBalance;
      default:
        return null;
    }
  };

  const nums = rows.map(extractValue).filter((n): n is number => n !== null);
  if (nums.length === 0) return "";

  let computed = 0;
  if (mode === "SUM") {
    computed = nums.reduce((acc, n) => acc + n, 0);
  } else if (mode === "AVG") {
    computed = nums.reduce((acc, n) => acc + n, 0) / nums.length;
  } else if (mode === "MIN") {
    computed = Math.min(...nums);
  } else if (mode === "MAX") {
    computed = Math.max(...nums);
  }

  if (columnId === "appliedRate") {
    return `${computed.toFixed(2)}%`;
  }
  return formatVNDMasked(computed, isPrivacyMode, false);
}

export function formatFilterChipLabel(rule: ScheduleFilterRule): string {
  switch (rule.field) {
    case "status":
      return `Trạng thái: ${rule.value === "PAID" ? "Đã đóng" : "Chưa đến kỳ"}`;
    case "stage":
      return `Giai đoạn: ${rule.value === "FIXED" ? "Cố định" : "Thả nổi"}`;
    case "year":
      return `Năm vay: Năm thứ ${rule.value}`;
    case "rateMin":
      return `Lãi suất ≥ ${rule.value}%`;
    case "rateMax":
      return `Lãi suất ≤ ${rule.value}%`;
    case "interestGtPrincipal":
      return "Tiền lãi > Tiền gốc";
  }
}

export function applyScheduleFilters(
  rows: MortgageScheduleRow[],
  filters: ScheduleFilterRule[],
  searchQuery: string,
  periodNotes: Record<number, string>
): MortgageScheduleRow[] {
  const q = searchQuery.trim().toLowerCase();

  return rows.filter((row) => {
    for (const rule of filters) {
      if (rule.field === "status") {
        if (rule.value === "PAID" && row.status !== "PAID") return false;
        if (rule.value !== "PAID" && row.status === "PAID") return false;
      } else if (rule.field === "stage") {
        if (row.stage !== rule.value) return false;
      } else if (rule.field === "year") {
        if (String(row.yearIndex) !== rule.value) return false;
      } else if (rule.field === "rateMin") {
        const minVal = parseFloat(rule.value);
        if (!Number.isNaN(minVal) && row.appliedRate < minVal - 1e-6) return false;
      } else if (rule.field === "rateMax") {
        const maxVal = parseFloat(rule.value);
        if (!Number.isNaN(maxVal) && row.appliedRate > maxVal + 1e-6) return false;
      } else if (rule.field === "interestGtPrincipal") {
        if (row.interest <= row.principal) return false;
      }
    }

    if (q) {
      const normalizedQ = q.replace(/^#/, "");
      const periodStr = String(row.period);
      const dueVN = formatDateVN(row.dueDate).toLowerCase();
      const noteText = (
        periodNotes[row.period] ||
        row.overrideNote ||
        row.paidRecord?.note ||
        row.rateNote ||
        ""
      ).toLowerCase();
      const stageText = row.stage === "FIXED" ? "cố định" : "thả nổi";
      const matchPeriod = periodStr === normalizedQ || `#${periodStr}`.includes(q);
      const matchDate = dueVN.includes(q) || row.dueDate.toLowerCase().includes(q);
      const matchNote = noteText.includes(q);
      const matchStage = stageText.includes(q);

      if (!matchPeriod && !matchDate && !matchNote && !matchStage) {
        return false;
      }
    }

    return true;
  });
}

export function sortScheduleRows(
  rows: MortgageScheduleRow[],
  sortRules: ScheduleSortRule[]
): MortgageScheduleRow[] {
  if (sortRules.length === 0) return rows;

  const sorted = [...rows];
  sorted.sort((a, b) => {
    for (const rule of sortRules) {
      let cmp = 0;
      switch (rule.field) {
        case "period":
          cmp = a.period - b.period;
          break;
        case "dueDate":
          cmp = a.dueDate.localeCompare(b.dueDate);
          break;
        case "appliedRate":
          cmp = a.appliedRate - b.appliedRate;
          break;
        case "openingBalance":
          cmp = a.openingBalance - b.openingBalance;
          break;
        case "principal":
          cmp = a.principal - b.principal;
          break;
        case "interest":
          cmp = a.interest - b.interest;
          break;
        case "totalPayment":
          cmp = a.totalPayment - b.totalPayment;
          break;
        case "closingBalance":
          cmp = a.closingBalance - b.closingBalance;
          break;
      }
      if (cmp !== 0) {
        return rule.direction === "asc" ? cmp : -cmp;
      }
    }
    return a.period - b.period;
  });

  return sorted;
}

export function getGroupKeyForRow(
  row: MortgageScheduleRow,
  groupBy: ScheduleGroupBy
): string {
  if (groupBy === "YEAR") return `YEAR_${row.yearIndex}`;
  if (groupBy === "STAGE") return `STAGE_${row.stage}`;
  if (groupBy === "STATUS") {
    return row.status === "PAID" ? "STATUS_PAID" : "STATUS_UPCOMING";
  }
  return "ALL";
}

export function groupScheduleRows(
  rows: MortgageScheduleRow[],
  groupBy: ScheduleGroupBy,
  sortRules: ScheduleSortRule[] = []
): ScheduleRowGroup[] {
  if (groupBy === "NONE") return [];

  const buckets = new Map<
    string,
    { label: string; sublabel?: string; rows: MortgageScheduleRow[] }
  >();

  rows.forEach((row) => {
    const key = getGroupKeyForRow(row, groupBy);
    let bucket = buckets.get(key);
    if (!bucket) {
      let label = "";
      let sublabel: string | undefined;
      if (groupBy === "YEAR") {
        const yearDigits = row.dueDate?.slice(0, 4);
        label = `Năm vay thứ ${row.yearIndex}`;
        sublabel = yearDigits ? `Năm ${yearDigits}` : undefined;
      } else if (groupBy === "STAGE") {
        label = row.stage === "FIXED" ? "Lãi cố định ưu đãi" : "Lãi thả nổi";
      } else if (groupBy === "STATUS") {
        label = key === "STATUS_PAID" ? "Đã đóng" : "Chưa đến kỳ";
      }
      bucket = { label, sublabel, rows: [] };
      buckets.set(key, bucket);
    }
    bucket.rows.push(row);
  });

  const entries = Array.from(buckets.entries());

  if (groupBy === "STATUS") {
    const statusOrder = ["STATUS_PAID", "STATUS_UPCOMING"];
    entries.sort((a, b) => statusOrder.indexOf(a[0]) - statusOrder.indexOf(b[0]));
  } else if (groupBy === "STAGE") {
    const stageOrder = ["STAGE_FIXED", "STAGE_FLOATING"];
    entries.sort((a, b) => stageOrder.indexOf(a[0]) - stageOrder.indexOf(b[0]));
  } else if (groupBy === "YEAR") {
    entries.sort((a, b) => {
      const ya = Number(a[0].replace("YEAR_", "")) || 0;
      const yb = Number(b[0].replace("YEAR_", "")) || 0;
      return ya - yb;
    });
  }

  return entries.map(([key, bucket]) => {
    const sortedRows =
      sortRules.length > 0 ? sortScheduleRows(bucket.rows, sortRules) : bucket.rows;
    const principalSum = sortedRows.reduce((acc, r) => acc + r.principal, 0);
    const interestSum = sortedRows.reduce((acc, r) => acc + r.interest, 0);
    const totalPaymentSum = sortedRows.reduce((acc, r) => acc + r.totalPayment, 0);
    const avgRate =
      sortedRows.length > 0
        ? sortedRows.reduce((acc, r) => acc + r.appliedRate, 0) / sortedRows.length
        : 0;

    return {
      key,
      label: bucket.label,
      sublabel: bucket.sublabel,
      rows: sortedRows,
      principalSum,
      interestSum,
      totalPaymentSum,
      avgRate,
    };
  });
}

export function computeScheduleStatusCounts(
  rows: readonly MortgageScheduleRow[],
  _periodNotes?: Record<number, string>
): Record<ScheduleQuickTabId, number> {
  let paid = 0;
  let upcoming = 0;
  rows.forEach((row) => {
    if (row.status === "PAID") {
      paid += 1;
    } else {
      upcoming += 1;
    }
  });
  return {
    ALL: rows.length,
    PAID: paid,
    UPCOMING: upcoming,
  };
}

export function getActiveQuickStatusTab(
  filters: readonly ScheduleFilterRule[]
): ScheduleQuickTabId {
  const statusRule = filters.find((r) => r.field === "status");
  if (!statusRule) return "ALL";
  if (statusRule.value === "PAID") return "PAID";
  if (statusRule.value === "UPCOMING") return "UPCOMING";
  return "ALL";
}

export function applyQuickStatusTab(
  filters: readonly ScheduleFilterRule[],
  tabId: ScheduleQuickTabId
): ScheduleFilterRule[] {
  const base = filters.filter((r) => r.field !== "status");
  if (tabId === "ALL") return base;
  return [...base, { id: `quick_status_${tabId}`, field: "status", value: tabId }];
}

export function findPageForSchedulePeriod(
  orderedRows: readonly MortgageScheduleRow[],
  targetPeriod: number,
  pageSize: number
): { page: number; index: number } | null {
  if (pageSize <= 0) return null;
  const idx = orderedRows.findIndex((r) => r.period === targetPeriod);
  if (idx === -1) return null;
  return {
    page: Math.floor(idx / pageSize) + 1,
    index: idx,
  };
}

function formatScheduleStatusTextForCsv(row: MortgageScheduleRow): string {
  return row.status === "PAID" ? "Đã đóng" : "Chưa đến kỳ";
}

export function buildMonthlyScheduleCsvData(
  rows: readonly MortgageScheduleRow[],
  periodNotes: Record<number, string>,
  isPrivacyMode: boolean
): { headers: string[]; rows: Array<Array<string | number>> } {
  const maskOrNum = (val: number) => (isPrivacyMode ? "******" : Math.round(val));
  const headers = [
    "Kỳ",
    "Năm vay",
    "Ngày trả",
    "Giai đoạn",
    "Lãi suất (%/năm)",
    "Số ngày lãi",
    "Dư đầu kỳ (VNĐ)",
    "Trả Gốc (VNĐ)",
    "Trả Lãi (VNĐ)",
    "Tổng đóng (VNĐ)",
    "Dư cuối kỳ (VNĐ)",
    "Trạng thái",
    "Ghi chú",
  ];
  const matrix = rows.map((row) => {
    const note =
      periodNotes[row.period] ||
      row.overrideNote ||
      row.paidRecord?.note ||
      row.rateNote ||
      "";
    return [
      `#${row.period}`,
      `Năm ${row.yearIndex}`,
      formatDateVN(row.dueDate),
      row.stage === "FIXED" ? "Cố định" : "Thả nổi",
      Number(row.appliedRate.toFixed(2)),
      row.dayCountUsed,
      maskOrNum(row.openingBalance),
      maskOrNum(row.principal),
      maskOrNum(row.interest),
      maskOrNum(row.totalPayment),
      maskOrNum(row.closingBalance),
      formatScheduleStatusTextForCsv(row),
      isPrivacyMode && note ? "[Đã ẩn]" : note,
    ];
  });
  return { headers, rows: matrix };
}

export function buildYearlyScheduleCsvData(
  yearlyRows: ReadonlyArray<{
    label: string;
    openingBalance: number;
    principalPaid: number;
    interestPaid: number;
    totalPaid: number;
    endingBalance: number;
    equityPercent: number;
  }>,
  isPrivacyMode: boolean
): { headers: string[]; rows: Array<Array<string | number>> } {
  const maskOrNum = (val: number) => (isPrivacyMode ? "******" : Math.round(val));
  const headers = [
    "Năm vay",
    "Dư nợ đầu kỳ (VNĐ)",
    "Gốc trả (VNĐ)",
    "Lãi trả nợ (VNĐ)",
    "Tổng đóng (VNĐ)",
    "Dư nợ cuối kỳ (VNĐ)",
    "Equity (%)",
  ];
  const matrix = yearlyRows.map((yr) => [
    yr.label,
    maskOrNum(yr.openingBalance),
    maskOrNum(yr.principalPaid),
    maskOrNum(yr.interestPaid),
    maskOrNum(yr.totalPaid),
    maskOrNum(yr.endingBalance),
    Number(yr.equityPercent.toFixed(1)),
  ]);
  return { headers, rows: matrix };
}

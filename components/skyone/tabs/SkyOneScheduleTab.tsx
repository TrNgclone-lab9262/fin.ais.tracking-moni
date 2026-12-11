"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence } from "motion/react";
import {
  AlertTriangle,
  ArrowRight,
  BadgeCheck,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Copy,
  Crosshair,
  Database,
  Eye,
  FileText,
  Lock,
  PanelRightOpen,
  Pencil,
  Redo2,
  RotateCcw,
  Undo2,
} from "lucide-react";
import {
  formatDateVN,
  formatShortVNDMasked,
  formatVNDMasked,
} from "@/lib/formatters";
import { downloadUtf8Csv } from "@/lib/tableCsv";
import {
  buildSkyOneAmortizationChartData,
  generateMortgageSchedule,
  isValidIsoDate,
  MortgageScheduleRow,
  MortgageScheduleSummary,
  SkyOneTabSpecificMetrics,
} from "@/lib/mortgageEngine";
import {
  DetailPeekMode,
  MortgageContract,
  MortgagePeriodCashflowOverride,
} from "@/types/finance";
import {
  applyQuickStatusTab,
  applyScheduleFilters,
  buildMonthlyScheduleCsvData,
  buildYearlyScheduleCsvData,
  CALCULATE_MODE_LABELS,
  CALCULATE_MODE_SHORT,
  CalculateMode,
  computeScheduleStatusCounts,
  createDefaultCalculateModes,
  createDefaultColumns,
  createDefaultSchedulePreferences,
  findPageForSchedulePeriod,
  formatCalculateValue,
  getActiveQuickStatusTab,
  getGroupKeyForRow,
  groupScheduleRows,
  loadActiveViewId,
  loadPeriodNotes,
  loadSchedulePreferences,
  loadScheduleViews,
  saveActiveViewId,
  savePeriodNotes,
  saveSchedulePreferences,
  saveScheduleViews,
  SCHEDULE_COLUMN_METAS,
  ScheduleColumnId,
  ScheduleFilterField,
  ScheduleFilterRule,
  ScheduleGroupBy,
  ScheduleQuickTabId,
  ScheduleRowGroup,
  ScheduleSavedView,
  ScheduleSortField,
  ScheduleSortRule,
  ScheduleTablePreferences,
  ScheduleViewTemplate,
  sortScheduleRows,
} from "../schedule/scheduleTableConfig";
import { ScheduleCompactHud } from "../schedule/ScheduleCompactHud";
import {
  ScheduleOverrideFormPatch,
  ScheduleSidePeek,
} from "../schedule/ScheduleSidePeek";
import { ScheduleViewToolbar } from "../schedule/ScheduleViewToolbar";
import { ScheduleBulkActionBar } from "../schedule/ScheduleBulkActionBar";
import {
  computeRangeSelection,
  createSavedFlashKey,
  HighlightText,
  InlineConfirmButtons,
  RowActionMenu,
  RowActionMenuItem,
  SelectionHeaderCell,
  SelectionRowCell,
  SortableHeaderCell,
  TABLE_DENSITY_META,
  TableEmptyState,
  TablePagination,
  useSavedCellFlash,
  useTableKeyboardNavigation,
  useTablePagination,
} from "@/components/common/table";

type ScheduleViewMode = "MONTHLY" | "YEARLY";
type EditableCellField = "dueDate" | "appliedRate" | "principal" | "interest";

interface ActiveEditCell {
  period: number;
  field: EditableCellField;
}

interface SkyOneScheduleTabProps {
  contract: MortgageContract;
  schedule: MortgageScheduleSummary;
  tabMetrics: SkyOneTabSpecificMetrics;
  isPrivacyMode: boolean;
  peekMode?: DetailPeekMode;
  highlightPeriod: number | null;
  onClearHighlightPeriod: () => void;
  onSetCashflowLocked: (locked: boolean) => void;
  onSaveAndLockOverrides: (overrides: MortgagePeriodCashflowOverride[]) => void;
  onOpenConfirmPeriods: (periods: number[]) => void;
  onUndoPeriod: (period: number) => void;
  onOpenContractTab?: () => void;
}

const CHECKBOX_COL_WIDTH = 40;
const MAX_UNDO_HISTORY = 40;
const EDITABLE_FIELD_ORDER: EditableCellField[] = [
  "dueDate",
  "appliedRate",
  "principal",
  "interest",
];

export function SkyOneScheduleTab({
  contract,
  schedule: lockedSchedule,
  tabMetrics,
  isPrivacyMode,
  peekMode = "CENTER",
  highlightPeriod,
  onClearHighlightPeriod,
  onSetCashflowLocked,
  onSaveAndLockOverrides,
  onOpenConfirmPeriods,
  onUndoPeriod,
  onOpenContractTab,
}: SkyOneScheduleTabProps) {
  const isCashflowLocked = contract.cashflowLocked !== false;
  // Saved Views & Preferences (localStorage) — all tabs editable/deletable
  const [views, setViews] = useState<ScheduleSavedView[]>(() =>
    loadScheduleViews(contract.id)
  );

  const [activeViewId, setActiveViewId] = useState<string>(() => {
    const loaded = loadScheduleViews(contract.id);
    const savedId = loadActiveViewId(contract.id);
    return loaded.some((v) => v.id === savedId) ? savedId : loaded[0].id;
  });
  const [prefs, setPrefs] = useState<ScheduleTablePreferences>(() =>
    loadSchedulePreferences(contract.id)
  );
  const [periodNotes, setPeriodNotes] = useState<Record<number, string>>(() =>
    loadPeriodNotes(contract.id)
  );

  // Active Query State (View Mode + Filter Chips + Search + Sort Chips)
  const initialView = useMemo(() => {
    const loaded = loadScheduleViews(contract.id);
    const savedId = loadActiveViewId(contract.id);
    return loaded.find((v) => v.id === savedId) || loaded[0];
  }, [contract.id]);

  const [viewMode, setViewMode] = useState<ScheduleViewMode>(initialView.viewMode);
  const [filters, setFilters] = useState<ScheduleFilterRule[]>(initialView.filters);
  const [searchQuery, setSearchQuery] = useState<string>(initialView.searchQuery);
  const [sortRules, setSortRules] = useState<ScheduleSortRule[]>(initialView.sortRules);

  const [selectedPeriods, setSelectedPeriods] = useState<number[]>([]);
  const [highlightedPeriod, setHighlightedPeriod] = useState<number | null>(null);
  const [activePeekPeriod, setActivePeekPeriod] = useState<number | null>(null);
  const [peekFocusSection, setPeekFocusSection] = useState<"edit" | "note" | null>(null);
  const [isPropertiesOpen, setIsPropertiesOpen] = useState(false);
  const [shortcutsHelpOpen, setShortcutsHelpOpen] = useState(false);
  const [activeCalcMenuCol, setActiveCalcMenuCol] = useState<ScheduleColumnId | null>(null);
  const [actionToast, setActionToast] = useState<string | null>(null);

  // Inline Click-to-Edit & Undo/Redo Stack
  const [draftOverrides, setDraftOverrides] = useState<MortgagePeriodCashflowOverride[]>(
    () => contract.periodOverrides || []
  );
  const [undoStack, setUndoStack] = useState<MortgagePeriodCashflowOverride[][]>([]);
  const [redoStack, setRedoStack] = useState<MortgagePeriodCashflowOverride[][]>([]);
  const [activeEditCell, setActiveEditCell] = useState<ActiveEditCell | null>(null);
  const [editDraftValue, setEditDraftValue] = useState<string>("");
  const [lastSavedFeedback, setLastSavedFeedback] = useState<{
    period: number;
    label: string;
  } | null>(null);
  const { triggerFlash: triggerScheduleFlash, isFlashed: isScheduleFlashed } =
    useSavedCellFlash();

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const rowRefs = useRef<Record<number, HTMLElement | null>>({});
  const calcMenuAnchorRef = useRef<HTMLTableRowElement | null>(null);
  const lastPeriodAnchorRef = useRef<number | null>(null);
  const skipNextBlurCommitRef = useRef(false);
  const savedFeedbackTimerRef = useRef<number | null>(null);
  const actionToastTimerRef = useRef<number | null>(null);
  const resizeStateRef = useRef<{
    colId: ScheduleColumnId;
    startX: number;
    startWidth: number;
  } | null>(null);

  useEffect(() => {
    return () => {
      if (savedFeedbackTimerRef.current !== null) {
        window.clearTimeout(savedFeedbackTimerRef.current);
      }
      if (actionToastTimerRef.current !== null) {
        window.clearTimeout(actionToastTimerRef.current);
      }
    };
  }, []);

  const showActionToast = useCallback((msg: string) => {
    setActionToast(msg);
    if (actionToastTimerRef.current !== null) {
      window.clearTimeout(actionToastTimerRef.current);
    }
    actionToastTimerRef.current = window.setTimeout(() => {
      setActionToast(null);
      actionToastTimerRef.current = null;
    }, 2200);
  }, []);

  const openPeekForPeriod = useCallback(
    (period: number, focusSection: "edit" | "note" | null = null) => {
      setPeekFocusSection(focusSection);
      setActivePeekPeriod(period);
    },
    []
  );

  // Reload per-contract state if contract.id changes
  useEffect(() => {
    const loadedPrefs = loadSchedulePreferences(contract.id);
    const loadedViews = loadScheduleViews(contract.id);
    const loadedActiveId = loadActiveViewId(contract.id);
    const targetView = loadedViews.find((v) => v.id === loadedActiveId) || loadedViews[0];

    setPrefs(loadedPrefs);
    setViews(loadedViews);
    setActiveViewId(targetView.id);
    setViewMode(targetView.viewMode);
    setFilters(targetView.filters);
    setSearchQuery(targetView.searchQuery);
    setSortRules(targetView.sortRules);
    setPeriodNotes(loadPeriodNotes(contract.id));
  }, [contract.id]);

  // Persist prefs, saved views, active view ID
  useEffect(() => {
    saveSchedulePreferences(contract.id, prefs);
  }, [contract.id, prefs]);

  useEffect(() => {
    saveScheduleViews(contract.id, views);
  }, [contract.id, views]);

  useEffect(() => {
    saveActiveViewId(contract.id, activeViewId);
  }, [contract.id, activeViewId]);

  // Sync draftOverrides & reset undo/redo when contract overrides or lock state change
  useEffect(() => {
    setDraftOverrides(contract.periodOverrides || []);
    setUndoStack([]);
    setRedoStack([]);
    setActiveEditCell(null);
  }, [contract.periodOverrides, isCashflowLocked]);

  // Lock body scroll in Expand Focus Mode
  useEffect(() => {
    if (!prefs.isExpanded) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [prefs.isExpanded]);

  // Close Calculate footer popover on outside click
  useEffect(() => {
    if (!activeCalcMenuCol) return;
    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (calcMenuAnchorRef.current && !calcMenuAnchorRef.current.contains(target)) {
        setActiveCalcMenuCol(null);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, [activeCalcMenuCol]);

  // Column drag-resize listeners
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      const state = resizeStateRef.current;
      if (!state) return;
      const delta = e.clientX - state.startX;
      const meta = SCHEDULE_COLUMN_METAS[state.colId];
      const nextWidth = Math.min(
        meta.maxWidth,
        Math.max(meta.minWidth, Math.round(state.startWidth + delta))
      );
      setPrefs((prev) => ({
        ...prev,
        columns: prev.columns.map((c) =>
          c.id === state.colId ? { ...c, width: nextWidth } : c
        ),
      }));
    };

    const handleMouseUp = () => {
      if (resizeStateRef.current) {
        resizeStateRef.current = null;
        document.body.style.cursor = "";
        document.body.style.userSelect = "";
      }
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, []);

  const startResizeColumn = (
    e: React.MouseEvent,
    colId: ScheduleColumnId,
    currentWidth: number
  ) => {
    e.preventDefault();
    e.stopPropagation();
    resizeStateRef.current = { colId, startX: e.clientX, startWidth: currentWidth };
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
  };

  // Core Schedule Calculation (Read-Only Engine)
  const overrideMap = useMemo(
    () => new Map(draftOverrides.map((ov) => [ov.period, ov])),
    [draftOverrides]
  );

  const effectiveContract = useMemo(
    () => (isCashflowLocked ? contract : { ...contract, periodOverrides: draftOverrides }),
    [isCashflowLocked, contract, draftOverrides]
  );

  const schedule = useMemo(
    () => (isCashflowLocked ? lockedSchedule : generateMortgageSchedule(effectiveContract)),
    [isCashflowLocked, lockedSchedule, effectiveContract]
  );

  const { milestones } = useMemo(
    () => buildSkyOneAmortizationChartData(effectiveContract, schedule),
    [effectiveContract, schedule]
  );

  const disbursementByYear = useMemo(() => {
    const map = new Map<number, number>();
    schedule.rows.forEach((row) => {
      if (row.disbursedInPeriod > 0) {
        map.set(row.yearIndex, (map.get(row.yearIndex) || 0) + row.disbursedInPeriod);
      }
    });
    return map;
  }, [schedule.rows]);

  const availableYears = useMemo(() => {
    const years = new Set<number>();
    schedule.rows.forEach((r) => years.add(r.yearIndex));
    return Array.from(years).sort((a, b) => a - b);
  }, [schedule.rows]);

  // Filter -> Group (with In-Group Sort) / Flat Sort Pipeline
  const filteredRows = useMemo(
    () => applyScheduleFilters(schedule.rows, filters, searchQuery, periodNotes),
    [schedule.rows, filters, searchQuery, periodNotes]
  );

  const processedFlatRows = useMemo(
    () => (prefs.groupBy === "NONE" ? sortScheduleRows(filteredRows, sortRules) : filteredRows),
    [filteredRows, prefs.groupBy, sortRules]
  );

  const groupedRows = useMemo(
    () => groupScheduleRows(filteredRows, prefs.groupBy, sortRules),
    [filteredRows, prefs.groupBy, sortRules]
  );

  const visibleOrderedRows = useMemo(() => {
    if (prefs.groupBy === "NONE") return processedFlatRows;
    return groupedRows
      .filter((g) => !prefs.collapsedGroups.includes(g.key))
      .flatMap((g) => g.rows);
  }, [prefs.groupBy, prefs.collapsedGroups, processedFlatRows, groupedRows]);

  const allOrderedFilteredRows = useMemo(() => {
    if (prefs.groupBy === "NONE") return processedFlatRows;
    return groupedRows.flatMap((g) => g.rows);
  }, [prefs.groupBy, processedFlatRows, groupedRows]);

  const statusCounts = useMemo(
    () => computeScheduleStatusCounts(schedule.rows, periodNotes),
    [schedule.rows, periodNotes]
  );

  const activeQuickTab = useMemo(
    () => getActiveQuickStatusTab(filters),
    [filters]
  );

  const handleSelectQuickTab = useCallback((tabId: ScheduleQuickTabId) => {
    setFilters((prev) => applyQuickStatusTab(prev, tabId));
  }, []);

  const {
    currentPage,
    setCurrentPage,
    pageSize,
    setPageSize,
    totalPages,
    startIndex,
    endIndex,
  } = useTablePagination("skyone_schedule", allOrderedFilteredRows.length, 25);

  const paginatedOrderedRows = useMemo(
    () => allOrderedFilteredRows.slice(startIndex, endIndex),
    [allOrderedFilteredRows, startIndex, endIndex]
  );

  const groupedRowsMap = useMemo(() => {
    const map = new Map<string, ScheduleRowGroup>();
    groupedRows.forEach((g) => map.set(g.key, g));
    return map;
  }, [groupedRows]);

  const paginatedGroupSegments = useMemo(() => {
    if (prefs.groupBy === "NONE") return [];
    const segments: Array<{ group: ScheduleRowGroup; rows: MortgageScheduleRow[] }> = [];
    paginatedOrderedRows.forEach((row) => {
      const gKey = getGroupKeyForRow(row, prefs.groupBy);
      const groupMeta = groupedRowsMap.get(gKey);
      if (!groupMeta) return;
      const last = segments[segments.length - 1];
      if (last && last.group.key === gKey) {
        last.rows.push(row);
      } else {
        segments.push({ group: groupMeta, rows: [row] });
      }
    });
    return segments;
  }, [prefs.groupBy, paginatedOrderedRows, groupedRowsMap]);

  const paginatedVisibleRows = useMemo(() => {
    if (prefs.groupBy === "NONE") return paginatedOrderedRows;
    return paginatedOrderedRows.filter((row) => {
      const gKey = getGroupKeyForRow(row, prefs.groupBy);
      return !prefs.collapsedGroups.includes(gKey);
    });
  }, [prefs.groupBy, prefs.collapsedGroups, paginatedOrderedRows]);

  // Calculate Row target: prioritize checked periods, otherwise filteredRows
  const calculateTargetRows = useMemo(() => {
    if (selectedPeriods.length > 0) {
      const selectedSet = new Set(selectedPeriods);
      return schedule.rows.filter((r) => selectedSet.has(r.period));
    }
    return filteredRows;
  }, [selectedPeriods, schedule.rows, filteredRows]);

  const selectedTotalPayment = useMemo(() => {
    if (selectedPeriods.length === 0) return 0;
    const selectedSet = new Set(selectedPeriods);
    return schedule.rows.reduce(
      (sum, r) => (selectedSet.has(r.period) ? sum + r.totalPayment : sum),
      0
    );
  }, [selectedPeriods, schedule.rows]);

  // Header Select-All Unpaid Checkbox State (scoped to current visible page)
  const visibleUnpaidPeriods = useMemo(
    () => paginatedVisibleRows.filter((r) => r.status !== "PAID").map((r) => r.period),
    [paginatedVisibleRows]
  );

  const allVisibleUnpaidSelected =
    visibleUnpaidPeriods.length > 0 &&
    visibleUnpaidPeriods.every((p) => selectedPeriods.includes(p));
  const someVisibleUnpaidSelected =
    visibleUnpaidPeriods.some((p) => selectedPeriods.includes(p)) &&
    !allVisibleUnpaidSelected;

  const toggleSelectAllVisibleUnpaid = () => {
    if (visibleUnpaidPeriods.length === 0) return;
    if (allVisibleUnpaidSelected) {
      const visibleSet = new Set(visibleUnpaidPeriods);
      setSelectedPeriods((prev) => prev.filter((p) => !visibleSet.has(p)));
    } else {
      setSelectedPeriods((prev) => {
        const merged = new Set([...prev, ...visibleUnpaidPeriods]);
        return Array.from(merged);
      });
    }
  };

  // Visible columns & Sticky Pin Offset Math
  const visibleColumns = useMemo(
    () => prefs.columns.filter((c) => c.visible),
    [prefs.columns]
  );

  const hasLeftPinned = useMemo(
    () => visibleColumns.some((c) => c.pin === "left"),
    [visibleColumns]
  );

  const pinOffsets = useMemo(() => {
    const leftMap = new Map<ScheduleColumnId, number>();
    const rightMap = new Map<ScheduleColumnId, number>();

    let leftAcc = CHECKBOX_COL_WIDTH;
    visibleColumns.forEach((col) => {
      if (col.pin === "left") {
        leftMap.set(col.id, leftAcc);
        leftAcc += col.width;
      }
    });

    let rightAcc = 0;
    for (let i = visibleColumns.length - 1; i >= 0; i--) {
      const col = visibleColumns[i];
      if (col.pin === "right") {
        rightMap.set(col.id, rightAcc);
        rightAcc += col.width;
      }
    }

    const lastLeftPinnedId =
      [...visibleColumns].reverse().find((c) => c.pin === "left")?.id ?? null;
    const firstRightPinnedId =
      visibleColumns.find((c) => c.pin === "right")?.id ?? null;

    return { leftMap, rightMap, lastLeftPinnedId, firstRightPinnedId };
  }, [visibleColumns]);

  const totalTableMinWidth = useMemo(
    () =>
      CHECKBOX_COL_WIDTH + visibleColumns.reduce((acc, col) => acc + col.width, 0),
    [visibleColumns]
  );

  const yearlyTotals = useMemo(
    () =>
      schedule.yearlySummary.reduce(
        (acc, y) => ({
          principalPaid: acc.principalPaid + y.principalPaid,
          interestPaid: acc.interestPaid + y.interestPaid,
          totalPaid: acc.totalPaid + y.totalPaid,
          endingBalance: y.endingBalance,
        }),
        { principalPaid: 0, interestPaid: 0, totalPaid: 0, endingBalance: 0 }
      ),
    [schedule.yearlySummary]
  );

  // Saved Views Dirty Check & Handlers
  const activeView = useMemo(
    () => views.find((v) => v.id === activeViewId) || views[0],
    [views, activeViewId]
  );

  const isViewDirty = useMemo(() => {
    if (!activeView || viewMode !== "MONTHLY") return false;
    return (
      JSON.stringify(filters) !== JSON.stringify(activeView.filters) ||
      searchQuery !== activeView.searchQuery ||
      JSON.stringify(sortRules) !== JSON.stringify(activeView.sortRules) ||
      prefs.groupBy !== activeView.groupBy ||
      JSON.stringify(prefs.columns) !== JSON.stringify(activeView.columns) ||
      JSON.stringify(prefs.calculateModes) !== JSON.stringify(activeView.calculateModes)
    );
  }, [activeView, viewMode, filters, searchQuery, sortRules, prefs]);

  const applyView = useCallback((view: ScheduleSavedView) => {
    setActiveViewId(view.id);
    setViewMode(view.viewMode);
    setFilters(view.filters.map((f) => ({ ...f })));
    setSearchQuery(view.searchQuery);
    setSortRules(view.sortRules.map((s) => ({ ...s })));
    setPrefs((prev) => ({
      ...prev,
      groupBy: view.groupBy,
      columns: view.columns.map((c) => ({ ...c })),
      calculateModes: { ...view.calculateModes },
      collapsedGroups: [],
    }));
  }, []);

  const handleSelectView = (viewId: string) => {
    const target = views.find((v) => v.id === viewId);
    if (target) applyView(target);
  };

  const handleSaveAsNewView = (name: string) => {
    const newView: ScheduleSavedView = {
      id: `view_${Date.now()}`,
      name,
      isRoot: false,
      viewMode: "MONTHLY",
      filters: filters.map((f) => ({ ...f })),
      searchQuery,
      sortRules: sortRules.map((s) => ({ ...s })),
      groupBy: prefs.groupBy,
      columns: prefs.columns.map((c) => ({ ...c })),
      calculateModes: { ...prefs.calculateModes },
    };
    setViews((prev) => [...prev, newView]);
    setActiveViewId(newView.id);
  };

  const handleCreateViewFromTemplate = (tpl: ScheduleViewTemplate) => {
    const newView: ScheduleSavedView = {
      id: `view_${Date.now()}`,
      name: tpl.name,
      isRoot: false,
      viewMode: "MONTHLY",
      filters: tpl.filters.map((f) => ({ ...f })),
      searchQuery: "",
      sortRules: tpl.sortRules.map((s) => ({ ...s })),
      groupBy: tpl.groupBy,
      columns: createDefaultColumns(),
      calculateModes: createDefaultCalculateModes(),
    };
    setViews((prev) => [...prev, newView]);
    applyView(newView);
  };

  const handleUpdateView = (viewId: string) => {
    setViews((prev) =>
      prev.map((v) =>
        v.id === viewId
          ? {
              ...v,
              viewMode: "MONTHLY",
              filters: filters.map((f) => ({ ...f })),
              searchQuery,
              sortRules: sortRules.map((s) => ({ ...s })),
              groupBy: prefs.groupBy,
              columns: prefs.columns.map((c) => ({ ...c })),
              calculateModes: { ...prefs.calculateModes },
            }
          : v
      )
    );
  };

  const handleRenameView = (viewId: string, newName: string) => {
    setViews((prev) =>
      prev.map((v) => (v.id === viewId ? { ...v, name: newName } : v))
    );
  };

  const handleDuplicateView = (viewId: string) => {
    const target = views.find((v) => v.id === viewId);
    if (!target) return;
    const copy: ScheduleSavedView = {
      ...target,
      id: `view_${Date.now()}`,
      name: `${target.name} (bản sao)`,
      isRoot: false,
      filters: target.filters.map((f) => ({ ...f })),
      sortRules: target.sortRules.map((s) => ({ ...s })),
      columns: target.columns.map((c) => ({ ...c })),
      calculateModes: { ...target.calculateModes },
    };
    setViews((prev) => [...prev, copy]);
    applyView(copy);
  };

  const handleDeleteView = (viewId: string) => {
    if (views.length <= 1) return;
    const remaining = views.filter((v) => v.id !== viewId);
    setViews(remaining);
    if (activeViewId === viewId && remaining.length > 0) {
      applyView(remaining[0]);
    }
  };

  const handleResetRootView = (viewId: string) => {
    const target = views.find((v) => v.id === viewId);
    if (!target) return;
    const resetView: ScheduleSavedView = {
      ...target,
      viewMode: "MONTHLY",
      filters: [],
      searchQuery: "",
      sortRules: [],
      groupBy: "NONE",
      columns: createDefaultColumns(),
      calculateModes: createDefaultCalculateModes(),
    };
    setViews((prev) => prev.map((v) => (v.id === viewId ? resetView : v)));
    applyView(resetView);
  };

  // Filter & Sort Handlers
  const handleAddOrUpdateFilter = (
    field: ScheduleFilterField,
    value: string,
    replaceId?: string
  ) => {
    setFilters((prev) => {
      if (replaceId) {
        return prev.map((r) => (r.id === replaceId ? { ...r, field, value } : r));
      }
      // Replace singleton fields cleanly if already present
      if (
        field === "status" ||
        field === "stage" ||
        field === "year" ||
        field === "interestGtPrincipal" ||
        field === "hasOverrideOrNote"
      ) {
        const existing = prev.find((r) => r.field === field);
        if (existing) {
          return prev.map((r) => (r.id === existing.id ? { ...r, value } : r));
        }
      }
      return [...prev, { id: `f_${Date.now()}_${Math.random()}`, field, value }];
    });
  };

  const handleRemoveFilter = (id: string) => {
    setFilters((prev) => prev.filter((r) => r.id !== id));
  };

  const handleClearAllFilters = () => {
    setFilters([]);
    setSearchQuery("");
  };

  const handleAddOrToggleSort = (
    field: ScheduleSortField,
    explicitDirection?: "asc" | "desc",
    stackWithShift: boolean = false
  ) => {
    setSortRules((prev) => {
      const existing = prev.find((s) => s.field === field);
      if (explicitDirection) {
        const others = prev.filter((s) => s.field !== field);
        return [...others, { field, direction: explicitDirection }];
      }
      if (!stackWithShift) {
        if (!existing) return [{ field, direction: "asc" }];
        if (existing.direction === "asc") return [{ field, direction: "desc" }];
        return [];
      }
      if (!existing) return [...prev, { field, direction: "asc" }];
      if (existing.direction === "asc") {
        return prev.map((s) =>
          s.field === field ? { ...s, direction: "desc" } : s
        );
      }
      return prev.filter((s) => s.field !== field);
    });
  };

  const handleRemoveSort = (field: ScheduleSortField) => {
    setSortRules((prev) => prev.filter((s) => s.field !== field));
  };

  // Override Mutation with Undo/Redo History
  const commitDraftMutation = useCallback(
    (computeNext: (prev: MortgagePeriodCashflowOverride[]) => MortgagePeriodCashflowOverride[]) => {
      setDraftOverrides((prev) => {
        const next = computeNext(prev);
        if (JSON.stringify(prev) === JSON.stringify(next)) return prev;
        setUndoStack((u) => [...u.slice(-(MAX_UNDO_HISTORY - 1)), prev]);
        setRedoStack([]);
        return next;
      });
    },
    []
  );

  const handleUndoOverride = useCallback(() => {
    if (isCashflowLocked || undoStack.length === 0) return;
    const previous = undoStack[undoStack.length - 1];
    setUndoStack((u) => u.slice(0, -1));
    setRedoStack((r) => [...r, draftOverrides]);
    setDraftOverrides(previous);
    setActiveEditCell(null);
  }, [isCashflowLocked, undoStack, draftOverrides]);

  const handleRedoOverride = useCallback(() => {
    if (isCashflowLocked || redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((r) => r.slice(0, -1));
    setUndoStack((u) => [...u, draftOverrides]);
    setDraftOverrides(next);
    setActiveEditCell(null);
  }, [isCashflowLocked, redoStack, draftOverrides]);

  const hasAnyOverrideField = (ov: MortgagePeriodCashflowOverride) =>
    ov.principal !== undefined ||
    ov.interest !== undefined ||
    ov.appliedRate !== undefined ||
    Boolean(ov.paidAt) ||
    Boolean(ov.note);

  const markCellSaved = useCallback(
    (period: number, field: EditableCellField) => {
      triggerScheduleFlash(createSavedFlashKey(period, field));
      const fieldLabelMap: Record<EditableCellField, string> = {
        dueDate: "Ngày trả",
        appliedRate: "Lãi suất",
        principal: "Trả gốc",
        interest: "Trả lãi",
      };
      setLastSavedFeedback({
        period,
        label: `Đã lưu ${fieldLabelMap[field]} kỳ #${period}`,
      });
      if (savedFeedbackTimerRef.current !== null) {
        window.clearTimeout(savedFeedbackTimerRef.current);
      }
      savedFeedbackTimerRef.current = window.setTimeout(() => {
        setLastSavedFeedback(null);
        savedFeedbackTimerRef.current = null;
      }, 2400);
    },
    [triggerScheduleFlash]
  );

  const commitCellEdit = useCallback(
    (period: number, field: EditableCellField, rawValue: string) => {
      const row = schedule.rows.find((r) => r.period === period);
      if (!row) return;
      const existingOv = overrideMap.get(period);

      if (field === "dueDate") {
        if (!rawValue || !isValidIsoDate(rawValue)) return;
        const currentDisplayed = existingOv?.paidAt || row.dueDate;
        if (rawValue === currentDisplayed) return;

        commitDraftMutation((prev) => {
          const map = new Map<number, MortgagePeriodCashflowOverride>(
            prev.map((ov) => [ov.period, { ...ov }])
          );
          const current = map.get(period) || { period };
          const updatedCurrent: MortgagePeriodCashflowOverride = {
            ...current,
            paidAt: rawValue,
            interest: undefined,
          };
          if (hasAnyOverrideField(updatedCurrent)) {
            map.set(period, updatedCurrent);
          } else {
            map.delete(period);
          }

          const nextPeriod = period + 1;
          const nextOv = map.get(nextPeriod);
          if (nextOv && nextOv.interest !== undefined) {
            const cleanedNext: MortgagePeriodCashflowOverride = {
              ...nextOv,
              interest: undefined,
            };
            if (hasAnyOverrideField(cleanedNext)) {
              map.set(nextPeriod, cleanedNext);
            } else {
              map.delete(nextPeriod);
            }
          }
          return Array.from(map.values()).sort((a, b) => a.period - b.period);
        });
        markCellSaved(period, "dueDate");
        return;
      }

      if (field === "appliedRate") {
        const parsed = Number(rawValue);
        if (Number.isNaN(parsed)) return;
        const clamped = Math.min(35, Math.max(0, Number(parsed.toFixed(2))));
        const currentDisplayed =
          existingOv?.appliedRate !== undefined
            ? existingOv.appliedRate
            : Number(row.appliedRate.toFixed(2));
        if (Math.abs(clamped - currentDisplayed) < 0.001) return;

        commitDraftMutation((prev) => {
          const idx = prev.findIndex((ov) => ov.period === period);
          if (idx === -1) {
            return [...prev, { period, appliedRate: clamped }].sort(
              (a, b) => a.period - b.period
            );
          }
          const next = [...prev];
          next[idx] = { ...next[idx], appliedRate: clamped };
          return next;
        });
        markCellSaved(period, "appliedRate");
        return;
      }

      if (field === "principal" || field === "interest") {
        const parsed = Math.max(0, Math.round(Number(rawValue) || 0));
        const currentDisplayed =
          existingOv?.[field] !== undefined ? existingOv[field]! : row[field];
        if (parsed === currentDisplayed) return;

        commitDraftMutation((prev) => {
          const idx = prev.findIndex((ov) => ov.period === period);
          if (idx === -1) {
            return [...prev, { period, [field]: parsed }].sort(
              (a, b) => a.period - b.period
            );
          }
          const next = [...prev];
          next[idx] = { ...next[idx], [field]: parsed };
          return next;
        });
        markCellSaved(period, field);
      }
    },
    [schedule.rows, overrideMap, commitDraftMutation, markCellSaved]
  );

  const openInlineEditCell = useCallback(
    (row: MortgageScheduleRow, field: EditableCellField) => {
      if (isCashflowLocked) return;
      const ov = overrideMap.get(row.period);
      let initial = "";
      if (field === "dueDate") {
        initial = ov?.paidAt || row.dueDate;
      } else if (field === "appliedRate") {
        initial = String(
          ov?.appliedRate !== undefined
            ? ov.appliedRate
            : Number(row.appliedRate.toFixed(2))
        );
      } else if (field === "principal") {
        initial = String(ov?.principal !== undefined ? ov.principal : row.principal);
      } else if (field === "interest") {
        initial = String(ov?.interest !== undefined ? ov.interest : row.interest);
      }
      skipNextBlurCommitRef.current = false;
      setActiveEditCell({ period: row.period, field });
      setEditDraftValue(initial);
    },
    [isCashflowLocked, overrideMap]
  );

  const visibleEditableFields = useMemo(() => {
    const visibleSet = new Set(visibleColumns.map((c) => c.id));
    return EDITABLE_FIELD_ORDER.filter((f) => visibleSet.has(f));
  }, [visibleColumns]);

  const handleInlineEditKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>,
    row: MortgageScheduleRow,
    field: EditableCellField
  ) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      skipNextBlurCommitRef.current = true;
      setActiveEditCell(null);
      return;
    }

    if (e.key === "Enter") {
      e.preventDefault();
      skipNextBlurCommitRef.current = true;
      commitCellEdit(row.period, field, editDraftValue);
      const rowIdx = visibleOrderedRows.findIndex((r) => r.period === row.period);
      const nextRow =
        rowIdx >= 0 && rowIdx + 1 < visibleOrderedRows.length
          ? visibleOrderedRows[rowIdx + 1]
          : null;
      if (nextRow) {
        openInlineEditCell(nextRow, field);
      } else {
        setActiveEditCell(null);
      }
      return;
    }

    if (e.key === "Tab") {
      e.preventDefault();
      skipNextBlurCommitRef.current = true;
      commitCellEdit(row.period, field, editDraftValue);

      const fieldIdx = visibleEditableFields.indexOf(field);
      const rowIdx = visibleOrderedRows.findIndex((r) => r.period === row.period);
      if (fieldIdx === -1 || rowIdx === -1) {
        setActiveEditCell(null);
        return;
      }

      if (!e.shiftKey) {
        if (fieldIdx + 1 < visibleEditableFields.length) {
          openInlineEditCell(row, visibleEditableFields[fieldIdx + 1]);
        } else if (rowIdx + 1 < visibleOrderedRows.length) {
          openInlineEditCell(visibleOrderedRows[rowIdx + 1], visibleEditableFields[0]);
        } else {
          setActiveEditCell(null);
        }
      } else {
        if (fieldIdx - 1 >= 0) {
          openInlineEditCell(row, visibleEditableFields[fieldIdx - 1]);
        } else if (rowIdx - 1 >= 0) {
          openInlineEditCell(
            visibleOrderedRows[rowIdx - 1],
            visibleEditableFields[visibleEditableFields.length - 1]
          );
        } else {
          setActiveEditCell(null);
        }
      }
    }
  };

  const clearOverride = (period: number) => {
    commitDraftMutation((prev) => prev.filter((ov) => ov.period !== period));
  };

  // Global Keyboard Shortcuts: Esc (layered close), F (Expand), Ctrl+Z / Ctrl+Y (Undo/Redo)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);

      if ((e.ctrlKey || e.metaKey) && !e.altKey && !isTyping && !isCashflowLocked) {
        if (e.key.toLowerCase() === "z" && !e.shiftKey) {
          e.preventDefault();
          handleUndoOverride();
          return;
        }
        if (e.key.toLowerCase() === "y" || (e.key.toLowerCase() === "z" && e.shiftKey)) {
          e.preventDefault();
          handleRedoOverride();
          return;
        }
      }

      if (e.key === "Escape") {
        if (activeEditCell) {
          setActiveEditCell(null);
          return;
        }
        if (activeCalcMenuCol) {
          setActiveCalcMenuCol(null);
          return;
        }
        if (isPropertiesOpen) {
          setIsPropertiesOpen(false);
          return;
        }
        if (activePeekPeriod !== null) {
          setActivePeekPeriod(null);
          return;
        }
        if (prefs.isExpanded) {
          setPrefs((prev) => ({ ...prev, isExpanded: false }));
          return;
        }
      }

      if (
        !isTyping &&
        (e.key === "f" || e.key === "F") &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey
      ) {
        e.preventDefault();
        setPrefs((prev) => ({ ...prev, isExpanded: !prev.isExpanded }));
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    isCashflowLocked,
    handleUndoOverride,
    handleRedoOverride,
    activeEditCell,
    activeCalcMenuCol,
    isPropertiesOpen,
    activePeekPeriod,
    prefs.isExpanded,
  ]);

  // Group Expand Helper + Jump / Highlight
  const ensureGroupExpandedForPeriod = useCallback(
    (period: number) => {
      if (prefs.groupBy === "NONE") return;
      const row = schedule.rows.find((r) => r.period === period);
      if (!row) return;
      const gKey = getGroupKeyForRow(row, prefs.groupBy);
      setPrefs((prev) =>
        prev.collapsedGroups.includes(gKey)
          ? {
              ...prev,
              collapsedGroups: prev.collapsedGroups.filter((k) => k !== gKey),
            }
          : prev
      );
    },
    [prefs.groupBy, schedule.rows]
  );

  useEffect(() => {
    if (highlightPeriod && highlightPeriod > 0) {
      setViewMode("MONTHLY");
      setFilters([]);
      setSearchQuery("");
      ensureGroupExpandedForPeriod(highlightPeriod);
      const targetOrder =
        prefs.groupBy === "NONE"
          ? sortScheduleRows(schedule.rows, sortRules)
          : groupScheduleRows(schedule.rows, prefs.groupBy, sortRules).flatMap(
              (g) => g.rows
            );
      const found = findPageForSchedulePeriod(targetOrder, highlightPeriod, pageSize);
      if (found) {
        setCurrentPage(found.page);
      }
      setHighlightedPeriod(highlightPeriod);
      const scrollTimer = setTimeout(() => {
        const targetEl = rowRefs.current[highlightPeriod];
        if (targetEl) {
          targetEl.scrollIntoView({ behavior: "smooth", block: "center" });
        }
        onClearHighlightPeriod();
      }, 180);
      const clearTimer = setTimeout(() => setHighlightedPeriod(null), 3500);
      return () => {
        clearTimeout(scrollTimer);
        clearTimeout(clearTimer);
      };
    }
  }, [
    highlightPeriod,
    onClearHighlightPeriod,
    ensureGroupExpandedForPeriod,
    prefs.groupBy,
    schedule.rows,
    sortRules,
    pageSize,
    setCurrentPage,
  ]);

  const jumpToPeriod = (period: number) => {
    setViewMode("MONTHLY");
    const isCurrentlyVisible = filteredRows.some((r) => r.period === period);
    let targetOrder = allOrderedFilteredRows;
    if (!isCurrentlyVisible) {
      setFilters([]);
      setSearchQuery("");
      targetOrder =
        prefs.groupBy === "NONE"
          ? sortScheduleRows(schedule.rows, sortRules)
          : groupScheduleRows(schedule.rows, prefs.groupBy, sortRules).flatMap(
              (g) => g.rows
            );
    }
    ensureGroupExpandedForPeriod(period);
    const found = findPageForSchedulePeriod(targetOrder, period, pageSize);
    if (found) {
      setCurrentPage(found.page);
    }
    setHighlightedPeriod(period);
    setTimeout(() => {
      const targetEl = rowRefs.current[period];
      if (targetEl) {
        targetEl.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }, 140);
    setTimeout(() => setHighlightedPeriod(null), 3500);
  };

  // Column preference handlers
  const handleToggleColVisibility = (id: ScheduleColumnId) => {
    const meta = SCHEDULE_COLUMN_METAS[id];
    if (!meta.hideable) return;
    setPrefs((prev) => ({
      ...prev,
      columns: prev.columns.map((c) =>
        c.id === id ? { ...c, visible: !c.visible } : c
      ),
    }));
  };

  const handleMoveCol = (id: ScheduleColumnId, direction: "up" | "down") => {
    setPrefs((prev) => {
      const idx = prev.columns.findIndex((c) => c.id === id);
      if (idx === -1) return prev;
      const targetIdx = direction === "up" ? idx - 1 : idx + 1;
      if (targetIdx < 0 || targetIdx >= prev.columns.length) return prev;
      const next = [...prev.columns];
      const [moved] = next.splice(idx, 1);
      next.splice(targetIdx, 0, moved);
      return { ...prev, columns: next };
    });
  };

  const handleReorderCol = (sourceId: ScheduleColumnId, targetId: ScheduleColumnId) => {
    setPrefs((prev) => {
      const fromIdx = prev.columns.findIndex((c) => c.id === sourceId);
      const toIdx = prev.columns.findIndex((c) => c.id === targetId);
      if (fromIdx === -1 || toIdx === -1 || fromIdx === toIdx) return prev;
      const next = [...prev.columns];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return { ...prev, columns: next };
    });
  };

  const handleToggleColPin = (id: ScheduleColumnId) => {
    const meta = SCHEDULE_COLUMN_METAS[id];
    const targetPin = meta.allowedPins.find((p) => p !== "none");
    if (!targetPin) return;
    setPrefs((prev) => ({
      ...prev,
      columns: prev.columns.map((c) =>
        c.id === id ? { ...c, pin: c.pin === "none" ? targetPin : "none" } : c
      ),
    }));
  };

  const handleResetColumns = () => {
    const defaults = createDefaultSchedulePreferences();
    setPrefs((prev) => ({
      ...prev,
      columns: defaults.columns,
      calculateModes: defaults.calculateModes,
    }));
  };

  const toggleGroupCollapse = (groupKey: string) => {
    setPrefs((prev) => ({
      ...prev,
      collapsedGroups: prev.collapsedGroups.includes(groupKey)
        ? prev.collapsedGroups.filter((k) => k !== groupKey)
        : [...prev.collapsedGroups, groupKey],
    }));
  };

  const areAllGroupsCollapsed =
    groupedRows.length > 0 &&
    groupedRows.every((g) => prefs.collapsedGroups.includes(g.key));

  const toggleAllGroups = () => {
    setPrefs((prev) => ({
      ...prev,
      collapsedGroups: areAllGroupsCollapsed
        ? []
        : groupedRows.map((g) => g.key),
    }));
  };

  const handleSavePersonalNote = (period: number, note: string) => {
    setPeriodNotes((prev) => {
      const next = { ...prev };
      if (note.trim()) {
        next[period] = note;
      } else {
        delete next[period];
      }
      savePeriodNotes(contract.id, next);
      return next;
    });
  };

  const invalidDateRows = useMemo(
    () => schedule.rows.filter((r) => r.isDateOrderInvalid),
    [schedule.rows]
  );

  const buildInterestFormulaTooltip = (row: MortgageScheduleRow): string => {
    const startLabel = formatDateVN(row.interestStartDate);
    const endLabel = formatDateVN(row.dueDate);
    if (row.isDateOrderInvalid) {
      return `Ngày trả (${endLabel}) phải lớn hơn mốc trước (${startLabel}) để tính lãi Actual/365.`;
    }
    const baseText = `${formatVNDMasked(row.openingBalance, isPrivacyMode, false)} × ${row.appliedRate.toFixed(
      2
    )}% × ${row.dayCountUsed} ngày / 365 (${startLabel} → ${endLabel})`;
    if (row.isVerified && !row.isCashflowOverridden) {
      return `${baseText} · Đối soát sao kê BIDV`;
    }
    return baseText;
  };

  const togglePeriodSelection = (period: number, shiftKey = false) => {
    setSelectedPeriods((prev) => {
      const result = computeRangeSelection({
        currentSelectedIds: prev.map(String),
        orderedVisibleIds: visibleUnpaidPeriods.map(String),
        targetId: String(period),
        anchorId:
          lastPeriodAnchorRef.current !== null
            ? String(lastPeriodAnchorRef.current)
            : null,
        shiftKey,
      });
      lastPeriodAnchorRef.current = Number(result.nextAnchorId);
      return result.nextSelectedIds.map(Number);
    });
  };

  const selectUpToCurrentPeriods = () => {
    const dueRows = schedule.rows
      .filter((r) => r.status === "OVERDUE" || r.status === "DUE_SOON")
      .map((r) => r.period);
    if (dueRows.length > 0) {
      setSelectedPeriods(dueRows);
    } else if (schedule.nextUnpaidInstallment) {
      setSelectedPeriods([schedule.nextUnpaidInstallment.period]);
    }
  };

  const interestDelta = schedule.totalProjectedInterest - lockedSchedule.totalProjectedInterest;

  const activePeekIndex = useMemo(() => {
    if (activePeekPeriod === null) return -1;
    return allOrderedFilteredRows.findIndex((r) => r.period === activePeekPeriod);
  }, [activePeekPeriod, allOrderedFilteredRows]);

  const activePeekRow = useMemo(() => {
    if (activePeekPeriod === null) return null;
    return schedule.rows.find((r) => r.period === activePeekPeriod) || null;
  }, [activePeekPeriod, schedule.rows]);

  const handleRowClickForPeek = (e: React.MouseEvent, period: number) => {
    const target = e.target as HTMLElement | null;
    if (
      target?.closest(
        'button, input, select, textarea, a, label, [data-no-row-peek="true"]'
      )
    ) {
      return;
    }
    openPeekForPeriod(period);
  };

  const keyboardRowIds = useMemo(
    () => (viewMode === "MONTHLY" ? paginatedVisibleRows.map((r) => String(r.period)) : []),
    [viewMode, paginatedVisibleRows]
  );

  const { focusedRowId: focusedScheduleRowId } = useTableKeyboardNavigation({
    rowIds: keyboardRowIds,
    enabled:
      viewMode === "MONTHLY" &&
      !activeEditCell &&
      !isPropertiesOpen &&
      activeCalcMenuCol === null,
    searchInputRef,
    onOpenRow: (id) => openPeekForPeriod(Number(id)),
    onToggleSelectRow: (id) => {
      const period = Number(id);
      const row = paginatedVisibleRows.find((r) => r.period === period);
      if (row && row.status !== "PAID") {
        togglePeriodSelection(period, false);
      }
    },
    onToggleShortcutsHelp: () => setShortcutsHelpOpen((prev) => !prev),
  });

  const handleExportCsv = useCallback(() => {
    if (viewMode === "YEARLY") {
      const { headers, rows } = buildYearlyScheduleCsvData(
        schedule.yearlySummary,
        isPrivacyMode
      );
      downloadUtf8Csv("skyone_lich_tra_no_theo_nam", headers, rows);
      showActionToast("Đã xuất CSV tổng hợp theo năm.");
      return;
    }
    const { headers, rows } = buildMonthlyScheduleCsvData(
      allOrderedFilteredRows,
      periodNotes,
      isPrivacyMode
    );
    downloadUtf8Csv("skyone_lich_tra_no_chi_tiet", headers, rows);
    showActionToast(`Đã xuất ${rows.length} kỳ ra tập tin CSV.`);
  }, [
    viewMode,
    schedule.yearlySummary,
    allOrderedFilteredRows,
    periodNotes,
    isPrivacyMode,
    showActionToast,
  ]);

  const renderStatusLabel = (row: MortgageScheduleRow) => {
    if (row.status === "PAID") {
      if (row.isVerified) {
        return (
          <span
            data-testid="installment-verified-badge"
            title={row.verifiedSource || "Đối soát sao kê ngân hàng"}
            className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 whitespace-nowrap"
          >
            <BadgeCheck className="w-3.5 h-3.5 shrink-0" />
            Đã xác thực
          </span>
        );
      }
      return (
        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 whitespace-nowrap">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          Đã đóng
        </span>
      );
    }
    if (row.status === "OVERDUE") {
      return (
        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-700 dark:text-rose-300 whitespace-nowrap">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          Quá hạn {Math.abs(row.daysUntilDue)}n
        </span>
      );
    }
    if (row.status === "DUE_SOON") {
      return (
        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700 dark:text-amber-300 whitespace-nowrap">
          <Clock className="w-3.5 h-3.5 shrink-0" />
          {row.daysUntilDue === 0 ? "Hôm nay" : `Còn ${row.daysUntilDue} ngày`}
        </span>
      );
    }
    return (
      <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">
        Chưa đến kỳ
      </span>
    );
  };

  const getStickyStyles = (
    colId: ScheduleColumnId,
    pin: "none" | "left" | "right",
    width: number,
    isHeaderOrFooter: boolean
  ): { style: React.CSSProperties; pinClass: string } => {
    const baseStyle: React.CSSProperties = {
      width: `${width}px`,
      minWidth: `${width}px`,
      maxWidth: `${width}px`,
    };
    if (pin === "left") {
      const left = pinOffsets.leftMap.get(colId) ?? CHECKBOX_COL_WIDTH;
      const isEdge = pinOffsets.lastLeftPinnedId === colId;
      return {
        style: { ...baseStyle, position: "sticky", left: `${left}px` },
        pinClass: `${isHeaderOrFooter ? "z-20" : "z-[5]"} ${
          isEdge
            ? "shadow-[2px_0_4px_-2px_rgba(15,23,42,0.14)] dark:shadow-[2px_0_6px_-2px_rgba(0,0,0,0.45)]"
            : ""
        }`,
      };
    }
    if (pin === "right") {
      const right = pinOffsets.rightMap.get(colId) ?? 0;
      const isEdge = pinOffsets.firstRightPinnedId === colId;
      return {
        style: { ...baseStyle, position: "sticky", right: `${right}px` },
        pinClass: `${isHeaderOrFooter ? "z-20" : "z-[5]"} ${
          isEdge
            ? "shadow-[-2px_0_4px_-2px_rgba(15,23,42,0.14)] dark:shadow-[-2px_0_6px_-2px_rgba(0,0,0,0.45)]"
            : ""
        }`,
      };
    }
    return { style: baseStyle, pinClass: "" };
  };

  const getRowBgHexClass = (
    row: MortgageScheduleRow,
    isHighlighted: boolean,
    isPeeking: boolean,
    ov: MortgagePeriodCashflowOverride | undefined
  ) => {
    if (isHighlighted) {
      return "bg-blue-100 dark:bg-blue-950";
    }
    if (isPeeking) {
      return "bg-indigo-50 dark:bg-indigo-950/70";
    }
    if (row.disbursedInPeriod > 0 || ov || row.isCashflowOverridden) {
      return "bg-[#f5f7ff] dark:bg-[#151d36]";
    }
    if (row.status === "PAID") {
      return "bg-[#f7fcfa] dark:bg-[#0e201c]";
    }
    if (row.status === "OVERDUE") {
      return "bg-[#fff6f7] dark:bg-[#24131c]";
    }
    return "bg-white dark:bg-slate-900 group-hover/row:bg-slate-50 dark:group-hover/row:bg-slate-800/80";
  };

  // Render dynamic cell content (with Click-to-Edit when unlocked!)
  const renderBodyCellContent = (
    colId: ScheduleColumnId,
    row: MortgageScheduleRow,
    ov: MortgagePeriodCashflowOverride | undefined
  ) => {
    const hasPersonalNote = Boolean(periodNotes[row.period]?.trim());
    const isEditingThis = (field: EditableCellField) =>
      !isCashflowLocked &&
      activeEditCell?.period === row.period &&
      activeEditCell?.field === field;
    const isCellFlashed = (field: EditableCellField) =>
      isScheduleFlashed(createSavedFlashKey(row.period, field));

    switch (colId) {
      case "period":
        return (
          <div className="flex items-center justify-between gap-1.5 min-w-0">
            <div className="min-w-0 tabular-nums leading-tight">
              <div className="font-extrabold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                <HighlightText text={`#${row.period}`} query={searchQuery} />
                {row.period <= 3 && (
                  <span className="ml-1 text-[10px] font-medium text-slate-500 dark:text-slate-400">
                    · Đợt 1
                  </span>
                )}
              </div>
              {(row.isCashflowOverridden || hasPersonalNote) && (
                <span
                  title={row.overrideNote || periodNotes[row.period] || "Đã chỉnh tay"}
                  className="block text-[10px] font-semibold text-indigo-700 dark:text-indigo-300 truncate mt-0.5"
                >
                  {[
                    row.isCashflowOverridden ? "Chỉnh tay" : null,
                    hasPersonalNote ? "Ghi chú" : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => openPeekForPeriod(row.period)}
              title={`Mở chi tiết kỳ #${row.period}`}
              aria-label={`Mở chi tiết kỳ ${row.period}`}
              data-testid={`open-side-peek-${row.period}`}
              className="opacity-0 group-hover/row:opacity-100 focus:opacity-100 p-1 rounded text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-slate-200/60 dark:hover:bg-slate-700/60 transition-opacity cursor-pointer shrink-0"
            >
              <PanelRightOpen className="w-3.5 h-3.5" />
            </button>
          </div>
        );

      case "dueDate":
        if (isEditingThis("dueDate")) {
          return (
            <div data-no-row-peek="true" className="inline-flex items-center gap-1">
              <input
                autoFocus
                type="date"
                aria-label={`Ngày trả kỳ ${row.period}`}
                aria-invalid={row.isDateOrderInvalid}
                data-testid={`schedule-paid-date-input-${row.period}`}
                value={editDraftValue}
                onChange={(e) => setEditDraftValue(e.target.value)}
                onBlur={() => {
                  if (!skipNextBlurCommitRef.current) {
                    commitCellEdit(row.period, "dueDate", editDraftValue);
                  }
                  skipNextBlurCommitRef.current = false;
                  setActiveEditCell(null);
                }}
                onKeyDown={(e) => handleInlineEditKeyDown(e, row, "dueDate")}
                className="w-full max-w-[122px] h-7 px-1.5 rounded border border-blue-500 bg-white dark:bg-slate-900 text-xs font-bold tabular-nums text-slate-900 dark:text-slate-100 outline-none ring-2 ring-blue-500/20"
              />
              <InlineConfirmButtons
                onConfirm={() => {
                  skipNextBlurCommitRef.current = true;
                  commitCellEdit(row.period, "dueDate", editDraftValue);
                  setActiveEditCell(null);
                }}
                onCancel={() => {
                  skipNextBlurCommitRef.current = true;
                  setActiveEditCell(null);
                }}
              />
            </div>
          );
        }
        return (
          <div
            data-no-row-peek={!isCashflowLocked ? "true" : undefined}
            onClick={() => {
              if (!isCashflowLocked) openInlineEditCell(row, "dueDate");
            }}
            title={!isCashflowLocked ? "Bấm để sửa ngày trả tại chỗ" : undefined}
            className={
              !isCashflowLocked
                ? `cursor-text rounded px-1 -mx-1 py-0.5 inline-flex items-center gap-1 transition-all duration-200 ${
                    isCellFlashed("dueDate")
                      ? "bg-emerald-50 dark:bg-emerald-950/60 ring-1 ring-emerald-400/70 border-b border-dashed border-emerald-500"
                      : "hover:bg-indigo-50/80 dark:hover:bg-indigo-950/50 border-b border-dashed border-indigo-300/80 dark:border-indigo-700/80"
                  }`
                : ""
            }
          >
            {isCellFlashed("dueDate") && (
              <Check
                className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0"
                aria-label="Đã lưu"
              />
            )}
            <span className="text-slate-700 dark:text-slate-300 tabular-nums whitespace-nowrap">
              <HighlightText
                text={formatDateVN(ov?.paidAt || row.dueDate)}
                query={searchQuery}
              />
            </span>
            {row.isDateOrderInvalid && (
              <span className="block text-[10px] font-bold text-rose-600 dark:text-rose-400">
                Sau {formatDateVN(row.interestStartDate)}
              </span>
            )}
          </div>
        );

      case "stage":
        return (
          <span
            className={`text-[11px] font-bold whitespace-nowrap ${
              row.stage === "FIXED"
                ? "text-blue-700 dark:text-blue-300"
                : "text-amber-700 dark:text-amber-300"
            }`}
          >
            <HighlightText
              text={row.stage === "FIXED" ? "Cố định" : "Thả nổi"}
              query={searchQuery}
            />
          </span>
        );

      case "appliedRate":
        if (isEditingThis("appliedRate")) {
          return (
            <div data-no-row-peek="true" className="inline-flex items-center justify-end gap-1">
              <input
                autoFocus
                type="number"
                step="0.05"
                min={0}
                max={35}
                aria-label={`Lãi suất kỳ ${row.period}`}
                value={editDraftValue}
                onFocus={(e) => e.target.select()}
                onChange={(e) => setEditDraftValue(e.target.value)}
                onBlur={() => {
                  if (!skipNextBlurCommitRef.current) {
                    commitCellEdit(row.period, "appliedRate", editDraftValue);
                  }
                  skipNextBlurCommitRef.current = false;
                  setActiveEditCell(null);
                }}
                onKeyDown={(e) => handleInlineEditKeyDown(e, row, "appliedRate")}
                className="w-16 h-7 px-1.5 rounded border border-blue-500 bg-white dark:bg-slate-900 text-right font-bold tabular-nums text-slate-900 dark:text-slate-100 outline-none ring-2 ring-blue-500/20"
              />
              <InlineConfirmButtons
                onConfirm={() => {
                  skipNextBlurCommitRef.current = true;
                  commitCellEdit(row.period, "appliedRate", editDraftValue);
                  setActiveEditCell(null);
                }}
                onCancel={() => {
                  skipNextBlurCommitRef.current = true;
                  setActiveEditCell(null);
                }}
              />
            </div>
          );
        }
        return (
          <div
            data-no-row-peek={!isCashflowLocked ? "true" : undefined}
            onClick={() => {
              if (!isCashflowLocked) openInlineEditCell(row, "appliedRate");
            }}
            title={!isCashflowLocked ? "Bấm để sửa lãi suất tại chỗ" : undefined}
            className={
              !isCashflowLocked
                ? `cursor-text rounded px-1 -mx-1 py-0.5 inline-flex items-center gap-1 transition-all duration-200 ${
                    isCellFlashed("appliedRate")
                      ? "bg-emerald-50 dark:bg-emerald-950/60 ring-1 ring-emerald-400/70 border-b border-dashed border-emerald-500"
                      : "hover:bg-indigo-50/80 dark:hover:bg-indigo-950/50 border-b border-dashed border-indigo-300/80 dark:border-indigo-700/80"
                  }`
                : ""
            }
          >
            {isCellFlashed("appliedRate") && (
              <Check
                className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0"
                aria-label="Đã lưu"
              />
            )}
            <span className="font-semibold text-slate-700 dark:text-slate-200 tabular-nums whitespace-nowrap">
              {row.appliedRate.toFixed(2)}%
              {row.isCustomRateAdjusted && (
                <span
                  title={row.rateNote || "Mốc điều chỉnh lãi suất ngân hàng"}
                  className="ml-1 text-[10px] text-indigo-600 dark:text-indigo-400 font-bold"
                >
                  *
                </span>
              )}
            </span>
          </div>
        );

      case "openingBalance":
        return (
          <span className="text-slate-600 dark:text-slate-300 tabular-nums whitespace-nowrap">
            {formatVNDMasked(row.openingBalance, isPrivacyMode, false)}
          </span>
        );

      case "principal":
        if (isEditingThis("principal")) {
          return (
            <div data-no-row-peek="true" className="inline-flex items-center justify-end gap-1">
              <input
                autoFocus
                type="number"
                min={0}
                step={10000}
                aria-label={`Trả gốc kỳ ${row.period}`}
                value={editDraftValue}
                onFocus={(e) => e.target.select()}
                onChange={(e) => setEditDraftValue(e.target.value)}
                onBlur={() => {
                  if (!skipNextBlurCommitRef.current) {
                    commitCellEdit(row.period, "principal", editDraftValue);
                  }
                  skipNextBlurCommitRef.current = false;
                  setActiveEditCell(null);
                }}
                onKeyDown={(e) => handleInlineEditKeyDown(e, row, "principal")}
                className="w-24 h-7 px-2 rounded border border-blue-500 bg-white dark:bg-slate-900 text-right font-bold text-blue-700 dark:text-blue-300 tabular-nums outline-none ring-2 ring-blue-500/20"
              />
              <InlineConfirmButtons
                onConfirm={() => {
                  skipNextBlurCommitRef.current = true;
                  commitCellEdit(row.period, "principal", editDraftValue);
                  setActiveEditCell(null);
                }}
                onCancel={() => {
                  skipNextBlurCommitRef.current = true;
                  setActiveEditCell(null);
                }}
              />
            </div>
          );
        }
        return (
          <div className="tabular-nums whitespace-nowrap">
            <span
              data-no-row-peek={!isCashflowLocked ? "true" : undefined}
              onClick={() => {
                if (!isCashflowLocked) openInlineEditCell(row, "principal");
              }}
              title={!isCashflowLocked ? "Bấm để sửa trả gốc tại chỗ" : undefined}
              className={`font-semibold text-blue-700 dark:text-blue-400 ${
                !isCashflowLocked
                  ? `cursor-text rounded px-1 -mx-1 py-0.5 inline-flex items-center gap-1 transition-all duration-200 ${
                      isCellFlashed("principal")
                        ? "bg-emerald-50 dark:bg-emerald-950/60 ring-1 ring-emerald-400/70 border-b border-dashed border-emerald-500"
                        : "hover:bg-blue-50 dark:hover:bg-blue-950/60 border-b border-dashed border-blue-400/70"
                    }`
                  : ""
              }`}
            >
              {isCellFlashed("principal") && (
                <Check
                  className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0"
                  aria-label="Đã lưu"
                />
              )}
              <span>{formatVNDMasked(row.principal, isPrivacyMode, false)}</span>
            </span>
            {row.prepaidInPeriod > 0 && (
              <span className="block text-[10px] text-emerald-700 dark:text-emerald-300 font-bold">
                +{formatShortVNDMasked(row.prepaidInPeriod, isPrivacyMode)} trước hạn
              </span>
            )}
          </div>
        );

      case "interest":
        if (isEditingThis("interest")) {
          return (
            <div data-no-row-peek="true" className="inline-flex items-center justify-end gap-1">
              <input
                autoFocus
                type="number"
                min={0}
                step={10000}
                aria-label={`Lãi trả nợ kỳ ${row.period}`}
                value={editDraftValue}
                onFocus={(e) => e.target.select()}
                onChange={(e) => setEditDraftValue(e.target.value)}
                onBlur={() => {
                  if (!skipNextBlurCommitRef.current) {
                    commitCellEdit(row.period, "interest", editDraftValue);
                  }
                  skipNextBlurCommitRef.current = false;
                  setActiveEditCell(null);
                }}
                onKeyDown={(e) => handleInlineEditKeyDown(e, row, "interest")}
                className="w-24 h-7 px-2 rounded border border-amber-500 bg-white dark:bg-slate-900 text-right font-bold text-amber-700 dark:text-amber-300 tabular-nums outline-none ring-2 ring-amber-500/20"
              />
              <InlineConfirmButtons
                onConfirm={() => {
                  skipNextBlurCommitRef.current = true;
                  commitCellEdit(row.period, "interest", editDraftValue);
                  setActiveEditCell(null);
                }}
                onCancel={() => {
                  skipNextBlurCommitRef.current = true;
                  setActiveEditCell(null);
                }}
              />
            </div>
          );
        }
        return (
          <div
            title={
              !isCashflowLocked
                ? "Bấm để sửa tiền lãi tại chỗ"
                : buildInterestFormulaTooltip(row)
            }
            className="tabular-nums whitespace-nowrap"
          >
            <span
              data-no-row-peek={!isCashflowLocked ? "true" : undefined}
              onClick={() => {
                if (!isCashflowLocked) openInlineEditCell(row, "interest");
              }}
              className={`font-semibold text-amber-700 dark:text-amber-300 ${
                !isCashflowLocked
                  ? `cursor-text rounded px-1 -mx-1 py-0.5 inline-flex items-center gap-1 transition-all duration-200 ${
                      isCellFlashed("interest")
                        ? "bg-emerald-50 dark:bg-emerald-950/60 ring-1 ring-emerald-400/70 border-b border-dashed border-emerald-500"
                        : "hover:bg-amber-50 dark:hover:bg-amber-950/60 border-b border-dashed border-amber-400/70"
                    }`
                  : ""
              }`}
            >
              {isCellFlashed("interest") && (
                <Check
                  className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0"
                  aria-label="Đã lưu"
                />
              )}
              <span>{formatVNDMasked(row.interest, isPrivacyMode, false)}</span>
            </span>
            <span
              className={`block text-[10px] font-medium mt-0.5 tabular-nums ${
                row.isDateOrderInvalid
                  ? "text-rose-600 dark:text-rose-400 font-bold"
                  : "text-slate-500 dark:text-slate-400"
              }`}
            >
              {row.isDateOrderInvalid
                ? "Ngày lỗi (0 ngày)"
                : `${row.dayCountUsed} ngày`}
            </span>
          </div>
        );

      case "totalPayment":
        return (
          <span className="font-black text-slate-900 dark:text-slate-100 tabular-nums whitespace-nowrap">
            {formatVNDMasked(row.totalPayment, isPrivacyMode, false)}
          </span>
        );

      case "closingBalance":
        return (
          <div className="text-slate-700 dark:text-slate-300 tabular-nums whitespace-nowrap">
            <div>{formatVNDMasked(row.closingBalance, isPrivacyMode, false)}</div>
            {row.disbursedInPeriod > 0 && (
              <div
                data-testid={`schedule-disbursement-note-${row.period}`}
                className="text-[10px] font-bold text-indigo-700 dark:text-indigo-300 mt-0.5"
              >
                +Giải ngân {formatShortVNDMasked(row.disbursedInPeriod, isPrivacyMode)}
              </div>
            )}
          </div>
        );

      case "status":
        return renderStatusLabel(row);

      case "actions": {
        const handleCopySummary = () => {
          if (typeof navigator === "undefined" || !navigator.clipboard) return;
          const summaryText = `Kỳ #${row.period} (${formatDateVN(ov?.paidAt || row.dueDate)}) · Tổng đóng ${formatVNDMasked(row.totalPayment, isPrivacyMode)}`;
          void navigator.clipboard.writeText(summaryText).then(() => {
            showActionToast(`Đã sao chép tóm tắt kỳ #${row.period}.`);
          });
        };

        const menuItems: RowActionMenuItem[] = [
          {
            id: "view-details",
            label: "Xem chi tiết kỳ",
            icon: Eye,
            onClick: () => openPeekForPeriod(row.period),
            testId: `schedule-row-view-${row.period}`,
          },
          {
            id: "edit-cashflow",
            label: isCashflowLocked
              ? "Mở khóa & sửa dòng tiền"
              : "Sửa dòng tiền kỳ này",
            icon: Pencil,
            onClick: () => {
              if (isCashflowLocked) {
                onSetCashflowLocked(false);
              }
              openPeekForPeriod(row.period, "edit");
            },
          },
          {
            id: "edit-note",
            label: hasPersonalNote
              ? "Sửa ghi chú cá nhân"
              : "Thêm ghi chú cá nhân",
            icon: FileText,
            onClick: () => openPeekForPeriod(row.period, "note"),
          },
          {
            id: "copy-summary",
            label: "Sao chép tóm tắt kỳ",
            icon: Copy,
            separatorBefore: true,
            onClick: handleCopySummary,
          },
          {
            id: "locate-row",
            label: "Định vị trên bảng",
            icon: Crosshair,
            onClick: () => jumpToPeriod(row.period),
          },
        ];

        if (!isCashflowLocked && ov) {
          menuItems.push({
            id: "restore-default",
            label: "Khôi phục mặc định kỳ này",
            icon: RotateCcw,
            tone: "danger",
            separatorBefore: true,
            onClick: () => clearOverride(row.period),
          });
        }

        return (
          <RowActionMenu
            menuAriaLabel={`Thao tác cho kỳ #${row.period}`}
            primaryAction={
              row.status === "PAID"
                ? {
                    label: "Hoàn tác",
                    icon: Undo2,
                    tone: "default",
                    title: `Hoàn tác xác nhận kỳ #${row.period}`,
                    onClick: () => onUndoPeriod(row.period),
                  }
                : {
                    label: "Đóng kỳ",
                    icon: CheckCircle2,
                    tone: "blue",
                    title: `Xác nhận đóng kỳ #${row.period}`,
                    onClick: () => onOpenConfirmPeriods([row.period]),
                  }
            }
            menuItems={menuItems}
          />
        );
      }
    }
  };

  const scheduleRowPyClass =
    prefs.density === "CONDENSED"
      ? "py-1.5"
      : prefs.density === "RELAXED"
      ? "py-3.5"
      : "py-2.5";

  const scheduleDensityMeta = TABLE_DENSITY_META[prefs.density];

  const renderScheduleRow = (row: MortgageScheduleRow) => {
    const isChecked = selectedPeriods.includes(row.period);
    const isHighlighted = highlightedPeriod === row.period;
    const isPeeking = activePeekPeriod === row.period;
    const isKeyboardFocused = focusedScheduleRowId === String(row.period);
    const ov = overrideMap.get(row.period);
    const rowBgClass = getRowBgHexClass(row, isHighlighted, isPeeking, ov);

    return (
      <tr
        key={row.period}
        ref={(el) => {
          rowRefs.current[row.period] = el;
        }}
        onClick={(e) => handleRowClickForPeek(e, row.period)}
        className={`group/row transition-colors cursor-pointer ${scheduleDensityMeta.rowClassName} ${rowBgClass} ${
          isHighlighted
            ? "ring-1 ring-inset ring-blue-400"
            : isKeyboardFocused
            ? "ring-2 ring-inset ring-blue-500/75"
            : ""
        }`}
      >
        <SelectionRowCell
          checked={isChecked}
          disabled={row.status === "PAID"}
          onToggle={(shiftKey) => togglePeriodSelection(row.period, shiftKey)}
          ariaLabel={`Chọn kỳ ${row.period}`}
          style={{
            width: `${CHECKBOX_COL_WIDTH}px`,
            minWidth: `${CHECKBOX_COL_WIDTH}px`,
            ...(hasLeftPinned ? { position: "sticky", left: 0 } : {}),
          }}
          paddingClassName={`${scheduleRowPyClass} pl-4 pr-2`}
          className={`${rowBgClass} ${hasLeftPinned ? "z-[5]" : ""}`}
        />

        {visibleColumns.map((col, colIdx) => {
          const meta = SCHEDULE_COLUMN_METAS[col.id];
          const { style, pinClass } = getStickyStyles(
            col.id,
            col.pin,
            col.width,
            false
          );
          const isLast = colIdx === visibleColumns.length - 1;
          return (
            <td
              key={col.id}
              style={style}
              className={`${scheduleRowPyClass} px-2 ${isLast ? "pr-4" : ""} ${
                meta.align === "right" ? "text-right" : "text-left"
              } ${rowBgClass} ${pinClass}`}
            >
              {renderBodyCellContent(col.id, row, ov)}
            </td>
          );
        })}
      </tr>
    );
  };

  // Unlock Status & Undo Banner
  const renderLockNoticeBanner = (compactMode: boolean) => {
    if (!isCashflowLocked) {
      return (
        <div className="space-y-2">
          <div className="rounded-lg bg-indigo-50/70 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 px-3 py-2 text-xs text-indigo-950 dark:text-indigo-100 flex flex-wrap items-center justify-between gap-2 tabular-nums">
            <span>
              Đang mở khóa sửa tại chỗ: bấm vào ô <strong>Ngày trả</strong>,{" "}
              <strong>Lãi suất</strong>, <strong>Trả Gốc</strong> hoặc{" "}
              <strong>Trả Lãi</strong> để nhập trực tiếp (hỗ trợ{" "}
              <strong>Tab / Enter / Esc</strong>).
            </span>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {lastSavedFeedback && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-100/90 dark:bg-emerald-950/80 border border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-200 text-[11px] font-bold">
                  <Check className="w-3 h-3 shrink-0" />
                  <span>{lastSavedFeedback.label}</span>
                </span>
              )}
              {!compactMode && (
                <>
                  <button
                    type="button"
                    disabled={undoStack.length === 0}
                    onClick={handleUndoOverride}
                    data-testid="inline-undo-btn"
                    title="Hoàn tác bước sửa vừa rồi (Ctrl+Z)"
                    className="px-2 py-1 rounded border border-indigo-300 dark:border-indigo-700 bg-white dark:bg-slate-900 text-indigo-800 dark:text-indigo-200 disabled:opacity-40 disabled:cursor-not-allowed text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Undo2 className="w-3 h-3" />
                    <span>Hoàn tác ({undoStack.length})</span>
                  </button>
                  <button
                    type="button"
                    disabled={redoStack.length === 0}
                    onClick={handleRedoOverride}
                    data-testid="inline-redo-btn"
                    title="Làm lại bước sửa (Ctrl+Y)"
                    className="px-2 py-1 rounded border border-indigo-300 dark:border-indigo-700 bg-white dark:bg-slate-900 text-indigo-800 dark:text-indigo-200 disabled:opacity-40 disabled:cursor-not-allowed text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Redo2 className="w-3 h-3" />
                    <span>Làm lại</span>
                  </button>
                </>
              )}
              <span className="font-bold">
                {draftOverrides.length} kỳ chỉnh tay
                {interestDelta !== 0 && (
                  <span
                    className={`ml-1.5 ${
                      interestDelta < 0
                        ? "text-emerald-700 dark:text-emerald-300"
                        : "text-amber-700 dark:text-amber-300"
                    }`}
                  >
                    · Lãi {interestDelta > 0 ? "+" : "-"}
                    {formatVNDMasked(Math.abs(interestDelta), isPrivacyMode)}
                  </span>
                )}
              </span>
            </div>
          </div>

          {invalidDateRows.length > 0 && (
            <div
              role="alert"
              data-testid="schedule-invalid-date-alert"
              className="rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 px-3 py-2 text-xs text-rose-800 dark:text-rose-200 flex items-start gap-2 tabular-nums"
            >
              <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
              <div>
                <span className="font-extrabold">Phát hiện ngày trả không hợp lệ: </span>
                {invalidDateRows
                  .slice(0, 3)
                  .map(
                    (r) =>
                      `Kỳ #${r.period} phải sau ${formatDateVN(r.interestStartDate)}`
                  )
                  .join(" · ")}
                {invalidDateRows.length > 3 && ` (+${invalidDateRows.length - 3} kỳ khác)`}. Vui lòng chỉnh lại ngày trước khi lưu.
              </div>
            </div>
          )}
        </div>
      );
    }

    if (compactMode) return null;

    return (
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400 pt-0.5">
        <span className="inline-flex items-center gap-1.5">
          <Lock className="w-3.5 h-3.5 shrink-0" />
          <span>
            Đang khóa chỉnh tay từng kỳ để bảo vệ đối soát sao kê BIDV. Bấm vào một kỳ bất kỳ để mở chi tiết &amp; ghi chú.
            {(contract.periodOverrides || []).length > 0 && (
              <strong className="ml-1 text-indigo-700 dark:text-indigo-300">
                ({contract.periodOverrides!.length} kỳ đang dùng số điều chỉnh)
              </strong>
            )}
          </span>
        </span>
        {viewMode === "YEARLY" && (
          <span>Bấm vào bất kỳ năm nào bên dưới để xem chi tiết từng tháng của năm đó.</span>
        )}
      </div>
    );
  };

  // Desktop Monthly Table
  const renderDesktopMonthlyTable = () => (
    <div
      className={`hidden md:flex flex-col bg-white dark:bg-slate-900 rounded-xl border border-[#DCE4EE] dark:border-slate-800 shadow-xs overflow-hidden ${
        prefs.isExpanded ? "flex-1 min-h-0" : ""
      }`}
    >
      <div
        className={`overflow-auto flex-1 ${
          prefs.isExpanded ? "min-h-0" : "max-h-[620px]"
        }`}
      >
        <table
          style={{ minWidth: `${totalTableMinWidth}px` }}
          className="w-full text-left border-collapse text-xs table-fixed"
        >
          <thead className="bg-slate-50 dark:bg-slate-800 sticky top-0 z-15 border-b border-[#DCE4EE] dark:border-slate-700 text-slate-600 dark:text-slate-300 font-bold">
            <tr>
              <SelectionHeaderCell
                checked={allVisibleUnpaidSelected}
                indeterminate={someVisibleUnpaidSelected}
                disabled={visibleUnpaidPeriods.length === 0}
                onToggleAll={toggleSelectAllVisibleUnpaid}
                title="Chọn / bỏ chọn tất cả kỳ chưa đóng đang hiển thị (Shift+Click chọn dải kỳ)"
                ariaLabel="Chọn tất cả kỳ chưa đóng"
                style={{
                  width: `${CHECKBOX_COL_WIDTH}px`,
                  minWidth: `${CHECKBOX_COL_WIDTH}px`,
                  ...(hasLeftPinned ? { position: "sticky", left: 0 } : {}),
                }}
                paddingClassName="py-3 pl-4 pr-2"
                className={`bg-slate-50 dark:bg-slate-800 ${
                  hasLeftPinned ? "z-20" : ""
                }`}
              />

              {visibleColumns.map((col, colIdx) => {
                const meta = SCHEDULE_COLUMN_METAS[col.id];
                const { style, pinClass } = getStickyStyles(
                  col.id,
                  col.pin,
                  col.width,
                  true
                );
                const isLast = colIdx === visibleColumns.length - 1;
                const sortIdx = meta.sortField
                  ? sortRules.findIndex((s) => s.field === meta.sortField)
                  : -1;
                const activeSort = sortIdx >= 0 ? sortRules[sortIdx] : null;

                return (
                  <SortableHeaderCell
                    key={col.id}
                    label={meta.label}
                    align={meta.align}
                    sortable={Boolean(meta.sortField)}
                    active={Boolean(activeSort)}
                    direction={activeSort?.direction || "asc"}
                    sortPriority={sortRules.length > 1 && sortIdx >= 0 ? sortIdx + 1 : undefined}
                    onSort={
                      meta.sortField
                        ? () => handleAddOrToggleSort(meta.sortField!, undefined, false)
                        : undefined
                    }
                    title={
                      meta.sortField
                        ? `Sắp xếp theo ${meta.label}`
                        : meta.label
                    }
                    style={style}
                    paddingClassName={`relative py-2.5 px-2.5 ${isLast ? "pr-4" : ""}`}
                    className={`bg-slate-50 dark:bg-slate-800 ${pinClass}`}
                  >
                    {/* Column Width Resize Handle */}
                    <span
                      role="separator"
                      aria-orientation="vertical"
                      aria-label={`Chỉnh độ rộng cột ${meta.label}`}
                      onMouseDown={(e) => startResizeColumn(e, col.id, col.width)}
                      className="absolute right-0 top-1.5 bottom-1.5 w-1.5 cursor-col-resize rounded-full hover:bg-blue-500/50 active:bg-blue-600 transition-colors"
                    />
                  </SortableHeaderCell>
                );
              })}
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {filteredRows.length === 0 ? (
              <tr>
                <td colSpan={visibleColumns.length + 1}>
                  <TableEmptyState
                    mode={filters.length > 0 || searchQuery ? "filtered" : "empty"}
                    searchQuery={searchQuery}
                    title={
                      filters.length > 0 || searchQuery
                        ? "Không tìm thấy kỳ trả nợ phù hợp"
                        : "Chưa có dữ liệu lịch trả nợ"
                    }
                    onResetFilters={
                      filters.length > 0 || searchQuery ? handleClearAllFilters : undefined
                    }
                    accentTone="blue"
                  />
                </td>
              </tr>
            ) : prefs.groupBy === "NONE" ? (
              paginatedOrderedRows.map((row) => renderScheduleRow(row))
            ) : (
              paginatedGroupSegments.map(({ group, rows }) => {
                const isCollapsed = prefs.collapsedGroups.includes(group.key);
                return (
                  <React.Fragment key={group.key}>
                    <tr
                      data-testid={`schedule-group-header-${group.key}`}
                      onClick={() => toggleGroupCollapse(group.key)}
                      className="bg-slate-100/80 dark:bg-slate-800/75 hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer transition-colors"
                    >
                      <td colSpan={visibleColumns.length + 1} className="py-2 px-4">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="inline-flex items-center gap-2 font-extrabold text-slate-900 dark:text-slate-100">
                            {isCollapsed ? (
                              <ChevronRight className="w-4 h-4 text-slate-500 shrink-0" />
                            ) : (
                              <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
                            )}
                            <span>{group.label}</span>
                            {group.sublabel && (
                              <span className="font-semibold text-slate-500 dark:text-slate-400">
                                · {group.sublabel}
                              </span>
                            )}
                            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                              · {group.rows.length} kỳ
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] tabular-nums">
                            <span className="text-slate-500 dark:text-slate-400">
                              TB lãi suất{" "}
                              <strong className="text-slate-800 dark:text-slate-200">
                                {group.avgRate.toFixed(2)}%
                              </strong>
                            </span>
                            <span className="text-slate-500 dark:text-slate-400">
                              Gốc{" "}
                              <strong className="text-blue-700 dark:text-blue-400">
                                {formatVNDMasked(group.principalSum, isPrivacyMode)}
                              </strong>
                            </span>
                            <span className="text-slate-500 dark:text-slate-400">
                              Lãi{" "}
                              <strong className="text-amber-700 dark:text-amber-300">
                                {formatVNDMasked(group.interestSum, isPrivacyMode)}
                              </strong>
                            </span>
                            <span className="text-slate-500 dark:text-slate-400">
                              Tổng{" "}
                              <strong className="text-slate-900 dark:text-slate-100">
                                {formatVNDMasked(group.totalPaymentSum, isPrivacyMode)}
                              </strong>
                            </span>
                          </div>
                        </div>
                      </td>
                    </tr>
                    {!isCollapsed && rows.map((row) => renderScheduleRow(row))}
                  </React.Fragment>
                );
              })
            )}
          </tbody>

          {/* Sticky Calculate Footer Row */}
          {filteredRows.length > 0 && (
            <tfoot className="sticky bottom-0 z-15 bg-slate-50 dark:bg-slate-800 border-t-2 border-[#DCE4EE] dark:border-slate-700 text-[11px] tabular-nums">
              <tr ref={calcMenuAnchorRef} data-testid="schedule-calculate-row">
                <td
                  style={{
                    width: `${CHECKBOX_COL_WIDTH}px`,
                    minWidth: `${CHECKBOX_COL_WIDTH}px`,
                    ...(hasLeftPinned ? { position: "sticky", left: 0 } : {}),
                  }}
                  title={
                    selectedPeriods.length > 0
                      ? `Đang tính theo ${calculateTargetRows.length} kỳ được chọn`
                      : `Đang tính theo ${calculateTargetRows.length} kỳ đang lọc`
                  }
                  className={`py-2.5 pl-4 pr-2 font-extrabold text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800 ${
                    hasLeftPinned ? "z-20" : ""
                  }`}
                >
                  Σ
                </td>

                {visibleColumns.map((col, colIdx) => {
                  const meta = SCHEDULE_COLUMN_METAS[col.id];
                  const mode = prefs.calculateModes[col.id] || "NONE";
                  const canConfigure = meta.allowedCalcs.length > 1;
                  const isMenuOpen = activeCalcMenuCol === col.id;
                  const formattedVal = formatCalculateValue(
                    calculateTargetRows,
                    col.id,
                    mode,
                    isPrivacyMode
                  );
                  const { style, pinClass } = getStickyStyles(
                    col.id,
                    col.pin,
                    col.width,
                    true
                  );
                  const isLast = colIdx === visibleColumns.length - 1;

                  return (
                    <td
                      key={col.id}
                      style={style}
                      className={`relative py-2 px-2 bg-slate-50 dark:bg-slate-800 ${
                        isLast ? "pr-4" : ""
                      } ${meta.align === "right" ? "text-right" : "text-left"} ${pinClass}`}
                    >
                      {col.id === "period" ? (
                        <button
                          type="button"
                          onClick={() =>
                            setActiveCalcMenuCol((prev) =>
                              prev === col.id ? null : col.id
                            )
                          }
                          className="inline-flex items-center gap-1 font-bold text-slate-700 dark:text-slate-200 hover:text-blue-700 dark:hover:text-blue-300 cursor-pointer whitespace-nowrap"
                        >
                          <span>
                            {selectedPeriods.length > 0
                              ? `Chọn ${calculateTargetRows.length}`
                              : mode === "COUNT"
                              ? `${calculateTargetRows.length} kỳ`
                              : "Tính toán"}
                          </span>
                          <ChevronDown className="w-3 h-3 text-slate-400" />
                        </button>
                      ) : canConfigure ? (
                        <button
                          type="button"
                          onClick={() =>
                            setActiveCalcMenuCol((prev) =>
                              prev === col.id ? null : col.id
                            )
                          }
                          data-testid={`calculate-cell-${col.id}`}
                          className={`w-full inline-flex items-center gap-1 cursor-pointer rounded px-1 py-0.5 transition-colors hover:bg-slate-200/70 dark:hover:bg-slate-700/70 ${
                            meta.align === "right" ? "justify-end" : "justify-start"
                          }`}
                        >
                          {mode === "NONE" ? (
                            <span className="text-slate-400 dark:text-slate-500 font-medium">
                              Tính +
                            </span>
                          ) : (
                            <span
                              className={`flex flex-col leading-tight ${
                                meta.align === "right" ? "items-end" : "items-start"
                              }`}
                            >
                              <span className="text-[9px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                                {CALCULATE_MODE_SHORT[mode]}
                              </span>
                              <strong
                                className={`whitespace-nowrap ${
                                  col.id === "principal"
                                    ? "text-blue-700 dark:text-blue-400"
                                    : col.id === "interest"
                                    ? "text-amber-700 dark:text-amber-300"
                                    : "text-slate-900 dark:text-slate-100"
                                }`}
                              >
                                {formattedVal}
                              </strong>
                            </span>
                          )}
                        </button>
                      ) : col.id === "actions" ? (
                        <span className="text-[10px] text-slate-400 dark:text-slate-500 font-medium whitespace-nowrap">
                          {selectedPeriods.length > 0
                            ? `${calculateTargetRows.length} kỳ chọn`
                            : "Theo bộ lọc"}
                        </span>
                      ) : null}

                      {isMenuOpen && canConfigure && (
                        <div
                          role="menu"
                          className={`absolute bottom-full mb-1.5 z-30 w-36 rounded-lg border border-[#DCE4EE] dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl py-1 text-left ${
                            meta.align === "right" ? "right-1" : "left-1"
                          }`}
                        >
                          {meta.allowedCalcs.map((optionMode: CalculateMode) => {
                            const selected = mode === optionMode;
                            return (
                              <button
                                key={optionMode}
                                type="button"
                                onClick={() => {
                                  setPrefs((prev) => ({
                                    ...prev,
                                    calculateModes: {
                                      ...prev.calculateModes,
                                      [col.id]: optionMode,
                                    },
                                  }));
                                  setActiveCalcMenuCol(null);
                                }}
                                className={`w-full px-3 py-1.5 text-[11px] flex items-center justify-between cursor-pointer ${
                                  selected
                                    ? "bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-bold"
                                    : "text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 font-medium"
                                }`}
                              >
                                <span>{CALCULATE_MODE_LABELS[optionMode]}</span>
                                {selected && <BadgeCheck className="w-3 h-3" />}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </td>
                  );
                })}
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      {allOrderedFilteredRows.length > 0 && (
        <TablePagination
          totalItems={allOrderedFilteredRows.length}
          currentPage={currentPage}
          totalPages={totalPages}
          pageSize={pageSize}
          onPageChange={setCurrentPage}
          onPageSizeChange={setPageSize}
          itemLabel="kỳ"
          accentTone="blue"
          ariaLabel="Phân trang lịch trả nợ"
        />
      )}
    </div>
  );

  // Mobile Touch Card Stack
  const renderMobileCards = () => (
    <div className="md:hidden space-y-2.5 overflow-y-auto pb-16">
      {filteredRows.length > 0 && (
        <div className="rounded-xl border border-[#DCE4EE] dark:border-slate-800 bg-slate-50 dark:bg-slate-800/70 px-3.5 py-2.5 text-[11px] tabular-nums flex flex-wrap items-center justify-between gap-2">
          <span className="font-bold text-slate-700 dark:text-slate-200">
            {selectedPeriods.length > 0
              ? `Đang chọn ${calculateTargetRows.length} kỳ`
              : `Tổng ${calculateTargetRows.length} kỳ lọc`}
          </span>
          <span className="font-extrabold text-slate-900 dark:text-slate-100">
            {formatVNDMasked(
              calculateTargetRows.reduce((s, r) => s + r.totalPayment, 0),
              isPrivacyMode
            )}
          </span>
        </div>
      )}

      {allOrderedFilteredRows.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-[#DCE4EE] dark:border-slate-800">
          <TableEmptyState
            mode={filters.length > 0 || searchQuery ? "filtered" : "empty"}
            searchQuery={searchQuery}
            title={
              filters.length > 0 || searchQuery
                ? "Không tìm thấy kỳ trả nợ phù hợp"
                : "Chưa có dữ liệu lịch trả nợ"
            }
            onResetFilters={
              filters.length > 0 || searchQuery ? handleClearAllFilters : undefined
            }
            accentTone="blue"
            compact
          />
        </div>
      ) : (
        paginatedOrderedRows.map((row) => {
          const isChecked = selectedPeriods.includes(row.period);
          const isHighlighted = highlightedPeriod === row.period;
          const ov = overrideMap.get(row.period);
          return (
            <div
              key={row.period}
              ref={(el) => {
                rowRefs.current[row.period] = el;
              }}
              className={`rounded-xl border p-3.5 space-y-2.5 bg-white dark:bg-slate-900 ${
                isHighlighted
                  ? "border-blue-500 ring-2 ring-blue-200 dark:ring-blue-800"
                  : row.disbursedInPeriod > 0
                  ? "border-indigo-300 dark:border-indigo-700 bg-indigo-50/30 dark:bg-indigo-950/30"
                  : ov || row.isCashflowOverridden
                  ? "border-indigo-300 dark:border-indigo-700 bg-indigo-50/20"
                  : row.status === "OVERDUE"
                  ? "border-rose-200 dark:border-rose-800 bg-rose-50/30 dark:bg-rose-950/30"
                  : "border-[#DCE4EE] dark:border-slate-800"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  {row.status !== "PAID" && (
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => togglePeriodSelection(row.period)}
                      aria-label={`Chọn kỳ ${row.period}`}
                      className="w-4 h-4 accent-blue-600"
                    />
                  )}
                  <div
                    onClick={() => openPeekForPeriod(row.period)}
                    className="cursor-pointer"
                  >
                    <span className="text-sm font-black text-slate-900 dark:text-slate-100 tabular-nums">
                      Kỳ <HighlightText text={`#${row.period}`} query={searchQuery} /> · Ngày trả{" "}
                      <HighlightText
                        text={formatDateVN(ov?.paidAt || row.dueDate)}
                        query={searchQuery}
                      />
                    </span>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                      <HighlightText
                        text={row.stage === "FIXED" ? "Lãi cố định" : "Lãi thả nổi"}
                        query={searchQuery}
                      />{" "}
                      · {row.appliedRate.toFixed(2)}%/năm
                      {row.isCashflowOverridden && (
                        <span className="ml-1.5 font-bold text-indigo-700 dark:text-indigo-300">
                          · Đã chỉnh tay
                        </span>
                      )}
                    </p>
                  </div>
                </div>
                {renderStatusLabel(row)}
              </div>

              {!isCashflowLocked && (
                <div className="space-y-1 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor={`mobile-paid-date-${row.period}`}
                      className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 shrink-0 inline-flex items-center gap-1"
                    >
                      <span>Ngày trả</span>
                      {isScheduleFlashed(createSavedFlashKey(row.period, "dueDate")) && (
                        <Check
                          className="w-3 h-3 text-emerald-600 dark:text-emerald-400"
                          aria-label="Đã lưu"
                        />
                      )}
                    </label>
                    <input
                      id={`mobile-paid-date-${row.period}`}
                      type="date"
                      aria-label={`Ngày trả kỳ ${row.period}`}
                      aria-invalid={row.isDateOrderInvalid}
                      value={ov?.paidAt || row.dueDate}
                      onChange={(e) => commitCellEdit(row.period, "dueDate", e.target.value)}
                      className={`min-h-[38px] px-2 rounded border bg-white dark:bg-slate-900 text-xs font-semibold tabular-nums transition-all ${
                        row.isDateOrderInvalid
                          ? "border-rose-500 text-rose-700 dark:text-rose-300"
                          : isScheduleFlashed(createSavedFlashKey(row.period, "dueDate"))
                          ? "border-emerald-500 ring-2 ring-emerald-500/20 text-slate-800 dark:text-slate-100"
                          : "border-indigo-300 dark:border-indigo-700 text-slate-800 dark:text-slate-100"
                      }`}
                    />
                  </div>
                </div>
              )}

              {row.disbursedInPeriod > 0 && (
                <div className="text-[11px] font-bold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 rounded-lg px-2.5 py-1.5 tabular-nums">
                  +Giải ngân trong kỳ: {formatVNDMasked(row.disbursedInPeriod, isPrivacyMode)}
                </div>
              )}

              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                <div>
                  <span className="text-[10px] text-slate-400 inline-flex items-center gap-1">
                    <span>Trả Gốc</span>
                    {isScheduleFlashed(createSavedFlashKey(row.period, "principal")) && (
                      <Check
                        className="w-3 h-3 text-emerald-600 dark:text-emerald-400"
                        aria-label="Đã lưu"
                      />
                    )}
                  </span>
                  {!isCashflowLocked ? (
                    <input
                      type="number"
                      min={0}
                      step={10000}
                      aria-label={`Trả gốc kỳ ${row.period}`}
                      defaultValue={ov?.principal !== undefined ? ov.principal : row.principal}
                      onBlur={(e) => commitCellEdit(row.period, "principal", e.target.value)}
                      className={`mt-0.5 w-full h-8 px-1.5 rounded border bg-white dark:bg-slate-900 font-bold text-blue-700 dark:text-blue-400 tabular-nums transition-all ${
                        isScheduleFlashed(createSavedFlashKey(row.period, "principal"))
                          ? "border-emerald-500 ring-2 ring-emerald-500/20"
                          : "border-blue-300 dark:border-blue-700"
                      }`}
                    />
                  ) : (
                    <span className="font-bold text-blue-700 dark:text-blue-400 tabular-nums block">
                      {formatVNDMasked(row.principal, isPrivacyMode)}
                    </span>
                  )}
                </div>
                <div title={buildInterestFormulaTooltip(row)}>
                  <span className="text-[10px] text-slate-400 inline-flex items-center gap-1">
                    <span>Trả Lãi</span>
                    {isScheduleFlashed(createSavedFlashKey(row.period, "interest")) && (
                      <Check
                        className="w-3 h-3 text-emerald-600 dark:text-emerald-400"
                        aria-label="Đã lưu"
                      />
                    )}
                  </span>
                  {!isCashflowLocked ? (
                    <input
                      type="number"
                      min={0}
                      step={10000}
                      aria-label={`Lãi trả nợ kỳ ${row.period}`}
                      defaultValue={ov?.interest !== undefined ? ov.interest : row.interest}
                      onBlur={(e) => commitCellEdit(row.period, "interest", e.target.value)}
                      className={`mt-0.5 w-full h-8 px-1.5 rounded border bg-white dark:bg-slate-900 font-bold text-amber-700 dark:text-amber-300 tabular-nums transition-all ${
                        isScheduleFlashed(createSavedFlashKey(row.period, "interest"))
                          ? "border-emerald-500 ring-2 ring-emerald-500/20"
                          : "border-amber-400 dark:border-amber-700"
                      }`}
                    />
                  ) : (
                    <span className="font-bold text-amber-700 dark:text-amber-300 tabular-nums block">
                      {formatVNDMasked(row.interest, isPrivacyMode)}
                    </span>
                  )}
                  <span
                    className={`block text-[10px] font-medium mt-0.5 tabular-nums ${
                      row.isDateOrderInvalid
                        ? "text-rose-600 dark:text-rose-400 font-bold"
                        : "text-slate-500 dark:text-slate-400"
                    }`}
                  >
                    {row.isDateOrderInvalid ? "Ngày lỗi (0 ngày)" : `${row.dayCountUsed} ngày`}
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-[10px] text-slate-400 block">Tổng đóng</span>
                  <span className="font-black text-slate-900 dark:text-slate-100 tabular-nums">
                    {formatVNDMasked(row.totalPayment, isPrivacyMode)}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => openPeekForPeriod(row.period)}
                  className="text-[11px] font-semibold text-blue-700 dark:text-blue-400 inline-flex items-center gap-1 cursor-pointer"
                >
                  <PanelRightOpen className="w-3.5 h-3.5" />
                  <span>
                    Chi tiết · Dư cuối {formatShortVNDMasked(row.closingBalance, isPrivacyMode)}
                  </span>
                </button>
                {row.status === "PAID" ? (
                  <button
                    type="button"
                    onClick={() => onUndoPeriod(row.period)}
                    className="min-h-[40px] px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold inline-flex items-center gap-1"
                  >
                    <Undo2 className="w-3.5 h-3.5" />
                    Hoàn tác
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onOpenConfirmPeriods([row.period])}
                    className="min-h-[40px] px-3.5 py-1.5 rounded-lg bg-[#1E3A8A] dark:bg-blue-600 text-white text-xs font-bold"
                  >
                    Xác nhận đóng
                  </button>
                )}
              </div>
            </div>
          );
        })
      )}
      {allOrderedFilteredRows.length > 0 && (
        <div className="rounded-xl border border-[#DCE4EE] dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <TablePagination
            totalItems={allOrderedFilteredRows.length}
            currentPage={currentPage}
            totalPages={totalPages}
            pageSize={pageSize}
            onPageChange={setCurrentPage}
            onPageSizeChange={setPageSize}
            itemLabel="kỳ"
            accentTone="blue"
            ariaLabel="Phân trang lịch trả nợ di động"
          />
        </div>
      )}
    </div>
  );

  // Yearly Table
  const renderYearlyTable = () => (
    <div
      className={`bg-white dark:bg-slate-900 rounded-xl border border-[#DCE4EE] dark:border-slate-800 shadow-xs overflow-hidden ${
        prefs.isExpanded ? "flex-1 min-h-0 flex flex-col" : ""
      }`}
    >
      <div className="overflow-auto flex-1">
        <table className="w-full min-w-[760px] text-left border-collapse text-xs">
          <thead className="sticky top-0 z-10">
            <tr className="bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-bold">
              <th className="py-3 px-4">Năm vay</th>
              <th className="py-3 px-3 text-right">Dư nợ đầu kỳ</th>
              <th className="py-3 px-3 text-right">Gốc trả</th>
              <th className="py-3 px-3 text-right">Lãi trả nợ</th>
              <th className="py-3 px-3 text-right">Tổng đóng</th>
              <th className="py-3 px-4 text-right">Dư nợ cuối kỳ &amp; Equity</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {schedule.yearlySummary.map((yr) => {
              const isCurrentYear = milestones.currentYearIndex === yr.yearIndex;
              const isFixedEndYear = milestones.fixedEndYearIndex === yr.yearIndex;
              const isEquity50Year = milestones.equity50YearIndex === yr.yearIndex;
              const disbursedAmt = disbursementByYear.get(yr.yearIndex) || 0;

              const markers: string[] = [];
              if (isCurrentYear) markers.push("Hiện tại");
              if (disbursedAmt > 0) {
                markers.push(`+Giải ngân ${formatShortVNDMasked(disbursedAmt, isPrivacyMode)}`);
              }
              if (isFixedEndYear) markers.push("Hết ưu đãi 5,5%");
              if (isEquity50Year) markers.push("Equity ≥50%");

              return (
                <tr
                  key={yr.yearIndex}
                  onClick={() => {
                    setViewMode("MONTHLY");
                    handleAddOrUpdateFilter("year", String(yr.yearIndex));
                  }}
                  title={`Xem chi tiết các tháng của ${yr.label}`}
                  className={`transition-colors cursor-pointer hover:bg-slate-50/90 dark:hover:bg-slate-800/50 ${
                    isCurrentYear ? "bg-blue-50/45 dark:bg-blue-950/30" : ""
                  }`}
                >
                  <td className="py-3 px-4 align-middle">
                    <div className="font-bold text-[#172B4D] dark:text-slate-100 whitespace-nowrap">
                      {yr.label}
                    </div>
                    {markers.length > 0 && (
                      <div className="text-[10px] font-semibold text-indigo-700 dark:text-indigo-300 mt-0.5 whitespace-nowrap">
                        {markers.join(" · ")}
                      </div>
                    )}
                  </td>
                  <td className="py-3 px-3 text-right font-medium text-slate-700 dark:text-slate-300 tabular-nums whitespace-nowrap">
                    {formatVNDMasked(yr.openingBalance, isPrivacyMode)}
                  </td>
                  <td className="py-3 px-3 text-right font-semibold text-[#2563EB] dark:text-blue-400 tabular-nums whitespace-nowrap">
                    {formatVNDMasked(yr.principalPaid, isPrivacyMode)}
                  </td>
                  <td className="py-3 px-3 text-right font-semibold text-amber-700 dark:text-amber-300 tabular-nums whitespace-nowrap">
                    {formatVNDMasked(yr.interestPaid, isPrivacyMode)}
                  </td>
                  <td className="py-3 px-3 text-right font-bold text-[#172B4D] dark:text-slate-100 tabular-nums whitespace-nowrap">
                    {formatVNDMasked(yr.totalPaid, isPrivacyMode)}
                  </td>
                  <td className="py-3 px-4 text-right tabular-nums whitespace-nowrap">
                    <div className="font-semibold text-[#A21CAF] dark:text-fuchsia-300">
                      {formatVNDMasked(yr.endingBalance, isPrivacyMode)}
                    </div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">
                      Equity {yr.equityPercent.toFixed(1)}%
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot className="sticky bottom-0 z-10">
            <tr className="bg-slate-50 dark:bg-slate-800 border-t border-slate-200 dark:border-slate-700 font-bold text-xs tabular-nums">
              <td className="py-3 px-4 text-[#172B4D] dark:text-slate-100 whitespace-nowrap">
                Tổng cộng ({schedule.yearlySummary.length} năm)
              </td>
              <td className="py-3 px-3 text-right text-slate-400">—</td>
              <td className="py-3 px-3 text-right text-[#2563EB] dark:text-blue-400 whitespace-nowrap">
                {formatVNDMasked(yearlyTotals.principalPaid, isPrivacyMode)}
              </td>
              <td className="py-3 px-3 text-right text-amber-700 dark:text-amber-300 whitespace-nowrap">
                {formatVNDMasked(yearlyTotals.interestPaid, isPrivacyMode)}
              </td>
              <td className="py-3 px-3 text-right text-[#172B4D] dark:text-slate-100 whitespace-nowrap">
                {formatVNDMasked(yearlyTotals.totalPaid, isPrivacyMode)}
              </td>
              <td className="py-3 px-4 text-right text-[#A21CAF] dark:text-fuchsia-300 whitespace-nowrap">
                {formatVNDMasked(yearlyTotals.endingBalance, isPrivacyMode)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );

  const renderEmptyRecovery = () => (
    <div
      data-testid="skyone-empty-schedule-recovery"
      className="bg-white dark:bg-slate-900 rounded-xl border border-[#DCE4EE] dark:border-slate-800 shadow-xs p-6 sm:p-8 text-center space-y-4"
    >
      <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 text-indigo-600 dark:text-indigo-300 flex items-center justify-center mx-auto">
        <Database className="w-6 h-6" />
      </div>
      <div className="max-w-lg mx-auto space-y-1.5">
        <h3 className="text-sm sm:text-base font-extrabold text-[#172B4D] dark:text-slate-100">
          Chưa thiết lập thông số Hợp đồng vay
        </h3>
        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
          Khoản vay đang ở trạng thái khởi tạo trống. Hãy thiết lập giá trị tài sản, dư nợ và
          lãi suất trong mục Hợp đồng để hệ thống tự động lập bảng dòng tiền chi tiết.
        </p>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
        {onOpenContractTab && (
          <button
            type="button"
            onClick={onOpenContractTab}
            className="min-h-[42px] px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <span>Thiết lập Hợp đồng ngay</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );

  const handleSavePeriodOverrideFromPeek = useCallback(
    (period: number, patch: ScheduleOverrideFormPatch) => {
      const existingOv = overrideMap.get(period);
      const paidAtChanged =
        Boolean(patch.paidAt) && patch.paidAt !== (existingOv?.paidAt || "");

      commitDraftMutation((prev) => {
        const map = new Map<number, MortgagePeriodCashflowOverride>(
          prev.map((ov) => [ov.period, { ...ov }])
        );
        const current = map.get(period) || { period };
        const updatedCurrent: MortgagePeriodCashflowOverride = {
          ...current,
          ...(patch.paidAt !== undefined ? { paidAt: patch.paidAt } : {}),
          ...(patch.appliedRate !== undefined
            ? { appliedRate: patch.appliedRate }
            : {}),
          ...(patch.principal !== undefined ? { principal: patch.principal } : {}),
          ...(patch.interest !== undefined ? { interest: patch.interest } : {}),
          note: patch.note,
        };
        if (hasAnyOverrideField(updatedCurrent)) {
          map.set(period, updatedCurrent);
        } else {
          map.delete(period);
        }

        if (paidAtChanged) {
          const nextPeriod = period + 1;
          const nextOv = map.get(nextPeriod);
          if (nextOv && nextOv.interest !== undefined) {
            const cleanedNext: MortgagePeriodCashflowOverride = {
              ...nextOv,
              interest: undefined,
            };
            if (hasAnyOverrideField(cleanedNext)) {
              map.set(nextPeriod, cleanedNext);
            } else {
              map.delete(nextPeriod);
            }
          }
        }
        return Array.from(map.values()).sort((a, b) => a.period - b.period);
      });
      markCellSaved(period, "principal");
    },
    [overrideMap, commitDraftMutation, markCellSaved]
  );

  const renderSidePeek = (splitEmbedded: boolean) => {
    if (splitEmbedded && !activePeekRow) return null;
    return (
      <ScheduleSidePeek
        row={activePeekRow}
        override={activePeekRow ? overrideMap.get(activePeekRow.period) : undefined}
        isPrivacyMode={isPrivacyMode}
        isCashflowLocked={isCashflowLocked}
        peekMode={peekMode}
        focusSection={peekFocusSection}
        isSplitEmbedded={splitEmbedded}
        canGoPrev={activePeekIndex > 0}
        canGoNext={activePeekIndex >= 0 && activePeekIndex < allOrderedFilteredRows.length - 1}
        personalNote={activePeekRow ? periodNotes[activePeekRow.period] || "" : ""}
        onSavePersonalNote={handleSavePersonalNote}
        onSavePeriodOverride={handleSavePeriodOverrideFromPeek}
        onClearPeriodOverride={clearOverride}
        onGoPrev={() => {
          if (activePeekIndex > 0) {
            openPeekForPeriod(allOrderedFilteredRows[activePeekIndex - 1].period);
          }
        }}
        onGoNext={() => {
          if (
            activePeekIndex >= 0 &&
            activePeekIndex < allOrderedFilteredRows.length - 1
          ) {
            openPeekForPeriod(allOrderedFilteredRows[activePeekIndex + 1].period);
          }
        }}
        onJumpToRow={(p) => jumpToPeriod(p)}
        onConfirmPeriod={(p) => onOpenConfirmPeriods([p])}
        onUndoPeriod={onUndoPeriod}
        onUnlockToEdit={() => {
          onSetCashflowLocked(false);
          setViewMode("MONTHLY");
        }}
        onClose={() => {
          setActivePeekPeriod(null);
          setPeekFocusSection(null);
        }}
      />
    );
  };

  const renderToolbarSection = (compact: boolean) => (
    <ScheduleViewToolbar
      compact={compact}
      viewMode={viewMode}
      totalRowsCount={schedule.rows.length}
      yearlyCount={schedule.yearlySummary.length}
      currentReferencePeriod={schedule.currentReferencePeriod}
      availableYears={availableYears}
      allViews={views}
      activeViewId={activeViewId}
      isViewDirty={isViewDirty}
      onSelectView={handleSelectView}
      onSaveAsNewView={handleSaveAsNewView}
      onCreateViewFromTemplate={handleCreateViewFromTemplate}
      onUpdateView={handleUpdateView}
      onRenameView={handleRenameView}
      onDuplicateView={handleDuplicateView}
      onDeleteView={handleDeleteView}
      onResetRootView={handleResetRootView}
      onSwitchViewMode={setViewMode}
      filters={filters}
      searchQuery={searchQuery}
      searchInputRef={searchInputRef}
      statusCounts={statusCounts}
      activeQuickTab={activeQuickTab}
      onSelectQuickTab={handleSelectQuickTab}
      sortRules={sortRules}
      onChangeSearchQuery={setSearchQuery}
      onAddOrUpdateFilter={handleAddOrUpdateFilter}
      onRemoveFilter={handleRemoveFilter}
      onClearAllFilters={handleClearAllFilters}
      onAddOrToggleSort={(f, dir) => handleAddOrToggleSort(f, dir, false)}
      onRemoveSort={handleRemoveSort}
      onClearAllSorts={() => setSortRules([])}
      groupBy={prefs.groupBy}
      hasGroups={groupedRows.length > 0}
      areAllGroupsCollapsed={areAllGroupsCollapsed}
      onChangeGroupBy={(g) =>
        setPrefs((prev) => ({ ...prev, groupBy: g, collapsedGroups: [] }))
      }
      onToggleAllGroups={toggleAllGroups}
      columns={prefs.columns}
      isPropertiesOpen={isPropertiesOpen}
      onTogglePropertiesOpen={() => setIsPropertiesOpen((v) => !v)}
      onCloseProperties={() => setIsPropertiesOpen(false)}
      onToggleColVisibility={handleToggleColVisibility}
      onMoveCol={handleMoveCol}
      onReorderCol={handleReorderCol}
      onToggleColPin={handleToggleColPin}
      onResetColumns={handleResetColumns}
      density={prefs.density}
      onChangeDensity={(d) => setPrefs((prev) => ({ ...prev, density: d }))}
      isExpanded={prefs.isExpanded}
      onToggleExpand={() =>
        setPrefs((prev) => ({ ...prev, isExpanded: !prev.isExpanded }))
      }
      onSelectDuePeriods={selectUpToCurrentPeriods}
      onJumpToReference={() => jumpToPeriod(schedule.currentReferencePeriod)}
      onExportCsv={handleExportCsv}
      shortcutsHelpOpen={shortcutsHelpOpen}
      onShortcutsHelpOpenChange={setShortcutsHelpOpen}
      isCashflowLocked={isCashflowLocked}
      invalidDateCount={invalidDateRows.length}
      onUnlockCashflow={() => {
        onSetCashflowLocked(false);
        setViewMode("MONTHLY");
      }}
      onCancelUnlock={() => {
        setDraftOverrides(contract.periodOverrides || []);
        setUndoStack([]);
        setRedoStack([]);
        setActiveEditCell(null);
        onSetCashflowLocked(true);
      }}
      onSaveAndLock={() => {
        if (invalidDateRows.length > 0) return;
        setActiveEditCell(null);
        onSaveAndLockOverrides(draftOverrides);
      }}
    />
  );

  const renderBulkBar = () => (
    <ScheduleBulkActionBar
      selectedCount={selectedPeriods.length}
      selectedTotalPayment={selectedTotalPayment}
      isPrivacyMode={isPrivacyMode}
      onConfirmSelected={() => {
        onOpenConfirmPeriods(selectedPeriods);
        setSelectedPeriods([]);
      }}
      onClearSelection={() => setSelectedPeriods([])}
    />
  );

  // EXPANDED FOCUS WORKSPACE RENDER
  if (prefs.isExpanded) {
    return (
      <div
        data-testid="schedule-expanded-workspace"
        className="fixed inset-0 z-40 bg-[#f6f8fb] dark:bg-[#0b1220] flex flex-col p-3 sm:p-4 gap-2.5 overflow-hidden"
      >
        <ScheduleCompactHud
          schedule={schedule}
          isPrivacyMode={isPrivacyMode}
          isCashflowLocked={isCashflowLocked}
          invalidDateCount={invalidDateRows.length}
          canUndo={undoStack.length > 0}
          canRedo={redoStack.length > 0}
          onUndoEdit={handleUndoOverride}
          onRedoEdit={handleRedoOverride}
          onJumpToReference={() => jumpToPeriod(schedule.currentReferencePeriod)}
          onConfirmNextPeriod={(p) => onOpenConfirmPeriods([p])}
          onUnlockCashflow={() => {
            onSetCashflowLocked(false);
            setViewMode("MONTHLY");
          }}
          onCancelUnlock={() => {
            setDraftOverrides(contract.periodOverrides || []);
            setUndoStack([]);
            setRedoStack([]);
            setActiveEditCell(null);
            onSetCashflowLocked(true);
          }}
          onSaveAndLock={() => {
            if (invalidDateRows.length > 0) return;
            setActiveEditCell(null);
            onSaveAndLockOverrides(draftOverrides);
          }}
          onCollapseExpand={() =>
            setPrefs((prev) => ({ ...prev, isExpanded: false }))
          }
        />

        <div className="bg-white dark:bg-slate-900 rounded-xl border border-[#DCE4EE] dark:border-slate-800 px-3.5 py-2.5 space-y-2 shrink-0">
          {renderToolbarSection(true)}
          {renderLockNoticeBanner(true)}
          {actionToast && (
            <div
              role="status"
              className="rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 px-3 py-1.5 text-xs font-bold text-emerald-800 dark:text-emerald-200 inline-flex items-center gap-1.5"
            >
              <Check className="w-3.5 h-3.5 shrink-0" />
              <span>{actionToast}</span>
            </div>
          )}
        </div>

        {schedule.rows.length === 0 ? (
          renderEmptyRecovery()
        ) : viewMode === "YEARLY" ? (
          renderYearlyTable()
        ) : (
          <div className="flex-1 min-h-0 flex gap-3 overflow-hidden">
            <div className="flex-1 min-w-0 flex flex-col min-h-0">
              {renderDesktopMonthlyTable()}
              {renderMobileCards()}
            </div>

            <AnimatePresence>
              {activePeekRow && (
                <div className="hidden lg:block h-full shrink-0">
                  {renderSidePeek(true)}
                </div>
              )}
            </AnimatePresence>
          </div>
        )}

        <div className="lg:hidden">{renderSidePeek(false)}</div>

        {renderBulkBar()}
      </div>
    );
  }

  // STANDARD DASHBOARD VIEW
  return (
    <div className="space-y-4">
      {/* Statement Reconciliation 4-KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5 sm:gap-4">
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-[#DCE4EE] dark:border-slate-800 shadow-xs p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-semibold">
            <span>Tiến độ đối soát</span>
            <span className="text-[11px] font-bold text-indigo-700 dark:text-indigo-300 tabular-nums">
              {schedule.verifiedCount} Đã xác thực
            </span>
          </div>
          <p className="text-lg sm:text-xl font-black text-[#0F172A] dark:text-slate-100 tabular-nums">
            {schedule.paidCount}/{schedule.totalScheduledMonths} kỳ
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            3 kỳ đầu Đợt 1 + {schedule.verifiedCount} kỳ sao kê · Còn {schedule.unpaidCount} kỳ
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-xl border border-[#DCE4EE] dark:border-slate-800 shadow-xs p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-semibold">
            <span>Tổng gốc &amp; lãi đã trả</span>
            <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
              Thực tế
            </span>
          </div>
          <p className="text-lg sm:text-xl font-black text-emerald-700 dark:text-emerald-400 tabular-nums">
            {formatVNDMasked(
              schedule.totalPrincipalPaid + schedule.totalInterestPaid,
              isPrivacyMode
            )}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            Gốc {formatShortVNDMasked(schedule.totalPrincipalPaid, isPrivacyMode)} · Lãi{" "}
            {formatShortVNDMasked(schedule.totalInterestPaid, isPrivacyMode)}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-xl border border-[#DCE4EE] dark:border-slate-800 shadow-xs p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-semibold">
            <span>Chi phí lãi toàn vòng đời</span>
            <span className="text-[11px] font-bold text-blue-700 dark:text-blue-400 tabular-nums">
              {tabMetrics.interestToPrincipalRatioPct}% / gốc
            </span>
          </div>
          <p className="text-lg sm:text-xl font-black text-[#1E3A8A] dark:text-blue-300 tabular-nums">
            {formatVNDMasked(schedule.totalProjectedInterest, isPrivacyMode)}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            {tabMetrics.principalExceedsInterestPeriod
              ? `Gốc vượt lãi từ kỳ #${tabMetrics.principalExceedsInterestPeriod.period}`
              : "Lãi lớn hơn gốc hàng kỳ"}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-xl border border-[#DCE4EE] dark:border-slate-800 shadow-xs p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-semibold">
            <span>
              {schedule.nextUnpaidInstallment
                ? `Kỳ đối soát tiếp theo #${schedule.nextUnpaidInstallment.period}`
                : "Trạng thái đối soát"}
            </span>
            {schedule.nextUnpaidInstallment && (
              <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300 tabular-nums">
                {formatDateVN(schedule.nextUnpaidInstallment.dueDate)}
              </span>
            )}
          </div>
          <div className="flex items-center justify-between gap-2">
            <p className="text-lg sm:text-xl font-black text-[#0F172A] dark:text-slate-100 tabular-nums">
              {schedule.nextUnpaidInstallment
                ? formatVNDMasked(schedule.nextUnpaidInstallment.totalPayment, isPrivacyMode)
                : "Hoàn tất 100%"}
            </p>
            {schedule.nextUnpaidInstallment && (
              <button
                type="button"
                onClick={() => onOpenConfirmPeriods([schedule.nextUnpaidInstallment!.period])}
                className="min-h-[30px] px-2.5 py-1 rounded-lg bg-[#1E3A8A] hover:bg-blue-900 dark:bg-blue-600 dark:hover:bg-blue-700 text-white text-[11px] font-bold inline-flex items-center gap-1 shrink-0 transition-colors whitespace-nowrap cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Đóng kỳ #{schedule.nextUnpaidInstallment.period}</span>
              </button>
            )}
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            {schedule.nextUnpaidInstallment
              ? `Gốc ${formatShortVNDMasked(schedule.nextUnpaidInstallment.principal, isPrivacyMode)} + Lãi ${formatShortVNDMasked(schedule.nextUnpaidInstallment.interest, isPrivacyMode)}`
              : "Toàn bộ các kỳ đã được đối soát hoàn chỉnh"}
          </p>
        </div>
      </section>

      {/* Notion-style View Tabs + Quick Status + Filter/Sort Chips Toolbar */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-[#DCE4EE] dark:border-slate-800 shadow-xs p-3.5 sm:p-4 space-y-2.5">
        {renderToolbarSection(false)}
        {renderLockNoticeBanner(false)}
        {actionToast && (
          <div
            role="status"
            className="rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 px-3 py-1.5 text-xs font-bold text-emerald-800 dark:text-emerald-200 inline-flex items-center gap-1.5"
          >
            <Check className="w-3.5 h-3.5 shrink-0" />
            <span>{actionToast}</span>
          </div>
        )}
      </div>

      {schedule.rows.length === 0 ? renderEmptyRecovery() : null}
      {schedule.rows.length > 0 && viewMode === "YEARLY" && renderYearlyTable()}

      {schedule.rows.length > 0 && viewMode === "MONTHLY" && (
        <>
          {renderDesktopMonthlyTable()}
          {renderMobileCards()}
        </>
      )}

      {renderSidePeek(false)}
      {renderBulkBar()}
    </div>
  );
}

"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence } from "motion/react";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Copy,
  Crosshair,
  Database,
  Eye,
  FileText,
  PanelRightOpen,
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
import { ScheduleSidePeek } from "../schedule/ScheduleSidePeek";
import { ScheduleViewToolbar } from "../schedule/ScheduleViewToolbar";
import { ScheduleBulkActionBar } from "../schedule/ScheduleBulkActionBar";
import {
  computeRangeSelection,
  HighlightText,
  RowActionMenu,
  RowActionMenuItem,
  SelectionHeaderCell,
  SelectionRowCell,
  SortableHeaderCell,
  TABLE_DENSITY_META,
  TableEmptyState,
  TablePagination,
  useTableKeyboardNavigation,
  useTablePagination,
} from "@/components/common/table";

type ScheduleViewMode = "MONTHLY" | "YEARLY";

interface SkyOneScheduleTabProps {
  contract: MortgageContract;
  schedule: MortgageScheduleSummary;
  tabMetrics: SkyOneTabSpecificMetrics;
  isPrivacyMode: boolean;
  peekMode?: DetailPeekMode;
  highlightPeriod: number | null;
  onClearHighlightPeriod: () => void;
  onSetCashflowLocked?: (locked: boolean) => void;
  onSaveAndLockOverrides?: (overrides: MortgagePeriodCashflowOverride[]) => void;
  onOpenConfirmPeriods: (periods: number[]) => void;
  onUndoPeriod: (period: number) => void;
  onOpenContractTab?: () => void;
}

const CHECKBOX_COL_WIDTH = 40;

export function SkyOneScheduleTab({
  contract,
  schedule,
  tabMetrics,
  isPrivacyMode,
  peekMode = "CENTER",
  highlightPeriod,
  onClearHighlightPeriod,
  onOpenConfirmPeriods,
  onUndoPeriod,
  onOpenContractTab,
}: SkyOneScheduleTabProps) {
  // Saved Views (0 by default) & Preferences (localStorage)
  const [views, setViews] = useState<ScheduleSavedView[]>(() =>
    loadScheduleViews(contract.id)
  );

  const [activeViewId, setActiveViewId] = useState<string>(() => {
    const loaded = loadScheduleViews(contract.id);
    const savedId = loadActiveViewId(contract.id);
    return loaded.some((v) => v.id === savedId) ? savedId : "";
  });
  const [prefs, setPrefs] = useState<ScheduleTablePreferences>(() =>
    loadSchedulePreferences(contract.id)
  );
  const [periodNotes, setPeriodNotes] = useState<Record<number, string>>(() =>
    loadPeriodNotes(contract.id)
  );

  const initialView = useMemo(() => {
    const loaded = loadScheduleViews(contract.id);
    const savedId = loadActiveViewId(contract.id);
    return loaded.find((v) => v.id === savedId) || null;
  }, [contract.id]);

  const [viewMode, setViewMode] = useState<ScheduleViewMode>(
    initialView?.viewMode || "MONTHLY"
  );
  const [filters, setFilters] = useState<ScheduleFilterRule[]>(
    initialView?.filters || []
  );
  const [searchQuery, setSearchQuery] = useState<string>(
    initialView?.searchQuery || ""
  );
  const [sortRules, setSortRules] = useState<ScheduleSortRule[]>(
    initialView?.sortRules || []
  );

  const [selectedPeriods, setSelectedPeriods] = useState<number[]>([]);
  const [highlightedPeriod, setHighlightedPeriod] = useState<number | null>(null);
  const [activePeekPeriod, setActivePeekPeriod] = useState<number | null>(null);
  const [peekFocusSection, setPeekFocusSection] = useState<"note" | null>(null);
  const [isPropertiesOpen, setIsPropertiesOpen] = useState(false);
  const [activeCalcMenuCol, setActiveCalcMenuCol] =
    useState<ScheduleColumnId | null>(null);
  const [actionToast, setActionToast] = useState<string | null>(null);

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const rowRefs = useRef<Record<number, HTMLElement | null>>({});
  const calcMenuAnchorRef = useRef<HTMLTableRowElement | null>(null);
  const lastPeriodAnchorRef = useRef<number | null>(null);
  const actionToastTimerRef = useRef<number | null>(null);
  const resizeStateRef = useRef<{
    colId: ScheduleColumnId;
    startX: number;
    startWidth: number;
  } | null>(null);

  useEffect(() => {
    return () => {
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
    (period: number, focusSection: "note" | null = null) => {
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
    const targetView = loadedViews.find((v) => v.id === loadedActiveId) || null;

    setPrefs(loadedPrefs);
    setViews(loadedViews);
    setActiveViewId(targetView?.id || "");
    setViewMode(targetView?.viewMode || "MONTHLY");
    setFilters(targetView?.filters || []);
    setSearchQuery(targetView?.searchQuery || "");
    setSortRules(targetView?.sortRules || []);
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
      if (
        calcMenuAnchorRef.current &&
        !calcMenuAnchorRef.current.contains(target)
      ) {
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

  const { milestones } = useMemo(
    () => buildSkyOneAmortizationChartData(contract, schedule),
    [contract, schedule]
  );

  const disbursementByYear = useMemo(() => {
    const map = new Map<number, number>();
    schedule.rows.forEach((row) => {
      if (row.disbursedInPeriod > 0) {
        map.set(
          row.yearIndex,
          (map.get(row.yearIndex) || 0) + row.disbursedInPeriod
        );
      }
    });
    return map;
  }, [schedule.rows]);

  const availableYears = useMemo(() => {
    const years = new Set<number>();
    schedule.rows.forEach((r) => years.add(r.yearIndex));
    return Array.from(years).sort((a, b) => a - b);
  }, [schedule.rows]);

  // Filter -> Group / Flat Sort Pipeline
  const filteredRows = useMemo(
    () => applyScheduleFilters(schedule.rows, filters, searchQuery, periodNotes),
    [schedule.rows, filters, searchQuery, periodNotes]
  );

  const processedFlatRows = useMemo(
    () =>
      prefs.groupBy === "NONE"
        ? sortScheduleRows(filteredRows, sortRules)
        : filteredRows,
    [filteredRows, prefs.groupBy, sortRules]
  );

  const groupedRows = useMemo(
    () => groupScheduleRows(filteredRows, prefs.groupBy, sortRules),
    [filteredRows, prefs.groupBy, sortRules]
  );

  const allOrderedFilteredRows = useMemo(() => {
    if (prefs.groupBy === "NONE") return processedFlatRows;
    return groupedRows.flatMap((g) => g.rows);
  }, [prefs.groupBy, processedFlatRows, groupedRows]);

  const statusCounts = useMemo(
    () => computeScheduleStatusCounts(schedule.rows),
    [schedule.rows]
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
    const segments: Array<{
      group: ScheduleRowGroup;
      rows: MortgageScheduleRow[];
    }> = [];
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

  const visibleUnpaidPeriods = useMemo(
    () =>
      paginatedVisibleRows
        .filter((r) => r.status !== "PAID")
        .map((r) => r.period),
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
    () => views.find((v) => v.id === activeViewId) || null,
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
      JSON.stringify(prefs.calculateModes) !==
        JSON.stringify(activeView.calculateModes)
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
    const remaining = views.filter((v) => v.id !== viewId);
    setViews(remaining);
    if (activeViewId === viewId) {
      if (remaining.length > 0) {
        applyView(remaining[0]);
      } else {
        setActiveViewId("");
      }
    }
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
      if (
        field === "status" ||
        field === "stage" ||
        field === "year" ||
        field === "interestGtPrincipal"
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

  // Global Keyboard Shortcuts: Esc (layered close), F (Expand)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);

      if (e.key === "Escape") {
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
  }, [activeCalcMenuCol, isPropertiesOpen, activePeekPeriod, prefs.isExpanded]);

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
      const found = findPageForSchedulePeriod(
        targetOrder,
        highlightPeriod,
        pageSize
      );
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

  const buildInterestFormulaTooltip = (row: MortgageScheduleRow): string => {
    const startLabel = formatDateVN(row.interestStartDate);
    const endLabel = formatDateVN(row.dueDate);
    if (row.isDateOrderInvalid) {
      return `Ngày trả (${endLabel}) phải lớn hơn mốc trước (${startLabel}) để tính lãi Actual/365.`;
    }
    return `${formatVNDMasked(row.openingBalance, isPrivacyMode, false)} × ${row.appliedRate.toFixed(
      2
    )}% × ${row.dayCountUsed} ngày / 365 (${startLabel} → ${endLabel})`;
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
    () =>
      viewMode === "MONTHLY" ? paginatedVisibleRows.map((r) => String(r.period)) : [],
    [viewMode, paginatedVisibleRows]
  );

  const { focusedRowId: focusedScheduleRowId } = useTableKeyboardNavigation({
    rowIds: keyboardRowIds,
    enabled:
      viewMode === "MONTHLY" && !isPropertiesOpen && activeCalcMenuCol === null,
    searchInputRef,
    onOpenRow: (id) => openPeekForPeriod(Number(id)),
    onToggleSelectRow: (id) => {
      const period = Number(id);
      const row = paginatedVisibleRows.find((r) => r.period === period);
      if (row && row.status !== "PAID") {
        togglePeriodSelection(period, false);
      }
    },
    onToggleShortcutsHelp: () => setIsPropertiesOpen((prev) => !prev),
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

  // Strictly 2 Statuses & 2 Colors: Đã đóng (Emerald) & Chưa đến kỳ (Neutral Slate)
  const renderStatusLabel = (row: MortgageScheduleRow) => {
    if (row.status === "PAID") {
      return (
        <span
          data-testid={`schedule-status-paid-${row.period}`}
          className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-400 whitespace-nowrap"
        >
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span>Đã đóng</span>
        </span>
      );
    }
    return (
      <span
        data-testid={`schedule-status-upcoming-${row.period}`}
        className="text-[11px] font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap"
      >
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
            ? "shadow-[2px_0_4px_-2px_rgba(15,23,42,0.12)] dark:shadow-[2px_0_6px_-2px_rgba(0,0,0,0.45)]"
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
            ? "shadow-[-2px_0_4px_-2px_rgba(15,23,42,0.12)] dark:shadow-[-2px_0_6px_-2px_rgba(0,0,0,0.45)]"
            : ""
        }`,
      };
    }
    return { style: baseStyle, pinClass: "" };
  };

  // Clean uniform row surfaces (zero rainbow status tints)
  const getRowBgClass = (isHighlighted: boolean, isPeeking: boolean) => {
    if (isHighlighted) {
      return "bg-blue-50 dark:bg-blue-950/60";
    }
    if (isPeeking) {
      return "bg-slate-50 dark:bg-slate-800/90";
    }
    return "bg-white dark:bg-slate-900 group-hover/row:bg-slate-50 dark:group-hover/row:bg-slate-800/75";
  };

  const renderBodyCellContent = (
    colId: ScheduleColumnId,
    row: MortgageScheduleRow
  ) => {
    const hasPersonalNote = Boolean(periodNotes[row.period]?.trim());

    switch (colId) {
      case "period":
        return (
          <div className="flex items-center justify-between gap-1.5 min-w-0">
            <div className="min-w-0 tabular-nums leading-tight">
              <div className="font-extrabold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                <HighlightText text={`#${row.period}`} query={searchQuery} />
              </div>
              {hasPersonalNote && (
                <span
                  title={periodNotes[row.period]}
                  className="block text-[10px] font-medium text-slate-500 dark:text-slate-400 truncate mt-0.5"
                >
                  Ghi chú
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
        return (
          <span className="text-slate-700 dark:text-slate-300 tabular-nums whitespace-nowrap">
            <HighlightText text={formatDateVN(row.dueDate)} query={searchQuery} />
          </span>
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
        return (
          <span className="font-semibold text-slate-700 dark:text-slate-200 tabular-nums whitespace-nowrap">
            {row.appliedRate.toFixed(2)}%
          </span>
        );

      case "openingBalance":
        return (
          <span className="text-slate-600 dark:text-slate-300 tabular-nums whitespace-nowrap">
            {formatVNDMasked(row.openingBalance, isPrivacyMode, false)}
          </span>
        );

      case "principal":
        return (
          <div className="tabular-nums whitespace-nowrap">
            <span className="font-semibold text-blue-700 dark:text-blue-400">
              {formatVNDMasked(row.principal, isPrivacyMode, false)}
            </span>
            {row.prepaidInPeriod > 0 && (
              <span className="block text-[10px] text-emerald-700 dark:text-emerald-300 font-bold">
                +{formatShortVNDMasked(row.prepaidInPeriod, isPrivacyMode)} trước hạn
              </span>
            )}
          </div>
        );

      case "interest":
        return (
          <div
            title={buildInterestFormulaTooltip(row)}
            className="tabular-nums whitespace-nowrap"
          >
            <span className="font-semibold text-amber-700 dark:text-amber-300">
              {formatVNDMasked(row.interest, isPrivacyMode, false)}
            </span>
            <span className="block text-[10px] font-medium mt-0.5 tabular-nums text-slate-500 dark:text-slate-400">
              {row.dayCountUsed} ngày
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
                className="text-[10px] font-bold text-blue-700 dark:text-blue-300 mt-0.5"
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
          const summaryText = `Kỳ #${row.period} (${formatDateVN(row.dueDate)}) · Tổng đóng ${formatVNDMasked(row.totalPayment, isPrivacyMode)}`;
          void navigator.clipboard.writeText(summaryText).then(() => {
            showActionToast(`Đã sao chép tóm tắt kỳ #${row.period}.`);
          });
        };

        const menuItems: RowActionMenuItem[] = [
          row.status === "PAID"
            ? {
                id: "undo-period",
                label: `Hoàn tác đóng kỳ #${row.period}`,
                icon: Undo2,
                tone: "default",
                onClick: () => onUndoPeriod(row.period),
                testId: `schedule-row-undo-${row.period}`,
              }
            : {
                id: "confirm-period",
                label: `Xác nhận đóng kỳ #${row.period}`,
                icon: CheckCircle2,
                tone: "blue",
                onClick: () => onOpenConfirmPeriods([row.period]),
                testId: `schedule-row-confirm-${row.period}`,
              },
          {
            id: "view-details",
            label: "Xem chi tiết kỳ",
            icon: Eye,
            separatorBefore: true,
            onClick: () => openPeekForPeriod(row.period),
            testId: `schedule-row-view-${row.period}`,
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

        return (
          <RowActionMenu
            autoInlineThreshold={0}
            menuAriaLabel={`Thao tác cho kỳ #${row.period}`}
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
    const rowBgClass = getRowBgClass(isHighlighted, isPeeking);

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
              {renderBodyCellContent(col.id, row)}
            </td>
          );
        })}
      </tr>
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
          prefs.isExpanded ? "min-h-0" : "max-h-[640px]"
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
                    label={col.id === "actions" ? "" : meta.label}
                    align={meta.align}
                    sortable={Boolean(meta.sortField)}
                    active={Boolean(activeSort)}
                    direction={activeSort?.direction || "asc"}
                    sortPriority={
                      sortRules.length > 1 && sortIdx >= 0 ? sortIdx + 1 : undefined
                    }
                    onSort={
                      meta.sortField
                        ? () => handleAddOrToggleSort(meta.sortField!, undefined, false)
                        : undefined
                    }
                    title={
                      meta.sortField ? `Sắp xếp theo ${meta.label}` : meta.label
                    }
                    style={style}
                    paddingClassName={`relative py-2.5 px-2.5 ${isLast ? "pr-4" : ""}`}
                    className={`bg-slate-50 dark:bg-slate-800 ${pinClass}`}
                  >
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
                      filters.length > 0 || searchQuery
                        ? handleClearAllFilters
                        : undefined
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
                                {selected && <Check className="w-3 h-3" />}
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

  // Mobile Touch Card Stack (Clean neutral surfaces, zero Chỉnh tay, actions via menu / click)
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
          const hasPersonalNote = Boolean(periodNotes[row.period]?.trim());
          return (
            <div
              key={row.period}
              ref={(el) => {
                rowRefs.current[row.period] = el;
              }}
              onClick={(e) => handleRowClickForPeek(e, row.period)}
              className={`rounded-xl border p-3.5 space-y-2.5 bg-white dark:bg-slate-900 cursor-pointer ${
                isHighlighted
                  ? "border-blue-500 ring-2 ring-blue-200 dark:ring-blue-800"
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
                  <div>
                    <span className="text-sm font-black text-slate-900 dark:text-slate-100 tabular-nums">
                      Kỳ <HighlightText text={`#${row.period}`} query={searchQuery} /> ·{" "}
                      <HighlightText text={formatDateVN(row.dueDate)} query={searchQuery} />
                    </span>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                      <HighlightText
                        text={row.stage === "FIXED" ? "Lãi cố định" : "Lãi thả nổi"}
                        query={searchQuery}
                      />{" "}
                      · {row.appliedRate.toFixed(2)}%/năm
                    </p>
                  </div>
                </div>
                {renderStatusLabel(row)}
              </div>

              {row.disbursedInPeriod > 0 && (
                <div className="text-[11px] font-bold text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 rounded-lg px-2.5 py-1.5 tabular-nums">
                  +Giải ngân trong kỳ: {formatVNDMasked(row.disbursedInPeriod, isPrivacyMode)}
                </div>
              )}

              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                <div>
                  <span className="text-[10px] text-slate-400 block">Trả Gốc</span>
                  <span className="font-bold text-blue-700 dark:text-blue-400 tabular-nums">
                    {formatVNDMasked(row.principal, isPrivacyMode)}
                  </span>
                </div>
                <div title={buildInterestFormulaTooltip(row)}>
                  <span className="text-[10px] text-slate-400 block">Trả Lãi</span>
                  <span className="font-bold text-amber-700 dark:text-amber-300 tabular-nums">
                    {formatVNDMasked(row.interest, isPrivacyMode)}
                  </span>
                  <span className="block text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
                    {row.dayCountUsed} ngày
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
                <RowActionMenu
                  autoInlineThreshold={0}
                  menuAriaLabel={`Thao tác cho kỳ #${row.period}`}
                  menuItems={[
                    row.status === "PAID"
                      ? {
                          id: "mobile-undo-period",
                          label: `Hoàn tác đóng kỳ #${row.period}`,
                          icon: Undo2,
                          tone: "default",
                          onClick: () => onUndoPeriod(row.period),
                        }
                      : {
                          id: "mobile-confirm-period",
                          label: `Xác nhận đóng kỳ #${row.period}`,
                          icon: CheckCircle2,
                          tone: "blue",
                          onClick: () => onOpenConfirmPeriods([row.period]),
                        },
                    {
                      id: "mobile-edit-note",
                      label: hasPersonalNote
                        ? "Sửa ghi chú cá nhân"
                        : "Thêm ghi chú cá nhân",
                      icon: FileText,
                      separatorBefore: true,
                      onClick: () => openPeekForPeriod(row.period, "note"),
                    },
                  ]}
                />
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
                markers.push(
                  `+Giải ngân ${formatShortVNDMasked(disbursedAmt, isPrivacyMode)}`
                );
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
                      <div className="text-[10px] font-semibold text-blue-700 dark:text-blue-300 mt-0.5 whitespace-nowrap">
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
      <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 text-blue-600 dark:text-blue-300 flex items-center justify-center mx-auto">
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

  const renderSidePeek = (splitEmbedded: boolean) => {
    if (splitEmbedded && !activePeekRow) return null;
    return (
      <ScheduleSidePeek
        row={activePeekRow}
        isPrivacyMode={isPrivacyMode}
        peekMode={peekMode}
        focusSection={peekFocusSection}
        isSplitEmbedded={splitEmbedded}
        canGoPrev={activePeekIndex > 0}
        canGoNext={
          activePeekIndex >= 0 &&
          activePeekIndex < allOrderedFilteredRows.length - 1
        }
        personalNote={activePeekRow ? periodNotes[activePeekRow.period] || "" : ""}
        onSavePersonalNote={handleSavePersonalNote}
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
        onClose={() => {
          setActivePeekPeriod(null);
          setPeekFocusSection(null);
        }}
      />
    );
  };

  const renderToolbarSection = () => (
    <ScheduleViewToolbar
      viewMode={viewMode}
      totalRowsCount={schedule.rows.length}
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
      onTogglePropertiesOpen={(next) =>
        setIsPropertiesOpen((prev) => (next !== undefined ? next : !prev))
      }
      onToggleColVisibility={handleToggleColVisibility}
      onMoveCol={handleMoveCol}
      onToggleColPin={handleToggleColPin}
      onResetColumns={handleResetColumns}
      density={prefs.density}
      onChangeDensity={(d) => setPrefs((prev) => ({ ...prev, density: d }))}
      isExpanded={prefs.isExpanded}
      onToggleExpand={() =>
        setPrefs((prev) => ({ ...prev, isExpanded: !prev.isExpanded }))
      }
      onExportCsv={handleExportCsv}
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
          onConfirmNextPeriod={(p) => onOpenConfirmPeriods([p])}
          onCollapseExpand={() =>
            setPrefs((prev) => ({ ...prev, isExpanded: false }))
          }
        />

        <div className="bg-white dark:bg-slate-900 rounded-xl border border-[#DCE4EE] dark:border-slate-800 px-3.5 py-2.5 space-y-2 shrink-0">
          {renderToolbarSection()}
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
      {/* 4-KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5 sm:gap-4">
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-[#DCE4EE] dark:border-slate-800 shadow-xs p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-semibold">
            <span>Tiến độ thanh toán</span>
            <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
              {schedule.paidCount} Đã đóng
            </span>
          </div>
          <p className="text-lg sm:text-xl font-black text-[#0F172A] dark:text-slate-100 tabular-nums">
            {schedule.paidCount}/{schedule.totalScheduledMonths} kỳ
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            {schedule.paidCount} Đã đóng · Còn {schedule.unpaidCount} Chưa đến kỳ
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
                ? `Kỳ đóng tiếp theo #${schedule.nextUnpaidInstallment.period}`
                : "Trạng thái thanh toán"}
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
                ? formatVNDMasked(
                    schedule.nextUnpaidInstallment.totalPayment,
                    isPrivacyMode
                  )
                : "Hoàn tất 100%"}
            </p>
            {schedule.nextUnpaidInstallment && (
              <button
                type="button"
                onClick={() =>
                  onOpenConfirmPeriods([schedule.nextUnpaidInstallment!.period])
                }
                className="min-h-[30px] px-2.5 py-1 rounded-lg bg-[#1E3A8A] hover:bg-blue-900 dark:bg-blue-600 dark:hover:bg-blue-700 text-white text-[11px] font-bold inline-flex items-center gap-1 shrink-0 transition-colors whitespace-nowrap cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Đóng kỳ #{schedule.nextUnpaidInstallment.period}</span>
              </button>
            )}
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            {schedule.nextUnpaidInstallment
              ? `Gốc ${formatShortVNDMasked(
                  schedule.nextUnpaidInstallment.principal,
                  isPrivacyMode
                )} + Lãi ${formatShortVNDMasked(
                  schedule.nextUnpaidInstallment.interest,
                  isPrivacyMode
                )}`
              : "Toàn bộ các kỳ đã được thanh toán hoàn chỉnh"}
          </p>
        </div>
      </section>

      {/* Single-Row Icon-First Toolbar */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-[#DCE4EE] dark:border-slate-800 shadow-xs p-3 space-y-2">
        {renderToolbarSection()}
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

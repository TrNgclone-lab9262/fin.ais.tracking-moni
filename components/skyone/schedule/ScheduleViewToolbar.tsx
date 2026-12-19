"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  CalendarRange,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronsDownUp,
  ChevronsUpDown,
  Copy,
  Download,
  Eye,
  EyeOff,
  Filter,
  ListFilter,
  ListOrdered,
  Maximize2,
  Minimize2,
  Pencil,
  Pin,
  PinOff,
  Plus,
  RotateCcw,
  Save,
  Search,
  Trash2,
  X,
} from "lucide-react";
import {
  ColumnPreference,
  FILTER_FIELD_LABELS,
  formatFilterChipLabel,
  SCHEDULE_COLUMN_METAS,
  SCHEDULE_VIEW_TEMPLATES,
  ScheduleColumnId,
  ScheduleFilterField,
  ScheduleFilterRule,
  ScheduleGroupBy,
  ScheduleQuickTabId,
  ScheduleSavedView,
  ScheduleSortField,
  ScheduleSortRule,
  ScheduleViewTemplate,
  SORT_FIELD_LABELS,
} from "./scheduleTableConfig";
import {
  TableDensity,
  TableDisplayOptionsPopover,
  TableShortcutItem,
  ToolbarIconButton,
} from "@/components/common/table";

const SKYONE_SHORTCUT_ITEMS: TableShortcutItem[] = [
  { keys: ["/"], label: "Tìm nhanh kỳ, ngày, ghi chú" },
  { keys: ["J", "K"], label: "Di chuyển lên / xuống từng kỳ" },
  { keys: ["Enter", "O"], label: "Mở chi tiết kỳ đang chọn" },
  { keys: ["X"], label: "Chọn / bỏ chọn kỳ để đóng hàng loạt" },
  { keys: ["Alt", "← / →"], label: "Chuyển kỳ trước / sau khi xem chi tiết" },
  { keys: ["F"], label: "Bật / tắt toàn màn hình tập trung" },
  { keys: ["Esc"], label: "Đóng khung / hủy chọn" },
];

interface ScheduleViewToolbarProps {
  viewMode: "MONTHLY" | "YEARLY";
  totalRowsCount: number;
  availableYears: number[];
  // Saved Views (0 default views)
  allViews: ScheduleSavedView[];
  activeViewId: string;
  isViewDirty: boolean;
  onSelectView: (viewId: string) => void;
  onSaveAsNewView: (name: string) => void;
  onCreateViewFromTemplate: (tpl: ScheduleViewTemplate) => void;
  onUpdateView: (viewId: string) => void;
  onRenameView: (viewId: string, newName: string) => void;
  onDuplicateView: (viewId: string) => void;
  onDeleteView: (viewId: string) => void;
  onSwitchViewMode: (mode: "MONTHLY" | "YEARLY") => void;
  // Filters & Search & Sort & Quick Status
  filters: ScheduleFilterRule[];
  searchQuery: string;
  searchInputRef?: React.RefObject<HTMLInputElement | null>;
  statusCounts: Record<ScheduleQuickTabId, number>;
  activeQuickTab: ScheduleQuickTabId;
  onSelectQuickTab: (tabId: ScheduleQuickTabId) => void;
  sortRules: ScheduleSortRule[];
  onChangeSearchQuery: (q: string) => void;
  onAddOrUpdateFilter: (
    field: ScheduleFilterField,
    value: string,
    replaceId?: string
  ) => void;
  onRemoveFilter: (id: string) => void;
  onClearAllFilters: () => void;
  onAddOrToggleSort: (
    field: ScheduleSortField,
    direction?: "asc" | "desc"
  ) => void;
  onRemoveSort: (field: ScheduleSortField) => void;
  onClearAllSorts: () => void;
  // Group & Columns & Density & Expand & Export
  groupBy: ScheduleGroupBy;
  hasGroups: boolean;
  areAllGroupsCollapsed: boolean;
  onChangeGroupBy: (g: ScheduleGroupBy) => void;
  onToggleAllGroups: () => void;
  columns: ColumnPreference[];
  isPropertiesOpen: boolean;
  onTogglePropertiesOpen: (open?: boolean) => void;
  onToggleColVisibility: (id: ScheduleColumnId) => void;
  onMoveCol: (id: ScheduleColumnId, dir: "up" | "down") => void;
  onToggleColPin: (id: ScheduleColumnId) => void;
  onResetColumns: () => void;
  density: TableDensity;
  onChangeDensity: (d: TableDensity) => void;
  isExpanded: boolean;
  onToggleExpand: () => void;
  onExportCsv?: () => void;
}

export function ScheduleViewToolbar({
  viewMode,
  totalRowsCount,
  availableYears,
  allViews,
  activeViewId,
  isViewDirty,
  onSelectView,
  onSaveAsNewView,
  onCreateViewFromTemplate,
  onUpdateView,
  onRenameView,
  onDuplicateView,
  onDeleteView,
  onSwitchViewMode,
  filters,
  searchQuery,
  searchInputRef,
  statusCounts,
  activeQuickTab,
  onSelectQuickTab,
  sortRules,
  onChangeSearchQuery,
  onAddOrUpdateFilter,
  onRemoveFilter,
  onClearAllFilters,
  onAddOrToggleSort,
  onRemoveSort,
  onClearAllSorts,
  groupBy,
  hasGroups,
  areAllGroupsCollapsed,
  onChangeGroupBy,
  onToggleAllGroups,
  columns,
  isPropertiesOpen,
  onTogglePropertiesOpen,
  onToggleColVisibility,
  onMoveCol,
  onToggleColPin,
  onResetColumns,
  density,
  onChangeDensity,
  isExpanded,
  onToggleExpand,
  onExportCsv,
}: ScheduleViewToolbarProps) {
  const [isStatusMenuOpen, setIsStatusMenuOpen] = useState(false);
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [newFilterField, setNewFilterField] = useState<ScheduleFilterField>("stage");
  const [newFilterValue, setNewFilterValue] = useState<string>("FLOATING");

  const [isSortOpen, setIsSortOpen] = useState(false);
  const [isSaveViewOpen, setIsSaveViewOpen] = useState(false);
  const [newViewName, setNewViewName] = useState("");
  const [viewMenuId, setViewMenuId] = useState<string | null>(null);
  const [renamingViewId, setRenamingViewId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState("");

  const toolbarRef = useRef<HTMLDivElement | null>(null);

  const hiddenColumnsCount = columns.filter((c) => !c.visible).length;
  const nonStatusFilters = filters.filter((f) => f.field !== "status");

  const closeAllMenus = () => {
    setIsStatusMenuOpen(false);
    setIsFilterOpen(false);
    setIsSortOpen(false);
    setIsSaveViewOpen(false);
    setViewMenuId(null);
  };

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (toolbarRef.current && !toolbarRef.current.contains(target)) {
        closeAllMenus();
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        closeAllMenus();
      }
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, []);

  const getDefaultValueForField = (field: ScheduleFilterField): string => {
    switch (field) {
      case "status":
        return "PAID";
      case "stage":
        return "FLOATING";
      case "year":
        return String(availableYears[0] || 1);
      case "rateMin":
        return "9";
      case "rateMax":
        return "8";
      case "interestGtPrincipal":
        return "true";
    }
  };

  const handleFieldSelectChange = (field: ScheduleFilterField) => {
    setNewFilterField(field);
    setNewFilterValue(getDefaultValueForField(field));
  };

  const renderFilterValueInput = (
    field: ScheduleFilterField,
    value: string,
    onChange: (val: string) => void
  ) => {
    if (field === "status") {
      return (
        <select
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full h-8 px-2 rounded-lg border border-[#DCE4EE] dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100 outline-none"
        >
          <option value="PAID">Đã đóng</option>
          <option value="UPCOMING">Chưa đến kỳ</option>
        </select>
      );
    }
    if (field === "stage") {
      return (
        <select
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full h-8 px-2 rounded-lg border border-[#DCE4EE] dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100 outline-none"
        >
          <option value="FIXED">Lãi cố định ưu đãi</option>
          <option value="FLOATING">Lãi thả nổi</option>
        </select>
      );
    }
    if (field === "year") {
      return (
        <select
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full h-8 px-2 rounded-lg border border-[#DCE4EE] dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100 outline-none"
        >
          {availableYears.map((yr) => (
            <option key={yr} value={String(yr)}>
              Năm thứ {yr}
            </option>
          ))}
        </select>
      );
    }
    if (field === "rateMin" || field === "rateMax") {
      return (
        <div className="flex items-center gap-1.5">
          <input
            type="number"
            step="0.1"
            min={0}
            max={35}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className="w-full h-8 px-2 rounded-lg border border-[#DCE4EE] dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold tabular-nums text-slate-800 dark:text-slate-100 outline-none"
          />
          <span className="text-xs font-bold text-slate-500">%</span>
        </div>
      );
    }
    return (
      <p className="text-[11px] text-slate-500 dark:text-slate-400">
        Tự động lọc các kỳ thỏa điều kiện này.
      </p>
    );
  };

  const statusTooltip =
    activeQuickTab === "PAID"
      ? "Trạng thái: Đã đóng"
      : activeQuickTab === "UPCOMING"
      ? "Trạng thái: Chưa đến kỳ"
      : "Trạng thái: Tất cả";

  return (
    <div
      ref={toolbarRef}
      className="flex flex-wrap items-center justify-between gap-2"
    >
      {/* Left: Search + Status Icon + Filter Icon + Sort Icon + Saved Views (desktop) */}
      <div className="flex flex-wrap items-center gap-1.5 min-w-0 flex-1">
        {viewMode === "MONTHLY" && (
          <>
            {/* Quick Search */}
            <div className="relative flex-1 min-w-[140px] sm:flex-none sm:w-52">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                data-testid="schedule-quick-search-input"
                value={searchQuery}
                onChange={(e) => onChangeSearchQuery(e.target.value)}
                placeholder="Tìm #kỳ, ngày, ghi chú... (/)"
                className="w-full h-10 sm:h-[34px] pl-8 pr-7 rounded-lg border border-[#DCE4EE] dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-base sm:text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 outline-none focus:border-blue-600"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onChangeSearchQuery("")}
                  aria-label="Xóa tìm kiếm"
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
                </button>
              )}
            </div>

            {/* Status Filter Icon Toggle Dropdown (Desktop — mobile uses 1-tap strip below) */}
            {totalRowsCount > 0 && (
              <div className="relative shrink-0 hidden md:block">
                <ToolbarIconButton
                  icon={ListFilter}
                  tooltip={statusTooltip}
                  active={isStatusMenuOpen || activeQuickTab !== "ALL"}
                  showActiveDot={activeQuickTab !== "ALL"}
                  accentTone="blue"
                  aria-expanded={isStatusMenuOpen}
                  aria-haspopup="menu"
                  testId="schedule-status-filter-btn"
                  onClick={() => {
                    const next = !isStatusMenuOpen;
                    closeAllMenus();
                    setIsStatusMenuOpen(next);
                  }}
                />

                {isStatusMenuOpen && (
                  <div
                    role="menu"
                    aria-label="Lọc theo trạng thái kỳ trả nợ"
                    className="absolute left-0 top-full mt-1.5 z-40 w-56 max-w-[calc(100vw-2rem)] rounded-xl border border-[#DCE4EE] dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl py-1.5 text-xs"
                  >
                    <div className="px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                      Trạng thái kỳ trả nợ
                    </div>
                    {(
                      [
                        { id: "ALL", label: "Tất cả", count: statusCounts.ALL },
                        { id: "PAID", label: "Đã đóng", count: statusCounts.PAID },
                        {
                          id: "UPCOMING",
                          label: "Chưa đến kỳ",
                          count: statusCounts.UPCOMING,
                        },
                      ] as const
                    ).map((item) => {
                      const active = activeQuickTab === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          role="menuitemradio"
                          aria-checked={active}
                          data-testid={`schedule-status-option-${item.id}`}
                          onClick={() => {
                            onSelectQuickTab(item.id);
                            setIsStatusMenuOpen(false);
                          }}
                          className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                            active
                              ? "bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-bold"
                              : "text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 font-semibold"
                          }`}
                        >
                          <span className="inline-flex items-center gap-2">
                            {item.id === "PAID" && (
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                            )}
                            <span>{item.label}</span>
                          </span>
                          <span className="inline-flex items-center gap-1.5 tabular-nums text-[11px] text-slate-500 dark:text-slate-400">
                            <span>{item.count}</span>
                            {active && (
                              <Check className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                            )}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Advanced Filter Icon Dropdown */}
            <div className="relative shrink-0">
              <ToolbarIconButton
                icon={Filter}
                tooltip="Bộ lọc nâng cao"
                active={isFilterOpen || nonStatusFilters.length > 0}
                badgeCount={nonStatusFilters.length}
                accentTone="blue"
                aria-expanded={isFilterOpen}
                aria-haspopup="dialog"
                testId="schedule-add-filter-btn"
                onClick={() => {
                  const next = !isFilterOpen;
                  closeAllMenus();
                  setIsFilterOpen(next);
                }}
              />

              {isFilterOpen && (
                <div
                  role="dialog"
                  aria-label="Bộ lọc nâng cao"
                  className="fixed sm:absolute left-4 right-4 sm:left-0 sm:right-auto top-auto sm:top-full mt-1.5 z-40 sm:w-72 rounded-xl border border-[#DCE4EE] dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl p-3 space-y-2.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-900 dark:text-slate-100">
                      Bộ lọc nâng cao
                    </span>
                    {filters.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          onClearAllFilters();
                          setIsFilterOpen(false);
                        }}
                        className="text-[11px] font-bold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                      >
                        Xóa hết
                      </button>
                    )}
                  </div>

                  {filters.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pb-2 border-b border-slate-100 dark:border-slate-800">
                      {filters.map((rule) => (
                        <span
                          key={rule.id}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 text-[11px] font-bold text-blue-800 dark:text-blue-200"
                        >
                          <span>{formatFilterChipLabel(rule)}</span>
                          <button
                            type="button"
                            onClick={() => onRemoveFilter(rule.id)}
                            aria-label={`Xóa điều kiện ${formatFilterChipLabel(rule)}`}
                            className="text-blue-600 dark:text-blue-300 hover:text-rose-600 cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}

                  <select
                    value={newFilterField}
                    onChange={(e) =>
                      handleFieldSelectChange(e.target.value as ScheduleFilterField)
                    }
                    className="w-full h-8 px-2 rounded-lg border border-[#DCE4EE] dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100 outline-none"
                  >
                    {(Object.keys(FILTER_FIELD_LABELS) as ScheduleFilterField[]).map(
                      (field) => (
                        <option key={field} value={field}>
                          {FILTER_FIELD_LABELS[field]}
                        </option>
                      )
                    )}
                  </select>

                  {renderFilterValueInput(
                    newFilterField,
                    newFilterValue,
                    setNewFilterValue
                  )}

                  <div className="flex items-center justify-end gap-1.5 pt-1">
                    <button
                      type="button"
                      onClick={() => setIsFilterOpen(false)}
                      className="px-2.5 py-1 rounded-md text-[11px] font-semibold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      Đóng
                    </button>
                    <button
                      type="button"
                      data-testid="schedule-apply-filter-btn"
                      onClick={() => {
                        onAddOrUpdateFilter(newFilterField, newFilterValue);
                        setIsFilterOpen(false);
                      }}
                      className="px-3 py-1 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Check className="w-3 h-3" />
                      <span>Áp dụng</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Sort Icon Dropdown */}
            <div className="relative shrink-0">
              <ToolbarIconButton
                icon={ArrowUpDown}
                tooltip="Sắp xếp"
                active={isSortOpen || sortRules.length > 0}
                badgeCount={sortRules.length}
                accentTone="blue"
                aria-expanded={isSortOpen}
                aria-haspopup="menu"
                testId="schedule-sort-btn"
                onClick={() => {
                  const next = !isSortOpen;
                  closeAllMenus();
                  setIsSortOpen(next);
                }}
              />

              {isSortOpen && (
                <div
                  role="menu"
                  aria-label="Sắp xếp lịch trả nợ"
                  className="fixed sm:absolute left-4 right-4 sm:left-0 sm:right-auto top-auto sm:top-full mt-1.5 z-40 sm:w-60 rounded-xl border border-[#DCE4EE] dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl p-2 space-y-1 text-xs"
                >
                  <div className="px-2 py-1 text-[11px] font-bold text-slate-500 dark:text-slate-400 flex items-center justify-between">
                    <span>Sắp xếp theo cột</span>
                    {sortRules.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          onClearAllSorts();
                          setIsSortOpen(false);
                        }}
                        className="text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                      >
                        Xóa hết
                      </button>
                    )}
                  </div>
                  {(Object.keys(SORT_FIELD_LABELS) as ScheduleSortField[]).map(
                    (field) => {
                      const active = sortRules.find((s) => s.field === field);
                      return (
                        <div
                          key={field}
                          className="flex items-center justify-between gap-1 px-2 py-1 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800"
                        >
                          <span
                            className={`font-semibold ${
                              active
                                ? "text-blue-700 dark:text-blue-300"
                                : "text-slate-700 dark:text-slate-200"
                            }`}
                          >
                            {SORT_FIELD_LABELS[field]}
                          </span>
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              title="Tăng dần"
                              onClick={() => {
                                onAddOrToggleSort(field, "asc");
                                setIsSortOpen(false);
                              }}
                              className={`p-1 rounded border cursor-pointer ${
                                active?.direction === "asc"
                                  ? "border-blue-500 bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300"
                                  : "border-transparent text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                              }`}
                            >
                              <ArrowUp className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              title="Giảm dần"
                              onClick={() => {
                                onAddOrToggleSort(field, "desc");
                                setIsSortOpen(false);
                              }}
                              className={`p-1 rounded border cursor-pointer ${
                                active?.direction === "desc"
                                  ? "border-blue-500 bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300"
                                  : "border-transparent text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                              }`}
                            >
                              <ArrowDown className="w-3 h-3" />
                            </button>
                            {active && (
                              <button
                                type="button"
                                title="Bỏ sắp xếp cột này"
                                onClick={() => onRemoveSort(field)}
                                className="p-1 rounded text-slate-400 hover:text-rose-600 cursor-pointer"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    }
                  )}
                </div>
              )}
            </div>
          </>
        )}

        {/* User-Created Saved View Tabs (Desktop only for cleaner mobile toolbar) */}
        <div className="hidden md:flex flex-wrap items-center gap-1.5">
        {allViews.map((view) => {
          const isActive = view.id === activeViewId && viewMode === "MONTHLY";
          const isRenaming = renamingViewId === view.id;
          const isMenuOpen = viewMenuId === view.id;

          if (isRenaming) {
            return (
              <form
                key={view.id}
                onSubmit={(e) => {
                  e.preventDefault();
                  if (renameDraft.trim()) {
                    onRenameView(view.id, renameDraft.trim());
                  }
                  setRenamingViewId(null);
                }}
                className="inline-flex items-center gap-1 shrink-0"
              >
                <input
                  autoFocus
                  type="text"
                  value={renameDraft}
                  onChange={(e) => setRenameDraft(e.target.value)}
                  onBlur={() => {
                    if (renameDraft.trim()) {
                      onRenameView(view.id, renameDraft.trim());
                    }
                    setRenamingViewId(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") {
                      setRenamingViewId(null);
                    }
                  }}
                  className="h-[34px] w-32 px-2 rounded-lg border border-blue-500 bg-white dark:bg-slate-900 text-xs font-bold text-slate-900 dark:text-slate-100 outline-none"
                />
              </form>
            );
          }

          return (
            <div key={view.id} className="relative shrink-0">
              <div
                className={`inline-flex items-center rounded-lg border transition-colors ${
                  isActive
                    ? "bg-blue-50/90 dark:bg-blue-950/60 border-blue-300 dark:border-blue-700 text-[#1E3A8A] dark:text-blue-200"
                    : "bg-white dark:bg-slate-900 border-[#DCE4EE] dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                }`}
              >
                <button
                  type="button"
                  data-testid={`view-tab-${view.id}`}
                  onClick={() => {
                    onSelectView(view.id);
                    setViewMenuId(null);
                  }}
                  onDoubleClick={() => {
                    setRenamingViewId(view.id);
                    setRenameDraft(view.name);
                    setViewMenuId(null);
                  }}
                  title="Click để chọn · Double-click để đổi tên"
                  className="h-[32px] px-2.5 text-xs font-bold whitespace-nowrap cursor-pointer"
                >
                  {view.name}
                  {isActive && isViewDirty && (
                    <span className="ml-1 text-blue-600 dark:text-blue-400">*</span>
                  )}
                </button>

                {isActive && (
                  <button
                    type="button"
                    data-testid={`view-tab-menu-btn-${view.id}`}
                    aria-label={`Tùy chọn góc nhìn ${view.name}`}
                    aria-expanded={isMenuOpen}
                    onClick={(e) => {
                      e.stopPropagation();
                      const next = isMenuOpen ? null : view.id;
                      closeAllMenus();
                      setViewMenuId(next);
                    }}
                    className="pr-2 pl-0.5 h-[32px] inline-flex items-center text-current opacity-75 hover:opacity-100 cursor-pointer"
                  >
                    <ChevronDown className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {isMenuOpen && (
                <div
                  role="menu"
                  className="absolute left-0 top-full mt-1.5 z-40 w-48 rounded-xl border border-[#DCE4EE] dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl py-1 text-xs"
                >
                  {isViewDirty && (
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateView(view.id);
                        setViewMenuId(null);
                      }}
                      className="w-full px-3 py-1.5 text-left font-bold text-blue-700 dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-950/60 flex items-center gap-2 cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>Cập nhật góc nhìn</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setRenamingViewId(view.id);
                      setRenameDraft(view.name);
                      setViewMenuId(null);
                    }}
                    className="w-full px-3 py-1.5 text-left font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Đổi tên</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onDuplicateView(view.id);
                      setViewMenuId(null);
                    }}
                    className="w-full px-3 py-1.5 text-left font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Nhân bản</span>
                  </button>
                  <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteView(view.id);
                      setViewMenuId(null);
                    }}
                    className="w-full px-3 py-1.5 text-left font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/60 flex items-center gap-2 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Xóa góc nhìn</span>
                  </button>
                </div>
              )}
            </div>
          );
        })}

        {/* Quick Update Icon (when user has an active view with unsaved edits) */}
        {activeViewId && isViewDirty && viewMode === "MONTHLY" && (
          <ToolbarIconButton
            icon={Save}
            tooltip="Lưu thay đổi vào góc nhìn đang chọn"
            active
            accentTone="blue"
            onClick={() => onUpdateView(activeViewId)}
          />
        )}

        {/* Create Saved View (+ Icon Only + Tooltip) */}
        <div className="relative shrink-0">
          <ToolbarIconButton
            icon={Plus}
            tooltip="Tạo góc nhìn mới"
            active={isSaveViewOpen}
            accentTone="blue"
            aria-expanded={isSaveViewOpen}
            aria-haspopup="dialog"
            testId="save-new-view-btn"
            onClick={() => {
              const next = !isSaveViewOpen;
              closeAllMenus();
              setIsSaveViewOpen(next);
              setNewViewName("");
            }}
          />

          {isSaveViewOpen && (
            <div className="absolute left-0 top-full mt-1.5 z-40 w-72 rounded-xl border border-[#DCE4EE] dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl p-3 space-y-3">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!newViewName.trim()) return;
                  onSaveAsNewView(newViewName.trim());
                  setIsSaveViewOpen(false);
                }}
                className="space-y-2"
              >
                <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
                  Tạo góc nhìn mới từ bộ lọc hiện tại
                </div>
                <input
                  autoFocus
                  type="text"
                  value={newViewName}
                  onChange={(e) => setNewViewName(e.target.value)}
                  placeholder="VD: Kỳ đã đóng, Thả nổi > 10%..."
                  className="w-full h-8 px-2.5 rounded-lg border border-[#DCE4EE] dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100 outline-none focus:border-blue-600"
                />
                <div className="flex items-center justify-end gap-1.5">
                  <button
                    type="button"
                    onClick={() => setIsSaveViewOpen(false)}
                    className="px-2.5 py-1 rounded-md text-[11px] font-semibold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    disabled={!newViewName.trim()}
                    className="px-3 py-1 rounded-md bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-[11px] font-bold cursor-pointer"
                  >
                    Lưu góc nhìn
                  </button>
                </div>
              </form>

              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
                <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Hoặc tạo nhanh từ mẫu:
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {SCHEDULE_VIEW_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.key}
                      type="button"
                      onClick={() => {
                        onCreateViewFromTemplate(tpl);
                        setIsSaveViewOpen(false);
                      }}
                      className="px-2 py-1 rounded-md border border-[#DCE4EE] dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-blue-950/50 hover:border-blue-300 text-[11px] font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                    >
                      + {tpl.name}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
        </div>
      </div>

      {/* Right: 2-Icon Mode Switcher + Display Popover Icon + Export CSV Icon + Expand Icon */}
      <div className="flex items-center gap-1.5 shrink-0">
        {/* 2-Icon Mode Toggle: Theo số kỳ đóng / Theo năm đóng */}
        <div
          role="group"
          aria-label="Chuyển đổi chế độ theo số kỳ đóng hoặc theo năm đóng"
          className="inline-flex items-center rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5 border border-[#DCE4EE] dark:border-slate-700"
        >
          <button
            type="button"
            data-testid="skyone-schedule-mode-monthly"
            aria-pressed={viewMode === "MONTHLY"}
            aria-label="Theo số kỳ đóng"
            title="Theo số kỳ đóng"
            onClick={() => onSwitchViewMode("MONTHLY")}
            className={`inline-flex items-center justify-center w-[30px] h-[28px] rounded-md transition-colors cursor-pointer ${
              viewMode === "MONTHLY"
                ? "bg-white dark:bg-slate-900 text-[#1E3A8A] dark:text-blue-300 shadow-xs"
                : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <ListOrdered className="w-4 h-4" />
          </button>
          <button
            type="button"
            data-testid="skyone-schedule-mode-yearly"
            aria-pressed={viewMode === "YEARLY"}
            aria-label="Theo năm đóng"
            title="Theo năm đóng"
            onClick={() => onSwitchViewMode("YEARLY")}
            className={`inline-flex items-center justify-center w-[30px] h-[28px] rounded-md transition-colors cursor-pointer ${
              viewMode === "YEARLY"
                ? "bg-white dark:bg-slate-900 text-[#1E3A8A] dark:text-blue-300 shadow-xs"
                : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <CalendarRange className="w-4 h-4" />
          </button>
        </div>

        {/* Display Options Popover Icon (Desktop only) */}
        {viewMode === "MONTHLY" && totalRowsCount > 0 && (
          <div className="hidden md:inline-flex items-center">
          <TableDisplayOptionsPopover
            accentTone="blue"
            tooltip="Tùy chỉnh hiển thị (Nhóm, Cột, Mật độ, Phím tắt)"
            density={density}
            onDensityChange={onChangeDensity}
            isOpen={isPropertiesOpen}
            onOpenChange={(next) => {
              if (next) closeAllMenus();
              onTogglePropertiesOpen(next);
            }}
            testId="schedule-properties-btn"
            extraColumnsBadgeCount={hiddenColumnsCount}
            hasExtraActiveCustomization={groupBy !== "NONE"}
            shortcutsItems={SKYONE_SHORTCUT_ITEMS}
            extraTopSection={
              <div className="space-y-1.5">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Nhóm dữ liệu theo
                </div>
                <div className="flex items-center gap-1.5">
                  <select
                    id="schedule-group-by-select"
                    data-testid="schedule-group-by-select"
                    aria-label="Nhóm dữ liệu theo"
                    value={groupBy}
                    onChange={(e) =>
                      onChangeGroupBy(e.target.value as ScheduleGroupBy)
                    }
                    className="flex-1 h-8 px-2 rounded-lg border border-[#DCE4EE] dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-800 dark:text-slate-100 outline-none cursor-pointer"
                  >
                    <option value="NONE">Không nhóm</option>
                    <option value="YEAR">Năm vay</option>
                    <option value="STAGE">Giai đoạn lãi</option>
                    <option value="STATUS">Trạng thái</option>
                  </select>
                  {groupBy !== "NONE" && hasGroups && (
                    <button
                      type="button"
                      onClick={onToggleAllGroups}
                      data-testid="schedule-toggle-all-groups-btn"
                      title={areAllGroupsCollapsed ? "Mở tất cả nhóm" : "Thu gọn tất cả nhóm"}
                      className="h-8 px-2 rounded-lg border border-[#DCE4EE] dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      {areAllGroupsCollapsed ? (
                        <ChevronsUpDown className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronsDownUp className="w-3.5 h-3.5" />
                      )}
                      <span>{areAllGroupsCollapsed ? "Mở" : "Thu"}</span>
                    </button>
                  )}
                </div>
              </div>
            }
            customColumnsContent={
              <div className="py-2">
                <div className="px-3 pb-1.5 flex items-center justify-between gap-2">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Cột hiển thị ({columns.length - hiddenColumnsCount}/{columns.length})
                  </span>
                  <button
                    type="button"
                    onClick={onResetColumns}
                    data-testid="schedule-properties-reset-btn"
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Mặc định</span>
                  </button>
                </div>

                <div className="max-h-52 overflow-y-auto px-1.5 space-y-0.5">
                  {columns.map((col, idx) => {
                    const meta = SCHEDULE_COLUMN_METAS[col.id];
                    const canPin = meta.allowedPins.length > 1;
                    const isPinned = col.pin !== "none";
                    return (
                      <div
                        key={col.id}
                        className="flex items-center justify-between gap-2 px-2 py-1 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/70"
                      >
                        <span
                          className={`font-semibold truncate ${
                            col.visible
                              ? "text-slate-800 dark:text-slate-100"
                              : "text-slate-400 dark:text-slate-500 line-through"
                          }`}
                        >
                          {meta.label}
                        </span>
                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => onMoveCol(col.id, "up")}
                            title="Đẩy cột lên"
                            className="p-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowUp className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === columns.length - 1}
                            onClick={() => onMoveCol(col.id, "down")}
                            title="Đẩy cột xuống"
                            className="p-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowDown className="w-3 h-3" />
                          </button>
                          {canPin && (
                            <button
                              type="button"
                              onClick={() => onToggleColPin(col.id)}
                              title={isPinned ? "Bỏ ghim cột" : "Ghim cột"}
                              className={`p-1 rounded cursor-pointer ${
                                isPinned
                                  ? "text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60"
                                  : "text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                              }`}
                            >
                              {isPinned ? (
                                <PinOff className="w-3 h-3" />
                              ) : (
                                <Pin className="w-3 h-3" />
                              )}
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={!meta.hideable}
                            onClick={() => onToggleColVisibility(col.id)}
                            title={
                              !meta.hideable
                                ? "Cột cốt lõi luôn hiển thị"
                                : col.visible
                                ? "Ẩn cột"
                                : "Hiện cột"
                            }
                            className={`p-1 rounded ${
                              !meta.hideable
                                ? "text-slate-300 dark:text-slate-600 cursor-not-allowed"
                                : col.visible
                                ? "text-slate-700 dark:text-slate-200 cursor-pointer"
                                : "text-slate-400 dark:text-slate-500 cursor-pointer"
                            }`}
                          >
                            {col.visible ? (
                              <Eye className="w-3.5 h-3.5" />
                            ) : (
                              <EyeOff className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            }
          />
          </div>
        )}

        {/* Export CSV Icon Button */}
        {totalRowsCount > 0 && onExportCsv && (
          <ToolbarIconButton
            icon={Download}
            tooltip="Xuất CSV"
            accentTone="blue"
            testId="schedule-export-csv-btn"
            onClick={onExportCsv}
          />
        )}

        {/* Expand / Collapse Icon Button (Desktop only) */}
        {totalRowsCount > 0 && (
          <div className="hidden md:inline-flex items-center">
          <ToolbarIconButton
            icon={isExpanded ? Minimize2 : Maximize2}
            tooltip={isExpanded ? "Thu gọn" : "Mở rộng"}
            active={isExpanded}
            accentTone="blue"
            testId="schedule-expand-toggle-btn"
            onClick={onToggleExpand}
          />
          </div>
        )}
      </div>

      {/* Mobile 1-Tap Quick Status Strip */}
      {viewMode === "MONTHLY" && totalRowsCount > 0 && (
        <div
          role="tablist"
          aria-label="Lọc nhanh trạng thái kỳ trả nợ"
          className="md:hidden w-full flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-1"
        >
          {(
            [
              { id: "ALL", label: "Tất cả", count: statusCounts.ALL },
              { id: "UPCOMING", label: "Chưa đến kỳ", count: statusCounts.UPCOMING },
              { id: "PAID", label: "Đã đóng", count: statusCounts.PAID },
            ] as const
          ).map((item) => {
            const active = activeQuickTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onSelectQuickTab(item.id)}
                className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap tabular-nums border tap-spring transition-colors cursor-pointer shrink-0 ${
                  active
                    ? "bg-blue-600 border-blue-600 text-white"
                    : "bg-slate-50 dark:bg-slate-800 border-[#DCE4EE] dark:border-slate-700 text-slate-600 dark:text-slate-300"
                }`}
              >
                {item.label} ({item.count})
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

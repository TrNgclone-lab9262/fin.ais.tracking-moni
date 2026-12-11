"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  ArrowUpDown,
  BookmarkPlus,
  Check,
  ChevronDown,
  ChevronsDownUp,
  ChevronsUpDown,
  Columns3,
  Copy,
  Download,
  Layers,
  Lock,
  Maximize2,
  Minimize2,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Search,
  Trash2,
  Unlock,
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
import { SchedulePropertiesPopover } from "./SchedulePropertiesPopover";
import {
  DensitySwitcher,
  QuickStatusTabs,
  TableDensity,
  TableShortcutItem,
  TableShortcutsHelp,
} from "@/components/common/table";

const SKYONE_SHORTCUT_ITEMS: TableShortcutItem[] = [
  { keys: ["/"], label: "Tìm nhanh kỳ, ngày, ghi chú" },
  { keys: ["J", "K"], label: "Di chuyển lên / xuống từng kỳ" },
  { keys: ["Enter", "O"], label: "Mở chi tiết kỳ đang chọn" },
  { keys: ["X"], label: "Chọn / bỏ chọn kỳ để đóng hàng loạt" },
  { keys: ["Alt", "← / →"], label: "Chuyển kỳ trước / sau khi xem chi tiết" },
  { keys: ["F"], label: "Bật / tắt toàn màn hình tập trung" },
  { keys: ["Ctrl", "Z / Y"], label: "Hoàn tác / làm lại khi mở khóa sửa" },
  { keys: ["Esc"], label: "Đóng khung / hủy chọn" },
];

interface ScheduleViewToolbarProps {
  compact: boolean;
  viewMode: "MONTHLY" | "YEARLY";
  totalRowsCount: number;
  yearlyCount: number;
  currentReferencePeriod: number;
  availableYears: number[];
  // Saved Views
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
  onResetRootView: (viewId: string) => void;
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
  onAddOrUpdateFilter: (field: ScheduleFilterField, value: string, replaceId?: string) => void;
  onRemoveFilter: (id: string) => void;
  onClearAllFilters: () => void;
  onAddOrToggleSort: (field: ScheduleSortField, direction?: "asc" | "desc") => void;
  onRemoveSort: (field: ScheduleSortField) => void;
  onClearAllSorts: () => void;
  // Group & Columns & Expand
  groupBy: ScheduleGroupBy;
  hasGroups: boolean;
  areAllGroupsCollapsed: boolean;
  onChangeGroupBy: (g: ScheduleGroupBy) => void;
  onToggleAllGroups: () => void;
  columns: ColumnPreference[];
  isPropertiesOpen: boolean;
  onTogglePropertiesOpen: () => void;
  onCloseProperties: () => void;
  onToggleColVisibility: (id: ScheduleColumnId) => void;
  onMoveCol: (id: ScheduleColumnId, dir: "up" | "down") => void;
  onReorderCol: (sourceId: ScheduleColumnId, targetId: ScheduleColumnId) => void;
  onToggleColPin: (id: ScheduleColumnId) => void;
  onResetColumns: () => void;
  density: TableDensity;
  onChangeDensity: (d: TableDensity) => void;
  isExpanded: boolean;
  onToggleExpand: () => void;
  // Quick Actions & Lock & Export & Shortcuts
  onSelectDuePeriods: () => void;
  onJumpToReference: () => void;
  onExportCsv?: () => void;
  shortcutsHelpOpen?: boolean;
  onShortcutsHelpOpenChange?: (open: boolean) => void;
  isCashflowLocked: boolean;
  invalidDateCount: number;
  onUnlockCashflow: () => void;
  onCancelUnlock: () => void;
  onSaveAndLock: () => void;
}

export function ScheduleViewToolbar({
  compact,
  viewMode,
  totalRowsCount,
  yearlyCount,
  currentReferencePeriod,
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
  onResetRootView,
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
  onCloseProperties,
  onToggleColVisibility,
  onMoveCol,
  onReorderCol,
  onToggleColPin,
  onResetColumns,
  density,
  onChangeDensity,
  isExpanded,
  onToggleExpand,
  onSelectDuePeriods,
  onJumpToReference,
  onExportCsv,
  shortcutsHelpOpen,
  onShortcutsHelpOpenChange,
  isCashflowLocked,
  invalidDateCount,
  onUnlockCashflow,
  onCancelUnlock,
  onSaveAndLock,
}: ScheduleViewToolbarProps) {
  const [isAddFilterOpen, setIsAddFilterOpen] = useState(false);
  const [editingFilterId, setEditingFilterId] = useState<string | null>(null);
  const [newFilterField, setNewFilterField] = useState<ScheduleFilterField>("status");
  const [newFilterValue, setNewFilterValue] = useState<string>("VERIFIED");

  const [isSortOpen, setIsSortOpen] = useState(false);
  const [isSaveViewOpen, setIsSaveViewOpen] = useState(false);
  const [newViewName, setNewViewName] = useState("");
  const [viewMenuId, setViewMenuId] = useState<string | null>(null);
  const [renamingViewId, setRenamingViewId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState("");

  const toolbarRef = useRef<HTMLDivElement | null>(null);
  const propertiesAnchorRef = useRef<HTMLDivElement | null>(null);

  const visibleColumnsCount = columns.filter((c) => c.visible).length;

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (toolbarRef.current && !toolbarRef.current.contains(target)) {
        setIsAddFilterOpen(false);
        setEditingFilterId(null);
        setIsSortOpen(false);
        setIsSaveViewOpen(false);
        setViewMenuId(null);
      }
      if (
        isPropertiesOpen &&
        propertiesAnchorRef.current &&
        !propertiesAnchorRef.current.contains(target)
      ) {
        onCloseProperties();
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [isPropertiesOpen, onCloseProperties]);

  const getDefaultValueForField = (field: ScheduleFilterField): string => {
    switch (field) {
      case "status":
        return "VERIFIED";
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
      case "hasOverrideOrNote":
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
          <option value="VERIFIED">Đã xác thực BIDV</option>
          <option value="UNPAID">Chưa đóng</option>
          <option value="PAID">Đã đóng</option>
          <option value="DUE_OR_OVERDUE">Sắp đến hạn / Quá hạn</option>
          <option value="OVERDUE">Quá hạn</option>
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

  return (
    <div ref={toolbarRef} className="space-y-2.5">
      {/* Row 1: Saved View Tabs + Mode & Table Workspace Controls */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-2.5 pb-2.5 border-b border-slate-100 dark:border-slate-800">
        {/* Saved View Tabs Strip (Wraps cleanly, zero clipping/scrollbar) */}
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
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
                    className="h-8 w-36 px-2 rounded-lg border border-blue-500 bg-white dark:bg-slate-900 text-xs font-bold text-slate-900 dark:text-slate-100 outline-none"
                  />
                </form>
              );
            }

            return (
              <div key={view.id} className="relative shrink-0">
                <div
                  className={`inline-flex items-center rounded-lg border transition-colors ${
                    isActive
                      ? "bg-[#1E3A8A]/8 dark:bg-blue-950/60 border-blue-300 dark:border-blue-700 text-[#1E3A8A] dark:text-blue-200"
                      : "bg-transparent border-transparent hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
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
                    className="min-h-[32px] px-2.5 py-1 text-xs font-bold whitespace-nowrap cursor-pointer"
                  >
                    {view.name}
                    {isActive && isViewDirty && (
                      <span
                        title="Có thay đổi chưa lưu vào góc nhìn này"
                        className="ml-1 text-blue-600 dark:text-blue-400"
                      >
                        *
                      </span>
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
                        setViewMenuId((prev) => (prev === view.id ? null : view.id));
                        setIsSaveViewOpen(false);
                      }}
                      className="pr-2 pl-0.5 min-h-[32px] inline-flex items-center text-current opacity-75 hover:opacity-100 cursor-pointer"
                    >
                      <ChevronDown className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {isMenuOpen && (
                  <div
                    role="menu"
                    className="absolute left-0 top-full mt-1.5 z-30 w-48 rounded-xl border border-[#DCE4EE] dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl py-1 text-xs"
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
                        <span>Cập nhật góc nhìn này</span>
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

                    {view.isRoot && (
                      <button
                        type="button"
                        onClick={() => {
                          onResetRootView(view.id);
                          setViewMenuId(null);
                        }}
                        className="w-full px-3 py-1.5 text-left font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Đặt lại bảng gốc</span>
                      </button>
                    )}

                    {allViews.length > 1 && (
                      <>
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
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })}

          {/* Quick Update + Add New View Controls */}
          {isViewDirty && viewMode === "MONTHLY" && (
            <button
              type="button"
              onClick={() => onUpdateView(activeViewId)}
              title="Lưu bộ lọc, sắp xếp, cột và nhóm hiện tại vào tab đang chọn"
              className="min-h-[32px] px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/60 text-[11px] font-bold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer shrink-0"
            >
              <Save className="w-3 h-3" />
              <span>Cập nhật</span>
            </button>
          )}

          <div className="relative shrink-0">
            <button
              type="button"
              data-testid="save-new-view-btn"
              onClick={() => {
                setIsSaveViewOpen((v) => !v);
                setViewMenuId(null);
                setNewViewName("");
              }}
              className="min-h-[32px] px-2.5 py-1 rounded-lg border border-dashed border-[#DCE4EE] dark:border-slate-700 hover:border-blue-400 text-slate-600 dark:text-slate-300 hover:text-blue-700 dark:hover:text-blue-300 text-[11px] font-bold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
            >
              <BookmarkPlus className="w-3.5 h-3.5" />
              <span>{isViewDirty ? "Lưu góc nhìn mới" : "+ View"}</span>
            </button>

            {isSaveViewOpen && (
              <div className="absolute left-0 top-full mt-1.5 z-30 w-72 rounded-xl border border-[#DCE4EE] dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl p-3 space-y-3">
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
                    Tạo View Tab từ trạng thái hiện tại
                  </div>
                  <input
                    autoFocus
                    type="text"
                    value={newViewName}
                    onChange={(e) => setNewViewName(e.target.value)}
                    placeholder="VD: Sao kê BIDV, Thả nổi > 10%..."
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
                      Lưu View
                    </button>
                  </div>
                </form>

                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
                  <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    Hoặc tạo nhanh từ mẫu gợi ý:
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

        {/* Right: Mode Toggle + Group + Columns + Expand + Lock */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div
            role="group"
            aria-label="Chuyển đổi góc nhìn tháng hoặc tổng hợp năm"
            className="inline-flex items-center rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5 border border-[#DCE4EE] dark:border-slate-700"
          >
            <button
              type="button"
              data-testid="skyone-schedule-mode-monthly"
              aria-pressed={viewMode === "MONTHLY"}
              onClick={() => onSwitchViewMode("MONTHLY")}
              className={`min-h-[30px] px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                viewMode === "MONTHLY"
                  ? "bg-white dark:bg-slate-900 text-[#1E3A8A] dark:text-blue-300 shadow-xs"
                  : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              Chi tiết ({totalRowsCount})
            </button>
            <button
              type="button"
              data-testid="skyone-schedule-mode-yearly"
              aria-pressed={viewMode === "YEARLY"}
              onClick={() => onSwitchViewMode("YEARLY")}
              className={`min-h-[30px] px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                viewMode === "YEARLY"
                  ? "bg-white dark:bg-slate-900 text-[#1E3A8A] dark:text-blue-300 shadow-xs"
                  : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              Theo Năm ({yearlyCount})
            </button>
          </div>

          {viewMode === "MONTHLY" && totalRowsCount > 0 && (
            <>
              <div className="hidden md:inline-flex items-center gap-1 rounded-lg border border-[#DCE4EE] dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 min-h-[32px]">
                <Layers className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
                <select
                  id="schedule-group-by-select"
                  data-testid="schedule-group-by-select"
                  aria-label="Nhóm dữ liệu theo"
                  value={groupBy}
                  onChange={(e) => onChangeGroupBy(e.target.value as ScheduleGroupBy)}
                  className="bg-transparent text-[11px] font-bold text-slate-700 dark:text-slate-200 outline-none cursor-pointer pr-1"
                >
                  <option value="NONE">Không nhóm</option>
                  <option value="YEAR">Nhóm: Năm vay</option>
                  <option value="STAGE">Nhóm: Giai đoạn</option>
                  <option value="STATUS">Nhóm: Trạng thái</option>
                </select>
              </div>

              {groupBy !== "NONE" && hasGroups && (
                <button
                  type="button"
                  onClick={onToggleAllGroups}
                  data-testid="schedule-toggle-all-groups-btn"
                  className="hidden md:inline-flex min-h-[32px] px-2 py-1 rounded-lg border border-[#DCE4EE] dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-[11px] font-bold items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {areAllGroupsCollapsed ? (
                    <ChevronsUpDown className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronsDownUp className="w-3.5 h-3.5" />
                  )}
                  <span>{areAllGroupsCollapsed ? "Mở nhóm" : "Thu nhóm"}</span>
                </button>
              )}

              <div ref={propertiesAnchorRef} className="relative hidden md:block">
                <button
                  type="button"
                  data-testid="schedule-properties-btn"
                  aria-expanded={isPropertiesOpen}
                  onClick={onTogglePropertiesOpen}
                  className={`min-h-[32px] px-2.5 py-1 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    isPropertiesOpen
                      ? "border-blue-400 bg-blue-50 dark:bg-blue-950/60 text-blue-800 dark:text-blue-200"
                      : "border-[#DCE4EE] dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                  }`}
                >
                  <Columns3 className="w-3.5 h-3.5" />
                  <span>
                    Cột ({visibleColumnsCount}/{columns.length})
                  </span>
                </button>

                {isPropertiesOpen && (
                  <div className="absolute right-0 top-full mt-2 z-30">
                    <SchedulePropertiesPopover
                      columns={columns}
                      onToggleVisibility={onToggleColVisibility}
                      onMoveColumn={onMoveCol}
                      onReorderColumns={onReorderCol}
                      onTogglePin={onToggleColPin}
                      onResetDefaults={onResetColumns}
                      onClose={onCloseProperties}
                    />
                  </div>
                )}
              </div>

              <DensitySwitcher
                value={density}
                onChange={onChangeDensity}
                className="hidden md:inline-flex"
              />

              <TableShortcutsHelp
                items={SKYONE_SHORTCUT_ITEMS}
                isOpen={shortcutsHelpOpen}
                onOpenChange={onShortcutsHelpOpenChange}
              />
            </>
          )}

          {totalRowsCount > 0 && onExportCsv && (
            <button
              type="button"
              data-testid="schedule-export-csv-btn"
              onClick={onExportCsv}
              title={
                viewMode === "YEARLY"
                  ? "Xuất bảng tổng hợp theo năm ra CSV"
                  : "Xuất danh sách kỳ đang lọc ra CSV"
              }
              className="min-h-[32px] px-2.5 py-1 rounded-lg border border-[#DCE4EE] dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-[11px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Xuất CSV</span>
            </button>
          )}

          {totalRowsCount > 0 && (
            <button
              type="button"
              data-testid="schedule-expand-toggle-btn"
              onClick={onToggleExpand}
              title={
                isExpanded
                  ? "Thu gọn bảng về giao diện tổng quan (Esc)"
                  : "Mở rộng toàn màn hình tập trung vào bảng (Phím F)"
              }
              className={`min-h-[32px] px-2.5 py-1 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                isExpanded
                  ? "border-blue-400 bg-blue-50 dark:bg-blue-950/60 text-blue-800 dark:text-blue-200"
                  : "border-[#DCE4EE] dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
              }`}
            >
              {isExpanded ? (
                <>
                  <Minimize2 className="w-3.5 h-3.5" />
                  <span>Thu gọn</span>
                </>
              ) : (
                <>
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span>Mở rộng</span>
                </>
              )}
            </button>
          )}

          {!compact && (
            <>
              {isCashflowLocked ? (
                <button
                  type="button"
                  data-testid="skyone-schedule-unlock-btn"
                  onClick={onUnlockCashflow}
                  className="min-h-[32px] px-2.5 py-1 rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/50 hover:bg-amber-100 dark:hover:bg-amber-900/60 text-amber-800 dark:text-amber-200 text-[11px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Unlock className="w-3.5 h-3.5" />
                  <span>Mở khóa sửa từng kỳ</span>
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    data-testid="skyone-schedule-cancel-lock-btn"
                    onClick={onCancelUnlock}
                    className="min-h-[32px] px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-[11px] font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Hủy</span>
                  </button>
                  <button
                    type="button"
                    data-testid="skyone-schedule-save-lock-btn"
                    disabled={invalidDateCount > 0}
                    onClick={onSaveAndLock}
                    className="min-h-[32px] px-3 py-1 rounded-lg bg-[#1E3A8A] hover:bg-blue-900 dark:bg-blue-600 dark:hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-[11px] font-extrabold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>Lưu &amp; Khóa lại</span>
                  </button>
                </>
              )}
            </>
          )}
        </div>
      </div>

      {/* Quick Status Tabs Strip */}
      {viewMode === "MONTHLY" && totalRowsCount > 0 && (
        <QuickStatusTabs
          accentTone="blue"
          ariaLabel="Lọc nhanh theo trạng thái kỳ trả nợ"
          activeId={activeQuickTab}
          onChange={(id) => onSelectQuickTab(id as ScheduleQuickTabId)}
          items={[
            { id: "ALL", label: "Tất cả", count: statusCounts.ALL },
            { id: "VERIFIED", label: "Đã xác thực", count: statusCounts.VERIFIED },
            { id: "PAID", label: "Đã đóng", count: statusCounts.PAID },
            { id: "DUE_OR_OVERDUE", label: "Sắp / Quá hạn", count: statusCounts.DUE_OR_OVERDUE },
            { id: "UPCOMING", label: "Chưa đến kỳ", count: statusCounts.UPCOMING },
            { id: "OVERRIDDEN", label: "Chỉnh tay / Ghi chú", count: statusCounts.OVERRIDDEN },
          ]}
        />
      )}

      {/* Row 2: Search + Filter Chips + Sort Chips + Quick Jump */}
      {viewMode === "MONTHLY" && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5 flex-1 min-w-0">
            {/* Quick Search */}
            <div className="relative w-44 sm:w-52 shrink-0">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                data-testid="schedule-quick-search-input"
                value={searchQuery}
                onChange={(e) => onChangeSearchQuery(e.target.value)}
                placeholder="Tìm #kỳ, ngày, ghi chú... (/)"
                className="w-full h-8 pl-8 pr-7 rounded-lg border border-[#DCE4EE] dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 outline-none focus:border-blue-600"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onChangeSearchQuery("")}
                  aria-label="Xóa tìm kiếm"
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 p-0.5 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>

            {/* Active Filter Chips */}
            {filters.map((rule) => {
              const isEditing = editingFilterId === rule.id;
              return (
                <div key={rule.id} className="relative">
                  <div className="inline-flex items-center h-8 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50/80 dark:bg-blue-950/60 text-blue-800 dark:text-blue-200 text-[11px] font-bold">
                    <button
                      type="button"
                      onClick={() =>
                        setEditingFilterId((prev) => (prev === rule.id ? null : rule.id))
                      }
                      className="px-2.5 h-full inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                    >
                      <span>{formatFilterChipLabel(rule)}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveFilter(rule.id)}
                      aria-label={`Xóa điều kiện ${formatFilterChipLabel(rule)}`}
                      className="pr-2 pl-0.5 h-full inline-flex items-center text-blue-600 dark:text-blue-300 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>

                  {isEditing && (
                    <div className="absolute left-0 top-full mt-1.5 z-30 w-56 rounded-xl border border-[#DCE4EE] dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl p-2.5 space-y-2">
                      <div className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                        {FILTER_FIELD_LABELS[rule.field]}
                      </div>
                      {renderFilterValueInput(rule.field, rule.value, (val) =>
                        onAddOrUpdateFilter(rule.field, val, rule.id)
                      )}
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={() => setEditingFilterId(null)}
                          className="px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 text-[11px] font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
                        >
                          Xong
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}

            {/* Add Filter Button + Popover */}
            <div className="relative">
              <button
                type="button"
                data-testid="schedule-add-filter-btn"
                onClick={() => {
                  setIsAddFilterOpen((v) => !v);
                  setIsSortOpen(false);
                }}
                className="h-8 px-2.5 rounded-lg border border-[#DCE4EE] dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-[11px] font-bold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Lọc</span>
              </button>

              {isAddFilterOpen && (
                <div className="absolute left-0 top-full mt-1.5 z-30 w-64 rounded-xl border border-[#DCE4EE] dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl p-3 space-y-2.5">
                  <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                    Thêm điều kiện lọc
                  </div>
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

                  {renderFilterValueInput(newFilterField, newFilterValue, setNewFilterValue)}

                  <div className="flex items-center justify-end gap-1.5 pt-1">
                    <button
                      type="button"
                      onClick={() => setIsAddFilterOpen(false)}
                      className="px-2.5 py-1 rounded-md text-[11px] font-semibold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      Hủy
                    </button>
                    <button
                      type="button"
                      data-testid="schedule-apply-filter-btn"
                      onClick={() => {
                        onAddOrUpdateFilter(newFilterField, newFilterValue);
                        setIsAddFilterOpen(false);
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

            {/* Active Sort Chips */}
            {sortRules.map((rule) => (
              <div
                key={rule.field}
                className="inline-flex items-center h-8 rounded-lg border border-indigo-200 dark:border-indigo-800 bg-indigo-50/80 dark:bg-indigo-950/60 text-indigo-800 dark:text-indigo-200 text-[11px] font-bold"
              >
                <button
                  type="button"
                  onClick={() =>
                    onAddOrToggleSort(
                      rule.field,
                      rule.direction === "asc" ? "desc" : "asc"
                    )
                  }
                  title="Bấm để đảo chiều sắp xếp"
                  className="px-2.5 h-full inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  {rule.direction === "asc" ? (
                    <ArrowUp className="w-3 h-3" />
                  ) : (
                    <ArrowDown className="w-3 h-3" />
                  )}
                  <span>{SORT_FIELD_LABELS[rule.field]}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onRemoveSort(rule.field)}
                  aria-label={`Bỏ sắp xếp theo ${SORT_FIELD_LABELS[rule.field]}`}
                  className="pr-2 pl-0.5 h-full inline-flex items-center text-indigo-600 dark:text-indigo-300 hover:text-rose-600 cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ))}

            {/* Sort Menu Button */}
            <div className="relative">
              <button
                type="button"
                data-testid="schedule-sort-btn"
                onClick={() => {
                  setIsSortOpen((v) => !v);
                  setIsAddFilterOpen(false);
                }}
                className="h-8 px-2.5 rounded-lg border border-[#DCE4EE] dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-[11px] font-bold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
              >
                <ArrowUpDown className="w-3.5 h-3.5" />
                <span>Sắp xếp</span>
              </button>

              {isSortOpen && (
                <div className="absolute left-0 top-full mt-1.5 z-30 w-56 rounded-xl border border-[#DCE4EE] dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl p-2 space-y-1">
                  <div className="px-2 py-1 text-[11px] font-bold text-slate-500 dark:text-slate-400 flex items-center justify-between">
                    <span>Chọn cột sắp xếp</span>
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
                  {(Object.keys(SORT_FIELD_LABELS) as ScheduleSortField[]).map((field) => {
                    const active = sortRules.find((s) => s.field === field);
                    return (
                      <div
                        key={field}
                        className="flex items-center justify-between gap-1 px-2 py-1 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 text-xs"
                      >
                        <span
                          className={`font-semibold ${
                            active
                              ? "text-indigo-700 dark:text-indigo-300"
                              : "text-slate-700 dark:text-slate-200"
                          }`}
                        >
                          {SORT_FIELD_LABELS[field]}
                        </span>
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              onAddOrToggleSort(field, "asc");
                              setIsSortOpen(false);
                            }}
                            title="Tăng dần"
                            className={`px-1.5 py-0.5 rounded text-[11px] font-bold cursor-pointer ${
                              active?.direction === "asc"
                                ? "bg-indigo-600 text-white"
                                : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200"
                            }`}
                          >
                            ↑
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onAddOrToggleSort(field, "desc");
                              setIsSortOpen(false);
                            }}
                            title="Giảm dần"
                            className={`px-1.5 py-0.5 rounded text-[11px] font-bold cursor-pointer ${
                              active?.direction === "desc"
                                ? "bg-indigo-600 text-white"
                                : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200"
                            }`}
                          >
                            ↓
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {(filters.length > 0 || searchQuery) && (
              <button
                type="button"
                onClick={onClearAllFilters}
                className="h-8 px-2 rounded-lg text-[11px] font-semibold text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 cursor-pointer whitespace-nowrap"
              >
                Xóa lọc
              </button>
            )}
          </div>

          {/* Right Quick Actions */}
          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onSelectDuePeriods}
              className="h-8 px-2.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 font-bold text-[11px] whitespace-nowrap cursor-pointer"
            >
              Chọn kỳ đến hạn
            </button>

            <button
              type="button"
              onClick={onJumpToReference}
              className="h-8 px-2.5 rounded-lg bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 border border-blue-200 dark:border-blue-800 text-blue-800 dark:text-blue-200 text-[11px] font-bold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
            >
              <ArrowRight className="w-3.5 h-3.5" />
              <span>Nhảy tới #{currentReferencePeriod}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

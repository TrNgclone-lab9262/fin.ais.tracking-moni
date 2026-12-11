"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowRightLeft,
  CheckCircle2,
  CheckSquare,
  ClipboardCopy,
  Copy,
  Download,
  Eye,
  FileText,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Scale,
  Search,
  ShieldCheck,
  Square,
  Trash2,
  X,
} from "lucide-react";
import {
  DetailPeekMode,
  GoldCategory,
  GoldLot,
  GoldPortfolioState,
  GoldSaleEvent,
  GoldStorageLocation,
} from "@/types/finance";
import {
  GOLD_CATEGORY_META,
  GOLD_STORAGE_LABELS,
  GoldIntegrityAuditReport,
  GoldLotEvaluation,
  GoldPortfolioMetrics,
  exportGoldVaultToCsv,
  exportSelectedGoldLotsToCsv,
  formatChiWeight,
} from "@/lib/goldEngine";
import { formatDateVN, formatShortVNDMasked, formatVNDMasked } from "@/lib/formatters";
import { copyTextToClipboard } from "@/lib/rowClipboard";
import { getScopedStorageKey } from "@/lib/storage";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import {
  ActiveFilterChipItem,
  ActiveFilterChips,
  ColumnVisibilityMenu,
  ContextualBulkBar,
  createSavedFlashKey,
  DensitySwitcher,
  HighlightText,
  InlineEditableCell,
  QuickStatusTabs,
  RowActionMenu,
  SelectionHeaderCell,
  SelectionRowCell,
  SortDirection,
  SortableHeaderCell,
  TableColumnToggleItem,
  TableEmptyState,
  TablePagination,
  TableShortcutsHelp,
  TableStickyFooter,
  useRowSelection,
  useSavedCellFlash,
  useTableDensity,
  useTableKeyboardNavigation,
  useTablePagination,
} from "@/components/common/table";
import { GOLD_CATEGORIES, SALE_PURPOSE_LABELS } from "./goldConstants";
import { GoldLotSidePeek } from "./GoldLotSidePeek";
import { GoldStocktakePanel } from "./GoldStocktakePanel";

interface GoldLotsTabProps {
  goldPortfolio: GoldPortfolioState;
  metrics: GoldPortfolioMetrics;
  integrityReport: GoldIntegrityAuditReport;
  peekMode?: DetailPeekMode;
  isPrivacyMode: boolean;
  husbandName?: string;
  wifeName?: string;
  onOpenAddLot: () => void;
  onEditLot: (lot: GoldLot) => void;
  onDuplicateLot?: (lot: GoldLot) => void;
  onUpdateLot?: (id: string, patch: Partial<GoldLot>) => void;
  onSellLot: (lot: GoldLot) => void;
  onDeleteLot: (id: string) => void;
  onBulkUpdateLots?: (
    ids: string[],
    patch: Partial<Pick<GoldLot, "storageLocation">>
  ) => number;
  onBulkDeleteLots?: (ids: string[]) => number;
  onUndoSale: (
    saleId: string,
    options?: { deleteLinkedFinanceTx?: boolean }
  ) => { ok: boolean; error?: string };
  onReconcilePortfolio: () => {
    fixedLotIds: string[];
    repairedQuoteCategories: GoldCategory[];
    remainingIssuesCount: number;
  };
  onPrintVaultAudit: () => void;
}

type LotSortField = "DATE" | "PNL" | "WEIGHT" | "COST" | "BID";
type LotSortPreset =
  | "DATE_DESC"
  | "DATE_ASC"
  | "PNL_DESC"
  | "WEIGHT_DESC"
  | "BID_DESC"
  | "COST_DESC";

type GoldLotColumnId =
  | "lot"
  | "purchaseDate"
  | "weight"
  | "unitCost"
  | "bidValue"
  | "pnl";

const GOLD_LOTS_COLS_STORAGE_KEY = "HOME_MONI_TABLE_COLS_V2::gold_lots";

const DEFAULT_GOLD_LOT_COLUMNS: TableColumnToggleItem[] = [
  { id: "lot", label: "Lô vàng & Chứng từ Seri", visible: true, hideable: false },
  { id: "purchaseDate", label: "Ngày mua", visible: true, hideable: true },
  { id: "weight", label: "Khối lượng (chỉ)", visible: true, hideable: true },
  { id: "unitCost", label: "Giá vốn / chỉ", visible: true, hideable: true },
  { id: "bidValue", label: "Giá trị Bid", visible: true, hideable: true },
  { id: "pnl", label: "Lãi/Lỗ tạm tính", visible: true, hideable: true },
];

function readStoredGoldLotColumns(): Record<GoldLotColumnId, boolean> {
  const fallback: Record<GoldLotColumnId, boolean> = {
    lot: true,
    purchaseDate: true,
    weight: true,
    unitCost: true,
    bidValue: true,
    pnl: true,
  };
  if (typeof window === "undefined") return fallback;
  try {
    const key = getScopedStorageKey(GOLD_LOTS_COLS_STORAGE_KEY) || GOLD_LOTS_COLS_STORAGE_KEY;
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<Record<GoldLotColumnId, boolean>>;
    return {
      lot: true,
      purchaseDate: typeof parsed.purchaseDate === "boolean" ? parsed.purchaseDate : true,
      weight: typeof parsed.weight === "boolean" ? parsed.weight : true,
      unitCost: typeof parsed.unitCost === "boolean" ? parsed.unitCost : true,
      bidValue: typeof parsed.bidValue === "boolean" ? parsed.bidValue : true,
      pnl: typeof parsed.pnl === "boolean" ? parsed.pnl : true,
    };
  } catch {
    return fallback;
  }
}

export function GoldLotsTab({
  goldPortfolio,
  metrics,
  integrityReport,
  peekMode = "CENTER",
  isPrivacyMode,
  husbandName = "Chồng",
  wifeName = "Vợ",
  onOpenAddLot,
  onEditLot,
  onDuplicateLot,
  onUpdateLot,
  onSellLot,
  onDeleteLot,
  onBulkUpdateLots,
  onBulkDeleteLots,
  onUndoSale,
  onReconcilePortfolio,
  onPrintVaultAudit,
}: GoldLotsTabProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<GoldCategory | "ALL">("ALL");
  const [storageFilter, setStorageFilter] = useState<GoldStorageLocation | "ALL">("ALL");
  const [lotQuickTab, setLotQuickTab] = useState<
    "ALL" | "FULL" | "PARTIAL" | "HOME_SAFE" | "EXTERNAL_CUSTODY"
  >("ALL");
  const [sortField, setSortField] = useState<LotSortField>("DATE");
  const [sortDir, setSortDir] = useState<SortDirection>("desc");
  const [activePeekLotId, setActivePeekLotId] = useState<string | null>(null);
  const [pendingDeleteLot, setPendingDeleteLot] = useState<GoldLot | null>(null);
  const [isBulkDeleteOpen, setIsBulkDeleteOpen] = useState(false);
  const [pendingUndoSale, setPendingUndoSale] = useState<GoldSaleEvent | null>(null);
  const [deleteLinkedTxOnUndo, setDeleteLinkedTxOnUndo] = useState(true);
  const [isReconcileConfirmOpen, setIsReconcileConfirmOpen] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [isStocktakeOpen, setIsStocktakeOpen] = useState(
    () => integrityReport.errorCount > 0 || integrityReport.warningCount > 0
  );
  const [isMobileSelectMode, setIsMobileSelectMode] = useState(false);
  const [isGoldShortcutsOpen, setIsGoldShortcutsOpen] = useState(false);
  const lotSearchInputRef = useRef<HTMLInputElement>(null);
  const { density, setDensity, config: densityConfig } = useTableDensity("gold_lots");
  const { triggerFlash: triggerGoldFlash, isFlashed: isGoldRowFlashed } = useSavedCellFlash();
  const [goldLotColVisibility, setGoldLotColVisibility] = useState<
    Record<GoldLotColumnId, boolean>
  >(() => readStoredGoldLotColumns());

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const key =
        getScopedStorageKey(GOLD_LOTS_COLS_STORAGE_KEY) || GOLD_LOTS_COLS_STORAGE_KEY;
      window.localStorage.setItem(key, JSON.stringify(goldLotColVisibility));
    } catch {
      // Ignore quota errors
    }
  }, [goldLotColVisibility]);

  const handleToggleGoldLotColumn = (colId: string) => {
    const id = colId as GoldLotColumnId;
    if (id === "lot") return;
    setGoldLotColVisibility((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleResetGoldLotColumns = () => {
    setGoldLotColVisibility({
      lot: true,
      purchaseDate: true,
      weight: true,
      unitCost: true,
      bidValue: true,
      pnl: true,
    });
  };

  const goldLotColumnToggleItems = useMemo<TableColumnToggleItem[]>(
    () =>
      DEFAULT_GOLD_LOT_COLUMNS.map((c) => ({
        ...c,
        visible: goldLotColVisibility[c.id as GoldLotColumnId] ?? true,
      })),
    [goldLotColVisibility]
  );

  const visibleGoldColsCount = useMemo(
    () =>
      (["lot", "purchaseDate", "weight", "unitCost", "bidValue", "pnl"] as GoldLotColumnId[]).filter(
        (c) => goldLotColVisibility[c]
      ).length,
    [goldLotColVisibility]
  );
  const totalGoldCols = 1 + visibleGoldColsCount + 1;
  const leadingFooterColSpan =
    1 + (goldLotColVisibility.lot ? 1 : 0) + (goldLotColVisibility.purchaseDate ? 1 : 0);

  const hasAuditIssues = integrityReport.errorCount > 0 || integrityReport.warningCount > 0;

  const handleToggleSort = (field: LotSortField) => {
    if (sortField === field) {
      setSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDir("desc");
    }
  };

  const handleSortPresetChange = (preset: LotSortPreset) => {
    switch (preset) {
      case "DATE_ASC":
        setSortField("DATE");
        setSortDir("asc");
        break;
      case "PNL_DESC":
        setSortField("PNL");
        setSortDir("desc");
        break;
      case "WEIGHT_DESC":
        setSortField("WEIGHT");
        setSortDir("desc");
        break;
      case "BID_DESC":
        setSortField("BID");
        setSortDir("desc");
        break;
      case "COST_DESC":
        setSortField("COST");
        setSortDir("desc");
        break;
      default:
        setSortField("DATE");
        setSortDir("desc");
        break;
    }
  };

  const currentSortPreset: LotSortPreset | "CUSTOM" =
    sortField === "DATE" && sortDir === "desc"
      ? "DATE_DESC"
      : sortField === "DATE" && sortDir === "asc"
        ? "DATE_ASC"
        : sortField === "PNL" && sortDir === "desc"
          ? "PNL_DESC"
          : sortField === "WEIGHT" && sortDir === "desc"
            ? "WEIGHT_DESC"
            : sortField === "BID" && sortDir === "desc"
              ? "BID_DESC"
              : sortField === "COST" && sortDir === "desc"
                ? "COST_DESC"
                : "CUSTOM";

  const handleExportCsv = () => {
    exportGoldVaultToCsv(goldPortfolio, metrics, { maskSensitive: isPrivacyMode });
    setStatusNotice(
      isPrivacyMode
        ? "Đã xuất CSV với số tiền và mã seri được ẩn theo Chế độ Riêng tư."
        : "Đã xuất bảng kê Sổ Lô Vàng (CSV chuẩn UTF-8)."
    );
  };

  const lotQuickTabCounts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const counts = {
      ALL: 0,
      FULL: 0,
      PARTIAL: 0,
      HOME_SAFE: 0,
      EXTERNAL_CUSTODY: 0,
    };
    for (const ev of metrics.lotEvaluations) {
      if (categoryFilter !== "ALL" && ev.lot.category !== categoryFilter) continue;
      if (storageFilter !== "ALL" && ev.lot.storageLocation !== storageFilter) continue;
      if (q) {
        const matched =
          ev.lot.brand.toLowerCase().includes(q) ||
          (ev.lot.serialNumber || "").toLowerCase().includes(q) ||
          (ev.lot.certificateCode || "").toLowerCase().includes(q) ||
          (ev.lot.storeName || "").toLowerCase().includes(q) ||
          (ev.lot.invoiceNote || "").toLowerCase().includes(q);
        if (!matched) continue;
      }
      counts.ALL += 1;
      if (ev.lot.remainingChi < ev.lot.quantityChi - 0.0001) {
        counts.PARTIAL += 1;
      } else {
        counts.FULL += 1;
      }
      if (ev.lot.storageLocation === "HOME_SAFE") {
        counts.HOME_SAFE += 1;
      } else {
        counts.EXTERNAL_CUSTODY += 1;
      }
    }
    return counts;
  }, [metrics.lotEvaluations, searchQuery, categoryFilter, storageFilter]);

  const filteredEvaluations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = metrics.lotEvaluations.filter((ev) => {
      if (categoryFilter !== "ALL" && ev.lot.category !== categoryFilter) return false;
      if (storageFilter !== "ALL" && ev.lot.storageLocation !== storageFilter) return false;
      if (lotQuickTab === "FULL" && ev.lot.remainingChi < ev.lot.quantityChi - 0.0001) {
        return false;
      }
      if (lotQuickTab === "PARTIAL" && ev.lot.remainingChi >= ev.lot.quantityChi - 0.0001) {
        return false;
      }
      if (lotQuickTab === "HOME_SAFE" && ev.lot.storageLocation !== "HOME_SAFE") {
        return false;
      }
      if (lotQuickTab === "EXTERNAL_CUSTODY" && ev.lot.storageLocation === "HOME_SAFE") {
        return false;
      }
      if (!q) return true;
      return (
        ev.lot.brand.toLowerCase().includes(q) ||
        (ev.lot.serialNumber || "").toLowerCase().includes(q) ||
        (ev.lot.certificateCode || "").toLowerCase().includes(q) ||
        (ev.lot.storeName || "").toLowerCase().includes(q) ||
        (ev.lot.invoiceNote || "").toLowerCase().includes(q)
      );
    });

    const factor = sortDir === "asc" ? 1 : -1;
    return [...list].sort((a, b) => {
      let cmp = 0;
      if (sortField === "PNL") {
        cmp = a.unrealizedPnlPct - b.unrealizedPnlPct;
      } else if (sortField === "WEIGHT") {
        cmp = a.lot.remainingChi - b.lot.remainingChi;
      } else if (sortField === "COST") {
        cmp = a.lot.unitBuyPricePerChi - b.lot.unitBuyPricePerChi;
      } else if (sortField === "BID") {
        cmp = a.liquidationValueBid - b.liquidationValueBid;
      } else {
        cmp = a.lot.purchaseDate.localeCompare(b.lot.purchaseDate);
      }
      if (cmp !== 0) return cmp * factor;
      return b.lot.purchaseDate.localeCompare(a.lot.purchaseDate);
    });
  }, [
    metrics.lotEvaluations,
    searchQuery,
    categoryFilter,
    storageFilter,
    lotQuickTab,
    sortField,
    sortDir,
  ]);

  const goldActiveFilterChips = useMemo<ActiveFilterChipItem[]>(() => {
    const chips: ActiveFilterChipItem[] = [];
    const quickTabLabels: Record<typeof lotQuickTab, string> = {
      ALL: "Tất cả",
      FULL: "Còn nguyên",
      PARTIAL: "Đã bán 1 phần",
      HOME_SAFE: "Két tại gia",
      EXTERNAL_CUSTODY: "Ngân hàng / Tiệm",
    };
    if (lotQuickTab !== "ALL") {
      chips.push({
        id: "quickTab",
        label: "Trạng thái",
        value: quickTabLabels[lotQuickTab],
        onRemove: () => setLotQuickTab("ALL"),
      });
    }
    if (categoryFilter !== "ALL") {
      chips.push({
        id: "category",
        label: "Loại vàng",
        value: GOLD_CATEGORY_META[categoryFilter].shortLabel,
        onRemove: () => setCategoryFilter("ALL"),
      });
    }
    if (storageFilter !== "ALL") {
      chips.push({
        id: "storage",
        label: "Nơi cất",
        value: GOLD_STORAGE_LABELS[storageFilter],
        onRemove: () => setStorageFilter("ALL"),
      });
    }
    if (searchQuery.trim()) {
      chips.push({
        id: "search",
        label: "Từ khóa",
        value: searchQuery.trim(),
        onRemove: () => setSearchQuery(""),
      });
    }
    return chips;
  }, [lotQuickTab, categoryFilter, storageFilter, searchQuery]);

  const {
    currentPage: goldPage,
    setCurrentPage: setGoldPage,
    pageSize: goldPageSize,
    setPageSize: setGoldPageSize,
    totalPages: goldTotalPages,
    startIndex: goldStartIndex,
    endIndex: goldEndIndex,
  } = useTablePagination("gold_lots", filteredEvaluations.length, 25);

  const paginatedEvaluations = useMemo(
    () => filteredEvaluations.slice(goldStartIndex, goldEndIndex),
    [filteredEvaluations, goldStartIndex, goldEndIndex]
  );

  const handleResetAllGoldFilters = () => {
    setLotQuickTab("ALL");
    setCategoryFilter("ALL");
    setStorageFilter("ALL");
    setSearchQuery("");
    setGoldPage(1);
  };

  const visibleLotIds = useMemo(
    () => paginatedEvaluations.map((ev) => ev.lot.id),
    [paginatedEvaluations]
  );

  const {
    selectedSet: selectedLotSet,
    allVisibleSelected: allLotsSelected,
    someVisibleSelected: someLotsSelected,
    toggleRow: toggleLotRow,
    toggleAllVisible: toggleAllLotsVisible,
    selectAllIds: selectAllLotIds,
    clearSelection: clearLotSelection,
  } = useRowSelection(visibleLotIds);

  const { focusedRowId: focusedGoldLotId } = useTableKeyboardNavigation({
    rowIds: visibleLotIds,
    searchInputRef: lotSearchInputRef,
    onOpenRow: (lotId) => {
      const target = paginatedEvaluations.find((ev) => ev.lot.id === lotId);
      if (!target) return;
      if (onUpdateLot) {
        setActivePeekLotId(target.lot.id);
      } else {
        onEditLot(target.lot);
      }
    },
    onToggleSelectRow: (lotId) => toggleLotRow(lotId, false),
    onToggleShortcutsHelp: () => setIsGoldShortcutsOpen((prev) => !prev),
  });

  const validSelectedEvaluations = useMemo(
    () => filteredEvaluations.filter((ev) => selectedLotSet.has(ev.lot.id)),
    [filteredEvaluations, selectedLotSet]
  );

  const activePeekEvaluation = useMemo(() => {
    if (!activePeekLotId) return null;
    return metrics.lotEvaluations.find((ev) => ev.lot.id === activePeekLotId) || null;
  }, [metrics.lotEvaluations, activePeekLotId]);

  const activePeekIndex = useMemo(() => {
    if (!activePeekLotId) return -1;
    return filteredEvaluations.findIndex((ev) => ev.lot.id === activePeekLotId);
  }, [filteredEvaluations, activePeekLotId]);

  const handleSavePeekLot = (id: string, patch: Partial<GoldLot>): boolean => {
    if (!onUpdateLot) return false;
    onUpdateLot(id, patch);
    triggerGoldFlash(createSavedFlashKey(id, "peek"));
    setStatusNotice(`Đã cập nhật hồ sơ lô vàng${patch.brand ? ` "${patch.brand}"` : ""} ✓`);
    return true;
  };

  const handleQuickToggleStorage = (lot: GoldLot) => {
    if (!onUpdateLot) return;
    const nextStorage: GoldStorageLocation =
      lot.storageLocation === "HOME_SAFE" ? "BANK_VAULT" : "HOME_SAFE";
    onUpdateLot(lot.id, { storageLocation: nextStorage });
    triggerGoldFlash(createSavedFlashKey(lot.id, "storage"));
    setStatusNotice(
      `Đã chuyển nơi cất "${lot.brand}" → ${GOLD_STORAGE_LABELS[nextStorage]} ✓`
    );
  };

  const handleCopyLotSummary = async (ev: GoldLotEvaluation) => {
    const lot = ev.lot;
    const summaryLine = [
      lot.brand,
      GOLD_CATEGORY_META[lot.category].shortLabel,
      formatChiWeight(lot.remainingChi, isPrivacyMode),
      `Vốn: ${formatShortVNDMasked(lot.unitBuyPricePerChi, isPrivacyMode)}/chỉ`,
      `Mua: ${formatDateVN(lot.purchaseDate)}`,
      GOLD_STORAGE_LABELS[lot.storageLocation],
      lot.serialNumber ? `Seri: ${lot.serialNumber}` : null,
      lot.certificateCode ? `HĐ: ${lot.certificateCode}` : null,
      `ID: ${lot.id}`,
    ]
      .filter(Boolean)
      .join(" | ");
    const ok = await copyTextToClipboard(summaryLine);
    setStatusNotice(
      ok ? "Đã sao chép thông tin lô vàng ✓" : "Không thể truy cập Clipboard."
    );
  };

  const handleExportLotCsv = (ev: GoldLotEvaluation) => {
    exportSelectedGoldLotsToCsv(goldPortfolio, [ev.lot.id], {
      maskSensitive: isPrivacyMode,
    });
    setStatusNotice(`Đã xuất CSV cho lô "${ev.lot.brand}" ✓`);
  };

  const selectedGoldSummary = useMemo(() => {
    let totalChi = 0;
    let totalBidValue = 0;
    for (const ev of validSelectedEvaluations) {
      totalChi += ev.lot.remainingChi;
      totalBidValue += ev.liquidationValueBid;
    }
    return { totalChi, totalBidValue };
  }, [validSelectedEvaluations]);

  const filteredLotTotals = useMemo(() => {
    let totalRemainingChi = 0;
    let totalBidValue = 0;
    let totalPnl = 0;
    let totalCostBasis = 0;
    for (const ev of filteredEvaluations) {
      totalRemainingChi += ev.lot.remainingChi;
      totalBidValue += ev.liquidationValueBid;
      totalPnl += ev.unrealizedPnl;
      totalCostBasis += ev.liquidationValueBid - ev.unrealizedPnl;
    }
    const avgCostPerChi =
      totalRemainingChi > 0 ? Math.round(totalCostBasis / totalRemainingChi) : 0;
    const weightedPnlPct =
      totalCostBasis > 0 ? Math.round((totalPnl / totalCostBasis) * 1000) / 10 : 0;
    return {
      totalRemainingChi,
      totalBidValue,
      totalPnl,
      avgCostPerChi,
      weightedPnlPct,
    };
  }, [filteredEvaluations]);

  const realizedSalesTotals = useMemo(() => {
    let totalSoldChi = 0;
    let totalProceeds = 0;
    let totalRealizedPnl = 0;
    for (const sale of goldPortfolio.sales) {
      totalSoldChi += sale.totalSoldChi;
      totalProceeds += sale.totalProceeds;
      totalRealizedPnl += sale.realizedPnl;
    }
    return {
      totalSoldChi,
      totalProceeds,
      totalRealizedPnl,
    };
  }, [goldPortfolio.sales]);

  const documentedLotsCount = useMemo(
    () =>
      metrics.lotEvaluations.filter(
        (ev) => Boolean(ev.lot.serialNumber || ev.lot.certificateCode || ev.lot.storeName)
      ).length,
    [metrics.lotEvaluations]
  );

  return (
    <div className="space-y-5">
      {/* Toolbar & Filters */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-4 pt-2 pb-4 space-y-3">
        <QuickStatusTabs
          accentTone="amber"
          ariaLabel="Lọc nhanh lô vàng theo trạng thái và nơi cất"
          activeId={lotQuickTab}
          onChange={(id) => {
            setLotQuickTab(
              id as "ALL" | "FULL" | "PARTIAL" | "HOME_SAFE" | "EXTERNAL_CUSTODY"
            );
            setGoldPage(1);
          }}
          items={[
            { id: "ALL", label: "Tất cả lô", count: lotQuickTabCounts.ALL },
            { id: "FULL", label: "Còn nguyên", count: lotQuickTabCounts.FULL },
            { id: "PARTIAL", label: "Đã bán 1 phần", count: lotQuickTabCounts.PARTIAL },
            { id: "HOME_SAFE", label: "Két tại gia", count: lotQuickTabCounts.HOME_SAFE },
            { id: "EXTERNAL_CUSTODY", label: "Ngân hàng / Tiệm", count: lotQuickTabCounts.EXTERNAL_CUSTODY },
          ]}
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-black text-slate-900 dark:text-slate-100">
              Sổ Lô Nắm Giữ &amp; Két Chứng Từ ({metrics.lotEvaluations.length} lô)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-semibold">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                {documentedLotsCount}/{metrics.lotEvaluations.length} lô có chứng từ
              </span>
              <span>· Định giá theo giá Bid</span>
              {!hasAuditIssues && (
                <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Khớp sổ cái</span>
                </span>
              )}
            </p>
          </div>
          <div className="w-full sm:w-auto grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
            <div className="hidden md:inline-flex items-center gap-2">
              <ColumnVisibilityMenu
                columns={goldLotColumnToggleItems}
                onToggleColumn={handleToggleGoldLotColumn}
                onResetColumns={handleResetGoldLotColumns}
              />
              <DensitySwitcher value={density} onChange={setDensity} />
              <TableShortcutsHelp
                isOpen={isGoldShortcutsOpen}
                onOpenChange={setIsGoldShortcutsOpen}
              />
            </div>
            {hasAuditIssues && (
              <button
                type="button"
                onClick={() => setIsReconcileConfirmOpen(true)}
                className="col-span-2 sm:col-span-1 min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-extrabold bg-rose-600 hover:bg-rose-700 text-white cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Tự đối soát ({integrityReport.errorCount + integrityReport.warningCount})</span>
              </button>
            )}
            <button
              type="button"
              onClick={onOpenAddLot}
              className="col-span-2 sm:col-span-1 sm:order-last min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-extrabold bg-amber-600 hover:bg-amber-700 text-white cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Thêm lô mua</span>
            </button>
            <button
              type="button"
              onClick={() => setIsStocktakeOpen((prev) => !prev)}
              aria-expanded={isStocktakeOpen}
              className={`min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border whitespace-nowrap cursor-pointer ${
                isStocktakeOpen
                  ? "border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200"
                  : "border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              }`}
            >
              <Scale className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
              <span>{isStocktakeOpen ? "Ẩn kiểm đếm" : "Kiểm đếm két"}</span>
            </button>
            <div className="grid grid-cols-2 sm:flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleExportCsv}
                className="min-h-[38px] inline-flex items-center justify-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-bold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 shrink-0" />
                <span>{isPrivacyMode ? "CSV" : "CSV"}</span>
              </button>
              <button
                type="button"
                onClick={onPrintVaultAudit}
                className="min-h-[38px] inline-flex items-center justify-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-bold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                <span>In PDF</span>
              </button>
            </div>
          </div>
        </div>

        {statusNotice && (
          <div className="px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
            <span>{statusNotice}</span>
            <button
              type="button"
              onClick={() => setStatusNotice(null)}
              className="text-[11px] font-bold text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
            >
              Đóng
            </button>
          </div>
        )}

        {hasAuditIssues && (
          <div className="px-3 py-2 rounded-lg bg-amber-50/80 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800 flex items-start gap-2 text-xs text-amber-900 dark:text-amber-200">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <p className="font-bold">{integrityReport.summary}</p>
              {integrityReport.issues.slice(0, 2).map((issue, idx) => (
                <p key={`${issue.code}-${issue.entityId ?? idx}`} className="text-[11px]">
                  • {issue.message}
                </p>
              ))}
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
          <div className="relative col-span-2 lg:col-span-1">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              ref={lotSearchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setGoldPage(1);
              }}
              placeholder="Tìm thương hiệu, seri, hóa đơn... (/)"
              className="w-full min-h-[38px] pl-8 pr-7 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setGoldPage(1);
                }}
                aria-label="Xóa từ khóa tìm kiếm lô vàng"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value as GoldCategory | "ALL");
              setGoldPage(1);
            }}
            aria-label="Lọc theo loại vàng"
            className="min-h-[38px] px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-semibold truncate"
          >
            <option value="ALL">Tất cả loại vàng</option>
            {GOLD_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {GOLD_CATEGORY_META[c].label}
              </option>
            ))}
          </select>

          <select
            value={storageFilter}
            onChange={(e) => {
              setStorageFilter(e.target.value as GoldStorageLocation | "ALL");
              setGoldPage(1);
            }}
            aria-label="Lọc theo nơi cất giữ"
            className="min-h-[38px] px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-semibold truncate"
          >
            <option value="ALL">Tất cả nơi cất giữ</option>
            {(Object.keys(GOLD_STORAGE_LABELS) as GoldStorageLocation[]).map((loc) => (
              <option key={loc} value={loc}>
                {GOLD_STORAGE_LABELS[loc]}
              </option>
            ))}
          </select>

          <div className="col-span-2 lg:col-span-1 flex items-center gap-2">
            <select
              value={currentSortPreset}
              aria-label="Sắp xếp lô vàng"
              onChange={(e) => {
                const val = e.target.value;
                if (val !== "CUSTOM") {
                  handleSortPresetChange(val as LotSortPreset);
                  setGoldPage(1);
                }
              }}
              className="flex-1 min-w-0 min-h-[38px] px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-semibold truncate"
            >
              <option value="DATE_DESC">Sắp xếp: Mới nhất</option>
              <option value="DATE_ASC">Sắp xếp: Cũ nhất</option>
              <option value="PNL_DESC">Sắp xếp: Lãi % cao nhất</option>
              <option value="WEIGHT_DESC">Sắp xếp: Khối lượng lớn</option>
              <option value="BID_DESC">Sắp xếp: Giá trị Bid cao</option>
              <option value="COST_DESC">Sắp xếp: Giá vốn cao</option>
              {currentSortPreset === "CUSTOM" && (
                <option value="CUSTOM">Sắp xếp: Tùy chỉnh theo cột</option>
              )}
            </select>

            <button
              type="button"
              onClick={() => {
                setIsMobileSelectMode((prev) => {
                  const next = !prev;
                  if (!next) {
                    clearLotSelection();
                  }
                  return next;
                });
              }}
              aria-pressed={isMobileSelectMode}
              className={`md:hidden min-h-[38px] px-3 py-1.5 rounded-lg border text-xs font-bold inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap cursor-pointer transition-colors ${
                isMobileSelectMode
                  ? "bg-amber-600 border-amber-600 text-white"
                  : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
              }`}
            >
              {isMobileSelectMode ? (
                <CheckSquare className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <Square className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>{isMobileSelectMode ? "Xong" : "Chọn nhiều"}</span>
            </button>
          </div>
        </div>

        <ActiveFilterChips
          chips={goldActiveFilterChips}
          onClearAll={handleResetAllGoldFilters}
          accentTone="amber"
        />
      </div>

      {/* Physical Vault Stocktake & Quantitative Ledger Balance Sheet */}
      {isStocktakeOpen && (
        <GoldStocktakePanel
          goldPortfolio={goldPortfolio}
          isPrivacyMode={isPrivacyMode}
          onRequestReconcile={() => setIsReconcileConfirmOpen(true)}
        />
      )}

      {/* Active Holding Lots: Mobile Card List (< md) */}
      <div className="md:hidden space-y-2.5">
        {isMobileSelectMode && paginatedEvaluations.length > 0 && (
          <div className="rounded-xl bg-amber-50/90 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
            <span className="font-bold text-amber-900 dark:text-amber-200 tabular-nums">
              Đã chọn {validSelectedEvaluations.length}/{filteredEvaluations.length} lô
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggleAllLotsVisible}
                className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700 font-bold text-amber-800 dark:text-amber-200 cursor-pointer"
              >
                {allLotsSelected ? "Bỏ chọn trang" : "Chọn trang này"}
              </button>
            </div>
          </div>
        )}

        {paginatedEvaluations.map((ev) => {
          const isLotSelected = selectedLotSet.has(ev.lot.id);
          const isLotPeeking = activePeekLotId === ev.lot.id;
          const isLotFlashed = isGoldRowFlashed(createSavedFlashKey(ev.lot.id, "peek"));
          return (
            <article
              key={`mobile-lot-${ev.lot.id}`}
              className={`rounded-xl border p-3.5 space-y-2.5 transition-colors ${
                isLotFlashed
                  ? "bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-700"
                  : isLotPeeking || isLotSelected
                    ? "bg-amber-50/70 dark:bg-amber-950/35 border-amber-400 dark:border-amber-600"
                    : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800"
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5 min-w-0">
                  {isMobileSelectMode && (
                    <button
                      type="button"
                      onClick={(e) => toggleLotRow(ev.lot.id, e.shiftKey)}
                      aria-label={`Chọn lô ${ev.lot.brand}`}
                      aria-pressed={isLotSelected}
                      className="w-9 h-9 min-w-[36px] min-h-[36px] -ml-1 rounded-lg flex items-center justify-center text-amber-600 dark:text-amber-400 cursor-pointer shrink-0"
                    >
                      {isLotSelected ? (
                        <CheckSquare className="w-5 h-5" />
                      ) : (
                        <Square className="w-5 h-5 text-slate-400" />
                      )}
                    </button>
                  )}
                  <div className="min-w-0 space-y-0.5">
                    <h3 className="font-display text-sm font-extrabold text-slate-900 dark:text-white leading-snug">
                      <HighlightText text={ev.lot.brand} query={searchQuery} />
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                      {formatDateVN(ev.lot.purchaseDate)} · {GOLD_CATEGORY_META[ev.lot.category].shortLabel}
                      {ev.lot.purityLabel ? ` · ${ev.lot.purityLabel}` : ""}
                    </p>
                  </div>
                </div>

                <div className="text-right tabular-nums shrink-0 space-y-0.5">
                  <div className="text-sm font-black text-slate-900 dark:text-white">
                    {formatChiWeight(ev.lot.remainingChi, isPrivacyMode)}
                  </div>
                  <div className="text-xs font-extrabold text-amber-700 dark:text-amber-300">
                    {formatShortVNDMasked(ev.liquidationValueBid, isPrivacyMode)}
                  </div>
                  <div
                    className={`text-[11px] font-bold ${
                      ev.unrealizedPnl >= 0
                        ? "text-emerald-700 dark:text-emerald-400"
                        : "text-rose-600 dark:text-rose-400"
                    }`}
                  >
                    {ev.unrealizedPnl >= 0 ? "+" : ""}
                    {formatShortVNDMasked(ev.unrealizedPnl, isPrivacyMode)} (
                    {ev.unrealizedPnlPct >= 0 ? "+" : ""}
                    {ev.unrealizedPnlPct}%)
                  </div>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80 text-[11px] text-slate-600 dark:text-slate-300 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 tabular-nums">
                <span>
                  Vốn{" "}
                  <strong className="text-slate-800 dark:text-slate-100">
                    {formatShortVNDMasked(ev.lot.unitBuyPricePerChi, isPrivacyMode)}
                  </strong>
                  /chỉ
                </span>
                {ev.lot.makingFee > 0 && (
                  <span>(+công {formatShortVNDMasked(ev.lot.makingFee, isPrivacyMode)})</span>
                )}
                <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                  ·
                </span>
                <span>{GOLD_STORAGE_LABELS[ev.lot.storageLocation]}</span>
                {ev.lot.storeName && (
                  <>
                    <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                      ·
                    </span>
                    <span>
                      <HighlightText text={ev.lot.storeName} query={searchQuery} />
                    </span>
                  </>
                )}
                {ev.lot.serialNumber && (
                  <>
                    <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                      ·
                    </span>
                    <span>
                      Seri: <HighlightText text={ev.lot.serialNumber} query={searchQuery} />
                    </span>
                  </>
                )}
                {ev.lot.certificateCode && (
                  <>
                    <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                      ·
                    </span>
                    <span>
                      HĐ: <HighlightText text={ev.lot.certificateCode} query={searchQuery} />
                    </span>
                  </>
                )}
                {ev.lot.remainingChi < ev.lot.quantityChi && (
                  <>
                    <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                      ·
                    </span>
                    <span className="text-slate-500">Gốc {ev.lot.quantityChi} chỉ</span>
                  </>
                )}
              </div>

              {ev.lot.invoiceNote && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                  <HighlightText text={ev.lot.invoiceNote} query={searchQuery} />
                </p>
              )}

              <div className="flex items-center gap-2 pt-0.5">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateLot ? setActivePeekLotId(ev.lot.id) : onEditLot(ev.lot)
                  }
                  className="min-h-[38px] flex-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5 shrink-0" />
                  <span>Chi tiết / Sửa</span>
                </button>
                <button
                  type="button"
                  onClick={() => onSellLot(ev.lot)}
                  className="min-h-[38px] flex-1 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <span>Bán lô</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPendingDeleteLot(ev.lot)}
                  aria-label={`Xóa lô ${ev.lot.brand}`}
                  className="min-w-[38px] min-h-[38px] rounded-lg border border-slate-200 dark:border-slate-700 text-slate-400 hover:text-rose-600 hover:border-rose-300 flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </article>
          );
        })}

        {filteredEvaluations.length === 0 ? (
          <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <TableEmptyState
              compact
              accentTone="amber"
              mode={goldActiveFilterChips.length > 0 || searchQuery.trim().length > 0 ? "filtered" : "empty"}
              title={
                goldActiveFilterChips.length > 0 || searchQuery.trim().length > 0
                  ? "Không tìm thấy lô vàng nào khớp bộ lọc"
                  : "Két vàng chưa có lô nắm giữ nào"
              }
              description={
                goldActiveFilterChips.length > 0 || searchQuery.trim().length > 0
                  ? "Thử đặt lại bộ lọc trạng thái, loại vàng, nơi cất hoặc xóa từ khóa tìm kiếm."
                  : "Thêm lô vàng đầu tiên kèm seri, hóa đơn và nơi cất giữ để theo dõi giá Bid & lãi lỗ."
              }
              onResetFilters={
                goldActiveFilterChips.length > 0 || searchQuery.trim().length > 0
                  ? handleResetAllGoldFilters
                  : undefined
              }
              primaryAction={{ label: "Thêm lô mua", onClick: onOpenAddLot }}
            />
          </div>
        ) : (
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 p-3.5 flex items-center justify-between gap-3 text-xs tabular-nums">
            <div className="space-y-0.5">
              <p className="font-extrabold text-slate-900 dark:text-white">
                Tổng bộ lọc ({filteredEvaluations.length} lô)
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Vốn BQ {formatShortVNDMasked(filteredLotTotals.avgCostPerChi, isPrivacyMode)}/chỉ
              </p>
            </div>
            <div className="text-right space-y-0.5">
              <p className="font-black text-slate-900 dark:text-white">
                {formatChiWeight(filteredLotTotals.totalRemainingChi, isPrivacyMode)} ·{" "}
                <span className="text-amber-700 dark:text-amber-300">
                  {formatShortVNDMasked(filteredLotTotals.totalBidValue, isPrivacyMode)}
                </span>
              </p>
              <p
                className={`text-[11px] font-extrabold ${
                  filteredLotTotals.totalPnl >= 0
                    ? "text-emerald-700 dark:text-emerald-400"
                    : "text-rose-600 dark:text-rose-400"
                }`}
              >
                {filteredLotTotals.totalPnl >= 0 ? "+" : ""}
                {formatShortVNDMasked(filteredLotTotals.totalPnl, isPrivacyMode)} (
                {filteredLotTotals.weightedPnlPct >= 0 ? "+" : ""}
                {filteredLotTotals.weightedPnlPct}%)
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Active Holding Lots Table: Desktop (>= md) */}
      <div className="hidden md:block bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto max-h-[560px] overflow-y-auto">
          <table className={`w-full text-left border-collapse ${densityConfig.textSizeClass}`}>
            <thead className="sticky top-0 z-10 bg-slate-50/95 dark:bg-slate-800/95 backdrop-blur-xs border-b border-slate-200 dark:border-slate-800">
              <tr className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <SelectionHeaderCell
                  checked={allLotsSelected}
                  indeterminate={someLotsSelected}
                  onToggleAll={toggleAllLotsVisible}
                  paddingClassName={densityConfig.headerPaddingClass}
                  accentClassName="accent-amber-600"
                />
                {goldLotColVisibility.lot && (
                  <th className={`${densityConfig.headerPaddingClass} text-left`}>
                    Lô vàng & Chứng từ Seri
                  </th>
                )}
                {goldLotColVisibility.purchaseDate && (
                  <SortableHeaderCell
                    label="Ngày mua"
                    align="left"
                    active={sortField === "DATE"}
                    direction={sortDir}
                    onSort={() => {
                      handleToggleSort("DATE");
                      setGoldPage(1);
                    }}
                    paddingClassName={densityConfig.headerPaddingClass}
                  />
                )}
                {goldLotColVisibility.weight && (
                  <SortableHeaderCell
                    label="Khối lượng"
                    unitLabel="(chỉ)"
                    align="right"
                    active={sortField === "WEIGHT"}
                    direction={sortDir}
                    onSort={() => {
                      handleToggleSort("WEIGHT");
                      setGoldPage(1);
                    }}
                    paddingClassName={densityConfig.headerPaddingClass}
                  />
                )}
                {goldLotColVisibility.unitCost && (
                  <SortableHeaderCell
                    label="Giá vốn / chỉ"
                    align="right"
                    active={sortField === "COST"}
                    direction={sortDir}
                    onSort={() => {
                      handleToggleSort("COST");
                      setGoldPage(1);
                    }}
                    paddingClassName={densityConfig.headerPaddingClass}
                  />
                )}
                {goldLotColVisibility.bidValue && (
                  <SortableHeaderCell
                    label="Giá trị Bid"
                    align="right"
                    active={sortField === "BID"}
                    direction={sortDir}
                    onSort={() => {
                      handleToggleSort("BID");
                      setGoldPage(1);
                    }}
                    paddingClassName={densityConfig.headerPaddingClass}
                  />
                )}
                {goldLotColVisibility.pnl && (
                  <SortableHeaderCell
                    label="Lãi/Lỗ tạm tính"
                    align="right"
                    active={sortField === "PNL"}
                    direction={sortDir}
                    onSort={() => {
                      handleToggleSort("PNL");
                      setGoldPage(1);
                    }}
                    paddingClassName={densityConfig.headerPaddingClass}
                  />
                )}
                <th className={`${densityConfig.headerPaddingClass} text-right`}>Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {paginatedEvaluations.map((ev) => {
                const isLotSelected = selectedLotSet.has(ev.lot.id);
                const isLotPeeking = activePeekLotId === ev.lot.id;
                const isLotFlashed = isGoldRowFlashed(createSavedFlashKey(ev.lot.id, "peek"));
                const isKeyboardFocused = focusedGoldLotId === ev.lot.id;
                return (
                <tr
                  key={ev.lot.id}
                  onClick={(e) => {
                    if (
                      (e.target as HTMLElement)?.closest(
                        'button, input, select, textarea, a, label, [data-no-row-peek="true"]'
                      )
                    ) {
                      return;
                    }
                    setActivePeekLotId(ev.lot.id);
                  }}
                  className={`group cursor-pointer transition-colors ${
                    isLotFlashed
                      ? "bg-emerald-50/70 dark:bg-emerald-950/30"
                      : isLotPeeking
                      ? "bg-amber-50/90 dark:bg-amber-950/40 ring-1 ring-inset ring-amber-500/40"
                      : isLotSelected
                      ? "bg-amber-50/70 dark:bg-amber-950/25 hover:bg-amber-50/90 dark:hover:bg-amber-950/35"
                      : isKeyboardFocused
                      ? "bg-amber-50/60 dark:bg-amber-950/20 ring-2 ring-inset ring-amber-500/60"
                      : "hover:bg-slate-50/70 dark:hover:bg-slate-800/30"
                  }`}
                >
                  <SelectionRowCell
                    checked={isLotSelected}
                    onToggle={(shiftKey) => toggleLotRow(ev.lot.id, shiftKey)}
                    ariaLabel={`Chọn lô ${ev.lot.brand}`}
                    paddingClassName={densityConfig.cellPaddingClass}
                    accentClassName="accent-amber-600"
                    alignTop={true}
                  />
                  {goldLotColVisibility.lot && (
                    <td className={`${densityConfig.cellPaddingClass} align-top`}>
                      <p className="font-bold text-slate-900 dark:text-white">
                        <HighlightText text={ev.lot.brand} query={searchQuery} />
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {GOLD_CATEGORY_META[ev.lot.category].shortLabel}
                        {ev.lot.purityLabel ? ` · ${ev.lot.purityLabel}` : ""}
                        {` · ${GOLD_STORAGE_LABELS[ev.lot.storageLocation]}`}
                        {ev.lot.serialNumber && (
                          <>
                            {" · Seri: "}
                            <HighlightText text={ev.lot.serialNumber} query={searchQuery} />
                          </>
                        )}
                        {ev.lot.certificateCode && (
                          <>
                            {" · HĐ: "}
                            <HighlightText text={ev.lot.certificateCode} query={searchQuery} />
                          </>
                        )}
                        {ev.lot.storeName && (
                          <>
                            {" · "}
                            <HighlightText text={ev.lot.storeName} query={searchQuery} />
                          </>
                        )}
                      </p>
                      {ev.lot.invoiceNote && (
                        <p className="text-[10.5px] text-slate-400 dark:text-slate-500 mt-0.5">
                          <HighlightText text={ev.lot.invoiceNote} query={searchQuery} />
                        </p>
                      )}
                    </td>
                  )}
                  {goldLotColVisibility.purchaseDate && (
                    <td
                      className={`${densityConfig.cellPaddingClass} align-top tabular-nums whitespace-nowrap text-slate-600 dark:text-slate-300`}
                    >
                      {formatDateVN(ev.lot.purchaseDate)}
                    </td>
                  )}
                  {goldLotColVisibility.weight && (
                    <td
                      className={`${densityConfig.cellPaddingClass} align-top text-right tabular-nums whitespace-nowrap`}
                    >
                      <span className="font-extrabold text-slate-900 dark:text-white block">
                        {formatChiWeight(ev.lot.remainingChi, isPrivacyMode)}
                      </span>
                      {ev.lot.remainingChi < ev.lot.quantityChi && (
                        <span className="text-[10px] text-slate-400">
                          Gốc {ev.lot.quantityChi} chỉ
                        </span>
                      )}
                    </td>
                  )}
                  {goldLotColVisibility.unitCost && (
                    <td
                      className={`${densityConfig.cellPaddingClass} align-top text-right tabular-nums whitespace-nowrap text-slate-700 dark:text-slate-200`}
                    >
                      <InlineEditableCell
                        value={ev.lot.unitBuyPricePerChi}
                        displayContent={
                          <span className="font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
                            {formatShortVNDMasked(ev.lot.unitBuyPricePerChi, isPrivacyMode)}
                          </span>
                        }
                        onCommit={(nextRaw) => {
                          if (!onUpdateLot) return false;
                          const parsed = Math.round(Number(nextRaw));
                          if (
                            !Number.isFinite(parsed) ||
                            parsed <= 0 ||
                            parsed === ev.lot.unitBuyPricePerChi
                          ) {
                            return false;
                          }
                          onUpdateLot(ev.lot.id, { unitBuyPricePerChi: parsed });
                          triggerGoldFlash(createSavedFlashKey(ev.lot.id, "unitCost"));
                          setStatusNotice(
                            `Đã cập nhật giá vốn lô "${ev.lot.brand}" ✓`
                          );
                          return true;
                        }}
                        inputType="number"
                        min={1000}
                        step={10000}
                        align="right"
                        disabled={!onUpdateLot}
                        isSavedFlash={isGoldRowFlashed(
                          createSavedFlashKey(ev.lot.id, "unitCost")
                        )}
                        ariaLabel={`Sửa giá vốn mỗi chỉ cho lô ${ev.lot.brand}`}
                        inputWidthClassName="w-28"
                      />
                      {ev.lot.makingFee > 0 && (
                        <span className="block text-[10px] text-slate-400 mt-0.5">
                          +công {formatShortVNDMasked(ev.lot.makingFee, isPrivacyMode)}
                        </span>
                      )}
                    </td>
                  )}
                  {goldLotColVisibility.bidValue && (
                    <td
                      className={`${densityConfig.cellPaddingClass} align-top text-right font-extrabold text-slate-900 dark:text-white tabular-nums whitespace-nowrap`}
                    >
                      {formatVNDMasked(ev.liquidationValueBid, isPrivacyMode)}
                    </td>
                  )}
                  {goldLotColVisibility.pnl && (
                    <td
                      className={`${densityConfig.cellPaddingClass} align-top text-right tabular-nums whitespace-nowrap`}
                    >
                      <span
                        className={`font-extrabold block ${
                          ev.unrealizedPnl >= 0
                            ? "text-emerald-700 dark:text-emerald-400"
                            : "text-rose-600 dark:text-rose-400"
                        }`}
                      >
                        {ev.unrealizedPnl >= 0 ? "+" : ""}
                        {formatShortVNDMasked(ev.unrealizedPnl, isPrivacyMode)}
                      </span>
                      <span
                        className={`text-[10px] font-bold ${
                          ev.unrealizedPnl >= 0
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-rose-600 dark:text-rose-400"
                        }`}
                      >
                        {ev.unrealizedPnlPct >= 0 ? "+" : ""}
                        {ev.unrealizedPnlPct}%
                      </span>
                    </td>
                  )}
                  <td
                    className={`${densityConfig.cellPaddingClass} align-top text-right whitespace-nowrap`}
                  >
                    <RowActionMenu
                      primaryAction={{
                        label: "Bán",
                        tone: "amber",
                        onClick: () => onSellLot(ev.lot),
                        title: `Ghi bán lô ${ev.lot.brand}`,
                      }}
                      menuAriaLabel={`Thao tác khác cho lô ${ev.lot.brand}`}
                      menuItems={[
                        {
                          id: "peek",
                          label: "Xem chi tiết lô",
                          icon: Eye,
                          testId: `gold-lot-open-peek-${ev.lot.id}`,
                          onClick: () =>
                            onUpdateLot ? setActivePeekLotId(ev.lot.id) : onEditLot(ev.lot),
                        },
                        {
                          id: "edit",
                          label: "Chỉnh sửa đầy đủ",
                          icon: Pencil,
                          onClick: () => onEditLot(ev.lot),
                        },
                        ...(onDuplicateLot
                          ? [
                              {
                                id: "duplicate",
                                label: "Nhân bản lô tương tự",
                                icon: Copy,
                                onClick: () => onDuplicateLot(ev.lot),
                              },
                            ]
                          : []),
                        ...(onUpdateLot
                          ? [
                              {
                                id: "toggle-storage",
                                label:
                                  ev.lot.storageLocation === "HOME_SAFE"
                                    ? "Chuyển gửi Ngân hàng"
                                    : "Chuyển về Két tại gia",
                                icon: ArrowRightLeft,
                                separatorBefore: true,
                                groupLabel: "Lưu trữ & Trạng thái",
                                onClick: () => handleQuickToggleStorage(ev.lot),
                              },
                            ]
                          : []),
                        {
                          id: "copy-summary",
                          label: "Sao chép thông tin / Seri",
                          icon: ClipboardCopy,
                          separatorBefore: true,
                          groupLabel: "Tiện ích",
                          onClick: () => void handleCopyLotSummary(ev),
                        },
                        {
                          id: "export-csv",
                          label: "Xuất CSV lô vàng",
                          icon: Download,
                          onClick: () => handleExportLotCsv(ev),
                        },
                        {
                          id: "delete",
                          label: "Xóa lô vàng",
                          icon: Trash2,
                          tone: "danger",
                          separatorBefore: true,
                          onClick: () => setPendingDeleteLot(ev.lot),
                        },
                      ]}
                    />
                  </td>
                </tr>
                );
              })}
              {filteredEvaluations.length === 0 && (
                <tr>
                  <td colSpan={totalGoldCols} className="p-0">
                    <TableEmptyState
                      compact
                      accentTone="amber"
                      mode={
                        goldActiveFilterChips.length > 0 || searchQuery.trim().length > 0
                          ? "filtered"
                          : "empty"
                      }
                      title={
                        goldActiveFilterChips.length > 0 || searchQuery.trim().length > 0
                          ? "Không tìm thấy lô vàng nào khớp bộ lọc"
                          : "Két vàng chưa có lô nắm giữ nào"
                      }
                      description={
                        goldActiveFilterChips.length > 0 || searchQuery.trim().length > 0
                          ? "Thử đặt lại bộ lọc trạng thái, loại vàng, nơi cất hoặc xóa từ khóa tìm kiếm."
                          : "Thêm lô vàng đầu tiên kèm seri, hóa đơn và nơi cất giữ để theo dõi giá Bid & lãi lỗ."
                      }
                      onResetFilters={
                        goldActiveFilterChips.length > 0 || searchQuery.trim().length > 0
                          ? handleResetAllGoldFilters
                          : undefined
                      }
                      primaryAction={{ label: "Thêm lô mua", onClick: onOpenAddLot }}
                    />
                  </td>
                </tr>
              )}
            </tbody>
            {filteredEvaluations.length > 0 && (
              <TableStickyFooter>
                <tr>
                  <td colSpan={leadingFooterColSpan} className="py-2.5 px-4 text-left">
                    Tổng bộ lọc ({filteredEvaluations.length} lô nắm giữ)
                  </td>
                  {goldLotColVisibility.weight && (
                    <td className="py-2.5 px-4 text-right whitespace-nowrap text-slate-900 dark:text-white">
                      {formatChiWeight(filteredLotTotals.totalRemainingChi, isPrivacyMode)}
                    </td>
                  )}
                  {goldLotColVisibility.unitCost && (
                    <td className="py-2.5 px-4 text-right whitespace-nowrap text-slate-600 dark:text-slate-300">
                      BQ {formatShortVNDMasked(filteredLotTotals.avgCostPerChi, isPrivacyMode)}
                    </td>
                  )}
                  {goldLotColVisibility.bidValue && (
                    <td className="py-2.5 px-4 text-right whitespace-nowrap font-extrabold text-slate-900 dark:text-white">
                      {formatVNDMasked(filteredLotTotals.totalBidValue, isPrivacyMode)}
                    </td>
                  )}
                  {goldLotColVisibility.pnl && (
                    <td
                      className={`py-2.5 px-4 text-right whitespace-nowrap font-extrabold ${
                        filteredLotTotals.totalPnl >= 0
                          ? "text-emerald-700 dark:text-emerald-400"
                          : "text-rose-600 dark:text-rose-400"
                      }`}
                    >
                      {filteredLotTotals.totalPnl >= 0 ? "+" : ""}
                      {formatShortVNDMasked(filteredLotTotals.totalPnl, isPrivacyMode)} (
                      {filteredLotTotals.weightedPnlPct >= 0 ? "+" : ""}
                      {filteredLotTotals.weightedPnlPct}%)
                    </td>
                  )}
                  <td className="py-2.5 px-4 text-right text-slate-400 dark:text-slate-500">
                    —
                  </td>
                </tr>
              </TableStickyFooter>
            )}
          </table>
        </div>
      </div>

      <TablePagination
        currentPage={goldPage}
        totalPages={goldTotalPages}
        totalItems={filteredEvaluations.length}
        pageSize={goldPageSize}
        onPageChange={setGoldPage}
        onPageSizeChange={setGoldPageSize}
        accentTone="amber"
        itemLabel="lô vàng"
      />

      {/* Realized Sales Ledger */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-black text-slate-900 dark:text-slate-100">
            Lịch Sử Chốt Lời / Thanh Khoản Đã Thực Hiện ({goldPortfolio.sales.length})
          </h3>
          <span className="text-xs font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
            Tổng lãi đã chốt: {formatShortVNDMasked(metrics.realizedPnl, isPrivacyMode)}
          </span>
        </div>

        {goldPortfolio.sales.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400 py-3">
            Chưa có giao dịch bán vàng nào. Khi bán theo FIFO hoặc theo lô cụ thể, lãi thực nhận sẽ được hạch toán tự động tại đây.
          </p>
        ) : (
          <>
            {/* Mobile Realized Sales Cards (< md) */}
            <div className="md:hidden space-y-2.5">
              {goldPortfolio.sales.map((s) => (
                <article
                  key={`mobile-sale-${s.id}`}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 p-3 space-y-2 text-xs tabular-nums"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-0.5">
                      <p className="font-extrabold text-slate-900 dark:text-white">
                        {GOLD_CATEGORY_META[s.category].shortLabel}
                        {s.allocationMode ? ` (${s.allocationMode})` : ""}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {formatDateVN(s.saleDate)} · {SALE_PURPOSE_LABELS[s.purpose]}
                      </p>
                    </div>
                    <div className="text-right shrink-0 space-y-0.5">
                      <p className="font-black text-slate-900 dark:text-white">
                        {formatChiWeight(s.totalSoldChi, isPrivacyMode)} ·{" "}
                        {formatShortVNDMasked(s.totalProceeds, isPrivacyMode)}
                      </p>
                      <p
                        className={`text-[11px] font-extrabold ${
                          s.realizedPnl >= 0
                            ? "text-emerald-700 dark:text-emerald-400"
                            : "text-rose-600 dark:text-rose-400"
                        }`}
                      >
                        {s.realizedPnl >= 0 ? "+" : ""}
                        {formatShortVNDMasked(s.realizedPnl, isPrivacyMode)}
                      </p>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-200/70 dark:border-slate-700/70 flex items-center justify-between gap-2">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      Giá bán {formatShortVNDMasked(s.unitSellPricePerChi, isPrivacyMode)}/chỉ
                      {s.note ? ` · ${s.note}` : ""}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setDeleteLinkedTxOnUndo(Boolean(s.linkedTransactionId));
                        setPendingUndoSale(s);
                      }}
                      className="min-h-[34px] px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:border-rose-300 hover:text-rose-600 inline-flex items-center gap-1 shrink-0 cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Hoàn tác</span>
                    </button>
                  </div>
                </article>
              ))}

              <div className="rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 p-3 flex items-center justify-between text-xs tabular-nums">
                <span className="font-bold text-slate-700 dark:text-slate-200">
                  Tổng ({goldPortfolio.sales.length} giao dịch)
                </span>
                <span className="font-black text-slate-900 dark:text-white">
                  {formatChiWeight(realizedSalesTotals.totalSoldChi, isPrivacyMode)} ·{" "}
                  {formatShortVNDMasked(realizedSalesTotals.totalProceeds, isPrivacyMode)}
                </span>
              </div>
            </div>

            {/* Desktop Realized Sales Table (>= md) */}
            <div className="hidden md:block overflow-x-auto max-h-[420px] overflow-y-auto rounded-lg border border-slate-200/70 dark:border-slate-800">
              <table className="w-full text-left border-collapse text-xs tabular-nums">
              <thead className="sticky top-0 z-10 bg-slate-50/95 dark:bg-slate-800/95 backdrop-blur-xs border-b border-slate-200 dark:border-slate-800">
                <tr className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 px-3 text-left">Ngày bán</th>
                  <th className="py-2.5 px-3 text-left">Loại vàng</th>
                  <th className="py-2.5 px-3 text-right">Số chỉ</th>
                  <th className="py-2.5 px-3 text-right">Giá bán / chỉ</th>
                  <th className="py-2.5 px-3 text-right">Tiền thu về</th>
                  <th className="py-2.5 px-3 text-right">Lãi/Lỗ thực nhận</th>
                  <th className="py-2.5 px-3 text-left">Mục đích</th>
                  <th className="py-2.5 px-3 text-right">Hoàn tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {goldPortfolio.sales.map((s) => (
                  <tr
                    key={s.id}
                    className="group hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
                  >
                    <td className="py-2.5 px-3 align-top whitespace-nowrap text-slate-600 dark:text-slate-300">
                      {formatDateVN(s.saleDate)}
                    </td>
                    <td className="py-2.5 px-3 align-top font-bold">
                      {GOLD_CATEGORY_META[s.category].shortLabel}
                      {s.allocationMode && (
                        <span className="ml-1 text-[10px] font-semibold text-slate-400">
                          ({s.allocationMode})
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 align-top text-right font-bold whitespace-nowrap">
                      {formatChiWeight(s.totalSoldChi, isPrivacyMode)}
                    </td>
                    <td className="py-2.5 px-3 align-top text-right whitespace-nowrap">
                      {formatShortVNDMasked(s.unitSellPricePerChi, isPrivacyMode)}
                    </td>
                    <td className="py-2.5 px-3 align-top text-right font-extrabold whitespace-nowrap">
                      {formatVNDMasked(s.totalProceeds, isPrivacyMode)}
                    </td>
                    <td
                      className={`py-2.5 px-3 align-top text-right font-extrabold whitespace-nowrap ${
                        s.realizedPnl >= 0
                          ? "text-emerald-700 dark:text-emerald-400"
                          : "text-rose-600 dark:text-rose-400"
                      }`}
                    >
                      {s.realizedPnl >= 0 ? "+" : ""}
                      {formatVNDMasked(s.realizedPnl, isPrivacyMode)}
                    </td>
                    <td className="py-2.5 px-3 align-top text-slate-600 dark:text-slate-300">
                      {SALE_PURPOSE_LABELS[s.purpose]}
                      {s.note ? ` · ${s.note}` : ""}
                    </td>
                    <td className="py-2.5 px-3 align-top text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => {
                          setDeleteLinkedTxOnUndo(Boolean(s.linkedTransactionId));
                          setPendingUndoSale(s);
                        }}
                        title="Hoàn tác lần bán này và cộng trả tồn kho về các lô gốc"
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-bold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-rose-300 hover:text-rose-600 md:opacity-80 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Hoàn tác</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
              <TableStickyFooter>
                <tr>
                  <td colSpan={2} className="py-2.5 px-3 text-left">
                    Tổng cộng ({goldPortfolio.sales.length} giao dịch bán)
                  </td>
                  <td className="py-2.5 px-3 text-right whitespace-nowrap text-slate-900 dark:text-white">
                    {formatChiWeight(realizedSalesTotals.totalSoldChi, isPrivacyMode)}
                  </td>
                  <td className="py-2.5 px-3 text-right text-slate-400 dark:text-slate-500">
                    —
                  </td>
                  <td className="py-2.5 px-3 text-right whitespace-nowrap font-extrabold text-slate-900 dark:text-white">
                    {formatVNDMasked(realizedSalesTotals.totalProceeds, isPrivacyMode)}
                  </td>
                  <td
                    className={`py-2.5 px-3 text-right whitespace-nowrap font-extrabold ${
                      realizedSalesTotals.totalRealizedPnl >= 0
                        ? "text-emerald-700 dark:text-emerald-400"
                        : "text-rose-600 dark:text-rose-400"
                    }`}
                  >
                    {realizedSalesTotals.totalRealizedPnl >= 0 ? "+" : ""}
                    {formatVNDMasked(realizedSalesTotals.totalRealizedPnl, isPrivacyMode)}
                  </td>
                  <td colSpan={2} className="py-2.5 px-3 text-right text-slate-400 dark:text-slate-500">
                    —
                  </td>
                </tr>
              </TableStickyFooter>
            </table>
            </div>
          </>
        )}
      </div>

      {/* Confirm Delete Gold Lot */}
      <ConfirmDialog
        isOpen={Boolean(pendingDeleteLot)}
        isDanger
        title="Xác nhận xóa lô vàng?"
        message={
          pendingDeleteLot
            ? `Bạn sắp xóa lô "${pendingDeleteLot.brand}" (${pendingDeleteLot.remainingChi} chỉ còn lại, mua ngày ${formatDateVN(pendingDeleteLot.purchaseDate)}). Thao tác này không thể hoàn tác.`
            : ""
        }
        confirmLabel="Xóa lô vàng"
        cancelLabel="Giữ lại"
        onCancel={() => setPendingDeleteLot(null)}
        onConfirm={() => {
          if (pendingDeleteLot) {
            onDeleteLot(pendingDeleteLot.id);
            if (activePeekLotId === pendingDeleteLot.id) {
              setActivePeekLotId(null);
            }
          }
          setPendingDeleteLot(null);
        }}
      />

      {/* Confirm Undo Gold Sale with Linked Finance Transaction Option */}
      <ConfirmDialog
        isOpen={Boolean(pendingUndoSale)}
        isDanger
        title="Hoàn tác giao dịch bán vàng?"
        message={
          pendingUndoSale
            ? `Hệ thống sẽ hủy sự kiện bán ${pendingUndoSale.totalSoldChi} chỉ ${GOLD_CATEGORY_META[pendingUndoSale.category].shortLabel} ngày ${formatDateVN(pendingUndoSale.saleDate)} và cộng trả nguyên vẹn số chỉ về các lô gốc.`
            : ""
        }
        confirmLabel="Xác nhận hoàn tác"
        cancelLabel="Hủy bỏ"
        onCancel={() => setPendingUndoSale(null)}
        onConfirm={() => {
          if (pendingUndoSale) {
            onUndoSale(pendingUndoSale.id, {
              deleteLinkedFinanceTx: Boolean(
                pendingUndoSale.linkedTransactionId && deleteLinkedTxOnUndo
              ),
            });
          }
          setPendingUndoSale(null);
        }}
      >
        {pendingUndoSale?.linkedTransactionId && (
          <label className="flex items-start gap-2.5 p-3 rounded-lg bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 cursor-pointer text-xs">
            <input
              type="checkbox"
              checked={deleteLinkedTxOnUndo}
              onChange={(e) => setDeleteLinkedTxOnUndo(e.target.checked)}
              className="mt-0.5 w-4 h-4 accent-rose-600"
            />
            <div>
              <p className="font-bold text-slate-800 dark:text-slate-100">
                Xóa kèm giao dịch thu đã liên kết trong Sổ Thu Chi (FINANCE)
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Bỏ tick nếu bạn muốn giữ nguyên số dư ví ngân hàng và chỉ hoàn lại tồn kho vàng.
              </p>
            </div>
          </label>
        )}
      </ConfirmDialog>

      <ConfirmDialog
        isOpen={isReconcileConfirmOpen}
        title="Xác nhận tự đối soát sổ cái vàng?"
        message="Hệ thống sẽ tự tính lại số chỉ còn lại và trạng thái từng lô từ nhật ký bán gốc, khử trùng lịch sử giá và giữ nguyên mọi giao dịch bán."
        confirmLabel="Tiến hành đối soát"
        cancelLabel="Để sau"
        onCancel={() => setIsReconcileConfirmOpen(false)}
        onConfirm={() => {
          const res = onReconcilePortfolio();
          setIsReconcileConfirmOpen(false);
          setStatusNotice(
            `Đã đối soát xong: cập nhật ${res.fixedLotIds.length} lô vàng và ${res.repairedQuoteCategories.length} báo giá (còn ${res.remainingIssuesCount} cảnh báo).`
          );
        }}
      />

      {/* Confirm Bulk Delete Gold Lots */}
      <ConfirmDialog
        isOpen={isBulkDeleteOpen}
        isDanger
        title={`Xác nhận xóa ${validSelectedEvaluations.length} lô vàng đã chọn?`}
        message={`Bạn sắp xóa ${validSelectedEvaluations.length} lô vàng (${formatChiWeight(
          selectedGoldSummary.totalChi,
          isPrivacyMode
        )}, giá trị Bid ${formatShortVNDMasked(
          selectedGoldSummary.totalBidValue,
          isPrivacyMode
        )}). Thao tác này không thể hoàn tác.`}
        confirmLabel={`Xóa ${validSelectedEvaluations.length} lô`}
        cancelLabel="Giữ lại"
        onCancel={() => setIsBulkDeleteOpen(false)}
        onConfirm={() => {
          const ids = validSelectedEvaluations.map((ev) => ev.lot.id);
          const deletedCount = onBulkDeleteLots
            ? onBulkDeleteLots(ids)
            : (() => {
                ids.forEach((id) => onDeleteLot(id));
                return ids.length;
              })();
          clearLotSelection();
          setIsBulkDeleteOpen(false);
          setStatusNotice(`Đã xóa ${deletedCount} lô vàng khỏi Sổ Vàng.`);
        }}
      />

      {/* Contextual Bulk Action Bar cho Sổ Lô Vàng */}
      <ContextualBulkBar
        selectedCount={validSelectedEvaluations.length}
        entityLabel="lô vàng"
        testId="gold-lots-bulk-bar"
        accentColorClassName="bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800"
        totalMatchingCount={filteredEvaluations.length}
        onSelectAllMatching={() =>
          selectAllLotIds(filteredEvaluations.map((ev) => ev.lot.id))
        }
        onClearSelection={clearLotSelection}
        summary={
          <>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
              ·
            </span>
            <span className="font-bold text-slate-900 dark:text-slate-100">
              {formatChiWeight(selectedGoldSummary.totalChi, isPrivacyMode)}
            </span>
            <span>
              · Bid{" "}
              <strong className="text-amber-800 dark:text-amber-300">
                {formatShortVNDMasked(selectedGoldSummary.totalBidValue, isPrivacyMode)}
              </strong>
            </span>
          </>
        }
      >
        {onBulkUpdateLots && (
          <select
            value=""
            aria-label="Chuyển nơi cất giữ hàng loạt"
            onChange={(e) => {
              const storageLocation = e.target.value as GoldStorageLocation;
              if (!storageLocation) return;
              const ids = validSelectedEvaluations.map((ev) => ev.lot.id);
              const updated = onBulkUpdateLots(ids, { storageLocation });
              if (updated > 0) {
                setStatusNotice(
                  `Đã chuyển nơi cất giữ "${GOLD_STORAGE_LABELS[storageLocation]}" cho ${updated} lô vàng.`
                );
              }
            }}
            className="min-h-[34px] px-2.5 py-1 rounded-lg border border-[#DCE4EE] dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <option value="" disabled>
              Chuyển nơi cất...
            </option>
            {(Object.keys(GOLD_STORAGE_LABELS) as GoldStorageLocation[]).map((loc) => (
              <option key={loc} value={loc}>
                {GOLD_STORAGE_LABELS[loc]}
              </option>
            ))}
          </select>
        )}

        <button
          type="button"
          onClick={() => {
            exportSelectedGoldLotsToCsv(
              goldPortfolio,
              validSelectedEvaluations.map((ev) => ev.lot.id),
              { maskSensitive: isPrivacyMode }
            );
            setStatusNotice(
              isPrivacyMode
                ? `Đã xuất CSV ${validSelectedEvaluations.length} lô vàng đã chọn (đã ẩn số liệu nhạy cảm).`
                : `Đã xuất CSV ${validSelectedEvaluations.length} lô vàng đã chọn.`
            );
          }}
          className="min-h-[34px] px-3 py-1 rounded-lg border border-[#DCE4EE] dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
        >
          <Download className="w-3.5 h-3.5" />
          <span>{isPrivacyMode ? "CSV (Ẩn số)" : "Xuất CSV"}</span>
        </button>

        <button
          type="button"
          data-testid="gold-lots-bulk-delete-btn"
          onClick={() => setIsBulkDeleteOpen(true)}
          className="min-h-[34px] px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>Xóa ({validSelectedEvaluations.length})</span>
        </button>
      </ContextualBulkBar>

      <GoldLotSidePeek
        evaluation={activePeekEvaluation}
        sales={goldPortfolio.sales}
        peekMode={peekMode}
        isPrivacyMode={isPrivacyMode}
        husbandName={husbandName}
        wifeName={wifeName}
        canGoPrev={activePeekIndex > 0}
        canGoNext={
          activePeekIndex >= 0 && activePeekIndex < filteredEvaluations.length - 1
        }
        onGoPrev={() => {
          if (activePeekIndex > 0) {
            setActivePeekLotId(filteredEvaluations[activePeekIndex - 1].lot.id);
          }
        }}
        onGoNext={() => {
          if (
            activePeekIndex >= 0 &&
            activePeekIndex < filteredEvaluations.length - 1
          ) {
            setActivePeekLotId(filteredEvaluations[activePeekIndex + 1].lot.id);
          }
        }}
        onClose={() => setActivePeekLotId(null)}
        onSaveLot={handleSavePeekLot}
        onSellLot={(lot) => {
          setActivePeekLotId(null);
          onSellLot(lot);
        }}
        onRequestDeleteLot={(lot) => setPendingDeleteLot(lot)}
      />
    </div>
  );
}

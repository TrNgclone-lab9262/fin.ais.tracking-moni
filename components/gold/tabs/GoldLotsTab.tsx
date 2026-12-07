"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileText,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Scale,
  Search,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import {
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
  GoldPortfolioMetrics,
  exportGoldVaultToCsv,
  formatChiWeight,
} from "@/lib/goldEngine";
import { formatDateVN, formatShortVNDMasked, formatVNDMasked } from "@/lib/formatters";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import {
  DensitySwitcher,
  HighlightText,
  SortDirection,
  SortableHeaderCell,
  TableStickyFooter,
  useTableDensity,
} from "@/components/common/table";
import { GOLD_CATEGORIES, SALE_PURPOSE_LABELS } from "./goldConstants";
import { GoldStocktakePanel } from "./GoldStocktakePanel";

interface GoldLotsTabProps {
  goldPortfolio: GoldPortfolioState;
  metrics: GoldPortfolioMetrics;
  integrityReport: GoldIntegrityAuditReport;
  isPrivacyMode: boolean;
  onOpenAddLot: () => void;
  onEditLot: (lot: GoldLot) => void;
  onSellLot: (lot: GoldLot) => void;
  onDeleteLot: (id: string) => void;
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

export function GoldLotsTab({
  goldPortfolio,
  metrics,
  integrityReport,
  isPrivacyMode,
  onOpenAddLot,
  onEditLot,
  onSellLot,
  onDeleteLot,
  onUndoSale,
  onReconcilePortfolio,
  onPrintVaultAudit,
}: GoldLotsTabProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<GoldCategory | "ALL">("ALL");
  const [storageFilter, setStorageFilter] = useState<GoldStorageLocation | "ALL">("ALL");
  const [sortField, setSortField] = useState<LotSortField>("DATE");
  const [sortDir, setSortDir] = useState<SortDirection>("desc");
  const [pendingDeleteLot, setPendingDeleteLot] = useState<GoldLot | null>(null);
  const [pendingUndoSale, setPendingUndoSale] = useState<GoldSaleEvent | null>(null);
  const [deleteLinkedTxOnUndo, setDeleteLinkedTxOnUndo] = useState(true);
  const [isReconcileConfirmOpen, setIsReconcileConfirmOpen] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [isStocktakeOpen, setIsStocktakeOpen] = useState(
    () => integrityReport.errorCount > 0 || integrityReport.warningCount > 0
  );
  const { density, setDensity, config: densityConfig } = useTableDensity("gold_lots");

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

  const filteredEvaluations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = metrics.lotEvaluations.filter((ev) => {
      if (categoryFilter !== "ALL" && ev.lot.category !== categoryFilter) return false;
      if (storageFilter !== "ALL" && ev.lot.storageLocation !== storageFilter) return false;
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
  }, [metrics.lotEvaluations, searchQuery, categoryFilter, storageFilter, sortField, sortDir]);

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
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-black text-slate-900 dark:text-slate-100">
              Sổ Lô Nắm Giữ & Két Chứng Từ Seri ({metrics.lotEvaluations.length} lô)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-semibold">
                <ShieldCheck className="w-3.5 h-3.5" />
                {documentedLotsCount}/{metrics.lotEvaluations.length} lô có hồ sơ chứng từ / cửa hàng
              </span>
              <span>· Định giá từng lô theo giá tiệm thu mua (Bid)</span>
              {!hasAuditIssues && (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>7/7 bất biến</span>
                </span>
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="hidden md:inline-flex">
              <DensitySwitcher value={density} onChange={setDensity} />
            </div>
            {hasAuditIssues && (
              <button
                type="button"
                onClick={() => setIsReconcileConfirmOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-extrabold bg-rose-600 hover:bg-rose-700 text-white cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Tự đối soát ({integrityReport.errorCount + integrityReport.warningCount})</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsStocktakeOpen((prev) => !prev)}
              aria-expanded={isStocktakeOpen}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border whitespace-nowrap shrink-0 cursor-pointer ${
                isStocktakeOpen
                  ? "border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200"
                  : "border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              }`}
            >
              <Scale className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
              <span>{isStocktakeOpen ? "Ẩn kiểm đếm két" : "Kiểm đếm két"}</span>
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{isPrivacyMode ? "CSV (Ẩn số)" : "CSV"}</span>
            </button>
            <button
              type="button"
              onClick={onPrintVaultAudit}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
              <span>In Kiểm kê</span>
            </button>
            <button
              type="button"
              onClick={onOpenAddLot}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-extrabold bg-amber-600 hover:bg-amber-700 text-white cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Thêm lô mua</span>
            </button>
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

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm thương hiệu, số seri, hóa đơn, cửa hàng..."
              className="w-full pl-8 pr-7 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Xóa từ khóa tìm kiếm lô vàng"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as GoldCategory | "ALL")}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-semibold"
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
            onChange={(e) => setStorageFilter(e.target.value as GoldStorageLocation | "ALL")}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-semibold"
          >
            <option value="ALL">Tất cả nơi cất giữ</option>
            {(Object.keys(GOLD_STORAGE_LABELS) as GoldStorageLocation[]).map((loc) => (
              <option key={loc} value={loc}>
                {GOLD_STORAGE_LABELS[loc]}
              </option>
            ))}
          </select>

          <select
            value={currentSortPreset}
            onChange={(e) => {
              const val = e.target.value;
              if (val !== "CUSTOM") {
                handleSortPresetChange(val as LotSortPreset);
              }
            }}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-semibold"
          >
            <option value="DATE_DESC">Sắp xếp: Ngày mua mới nhất</option>
            <option value="DATE_ASC">Sắp xếp: Ngày mua cũ nhất</option>
            <option value="PNL_DESC">Sắp xếp: Lãi % cao nhất</option>
            <option value="WEIGHT_DESC">Sắp xếp: Khối lượng lớn nhất</option>
            <option value="BID_DESC">Sắp xếp: Giá trị Bid cao nhất</option>
            <option value="COST_DESC">Sắp xếp: Giá vốn/chỉ cao nhất</option>
            {currentSortPreset === "CUSTOM" && (
              <option value="CUSTOM">Sắp xếp: Tùy chỉnh theo cột</option>
            )}
          </select>
        </div>
      </div>

      {/* Physical Vault Stocktake & Quantitative Ledger Balance Sheet */}
      {isStocktakeOpen && (
        <GoldStocktakePanel
          goldPortfolio={goldPortfolio}
          isPrivacyMode={isPrivacyMode}
          onRequestReconcile={() => setIsReconcileConfirmOpen(true)}
        />
      )}

      {/* Active Holding Lots Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto max-h-[560px] overflow-y-auto">
          <table className={`w-full text-left border-collapse ${densityConfig.textSizeClass}`}>
            <thead className="sticky top-0 z-10 bg-slate-50/95 dark:bg-slate-800/95 backdrop-blur-xs border-b border-slate-200 dark:border-slate-800">
              <tr className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className={`${densityConfig.headerPaddingClass} text-left`}>
                  Lô vàng & Chứng từ Seri
                </th>
                <SortableHeaderCell
                  label="Ngày mua"
                  align="left"
                  active={sortField === "DATE"}
                  direction={sortDir}
                  onSort={() => handleToggleSort("DATE")}
                  paddingClassName={densityConfig.headerPaddingClass}
                />
                <SortableHeaderCell
                  label="Khối lượng"
                  unitLabel="(chỉ)"
                  align="right"
                  active={sortField === "WEIGHT"}
                  direction={sortDir}
                  onSort={() => handleToggleSort("WEIGHT")}
                  paddingClassName={densityConfig.headerPaddingClass}
                />
                <SortableHeaderCell
                  label="Giá vốn / chỉ"
                  align="right"
                  active={sortField === "COST"}
                  direction={sortDir}
                  onSort={() => handleToggleSort("COST")}
                  paddingClassName={densityConfig.headerPaddingClass}
                />
                <SortableHeaderCell
                  label="Giá trị Bid"
                  align="right"
                  active={sortField === "BID"}
                  direction={sortDir}
                  onSort={() => handleToggleSort("BID")}
                  paddingClassName={densityConfig.headerPaddingClass}
                />
                <SortableHeaderCell
                  label="Lãi/Lỗ tạm tính"
                  align="right"
                  active={sortField === "PNL"}
                  direction={sortDir}
                  onSort={() => handleToggleSort("PNL")}
                  paddingClassName={densityConfig.headerPaddingClass}
                />
                <th className={`${densityConfig.headerPaddingClass} text-left`}>Nơi cất</th>
                <th className={`${densityConfig.headerPaddingClass} text-right`}>Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {filteredEvaluations.map((ev) => (
                <tr
                  key={ev.lot.id}
                  className="group hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
                >
                  <td className={`${densityConfig.cellPaddingClass} align-top`}>
                    <p className="font-bold text-slate-900 dark:text-white">
                      <HighlightText text={ev.lot.brand} query={searchQuery} />
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {GOLD_CATEGORY_META[ev.lot.category].shortLabel}
                      {ev.lot.purityLabel ? ` · ${ev.lot.purityLabel}` : ""}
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
                  <td
                    className={`${densityConfig.cellPaddingClass} align-top tabular-nums whitespace-nowrap text-slate-600 dark:text-slate-300`}
                  >
                    {formatDateVN(ev.lot.purchaseDate)}
                  </td>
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
                  <td
                    className={`${densityConfig.cellPaddingClass} align-top text-right tabular-nums whitespace-nowrap text-slate-700 dark:text-slate-200`}
                  >
                    {formatShortVNDMasked(ev.lot.unitBuyPricePerChi, isPrivacyMode)}
                    {ev.lot.makingFee > 0 && (
                      <span className="block text-[10px] text-slate-400">
                        +công {formatShortVNDMasked(ev.lot.makingFee, isPrivacyMode)}
                      </span>
                    )}
                  </td>
                  <td
                    className={`${densityConfig.cellPaddingClass} align-top text-right font-extrabold text-slate-900 dark:text-white tabular-nums whitespace-nowrap`}
                  >
                    {formatVNDMasked(ev.liquidationValueBid, isPrivacyMode)}
                  </td>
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
                  <td
                    className={`${densityConfig.cellPaddingClass} align-top whitespace-nowrap text-slate-600 dark:text-slate-300`}
                  >
                    {GOLD_STORAGE_LABELS[ev.lot.storageLocation]}
                  </td>
                  <td
                    className={`${densityConfig.cellPaddingClass} align-top text-right whitespace-nowrap`}
                  >
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onEditLot(ev.lot)}
                        title="Chỉnh sửa lô vàng & số seri"
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-bold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <Pencil className="w-3 h-3" />
                        <span>Sửa</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onSellLot(ev.lot)}
                        className="px-2 py-1 rounded-md text-[11px] font-bold bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200 hover:bg-amber-100 cursor-pointer"
                      >
                        Bán
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingDeleteLot(ev.lot)}
                        title="Xóa lô vàng"
                        className="p-1.5 rounded-md text-slate-400 hover:text-rose-600 md:opacity-70 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filteredEvaluations.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-500 dark:text-slate-400">
                    Không tìm thấy lô vàng nào phù hợp với bộ lọc hiện tại.
                  </td>
                </tr>
              )}
            </tbody>
            {filteredEvaluations.length > 0 && (
              <TableStickyFooter>
                <tr>
                  <td colSpan={2} className="py-2.5 px-3.5 text-left">
                    Tổng bộ lọc ({filteredEvaluations.length} lô nắm giữ)
                  </td>
                  <td className="py-2.5 px-3.5 text-right whitespace-nowrap text-slate-900 dark:text-white">
                    {formatChiWeight(filteredLotTotals.totalRemainingChi, isPrivacyMode)}
                  </td>
                  <td className="py-2.5 px-3.5 text-right whitespace-nowrap text-slate-600 dark:text-slate-300">
                    BQ {formatShortVNDMasked(filteredLotTotals.avgCostPerChi, isPrivacyMode)}
                  </td>
                  <td className="py-2.5 px-3.5 text-right whitespace-nowrap font-extrabold text-slate-900 dark:text-white">
                    {formatVNDMasked(filteredLotTotals.totalBidValue, isPrivacyMode)}
                  </td>
                  <td
                    className={`py-2.5 px-3.5 text-right whitespace-nowrap font-extrabold ${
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
                  <td colSpan={2} className="py-2.5 px-3.5 text-right text-slate-400 dark:text-slate-500">
                    —
                  </td>
                </tr>
              </TableStickyFooter>
            )}
          </table>
        </div>
      </div>

      {/* Realized Sales Ledger */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
        <div className="flex items-center justify-between">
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
          <div className="overflow-x-auto max-h-[420px] overflow-y-auto rounded-lg border border-slate-200/70 dark:border-slate-800">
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
    </div>
  );
}

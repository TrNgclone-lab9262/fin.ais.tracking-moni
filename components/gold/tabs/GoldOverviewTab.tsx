"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Bell,
  CheckCircle2,
  Coins,
  Download,
  FileText,
  Plus,
  RefreshCw,
  Scale,
  ShieldCheck,
  TrendingUp,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  GoldCategory,
  GoldPortfolioState,
  GoldRouteTab,
  InteriorRouteTab,
  SkyOneRouteTab,
  SubAppId,
} from "@/types/finance";
import {
  EvaluatedGoldAlert,
  GOLD_CATEGORY_META,
  GOLD_STORAGE_LABELS,
  GoldIntegrityAuditReport,
  GoldPortfolioMetrics,
  NetWorthAllocationGuardrail,
  buildGoldNavHistorySeries,
  chiToGrams,
  exportGoldVaultToCsv,
  formatChiWeight,
  formatLuongWeight,
} from "@/lib/goldEngine";
import { HandoverReadinessResult } from "@/lib/interiorBoqEngine";
import { formatShortVNDMasked, formatVNDMasked } from "@/lib/formatters";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { KpiHeroCard, KpiStatCard, PageActionStrip } from "@/components/shell/KpiCards";

interface GoldOverviewTabProps {
  goldPortfolio: GoldPortfolioState;
  metrics: GoldPortfolioMetrics;
  evaluatedAlerts: EvaluatedGoldAlert[];
  integrityReport: GoldIntegrityAuditReport;
  guardrail: NetWorthAllocationGuardrail;
  handoverReadiness: HandoverReadinessResult;
  husbandName: string;
  wifeName: string;
  isPrivacyMode: boolean;
  onOpenAddLot: () => void;
  onOpenSellModal: () => void;
  onReconcilePortfolio: () => {
    fixedLotIds: string[];
    repairedQuoteCategories: GoldCategory[];
    remainingIssuesCount: number;
  };
  onPrintVaultAudit: () => void;
  onSwitchGoldTab: (tab: GoldRouteTab) => void;
  onSwitchSubApp: (
    app: SubAppId,
    options?: { interiorTab?: InteriorRouteTab; skyoneTab?: SkyOneRouteTab }
  ) => void;
}

export function GoldOverviewTab({
  goldPortfolio,
  metrics,
  evaluatedAlerts,
  integrityReport,
  guardrail,
  handoverReadiness,
  husbandName,
  wifeName,
  isPrivacyMode,
  onOpenAddLot,
  onOpenSellModal,
  onReconcilePortfolio,
  onPrintVaultAudit,
  onSwitchGoldTab,
  onSwitchSubApp,
}: GoldOverviewTabProps) {
  const [isReconcileConfirmOpen, setIsReconcileConfirmOpen] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const hasAuditIssues = integrityReport.errorCount > 0 || integrityReport.warningCount > 0;

  const handleExportCsv = () => {
    exportGoldVaultToCsv(goldPortfolio, metrics, { maskSensitive: isPrivacyMode });
    if (isPrivacyMode) {
      setStatusNotice("Đã xuất CSV với số tiền và mã seri được ẩn theo Chế độ Riêng tư.");
    } else {
      setStatusNotice("Đã xuất bảng kê Kho Tích Sản Vàng (CSV chuẩn UTF-8).");
    }
  };

  const handleConfirmReconcile = () => {
    const res = onReconcilePortfolio();
    setIsReconcileConfirmOpen(false);
    const repairedCount = res.fixedLotIds.length + res.repairedQuoteCategories.length;
    if (repairedCount > 0) {
      setStatusNotice(
        `Đã đối soát sổ cái thành công: chuẩn hóa ${res.fixedLotIds.length} lô vàng và ${res.repairedQuoteCategories.length} báo giá (còn ${res.remainingIssuesCount} mục cần lưu ý).`
      );
    } else {
      setStatusNotice(
        res.remainingIssuesCount === 0
          ? "Sổ cái đã khớp hoàn toàn 7/7 bất biến kế toán."
          : `Đã kiểm tra sổ cái. Còn ${res.remainingIssuesCount} cảnh báo thủ công cần rà soát.`
      );
    }
  };
  const triggeredAlerts = useMemo(
    () => evaluatedAlerts.filter((a) => a.triggered),
    [evaluatedAlerts]
  );

  const navSeries = useMemo(
    () =>
      buildGoldNavHistorySeries(goldPortfolio).map((pt) => ({
        ...pt,
        bidM: Number((pt.bidValueVnd / 1_000_000).toFixed(2)),
        costM: Number((pt.costBasisVnd / 1_000_000).toFixed(2)),
      })),
    [goldPortfolio]
  );

  const categoryChartData = useMemo(
    () =>
      metrics.byCategory.map((item) => ({
        name: GOLD_CATEGORY_META[item.category].shortLabel,
        costM: Number((item.costBasis / 1_000_000).toFixed(1)),
        bidM: Number((item.liquidationValueBid / 1_000_000).toFixed(1)),
        color: GOLD_CATEGORY_META[item.category].color,
      })),
    [metrics.byCategory]
  );

  const storageBreakdown = useMemo(() => {
    const map = new Map<string, { label: string; chi: number; bidVnd: number }>();
    for (const ev of metrics.lotEvaluations) {
      const loc = ev.lot.storageLocation;
      const cur = map.get(loc) || { label: GOLD_STORAGE_LABELS[loc], chi: 0, bidVnd: 0 };
      cur.chi += ev.lot.remainingChi;
      cur.bidVnd += ev.liquidationValueBid;
      map.set(loc, cur);
    }
    return Array.from(map.values()).sort((a, b) => b.bidVnd - a.bidVnd);
  }, [metrics.lotEvaluations]);

  const memberBreakdown = useMemo(() => {
    const labelMap: Record<string, string> = {
      SHARED: "Chung 2 vợ chồng",
      HUSBAND: husbandName,
      WIFE: wifeName,
    };
    const map = new Map<string, { label: string; chi: number; bidVnd: number }>();
    for (const ev of metrics.lotEvaluations) {
      const m = ev.lot.memberId;
      const cur = map.get(m) || { label: labelMap[m] || m, chi: 0, bidVnd: 0 };
      cur.chi += ev.lot.remainingChi;
      cur.bidVnd += ev.liquidationValueBid;
      map.set(m, cur);
    }
    return Array.from(map.values()).sort((a, b) => b.bidVnd - a.bidVnd);
  }, [metrics.lotEvaluations, husbandName, wifeName]);

  const totalPnl = metrics.unrealizedPnl + metrics.realizedPnl;

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <PageActionStrip
        icon={Coins}
        iconToneClass="bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300"
        title="Tổng quan Kho Tích Sản Vàng (Định giá Thu mua Bid)"
        mobileTitle="Tổng quan Kho Vàng"
        subtitle={
          <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-0.5 tabular-nums">
            <span>
              {metrics.lotEvaluations.length} lô · XAU{" "}
              {goldPortfolio.macro.worldXauUsdPerOz.toLocaleString("en-US")} $/oz · USD{" "}
              {goldPortfolio.macro.usdVndRate.toLocaleString("vi-VN")}
            </span>
            {!hasAuditIssues && (
              <span
                className="hidden sm:inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400"
                title={integrityReport.summary}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Khớp sổ cái</span>
              </span>
            )}
          </span>
        }
        actionsClassName="w-full sm:w-auto grid grid-cols-2 sm:flex sm:flex-wrap sm:items-center gap-2"
        actions={
          <>
            <button
              type="button"
              onClick={handleExportCsv}
              className="order-3 sm:order-1 min-h-[38px] sm:min-h-[36px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border border-[var(--border-subtle)] bg-[var(--surface)] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{isPrivacyMode ? "Xuất CSV (Ẩn)" : "Xuất CSV"}</span>
            </button>
            <button
              type="button"
              onClick={onPrintVaultAudit}
              className="order-4 sm:order-2 min-h-[38px] sm:min-h-[36px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border border-[var(--border-subtle)] bg-[var(--surface)] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
              <span className="truncate">In Kiểm kê PDF</span>
            </button>
            <button
              type="button"
              onClick={onOpenSellModal}
              className="order-2 sm:order-3 min-h-[38px] sm:min-h-[36px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border border-[var(--border-subtle)] bg-[var(--surface)] text-[var(--heading)] hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              <span>Ghi bán</span>
            </button>
            <button
              type="button"
              onClick={onOpenAddLot}
              className="order-1 sm:order-4 min-h-[38px] sm:min-h-[36px] inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-extrabold bg-amber-600 hover:bg-amber-700 text-white cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 shrink-0" />
              <span>Thêm lô mua</span>
            </button>
          </>
        }
      />

      {/* Transient Privacy / Reconciliation Status Feedback */}
      {statusNotice && (
        <div className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3 text-xs font-semibold text-slate-700 dark:text-slate-200">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>{statusNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setStatusNotice(null)}
            className="text-[11px] font-bold text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
          >
            Đóng
          </button>
        </div>
      )}

      {/* Bank-Grade 7-Invariant Ledger Audit Banner (Only prominent when anomalies exist) */}
      {hasAuditIssues && (
        <div
          className={`rounded-xl p-3.5 border flex flex-wrap items-start justify-between gap-3 ${
            integrityReport.errorCount > 0
              ? "bg-rose-50/80 dark:bg-rose-950/30 border-rose-300 dark:border-rose-800"
              : "bg-amber-50/80 dark:bg-amber-950/30 border-amber-300 dark:border-amber-800"
          }`}
        >
          <div className="space-y-1 min-w-0 flex-1">
            <div
              className={`flex items-center gap-1.5 text-xs font-black ${
                integrityReport.errorCount > 0
                  ? "text-rose-900 dark:text-rose-200"
                  : "text-amber-900 dark:text-amber-200"
              }`}
            >
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span className="tabular-nums">
                Kiểm toán Sổ cái Vàng phát hiện {integrityReport.errorCount} lỗi &{" "}
                {integrityReport.warningCount} cảnh báo
              </span>
            </div>
            <ul className="space-y-0.5 text-xs text-slate-700 dark:text-slate-300">
              {integrityReport.issues.slice(0, 4).map((issue, idx) => (
                <li key={`${issue.code}-${issue.entityId ?? idx}`}>
                  • <strong>[{issue.severity}]</strong> {issue.message}
                </li>
              ))}
              {integrityReport.issues.length > 4 && (
                <li className="text-[11px] text-slate-500">
                  … và {integrityReport.issues.length - 4} mục khác.
                </li>
              )}
            </ul>
          </div>
          <button
            type="button"
            onClick={() => setIsReconcileConfirmOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-extrabold bg-slate-900 dark:bg-amber-600 hover:bg-slate-800 dark:hover:bg-amber-700 text-white shrink-0 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Tự đối soát sổ cái</span>
          </button>
        </div>
      )}

      {/* Triggered Price/Spread Alerts Strip */}
      {triggeredAlerts.length > 0 && (
        <div className="bg-amber-50/70 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-black text-amber-900 dark:text-amber-200">
              <Bell className="w-3.5 h-3.5" />
              <span>{triggeredAlerts.length} cảnh báo thị trường vàng đang kích hoạt</span>
            </div>
            <div className="space-y-0.5 text-xs text-amber-900/90 dark:text-amber-200/90">
              {triggeredAlerts.map((a) => (
                <p key={a.rule.id} className="tabular-nums">
                  • <strong>{a.rule.label}:</strong> {a.summary}
                </p>
              ))}
            </div>
          </div>
          <button
            type="button"
            onClick={() => onSwitchGoldTab("PRICES")}
            className="px-3 py-1.5 rounded-lg text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white cursor-pointer shrink-0"
          >
            Quản lý cảnh báo
          </button>
        </div>
      )}

      {/* 4-Column Private Banking KPI Strip (Hero Amber #1 + Flat #2..#4) */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <KpiHeroCard
          appId="GOLD"
          label="Giá trị thu mua thực (Bid)"
          icon={ShieldCheck}
          value={formatShortVNDMasked(metrics.totalLiquidationValueBid, isPrivacyMode)}
          subtitle={`Giá mua thay thế (Ask): ${formatShortVNDMasked(metrics.totalAskReplacementValue, isPrivacyMode)}`}
          className="col-span-2 sm:col-span-1 lg:col-span-1"
        />

        <KpiStatCard
          label="Tổng lượng nắm giữ"
          icon={Coins}
          iconToneClass="bg-amber-50 dark:bg-amber-500/15 text-amber-600 dark:text-amber-400"
          value={formatChiWeight(metrics.totalRemainingChi, isPrivacyMode)}
          subtitle={`${formatLuongWeight(metrics.totalRemainingChi, isPrivacyMode)} · ${isPrivacyMode ? "••• g" : `${chiToGrams(metrics.totalRemainingChi)} g`}`}
        />

        <KpiStatCard
          label="Lãi/Lỗ ròng (Bid)"
          icon={TrendingUp}
          iconToneClass={
            metrics.unrealizedPnl >= 0
              ? "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
              : "bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400"
          }
          metaRight={
            <span
              className={`inline-flex items-center gap-0.5 ${
                metrics.unrealizedPnl >= 0
                  ? "text-emerald-700 dark:text-emerald-400"
                  : "text-rose-600 dark:text-rose-400"
              }`}
            >
              {metrics.unrealizedPnl >= 0 ? (
                <ArrowUpRight className="w-3 h-3" />
              ) : (
                <ArrowDownRight className="w-3 h-3" />
              )}
              {metrics.unrealizedPnlPct >= 0 ? "+" : ""}
              {metrics.unrealizedPnlPct}%
            </span>
          }
          value={
            <>
              {metrics.unrealizedPnl >= 0 ? "+" : ""}
              {formatShortVNDMasked(metrics.unrealizedPnl, isPrivacyMode)}
            </>
          }
          valueToneClass={
            metrics.unrealizedPnl >= 0
              ? "text-emerald-700 dark:text-emerald-400"
              : "text-rose-600 dark:text-rose-400"
          }
          subtitle={`Đã chốt: ${formatShortVNDMasked(metrics.realizedPnl, isPrivacyMode)} · Tổng: ${formatShortVNDMasked(totalPnl, isPrivacyMode)}`}
        />

        <KpiStatCard
          label="Giá vốn BQ / Hòa vốn thực"
          icon={Scale}
          iconToneClass="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
          value={
            <>
              {formatShortVNDMasked(metrics.weightedAvgCostPerChi, isPrivacyMode)}
              <span className="text-xs font-bold text-slate-400 ml-0.5">/chỉ</span>
            </>
          }
          subtitle={`Bid BQ: ${formatShortVNDMasked(metrics.weightedBidPerChi, isPrivacyMode)} · Spread: ${formatShortVNDMasked(metrics.totalSpreadCostVnd, isPrivacyMode)}`}
          className="col-span-2 sm:col-span-1 lg:col-span-1"
        />
      </section>

      {/* Net Worth Allocation Guardrail */}
      <section className="bg-[var(--surface)] rounded-xl border border-[var(--border-subtle)] shadow-xs p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-sm font-bold text-[var(--heading)]">
              Tỷ trọng Vàng trong Tổng tài sản ròng
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
              {guardrail.headline}
            </p>
          </div>
          <span
            className={`text-xs font-black tabular-nums ${
              guardrail.status === "BALANCED"
                ? "text-emerald-700 dark:text-emerald-400"
                : guardrail.status === "UNDERWEIGHT"
                  ? "text-blue-700 dark:text-blue-400"
                  : "text-amber-700 dark:text-amber-300"
            }`}
          >
            Thực tế {guardrail.actualSharePct}% · Mục tiêu {guardrail.targetSharePct}% (vùng{" "}
            {guardrail.minBandPct}%–{guardrail.maxBandPct}%)
          </span>
        </div>

        <div className="relative h-3 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
          {/* Target safe band */}
          <div
            className="absolute top-0 bottom-0 bg-emerald-200/70 dark:bg-emerald-900/50"
            style={{
              left: `${Math.min(100, (guardrail.minBandPct / 40) * 100)}%`,
              width: `${Math.min(100, ((guardrail.maxBandPct - guardrail.minBandPct) / 40) * 100)}%`,
            }}
          />
          {/* Actual allocation fill */}
          <div
            className={`relative h-full rounded-full transition-all ${
              guardrail.status === "BALANCED"
                ? "bg-emerald-600"
                : guardrail.status === "UNDERWEIGHT"
                  ? "bg-blue-600"
                  : "bg-amber-500"
            }`}
            style={{ width: `${Math.min(100, (guardrail.actualSharePct / 40) * 100)}%` }}
          />
        </div>
      </section>

      {/* Charts Row: NAV History Area Chart + Allocation by Category */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 bg-[var(--surface)] rounded-xl border border-[var(--border-subtle)] shadow-xs p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-bold text-[var(--heading)]">
                Biểu Đồ Lịch Sử NAV: Giá Trị Thu Mua (Bid) vs Giá Vốn Tích Lũy
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Tổng hợp từ các mốc mua/bán thực tế & lịch sử chốt giá hàng ngày (đơn vị: Triệu VNĐ)
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-bold">
              <span className="text-amber-600 dark:text-amber-400">■ Giá trị Bid</span>
              <span className="text-slate-500 dark:text-slate-400">■ Giá vốn gốc</span>
            </div>
          </div>

          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
              <AreaChart data={navSeries} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="goldNavBidGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#D97706" stopOpacity={0.32} />
                    <stop offset="95%" stopColor="#D97706" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: "var(--chart-tick)" }} axisLine={{ stroke: "var(--chart-grid)" }} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: "var(--chart-tick)" }} unit="tr" axisLine={false} tickLine={false} />
                <Tooltip
                  formatter={(value, name) => [
                    isPrivacyMode ? "•••• tr" : `${Number(value ?? 0).toLocaleString("vi-VN")} tr đ`,
                    name === "bidM" ? "Giá trị thu mua Bid" : "Giá vốn tích lũy",
                  ]}
                />
                <Area
                  type="monotone"
                  dataKey="costM"
                  stroke="#64748B"
                  strokeWidth={2}
                  strokeDasharray="4 3"
                  fill="none"
                />
                <Area
                  type="monotone"
                  dataKey="bidM"
                  stroke="#D97706"
                  strokeWidth={2.4}
                  fill="url(#goldNavBidGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 bg-[var(--surface)] rounded-xl border border-[var(--border-subtle)] shadow-xs p-4 sm:p-5 space-y-3">
          <div>
            <h3 className="font-display text-sm font-bold text-[var(--heading)]">
              Cơ Cấu Theo Chủng Loại (Triệu VNĐ)
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              So sánh Giá trị thu mua thực (Bid) giữa Nhẫn 9999, SJC & Trang sức
            </p>
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
              <BarChart data={categoryChartData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: "var(--chart-tick)" }} axisLine={{ stroke: "var(--chart-grid)" }} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: "var(--chart-tick)" }} unit="tr" axisLine={false} tickLine={false} />
                <Tooltip
                  formatter={(value) =>
                    isPrivacyMode ? "•••• tr" : `${Number(value ?? 0).toLocaleString("vi-VN")} tr đ`
                  }
                />
                <Bar dataKey="bidM" name="Giá trị Bid" radius={[6, 6, 0, 0]}>
                  {categoryChartData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Bottom Row: Storage + Member + Handover Bridge */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="bg-[var(--surface)] rounded-xl border border-[var(--border-subtle)] shadow-xs p-4 sm:p-5 space-y-2.5">
          <h3 className="font-display text-xs font-black uppercase tracking-wider text-[var(--heading)]">
            Phân Bổ Nơi Cất Trữ
          </h3>
          <div className="space-y-2 text-xs tabular-nums">
            {storageBreakdown.map((st) => (
              <div
                key={st.label}
                className="flex items-center justify-between py-1.5 border-b border-[var(--border-hairline)] last:border-0"
              >
                <span className="font-semibold text-slate-700 dark:text-slate-200">{st.label}</span>
                <span className="font-bold text-[var(--heading)]">
                  {formatChiWeight(st.chi, isPrivacyMode)} ·{" "}
                  {formatShortVNDMasked(st.bidVnd, isPrivacyMode)}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-[var(--surface)] rounded-xl border border-[var(--border-subtle)] shadow-xs p-4 sm:p-5 space-y-2.5">
          <h3 className="font-display text-xs font-black uppercase tracking-wider text-[var(--heading)]">
            Sở Hữu Theo Thành Viên
          </h3>
          <div className="space-y-2 text-xs tabular-nums">
            {memberBreakdown.map((mb) => (
              <div
                key={mb.label}
                className="flex items-center justify-between py-1.5 border-b border-[var(--border-hairline)] last:border-0"
              >
                <span className="font-semibold text-slate-700 dark:text-slate-200">{mb.label}</span>
                <span className="font-bold text-[var(--heading)]">
                  {formatChiWeight(mb.chi, isPrivacyMode)} ·{" "}
                  {formatShortVNDMasked(mb.bidVnd, isPrivacyMode)}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-[var(--surface)] rounded-xl border border-teal-200 dark:border-teal-900/70 shadow-xs p-4 sm:p-5 flex flex-col justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xs font-black uppercase tracking-wider text-teal-800 dark:text-teal-300">
                Cầu Nối Nhận Nhà SKYONE Q3/2027
              </h3>
              {handoverReadiness.status === "NEED_MORE_SAVINGS" && (
                <AlertTriangle className="w-4 h-4 text-rose-600" />
              )}
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 tabular-nums leading-relaxed">
              Tổng nhu cầu nhận nhà + BOQ:{" "}
              <strong>{formatVNDMasked(handoverReadiness.totalHandoverNeedVnd, isPrivacyMode)}</strong>.
              Sẵn sàng hợp nhất (Tiền mặt + Vàng):{" "}
              <strong className="text-teal-700 dark:text-teal-300">
                {handoverReadiness.readinessPctWithGold}%
              </strong>
              .
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onSwitchSubApp("INTERIOR", { interiorTab: "READINESS" })}
              className="flex-1 sm:flex-initial min-h-[38px] inline-flex items-center justify-center px-3 py-1.5 rounded-lg text-xs font-bold bg-teal-600 hover:bg-teal-700 text-white cursor-pointer"
            >
              Xem Quỹ Nhận Nhà
            </button>
            <button
              type="button"
              onClick={() => onSwitchGoldTab("SIMULATOR")}
              className="flex-1 sm:flex-initial min-h-[38px] inline-flex items-center justify-center px-3 py-1.5 rounded-lg text-xs font-bold border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 cursor-pointer"
            >
              Mô phỏng Bán & So Lãi Vay
            </button>
          </div>
        </div>
      </section>

      <ConfirmDialog
        isOpen={isReconcileConfirmOpen}
        title="Xác nhận tự đối soát sổ cái vàng?"
        message="Hệ thống sẽ tự tính lại số chỉ còn lại và trạng thái từng lô từ nhật ký bán gốc, khử trùng mốc ngày lịch sử giá và giữ nguyên mọi giao dịch bán đã ghi nhận (không xóa dữ liệu)."
        confirmLabel="Tiến hành đối soát"
        cancelLabel="Để sau"
        onCancel={() => setIsReconcileConfirmOpen(false)}
        onConfirm={handleConfirmReconcile}
      />
    </div>
  );
}

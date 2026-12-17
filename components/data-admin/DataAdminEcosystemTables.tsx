"use client";

import React from "react";
import { HighlightText, TableStickyFooter } from "@/components/common/table";
import { SyncOutboxInspector } from "@/components/common/SyncOutboxInspector";
import { formatDateVN, formatVNDMasked } from "@/lib/formatters";
import { formatChiWeight, GoldIntegrityAuditReport, GoldPortfolioMetrics } from "@/lib/goldEngine";
import { calculateScenarioBoq } from "@/lib/interiorBoqEngine";
import { MortgageScheduleSummary } from "@/lib/mortgageEngine";
import {
  GoldPortfolioState,
  InteriorRouteTab,
  InteriorStudioState,
  MortgageContract,
  SkyOneRouteTab,
  SubAppId,
  GoldRouteTab,
} from "@/types/finance";

interface DataAdminEcosystemTablesProps {
  activeCollection: "skyone" | "gold" | "interior" | "outbox";
  search: string;
  isPrivacyMode: boolean;
  densityConfig: {
    textSizeClass: string;
    headerPaddingClass: string;
    cellPaddingClass: string;
  };
  skyoneLoan: MortgageContract;
  skyoneSummary: MortgageScheduleSummary;
  goldPortfolio: GoldPortfolioState;
  goldMetrics: GoldPortfolioMetrics;
  goldIntegrity: GoldIntegrityAuditReport;
  interiorStudio: InteriorStudioState;
  closeSystemHub: () => void;
  switchSubApp: (
    app: SubAppId,
    options?: {
      skyoneTab?: SkyOneRouteTab;
      goldTab?: GoldRouteTab;
      interiorTab?: InteriorRouteTab;
    }
  ) => void;
}

export function DataAdminEcosystemTables({
  activeCollection,
  search,
  isPrivacyMode,
  densityConfig,
  skyoneLoan,
  skyoneSummary,
  goldPortfolio,
  goldMetrics,
  goldIntegrity,
  interiorStudio,
  closeSystemHub,
  switchSubApp,
}: DataAdminEcosystemTablesProps) {
  const q = search.trim().toLowerCase();

  if (activeCollection === "skyone") {
    const totalPrincipal = skyoneLoan.paidRecords.reduce((s, r) => s + r.paidPrincipal, 0);
    const totalInterest = skyoneLoan.paidRecords.reduce((s, r) => s + r.paidInterest, 0);

    return (
      <div className="p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h4 className="text-sm font-extrabold text-slate-900 dark:text-slate-100">
              Kiểm toán Hợp đồng vay {skyoneLoan.projectName}
            </h4>
            <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              Dư nợ gốc còn lại: {formatVNDMasked(skyoneSummary.remainingBalance, isPrivacyMode)} · Đã tất toán {skyoneSummary.paidCount}/{skyoneSummary.totalScheduledMonths} kỳ · Trả trước hạn: {skyoneLoan.prepayments.length} đợt
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              closeSystemHub();
              switchSubApp("SKYONE", { skyoneTab: "OVERVIEW" });
            }}
            className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
          >
            Mở Sub-App SKYONE
          </button>
        </div>
        <div className="overflow-x-auto max-h-[420px] overflow-y-auto rounded-lg border border-slate-100 dark:border-slate-800">
          <table className={`w-full text-left border-collapse ${densityConfig.textSizeClass}`}>
            <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-slate-800 text-slate-500 dark:text-slate-400 font-bold uppercase border-b border-slate-200 dark:border-slate-700">
              <tr>
                <th className={`${densityConfig.headerPaddingClass} text-left whitespace-nowrap`}>Kỳ #</th>
                <th className={`${densityConfig.headerPaddingClass} text-left whitespace-nowrap`}>Ngày trả</th>
                <th className={`${densityConfig.headerPaddingClass} text-right whitespace-nowrap`}>Gốc đã trả (VNĐ)</th>
                <th className={`${densityConfig.headerPaddingClass} text-right whitespace-nowrap`}>Lãi đã trả (VNĐ)</th>
                <th className={`${densityConfig.headerPaddingClass} text-right whitespace-nowrap`}>Lãi suất</th>
                <th className={`${densityConfig.headerPaddingClass} text-left whitespace-nowrap`}>Giao dịch liên kết</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 tabular-nums">
              {skyoneLoan.paidRecords
                .slice()
                .sort((a, b) => b.period - a.period)
                .map((rec) => (
                  <tr key={rec.period} className="hover:bg-slate-50 dark:hover:bg-slate-800/60">
                    <td className={`${densityConfig.cellPaddingClass} font-bold text-slate-800 dark:text-slate-100 whitespace-nowrap`}>
                      Kỳ #{rec.period}
                    </td>
                    <td className={`${densityConfig.cellPaddingClass} text-slate-600 dark:text-slate-300 whitespace-nowrap`}>
                      {formatDateVN(rec.paidAt)}
                    </td>
                    <td className={`${densityConfig.cellPaddingClass} text-right font-semibold text-emerald-700 dark:text-emerald-400 whitespace-nowrap`}>
                      {formatVNDMasked(rec.paidPrincipal, isPrivacyMode)}
                    </td>
                    <td className={`${densityConfig.cellPaddingClass} text-right text-amber-700 dark:text-amber-300 whitespace-nowrap`}>
                      {formatVNDMasked(rec.paidInterest, isPrivacyMode)}
                    </td>
                    <td className={`${densityConfig.cellPaddingClass} text-right text-slate-600 dark:text-slate-300 whitespace-nowrap`}>
                      {rec.appliedRate}%
                    </td>
                    <td className={`${densityConfig.cellPaddingClass} font-mono text-[11px] text-slate-500 whitespace-nowrap`}>
                      {rec.linkedTransactionId || "—"}
                    </td>
                  </tr>
                ))}
              {skyoneLoan.paidRecords.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-slate-400">
                    Chưa có kỳ trả góp nào được ghi nhận.
                  </td>
                </tr>
              )}
            </tbody>
            {skyoneLoan.paidRecords.length > 0 && (
              <TableStickyFooter>
                <tr>
                  <td colSpan={2} className="py-2.5 px-4 text-left text-slate-600 dark:text-slate-300">
                    Tổng ({skyoneLoan.paidRecords.length} kỳ đã trả)
                  </td>
                  <td className="py-2.5 px-4 text-right font-black text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                    {formatVNDMasked(totalPrincipal, isPrivacyMode)}
                  </td>
                  <td className="py-2.5 px-4 text-right font-black text-amber-700 dark:text-amber-300 whitespace-nowrap">
                    {formatVNDMasked(totalInterest, isPrivacyMode)}
                  </td>
                  <td colSpan={2} className="py-2.5 px-4" />
                </tr>
              </TableStickyFooter>
            )}
          </table>
        </div>
      </div>
    );
  }

  if (activeCollection === "gold") {
    const filteredGoldLots = goldPortfolio.lots.filter(
      (l) =>
        !q ||
        l.brand.toLowerCase().includes(q) ||
        l.category.toLowerCase().includes(q) ||
        (l.invoiceNote || "").toLowerCase().includes(q)
    );
    const totalRemainingChi = filteredGoldLots.reduce((s, l) => s + l.remainingChi, 0);
    const totalOrigChi = filteredGoldLots.reduce((s, l) => s + l.quantityChi, 0);

    return (
      <div className="p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h4 className="text-sm font-extrabold text-slate-900 dark:text-slate-100">
              Kiểm toán Kho Tích Sản Vàng (Bank-Grade Ledger)
            </h4>
            <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              Tồn thực tế: {formatChiWeight(goldMetrics.totalRemainingChi)} · Giá trị Bid:{" "}
              {formatVNDMasked(goldMetrics.totalLiquidationValueBid, isPrivacyMode)} · Toàn vẹn sổ cái:{" "}
              <strong className={goldIntegrity.ok ? "text-emerald-600" : "text-rose-600"}>
                {goldIntegrity.ok
                  ? "Hợp lệ 100%"
                  : `${goldIntegrity.issues.length} cảnh báo cần đối soát`}
              </strong>
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              closeSystemHub();
              switchSubApp("GOLD", { goldTab: "LOTS" });
            }}
            className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer"
          >
            Mở Sub-App GOLD
          </button>
        </div>
        <div className="overflow-x-auto max-h-[420px] overflow-y-auto rounded-lg border border-slate-100 dark:border-slate-800">
          <table className={`w-full text-left border-collapse ${densityConfig.textSizeClass}`}>
            <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-slate-800 text-slate-500 dark:text-slate-400 font-bold uppercase border-b border-slate-200 dark:border-slate-700">
              <tr>
                <th className={`${densityConfig.headerPaddingClass} text-left`}>Loại / Thương hiệu</th>
                <th className={`${densityConfig.headerPaddingClass} text-left whitespace-nowrap`}>Ngày mua</th>
                <th className={`${densityConfig.headerPaddingClass} text-right whitespace-nowrap`}>Còn lại / Ban đầu</th>
                <th className={`${densityConfig.headerPaddingClass} text-right whitespace-nowrap`}>Giá vốn/chỉ</th>
                <th className={`${densityConfig.headerPaddingClass} text-left whitespace-nowrap`}>Trạng thái</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 tabular-nums">
              {filteredGoldLots.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-400 dark:text-slate-500">
                    Chưa có lô vàng nào phù hợp.
                  </td>
                </tr>
              ) : (
                filteredGoldLots.map((lot) => (
                  <tr key={lot.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/60">
                    <td className={`${densityConfig.cellPaddingClass} font-bold text-slate-800 dark:text-slate-100`}>
                      <HighlightText text={`${lot.brand} (${lot.category})`} query={search} />
                    </td>
                    <td className={`${densityConfig.cellPaddingClass} text-slate-600 dark:text-slate-300 whitespace-nowrap`}>
                      {formatDateVN(lot.purchaseDate)}
                    </td>
                    <td className={`${densityConfig.cellPaddingClass} text-right font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap`}>
                      {formatChiWeight(lot.remainingChi, isPrivacyMode)} / {formatChiWeight(lot.quantityChi, isPrivacyMode)}
                    </td>
                    <td className={`${densityConfig.cellPaddingClass} text-right text-slate-700 dark:text-slate-200 whitespace-nowrap`}>
                      {formatVNDMasked(lot.unitBuyPricePerChi, isPrivacyMode)}
                    </td>
                    <td className={`${densityConfig.cellPaddingClass} whitespace-nowrap`}>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          lot.status === "HOLDING"
                            ? "bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300"
                            : "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400"
                        }`}
                      >
                        {lot.status === "HOLDING" ? "Đang nắm giữ" : "Đã tất toán"}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            {filteredGoldLots.length > 0 && (
              <TableStickyFooter>
                <tr>
                  <td colSpan={2} className="py-2.5 px-4 text-left text-slate-600 dark:text-slate-300">
                    Tổng ({filteredGoldLots.length} lô vàng)
                  </td>
                  <td className="py-2.5 px-4 text-right font-black text-slate-900 dark:text-white whitespace-nowrap">
                    {formatChiWeight(totalRemainingChi, isPrivacyMode)} / {formatChiWeight(totalOrigChi, isPrivacyMode)}
                  </td>
                  <td colSpan={2} className="py-2.5 px-4" />
                </tr>
              </TableStickyFooter>
            )}
          </table>
        </div>
      </div>
    );
  }

  if (activeCollection === "interior") {
    return (
      <div className="p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h4 className="text-sm font-extrabold text-slate-900 dark:text-slate-100">
              Kiểm toán Dự toán Nội thất 3D &amp; Snag List{" "}
              {interiorStudio.apartmentCode ? `(${interiorStudio.apartmentCode})` : ""}
            </h4>
            <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {interiorStudio.scenarios.length} phương án thiết kế ·{" "}
              {
                interiorStudio.handoverChecklist.filter(
                  (i) => i.status === "DEFECT_CRITICAL" || i.status === "DEFECT_MINOR"
                ).length
              }{" "}
              lỗi Snag List đang chờ CĐT khắc phục
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              closeSystemHub();
              switchSubApp("INTERIOR", { interiorTab: "BOQ" });
            }}
            className="px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold cursor-pointer"
          >
            Mở Sub-App INTERIOR
          </button>
        </div>
        <div className="overflow-x-auto max-h-[420px] overflow-y-auto rounded-lg border border-slate-100 dark:border-slate-800">
          <table className={`w-full text-left border-collapse ${densityConfig.textSizeClass}`}>
            <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-slate-800 text-slate-500 dark:text-slate-400 font-bold uppercase border-b border-slate-200 dark:border-slate-700">
              <tr>
                <th className={`${densityConfig.headerPaddingClass} text-left`}>Phương án</th>
                <th className={`${densityConfig.headerPaddingClass} text-right whitespace-nowrap`}>Hạng mục (3D + BOQ)</th>
                <th className={`${densityConfig.headerPaddingClass} text-right whitespace-nowrap`}>Tổng dự toán (VNĐ)</th>
                <th className={`${densityConfig.headerPaddingClass} text-right whitespace-nowrap`}>Đã chi</th>
                <th className={`${densityConfig.headerPaddingClass} text-right whitespace-nowrap`}>Còn phải chi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 tabular-nums">
              {interiorStudio.scenarios.map((sc) => {
                const boq = calculateScenarioBoq(sc);
                return (
                  <tr key={sc.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/60">
                    <td className={`${densityConfig.cellPaddingClass} font-bold text-slate-800 dark:text-slate-100`}>
                      <HighlightText text={sc.name} query={search} />
                      {sc.id === interiorStudio.activeScenarioId && (
                        <span className="ml-2 px-1.5 py-0.5 rounded bg-teal-100 dark:bg-teal-900/50 text-teal-800 dark:text-teal-300 text-[10px]">
                          Đang chọn
                        </span>
                      )}
                    </td>
                    <td className={`${densityConfig.cellPaddingClass} text-right text-slate-600 dark:text-slate-300 whitespace-nowrap`}>
                      {sc.items.length} + {sc.extraBoqItems.length}
                    </td>
                    <td className={`${densityConfig.cellPaddingClass} text-right font-bold text-slate-900 dark:text-slate-100 whitespace-nowrap`}>
                      {formatVNDMasked(boq.grandTotalWithContingency, isPrivacyMode)}
                    </td>
                    <td className={`${densityConfig.cellPaddingClass} text-right font-semibold text-emerald-700 dark:text-emerald-400 whitespace-nowrap`}>
                      {formatVNDMasked(boq.paidOrDepositedVnd, isPrivacyMode)}
                    </td>
                    <td className={`${densityConfig.cellPaddingClass} text-right font-semibold text-amber-700 dark:text-amber-300 whitespace-nowrap`}>
                      {formatVNDMasked(boq.remainingToPayVnd, isPrivacyMode)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-5">
      <SyncOutboxInspector />
    </div>
  );
}

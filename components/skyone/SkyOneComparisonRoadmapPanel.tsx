"use client";

import React from "react";
import { ArrowRight, Building2, Calendar, TrendingDown } from "lucide-react";
import { formatShortVNDMasked, formatVNDMasked } from "@/lib/formatters";
import { SkyOneStrategyAnalysis } from "@/lib/mortgageEngine";
import { SkyOneSubTab } from "@/types/finance";

interface SkyOneComparisonRoadmapPanelProps {
  strategy: SkyOneStrategyAnalysis;
  fixedInterestRate: number;
  safeYieldRate: number;
  expectedMonthlyRent: number;
  monthlyBufferContribution: number;
  projectedFloatingRate: number;
  isPrivacyMode: boolean;
  onNavigateTab: (tab: SkyOneSubTab) => void;
}

export function SkyOneComparisonRoadmapPanel({
  strategy,
  fixedInterestRate,
  safeYieldRate,
  expectedMonthlyRent,
  monthlyBufferContribution,
  projectedFloatingRate,
  isPrivacyMode,
  onNavigateTab,
}: SkyOneComparisonRoadmapPanelProps) {
  return (
    <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Strategy Matrix Comparison */}
      <div className="lg:col-span-7 bg-white dark:bg-slate-900 rounded-xl border border-[#DCE4EE] dark:border-slate-800 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-extrabold text-[#0F172A] dark:text-slate-100">
              03. So sánh Định lượng: Trả sớm ngay vs Giữ 5,5% &amp; Đánh chặn 08/2028
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Chênh lệch lãi suất ròng (Arbitrage):{" "}
              <strong
                className={
                  strategy.positiveCarrySpreadPct >= 0
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-amber-600 dark:text-amber-400"
                }
              >
                {strategy.positiveCarrySpreadPct >= 0 ? "+" : ""}
                {strategy.positiveCarrySpreadPct.toFixed(2)}%/năm
              </strong>{" "}
              ({safeYieldRate.toFixed(1)}% gửi tích lũy so với {fixedInterestRate}% lãi vay)
            </p>
          </div>
        </div>

        <div className="overflow-x-auto rounded-lg border border-slate-200/70 dark:border-slate-800">
          <table className="w-full text-xs text-left border-collapse">
            <thead className="sticky top-0 z-10 bg-slate-50/95 dark:bg-slate-800/95 backdrop-blur-xs border-b border-slate-200 dark:border-slate-800">
              <tr className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-2.5 px-3 text-left">Chỉ tiêu tài chính</th>
                <th className="py-2.5 px-3 font-semibold text-right">Trả sớm từng tháng ngay</th>
                <th className="py-2.5 px-3 font-bold text-right text-emerald-700 dark:text-emerald-400">
                  Quỹ Đệm → Đánh chặn 08/2028
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 tabular-nums">
              <tr className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors">
                <td className="py-3 px-3 align-top font-medium text-slate-700 dark:text-slate-300">
                  Tổng vốn tích lũy góp vào ({strategy.monthsRemainingFixed} tháng)
                </td>
                <td className="py-3 px-3 align-top text-right text-slate-700 dark:text-slate-300 whitespace-nowrap">
                  {formatVNDMasked(strategy.bufferPrincipalSaved, isPrivacyMode)}
                </td>
                <td className="py-3 px-3 align-top text-right font-bold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                  {formatVNDMasked(strategy.bufferPrincipalSaved, isPrivacyMode)}
                </td>
              </tr>
              <tr className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors">
                <td className="py-3 px-3 align-top font-medium text-slate-700 dark:text-slate-300">
                  Lãi kép sinh ra trên Quỹ Đệm ({safeYieldRate.toFixed(1)}%/năm)
                </td>
                <td className="py-3 px-3 align-top text-right text-slate-500 dark:text-slate-400">
                  0 đ (tiền mất thanh khoản ngay)
                </td>
                <td className="py-3 px-3 align-top text-right font-bold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                  +{formatVNDMasked(strategy.bufferInterestEarned, isPrivacyMode)}
                </td>
              </tr>
              <tr className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors">
                <td className="py-3 px-3 align-top font-medium text-slate-700 dark:text-slate-300">
                  Phí phạt trả trước hạn tránh được (năm 2–3 phạt 1,5% → 1,0%)
                </td>
                <td className="py-3 px-3 align-top text-right text-rose-600 dark:text-rose-400">
                  Chịu phạt 1,0% – 1,5%
                </td>
                <td className="py-3 px-3 align-top text-right font-bold text-emerald-600 dark:text-emerald-400">
                  +{formatVNDMasked(strategy.earlyPenaltyAvoidedAmount, isPrivacyMode)} (năm 4 phí{" "}
                  {strategy.penaltyAtResetPct}%)
                </td>
              </tr>
              <tr className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors">
                <td className="py-3 px-3 align-top font-medium text-slate-700 dark:text-slate-300">
                  Lãi vay toàn kỳ tiết kiệm được nhờ giảm dư nợ trước thả nổi
                </td>
                <td className="py-3 px-3 align-top text-right text-slate-600 dark:text-slate-300">
                  Thấp hơn (bị mòn bởi phí phạt)
                </td>
                <td className="py-3 px-3 align-top text-right font-bold text-indigo-700 dark:text-indigo-300 whitespace-nowrap">
                  {formatShortVNDMasked(strategy.lifetimeInterestSavedByStrike, isPrivacyMode)}
                </td>
              </tr>
              <tr className="bg-emerald-50/40 dark:bg-emerald-950/20 hover:bg-emerald-50/70 dark:hover:bg-emerald-950/35 transition-colors">
                <td className="py-3 px-3 align-top font-bold text-slate-900 dark:text-slate-100">
                  Chênh lệch lợi thế tiền mặt ròng trước kỳ thả nổi
                </td>
                <td className="py-3 px-3 align-top text-right text-slate-500 dark:text-slate-400">
                  Mốc đối chiếu
                </td>
                <td className="py-3 px-3 align-top text-right text-sm font-black text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                  {strategy.netStrategyAdvantage >= 0 ? "+" : ""}
                  {formatVNDMasked(strategy.netStrategyAdvantage, isPrivacyMode)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Real Estate Yield & 3-Phase Roadmap */}
      <div className="lg:col-span-5 bg-white dark:bg-slate-900 rounded-xl border border-[#DCE4EE] dark:border-slate-800 p-5 space-y-5 flex flex-col justify-between">
        <div className="space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-base font-extrabold text-[#0F172A] dark:text-slate-100">
                04. La bàn BĐS &amp; Lộ trình Hành động
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Phú Đông SKYONE · Mặt tiền ĐT 743C, Dĩ An · Bàn giao dự kiến 2026–2027
              </p>
            </div>
            <Building2 className="w-5 h-5 text-indigo-600 dark:text-indigo-400 shrink-0" />
          </div>

          {expectedMonthlyRent > 0 ? (
            <div className="grid grid-cols-3 gap-2.5 text-xs tabular-nums">
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/70">
                <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                  Tự nuôi hiện tại
                </span>
                <span className="text-base font-black text-emerald-600 dark:text-emerald-400 mt-0.5 block">
                  {strategy.rentCoverageCurrentPct}%
                </span>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/70">
                <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                  Sau giải ngân thêm
                </span>
                <span className="text-base font-black text-blue-700 dark:text-blue-400 mt-0.5 block">
                  {strategy.rentCoveragePostDisbursementPct}%
                </span>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/70">
                <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                  Sau đánh chặn 08/28
                </span>
                <span className="text-base font-black text-indigo-700 dark:text-indigo-300 mt-0.5 block">
                  {strategy.rentCoveragePostResetPct}%
                </span>
              </div>
            </div>
          ) : (
            <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/70 text-xs text-slate-600 dark:text-slate-300">
              Đang ở chế độ <strong>Ở thực</strong> (kéo thanh Giá thuê dự kiến lên 6,5–9 triệu để mô phỏng phương án cho thuê bù lãi trong 2 năm đầu).
            </div>
          )}

          <ol className="space-y-3 text-xs divide-y divide-slate-100 dark:divide-slate-800">
            <li className="pt-1 space-y-1">
              <p className="font-extrabold text-[#0F172A] dark:text-slate-100">
                Giai đoạn 1 (Nay – Bàn giao 2027): Giữ thanh khoản tối đa
              </p>
              <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                Không trả gốc sớm khi lãi chỉ {fixedInterestRate}% và vẫn còn đợt giải ngân tiếp theo. Trích đều{" "}
                <strong className="text-slate-800 dark:text-slate-200 tabular-nums">
                  {formatShortVNDMasked(monthlyBufferContribution, isPrivacyMode)}/tháng
                </strong>{" "}
                vào sổ tích lũy thanh khoản cao để dự phòng vốn nhận nhà &amp; nội thất.
              </p>
            </li>
            <li className="pt-3 space-y-1">
              <p className="font-extrabold text-[#0F172A] dark:text-slate-100">
                Giai đoạn 2 (Đúng mốc 08/2028 · Kỳ #36): Cú đánh chặn 1 cục
              </p>
              <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                Tất toán toàn bộ{" "}
                <strong className="text-emerald-700 dark:text-emerald-400 tabular-nums">
                  {formatShortVNDMasked(strategy.totalBufferAtReset, isPrivacyMode)}
                </strong>{" "}
                vào gốc đúng thời điểm sang năm vay thứ 4 (phí phạt {strategy.penaltyAtResetPct}%) ngay trước khi lãi suất thả nổi{" "}
                {projectedFloatingRate.toFixed(1)}% kích hoạt.
              </p>
            </li>
            <li className="pt-3 space-y-1">
              <p className="font-extrabold text-[#0F172A] dark:text-slate-100">
                Giai đoạn 3 (Từ 09/2028 trở đi): Đàm phán lại hoặc Chuyển nợ (Refinance)
              </p>
              <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                Khi nhận sổ hồng và lãi thả nổi vượt 9,5%, có quyền yêu cầu BIDV PGD Nguyễn Đình Chiểu giữ biên độ ưu đãi hoặc so sánh chuyển ngân hàng khi phí phạt trả trước hạn đã về 0%.
              </p>
            </li>
          </ol>
        </div>

        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onNavigateTab("PREPAYMENT")}
            className="flex-1 min-h-[40px] px-3 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
          >
            <TrendingDown className="w-4 h-4" />
            <span>Thử trả gốc trước hạn</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab("SCHEDULE")}
            className="min-h-[40px] px-3 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Calendar className="w-4 h-4" />
            <span>Xem lịch trả nợ</span>
          </button>
        </div>
      </div>
    </section>
  );
}

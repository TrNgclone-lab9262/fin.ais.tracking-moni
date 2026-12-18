"use client";

import React, { useMemo, useState } from "react";
import { AlertTriangle, ArrowLeftRight, Bell, Plus, RefreshCw, Trash2 } from "lucide-react";
import {
  GoldAlertCondition,
  GoldCategory,
  GoldPortfolioState,
} from "@/types/finance";
import {
  EvaluatedGoldAlert,
  GOLD_ALERT_CONDITION_META,
  GOLD_CATEGORY_META,
  GoldWeightUnit,
  computeDomesticPremium,
  computeWorldGoldPricePerChiVnd,
  convertGoldUnit,
  decomposeChiToVietnameseUnits,
} from "@/lib/goldEngine";
import { formatVNDMasked } from "@/lib/formatters";
import { useFinance } from "@/context/FinanceContext";
import { MobileBottomPicker } from "@/components/common/MobileBottomPicker";
import { GOLD_CATEGORIES } from "./goldConstants";

function formatThousandDots(value: number | string): string {
  const digits = String(value).replace(/[^\d]/g, "");
  if (!digits) return "";
  return Number(digits).toLocaleString("vi-VN");
}

function parseThousandDigits(raw: string): number {
  const digits = raw.replace(/[^\d]/g, "");
  return digits ? Number(digits) : 0;
}

const WEIGHT_UNIT_OPTIONS: { value: GoldWeightUnit; label: string }[] = [
  { value: "CHI", label: "Chỉ" },
  { value: "LUONG", label: "Lượng (Cây)" },
  { value: "PHAN", label: "Phân" },
  { value: "LY", label: "Ly" },
  { value: "GRAM", label: "Gram (g)" },
  { value: "TROY_OZ", label: "Troy Oz" },
];

interface GoldPricesTabProps {
  goldPortfolio: GoldPortfolioState;
  evaluatedAlerts: EvaluatedGoldAlert[];
  isPrivacyMode: boolean;
  isFetchingRef: boolean;
  refStatusMsg: string | null;
  onFetchReferencePrices: () => void;
  onUpdateQuote: (
    category: GoldCategory,
    patch: { buyPricePerChi?: number; sellPricePerChi?: number; source?: "MANUAL" | "SERVER_REFERENCE" }
  ) => void;
  onUpdateMacro: (patch: { worldXauUsdPerOz?: number; usdVndRate?: number }) => void;
  onAddAlertRule: (rule: {
    label: string;
    category: GoldCategory;
    condition: GoldAlertCondition;
    threshold: number;
    enabled: boolean;
  }) => void;
  onToggleAlertRule: (id: string) => void;
  onDeleteAlertRule: (id: string) => void;
}

export function GoldPricesTab({
  goldPortfolio,
  evaluatedAlerts,
  isPrivacyMode,
  isFetchingRef,
  refStatusMsg,
  onFetchReferencePrices,
  onUpdateQuote,
  onUpdateMacro,
  onAddAlertRule,
  onToggleAlertRule,
  onDeleteAlertRule,
}: GoldPricesTabProps) {
  const [newAlertLabel, setNewAlertLabel] = useState("");
  const [newAlertCat, setNewAlertCat] = useState<GoldCategory>("NHAN_9999");
  const [newAlertCond, setNewAlertCond] = useState<GoldAlertCondition>("TARGET_BID_ABOVE");
  const [newAlertThreshold, setNewAlertThreshold] = useState("9800000");

  const { fetchReferenceGoldPrices } = useFinance();
  const [convAmount, setConvAmount] = useState("1");
  const [convUnit, setConvUnit] = useState<GoldWeightUnit>("LUONG");
  const [convCategory, setConvCategory] = useState<GoldCategory>("NHAN_9999");
  const [quoteGuardWarning, setQuoteGuardWarning] = useState<string | null>(null);
  const [nhanPremiumPct, setNhanPremiumPct] = useState<string>("5.5");
  const [sjcPremiumPct, setSjcPremiumPct] = useState<string>("8.5");
  const [isCalibratingRef, setIsCalibratingRef] = useState<boolean>(false);
  const [calibrationNote, setCalibrationNote] = useState<string | null>(null);
  const [alertRuleError, setAlertRuleError] = useState<string | null>(null);
  const [editingCell, setEditingCell] = useState<{ key: string; value: string } | null>(null);

  const handleCalibratedFetch = async () => {
    setIsCalibratingRef(true);
    setCalibrationNote(null);
    try {
      const nhan = Number(nhanPremiumPct);
      const sjc = Number(sjcPremiumPct);
      const res = await fetchReferenceGoldPrices(true, {
        nhanPremiumPct: Number.isFinite(nhan) ? nhan : undefined,
        sjcPremiumPct: Number.isFinite(sjc) ? sjc : undefined,
      });
      setCalibrationNote(
        res.ok
          ? res.note || "Đã đồng bộ giá tham khảo theo biên độ nội địa tùy chỉnh."
          : res.error || "Chưa thể cập nhật giá tham khảo."
      );
    } finally {
      setIsCalibratingRef(false);
    }
  };

  const worldPerChi = useMemo(
    () => computeWorldGoldPricePerChiVnd(goldPortfolio.macro),
    [goldPortfolio.macro]
  );

  const unitConversion = useMemo(() => {
    const val = Math.max(0, Number(convAmount) || 0);
    const chi = convertGoldUnit(val, convUnit, "CHI");
    const quote = goldPortfolio.quotes[convCategory];
    return {
      chi,
      luong: convertGoldUnit(val, convUnit, "LUONG"),
      phan: convertGoldUnit(val, convUnit, "PHAN"),
      ly: convertGoldUnit(val, convUnit, "LY"),
      gram: convertGoldUnit(val, convUnit, "GRAM"),
      troyOz: convertGoldUnit(val, convUnit, "TROY_OZ"),
      vietnameseBreakdown: decomposeChiToVietnameseUnits(chi),
      bidValueVnd: Math.round(chi * (quote?.buyPricePerChi || 0)),
      askValueVnd: Math.round(chi * (quote?.sellPricePerChi || 0)),
    };
  }, [convAmount, convUnit, convCategory, goldPortfolio.quotes]);

  const handleQuotePriceChange = (
    cat: GoldCategory,
    field: "buyPricePerChi" | "sellPricePerChi",
    rawValue: string
  ) => {
    const numeric = parseThousandDigits(rawValue);
    if (!Number.isFinite(numeric) || numeric <= 0) return;

    const current = goldPortfolio.quotes[cat];
    const catLabel = GOLD_CATEGORY_META[cat].shortLabel;

    if (field === "buyPricePerChi" && numeric > current.sellPricePerChi) {
      setQuoteGuardWarning(
        `Chặn ngược giá (${catLabel}): Giá tiệm mua vào (Bid) không được cao hơn giá bán ra (Ask ${current.sellPricePerChi.toLocaleString("vi-VN")} đ/chỉ). Vui lòng tăng giá Ask trước hoặc nhập Bid ≤ Ask.`
      );
      return;
    }

    if (field === "sellPricePerChi" && numeric < current.buyPricePerChi) {
      setQuoteGuardWarning(
        `Chặn ngược giá (${catLabel}): Giá tiệm bán ra (Ask) không được thấp hơn giá mua vào (Bid ${current.buyPricePerChi.toLocaleString("vi-VN")} đ/chỉ). Vui lòng giảm giá Bid trước hoặc nhập Ask ≥ Bid.`
      );
      return;
    }

    setQuoteGuardWarning(null);
    onUpdateQuote(cat, { [field]: numeric, source: "MANUAL" });
  };

  const handleAddRule = (e: React.FormEvent) => {
    e.preventDefault();
    const num =
      newAlertCond === "TARGET_BID_ABOVE"
        ? parseThousandDigits(newAlertThreshold)
        : Number(newAlertThreshold);
    if (!Number.isFinite(num) || num <= 0) {
      setAlertRuleError("Ngưỡng cảnh báo phải lớn hơn 0.");
      return;
    }
    setAlertRuleError(null);
    onAddAlertRule({
      label:
        newAlertLabel.trim() ||
        `${GOLD_CATEGORY_META[newAlertCat].shortLabel} · ${GOLD_ALERT_CONDITION_META[newAlertCond].shortLabel}`,
      category: newAlertCat,
      condition: newAlertCond,
      threshold: num,
      enabled: true,
    });
    setNewAlertLabel("");
  };

  const categoryPickerOptions = useMemo(
    () =>
      GOLD_CATEGORIES.map((c) => ({
        value: c,
        label: GOLD_CATEGORY_META[c].shortLabel,
        subtitle: GOLD_CATEGORY_META[c].label,
      })),
    []
  );

  const conditionPickerOptions = useMemo(
    () =>
      (Object.keys(GOLD_ALERT_CONDITION_META) as GoldAlertCondition[]).map((k) => ({
        value: k,
        label: GOLD_ALERT_CONDITION_META[k].shortLabel,
        subtitle: `Đơn vị: ${GOLD_ALERT_CONDITION_META[k].unit}`,
      })),
    []
  );

  return (
    <div className="space-y-4 md:space-y-5">
      {/* Live Market Quotes & Spread Table: flat on mobile to eliminate double-card margins */}
      <div className="bg-transparent border-0 p-0 md:bg-white md:dark:bg-slate-900 md:border md:border-slate-200 md:dark:border-slate-800 md:rounded-xl md:p-4 space-y-3.5 md:space-y-4">
        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-base font-black text-slate-900 dark:text-slate-100 leading-snug">
              Bảng Giá Vàng Bid / Ask, Chênh Lệch Spread &amp; Giá Thế Giới Quy Đổi
            </h2>
            <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span className="whitespace-nowrap">
                Thế giới quy đổi:{" "}
                <strong className="text-slate-700 dark:text-slate-200">
                  {formatVNDMasked(worldPerChi, isPrivacyMode)} / chỉ
                </strong>
              </span>
              <span className="whitespace-nowrap">
                · XAU/USD {goldPortfolio.macro.worldXauUsdPerOz.toLocaleString("en-US")} $/oz
              </span>
              <span className="whitespace-nowrap">
                · USD/VND {goldPortfolio.macro.usdVndRate.toLocaleString("vi-VN")}
              </span>
            </div>
          </div>

          <button
            type="button"
            disabled={isFetchingRef}
            onClick={onFetchReferencePrices}
            className="w-full sm:w-auto min-h-[44px] sm:min-h-[36px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl sm:rounded-lg text-xs font-extrabold bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white cursor-pointer shrink-0 transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isFetchingRef ? "animate-spin" : ""}`} />
            <span>{isFetchingRef ? "Đang đồng bộ..." : "Cập nhật giá tham khảo"}</span>
          </button>
        </div>

        {(calibrationNote || refStatusMsg) && (
          <p className="px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 md:bg-slate-50 md:dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200">
            {calibrationNote || refStatusMsg}
          </p>
        )}

        {/* Hiệu chỉnh Premium nội địa so với XAU/USD thế giới */}
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap sm:items-end gap-2.5 sm:gap-3 rounded-2xl sm:rounded-lg bg-amber-50/80 dark:bg-amber-950/25 border border-amber-200/80 dark:border-amber-900/50 p-3 text-xs">
          <div className="min-w-0">
            <label className="block text-[11px] font-semibold text-amber-900 dark:text-amber-300 mb-1 leading-snug">
              Biên độ Nhẫn 9999 (%)
            </label>
            <input
              type="number"
              inputMode="decimal"
              step="0.5"
              min="-10"
              max="35"
              value={nhanPremiumPct}
              onChange={(e) => setNhanPremiumPct(e.target.value)}
              className="w-full sm:w-28 min-h-[44px] sm:min-h-[34px] rounded-xl sm:rounded-md border border-amber-300 dark:border-amber-800 bg-white dark:bg-slate-900 px-3 sm:px-2 py-1.5 sm:py-1 text-base sm:text-xs font-bold tabular-nums text-slate-900 dark:text-slate-100"
            />
          </div>
          <div className="min-w-0">
            <label className="block text-[11px] font-semibold text-amber-900 dark:text-amber-300 mb-1 leading-snug">
              Biên độ SJC (%)
            </label>
            <input
              type="number"
              inputMode="decimal"
              step="0.5"
              min="-10"
              max="45"
              value={sjcPremiumPct}
              onChange={(e) => setSjcPremiumPct(e.target.value)}
              className="w-full sm:w-28 min-h-[44px] sm:min-h-[34px] rounded-xl sm:rounded-md border border-amber-300 dark:border-amber-800 bg-white dark:bg-slate-900 px-3 sm:px-2 py-1.5 sm:py-1 text-base sm:text-xs font-bold tabular-nums text-slate-900 dark:text-slate-100"
            />
          </div>
          <button
            type="button"
            disabled={isCalibratingRef || isFetchingRef}
            onClick={() => void handleCalibratedFetch()}
            className="col-span-2 sm:col-span-1 w-full sm:w-auto min-h-[44px] sm:min-h-[34px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 sm:py-1.5 rounded-xl sm:rounded-md text-xs font-bold bg-amber-700 hover:bg-amber-800 disabled:opacity-60 text-white cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isCalibratingRef ? "animate-spin" : ""}`} />
            <span>Áp dụng biên độ &amp; Kéo giá</span>
          </button>
        </div>

        {quoteGuardWarning && (
          <div className="px-3.5 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-300 dark:border-rose-800 flex items-center justify-between gap-2 text-xs font-semibold text-rose-800 dark:text-rose-200">
            <span className="inline-flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span>{quoteGuardWarning}</span>
            </span>
            <button
              type="button"
              onClick={() => setQuoteGuardWarning(null)}
              className="text-[11px] font-bold underline shrink-0 cursor-pointer min-h-[32px] px-1"
            >
              Đã hiểu
            </button>
          </div>
        )}

        {/* Macro XAU & USD/VND Inline Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 sm:p-3 rounded-2xl sm:rounded-lg bg-white dark:bg-slate-900 md:bg-slate-50 md:dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 text-xs">
          <label className="flex items-center justify-between gap-3">
            <span className="font-bold text-slate-700 dark:text-slate-200">
              Giá vàng thế giới XAU/USD ($/oz)
            </span>
            <input
              type="number"
              inputMode="decimal"
              step="5"
              min="1000"
              value={
                editingCell?.key === "macro_xau"
                  ? editingCell.value
                  : String(goldPortfolio.macro.worldXauUsdPerOz)
              }
              onFocus={() =>
                setEditingCell({
                  key: "macro_xau",
                  value: String(goldPortfolio.macro.worldXauUsdPerOz),
                })
              }
              onChange={(e) => {
                const raw = e.target.value;
                setEditingCell({ key: "macro_xau", value: raw });
                const parsed = Number(raw);
                if (raw.trim() !== "" && Number.isFinite(parsed) && parsed >= 1000) {
                  onUpdateMacro({ worldXauUsdPerOz: parsed });
                }
              }}
              onBlur={() => {
                if (editingCell?.key === "macro_xau") {
                  const parsed = Number(editingCell.value);
                  if (editingCell.value.trim() !== "" && Number.isFinite(parsed)) {
                    onUpdateMacro({ worldXauUsdPerOz: Math.max(1000, parsed) });
                  }
                  setEditingCell(null);
                }
              }}
              className="w-32 min-h-[44px] sm:min-h-[36px] px-3 py-1.5 rounded-xl sm:rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 md:bg-white md:dark:bg-slate-900 text-right text-base sm:text-xs font-bold tabular-nums shrink-0"
            />
          </label>
          <label className="flex items-center justify-between gap-3">
            <span className="font-bold text-slate-700 dark:text-slate-200">
              Tỷ giá USD/VND (Ngân hàng)
            </span>
            <input
              type="text"
              inputMode="numeric"
              value={
                editingCell?.key === "macro_usd"
                  ? editingCell.value
                  : formatThousandDots(goldPortfolio.macro.usdVndRate)
              }
              onFocus={() =>
                setEditingCell({
                  key: "macro_usd",
                  value: formatThousandDots(goldPortfolio.macro.usdVndRate),
                })
              }
              onChange={(e) => {
                const formatted = formatThousandDots(e.target.value);
                setEditingCell({ key: "macro_usd", value: formatted });
                const parsed = parseThousandDigits(formatted);
                if (formatted !== "" && parsed >= 20000) {
                  onUpdateMacro({ usdVndRate: parsed });
                }
              }}
              onBlur={() => {
                if (editingCell?.key === "macro_usd") {
                  const parsed = parseThousandDigits(editingCell.value);
                  if (editingCell.value.trim() !== "" && parsed > 0) {
                    onUpdateMacro({ usdVndRate: Math.max(20000, parsed) });
                  }
                  setEditingCell(null);
                }
              }}
              className="w-32 min-h-[44px] sm:min-h-[36px] px-3 py-1.5 rounded-xl sm:rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 md:bg-white md:dark:bg-slate-900 text-right text-base sm:text-xs font-bold tabular-nums shrink-0"
            />
          </label>
        </div>

        {/* Quotes Editable Mobile Cards (< md) */}
        <div className="md:hidden space-y-2.5">
          {GOLD_CATEGORIES.map((cat) => {
            const q = goldPortfolio.quotes[cat];
            const prem = computeDomesticPremium(q, goldPortfolio.macro);
            return (
              <article
                key={`mobile-quote-${cat}`}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 shadow-xs space-y-3 text-xs tabular-nums"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h4 className="font-extrabold text-sm text-slate-900 dark:text-white">
                      {GOLD_CATEGORY_META[cat].label}
                    </h4>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {q.brandLabel}
                    </p>
                  </div>
                  <div className="text-right shrink-0 space-y-0.5">
                    <p
                      className={`text-[11px] font-bold ${
                        prem.spreadPct >= 3
                          ? "text-rose-600 dark:text-rose-400"
                          : "text-slate-600 dark:text-slate-300"
                      }`}
                    >
                      Spread {prem.spreadPct}%
                    </p>
                    <p
                      className={`text-[11px] font-bold ${
                        prem.premiumOverWorldPct <= 6
                          ? "text-emerald-700 dark:text-emerald-400"
                          : prem.premiumOverWorldPct >= 14
                          ? "text-amber-700 dark:text-amber-300"
                          : "text-slate-600 dark:text-slate-300"
                      }`}
                    >
                      Chênh TG {prem.premiumOverWorldPct > 0 ? "+" : ""}
                      {prem.premiumOverWorldPct}%
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <label className="space-y-1 min-w-0">
                    <span className="block text-[11px] font-bold text-slate-500 dark:text-slate-400">
                      Mua vào · Bid (đ/chỉ)
                    </span>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={
                        editingCell?.key === `${cat}_buy`
                          ? editingCell.value
                          : formatThousandDots(q.buyPricePerChi)
                      }
                      onFocus={() =>
                        setEditingCell({
                          key: `${cat}_buy`,
                          value: formatThousandDots(q.buyPricePerChi),
                        })
                      }
                      onChange={(e) => {
                        const formatted = formatThousandDots(e.target.value);
                        setEditingCell({ key: `${cat}_buy`, value: formatted });
                        if (parseThousandDigits(formatted) >= 100000) {
                          handleQuotePriceChange(cat, "buyPricePerChi", formatted);
                        }
                      }}
                      onBlur={() => {
                        if (editingCell?.key === `${cat}_buy`) {
                          if (parseThousandDigits(editingCell.value) > 0) {
                            handleQuotePriceChange(cat, "buyPricePerChi", editingCell.value);
                          }
                          setEditingCell(null);
                        }
                      }}
                      aria-label={`Giá mua vào ${GOLD_CATEGORY_META[cat].shortLabel}`}
                      className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-right text-base font-extrabold text-slate-900 dark:text-slate-100 tabular-nums"
                    />
                  </label>

                  <label className="space-y-1 min-w-0">
                    <span className="block text-[11px] font-bold text-slate-500 dark:text-slate-400">
                      Bán ra · Ask (đ/chỉ)
                    </span>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={
                        editingCell?.key === `${cat}_sell`
                          ? editingCell.value
                          : formatThousandDots(q.sellPricePerChi)
                      }
                      onFocus={() =>
                        setEditingCell({
                          key: `${cat}_sell`,
                          value: formatThousandDots(q.sellPricePerChi),
                        })
                      }
                      onChange={(e) => {
                        const formatted = formatThousandDots(e.target.value);
                        setEditingCell({ key: `${cat}_sell`, value: formatted });
                        if (parseThousandDigits(formatted) >= 100000) {
                          handleQuotePriceChange(cat, "sellPricePerChi", formatted);
                        }
                      }}
                      onBlur={() => {
                        if (editingCell?.key === `${cat}_sell`) {
                          if (parseThousandDigits(editingCell.value) > 0) {
                            handleQuotePriceChange(cat, "sellPricePerChi", editingCell.value);
                          }
                          setEditingCell(null);
                        }
                      }}
                      aria-label={`Giá bán ra ${GOLD_CATEGORY_META[cat].shortLabel}`}
                      className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-right text-base font-extrabold text-slate-900 dark:text-slate-100 tabular-nums"
                    />
                  </label>
                </div>
              </article>
            );
          })}
        </div>

        {/* Quotes Editable Table: Desktop (>= md) */}
        <div className="hidden md:block overflow-x-auto max-h-[460px] overflow-y-auto rounded-lg border border-slate-200/70 dark:border-slate-800">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="sticky top-0 z-10 bg-slate-50/95 dark:bg-slate-800/95 backdrop-blur-xs border-b border-slate-200 dark:border-slate-800">
              <tr className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-2.5 px-3 text-left">Loại vàng</th>
                <th className="py-2.5 px-3 text-right">Tiệm Mua vào · Bid (đ/chỉ)</th>
                <th className="py-2.5 px-3 text-right">Tiệm Bán ra · Ask (đ/chỉ)</th>
                <th className="py-2.5 px-3 text-right">Biên độ Spread</th>
                <th className="py-2.5 px-3 text-right">Chênh vs Thế giới</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 tabular-nums">
              {GOLD_CATEGORIES.map((cat) => {
                const q = goldPortfolio.quotes[cat];
                const prem = computeDomesticPremium(q, goldPortfolio.macro);
                return (
                  <tr
                    key={cat}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
                  >
                    <td className="py-2.5 px-3 align-middle">
                      <p className="font-bold text-slate-900 dark:text-white">
                        {GOLD_CATEGORY_META[cat].label}
                      </p>
                      <p className="text-[10.5px] text-slate-500 dark:text-slate-400">
                        {q.brandLabel}
                      </p>
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <input
                        type="text"
                        inputMode="numeric"
                        value={
                          editingCell?.key === `${cat}_buy`
                            ? editingCell.value
                            : formatThousandDots(q.buyPricePerChi)
                        }
                        onFocus={() =>
                          setEditingCell({
                            key: `${cat}_buy`,
                            value: formatThousandDots(q.buyPricePerChi),
                          })
                        }
                        onChange={(e) => {
                          const formatted = formatThousandDots(e.target.value);
                          setEditingCell({ key: `${cat}_buy`, value: formatted });
                          if (parseThousandDigits(formatted) >= 100000) {
                            handleQuotePriceChange(cat, "buyPricePerChi", formatted);
                          }
                        }}
                        onBlur={() => {
                          if (editingCell?.key === `${cat}_buy`) {
                            if (parseThousandDigits(editingCell.value) > 0) {
                              handleQuotePriceChange(cat, "buyPricePerChi", editingCell.value);
                            }
                            setEditingCell(null);
                          }
                        }}
                        aria-label={`Giá mua vào ${GOLD_CATEGORY_META[cat].shortLabel}`}
                        className="w-32 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-right font-bold"
                      />
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <input
                        type="text"
                        inputMode="numeric"
                        value={
                          editingCell?.key === `${cat}_sell`
                            ? editingCell.value
                            : formatThousandDots(q.sellPricePerChi)
                        }
                        onFocus={() =>
                          setEditingCell({
                            key: `${cat}_sell`,
                            value: formatThousandDots(q.sellPricePerChi),
                          })
                        }
                        onChange={(e) => {
                          const formatted = formatThousandDots(e.target.value);
                          setEditingCell({ key: `${cat}_sell`, value: formatted });
                          if (parseThousandDigits(formatted) >= 100000) {
                            handleQuotePriceChange(cat, "sellPricePerChi", formatted);
                          }
                        }}
                        onBlur={() => {
                          if (editingCell?.key === `${cat}_sell`) {
                            if (parseThousandDigits(editingCell.value) > 0) {
                              handleQuotePriceChange(cat, "sellPricePerChi", editingCell.value);
                            }
                            setEditingCell(null);
                          }
                        }}
                        aria-label={`Giá bán ra ${GOLD_CATEGORY_META[cat].shortLabel}`}
                        className="w-32 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-right font-bold"
                      />
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      <span
                        className={`font-bold ${
                          prem.spreadPct >= 3
                            ? "text-rose-600 dark:text-rose-400"
                            : "text-slate-700 dark:text-slate-200"
                        }`}
                      >
                        {formatVNDMasked(prem.spreadPerChiVnd, isPrivacyMode)} ({prem.spreadPct}%)
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      <span
                        className={`font-bold ${
                          prem.premiumOverWorldPct <= 6
                            ? "text-emerald-700 dark:text-emerald-400"
                            : prem.premiumOverWorldPct >= 14
                              ? "text-amber-700 dark:text-amber-300"
                              : "text-slate-700 dark:text-slate-200"
                        }`}
                      >
                        {prem.premiumOverWorldPct > 0 ? "+" : ""}
                        {prem.premiumOverWorldPct}%
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Bidirectional Gold Unit Converter (Chỉ ↔ Lượng ↔ Phân ↔ Ly ↔ Gram ↔ Troy Oz) */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl md:rounded-xl p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-2.5">
          <div className="flex items-start gap-2 min-w-0">
            <ArrowLeftRight className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div className="min-w-0">
              <h3 className="text-sm font-black text-slate-900 dark:text-slate-100">
                Quy Đổi Đơn Vị Vàng 2 Chiều (6 Đơn Vị) &amp; Đối Chiếu Hóa Đơn Vật Lý
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Chuẩn đo lường Việt Nam &amp; Quốc tế: 1 Lượng = 10 Chỉ = 100 Phân = 1.000 Ly = 37,5 Gram ≈ 1,2057 Troy Oz
              </p>
            </div>
          </div>

          <div className="sm:hidden">
            <MobileBottomPicker
              title="Định giá theo loại vàng"
              value={convCategory}
              options={categoryPickerOptions}
              onChange={(val) => setConvCategory(val as GoldCategory)}
              ariaLabel="Loại vàng quy đổi giá"
            />
          </div>
          <select
            value={convCategory}
            onChange={(e) => setConvCategory(e.target.value as GoldCategory)}
            aria-label="Loại vàng quy đổi giá"
            className="hidden sm:block px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold shrink-0"
          >
            {GOLD_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                Định giá theo: {GOLD_CATEGORY_META[c].shortLabel}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center text-xs">
          <div className="lg:col-span-4 flex items-stretch gap-2 min-w-0">
            <input
              type="number"
              inputMode="decimal"
              min="0"
              step="0.1"
              value={convAmount}
              onChange={(e) => setConvAmount(e.target.value)}
              aria-label="Số lượng vàng cần quy đổi"
              className="flex-1 min-w-0 min-h-[44px] sm:min-h-[38px] px-3 py-2 rounded-xl sm:rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-base sm:text-xs font-black tabular-nums"
            />
            <div className="sm:hidden w-36 shrink-0">
              <MobileBottomPicker
                title="Đơn vị vàng"
                value={convUnit}
                options={WEIGHT_UNIT_OPTIONS}
                onChange={(val) => setConvUnit(val as GoldWeightUnit)}
                ariaLabel="Đơn vị nhập vào"
                triggerClassName="border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40"
              />
            </div>
            <select
              value={convUnit}
              onChange={(e) => setConvUnit(e.target.value as GoldWeightUnit)}
              aria-label="Đơn vị nhập vào"
              className="hidden sm:block px-2.5 py-2 rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 font-bold shrink-0"
            >
              {WEIGHT_UNIT_OPTIONS.map((u) => (
                <option key={u.value} value={u.value}>
                  {u.label}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-8 grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-2 tabular-nums">
            {[
              { key: "CHI", label: "Chỉ", val: unitConversion.chi },
              { key: "LUONG", label: "Lượng", val: unitConversion.luong },
              { key: "PHAN", label: "Phân", val: unitConversion.phan },
              { key: "LY", label: "Ly", val: unitConversion.ly },
              { key: "GRAM", label: "Gram", val: unitConversion.gram },
              { key: "TROY_OZ", label: "Troy Oz", val: unitConversion.troyOz },
            ].map((u) => (
              <div
                key={u.key}
                className={`px-2.5 py-2 rounded-xl sm:rounded-lg border ${
                  convUnit === u.key
                    ? "bg-amber-50/70 dark:bg-amber-950/30 border-amber-300 dark:border-amber-800"
                    : "bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-800"
                }`}
              >
                <span className="text-[10px] font-semibold text-slate-500 block">{u.label}</span>
                <strong className="text-xs font-black text-slate-900 dark:text-white">
                  {u.val.toLocaleString("vi-VN", { maximumFractionDigits: 4 })}
                </strong>
              </div>
            ))}
          </div>
        </div>

        {/* Vietnamese Physical Receipt Decomposition */}
        <div className="px-3 py-2.5 rounded-xl sm:rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
          <span className="text-slate-500 dark:text-slate-400 font-semibold">
            Đọc chuẩn hóa đơn vật lý Việt Nam:
          </span>
          <span className="font-black text-slate-900 dark:text-white">
            {unitConversion.vietnameseBreakdown.luong} Lượng ·{" "}
            {unitConversion.vietnameseBreakdown.chi} Chỉ ·{" "}
            {unitConversion.vietnameseBreakdown.phan} Phân ·{" "}
            {unitConversion.vietnameseBreakdown.ly} Ly
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs tabular-nums">
          <span className="text-slate-600 dark:text-slate-300">
            Bán ra tiệm thu mua (Bid):{" "}
            <strong className="text-emerald-700 dark:text-emerald-400">
              {formatVNDMasked(unitConversion.bidValueVnd, isPrivacyMode)}
            </strong>
          </span>
          <span className="text-slate-600 dark:text-slate-300">
            Mua mới từ tiệm (Ask):{" "}
            <strong className="text-slate-900 dark:text-white">
              {formatVNDMasked(unitConversion.askValueVnd, isPrivacyMode)}
            </strong>
          </span>
        </div>
      </div>

      {/* Price, Spread & Premium Alert Rules Manager */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl md:rounded-xl p-3.5 sm:p-4 space-y-4">
        <div className="flex items-start gap-2">
          <Bell className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <div>
            <h3 className="text-sm font-black text-slate-900 dark:text-slate-100">
              Quy Tắc Cảnh Báo Giá Chốt Lời, Chênh Lệch Thế Giới &amp; Spread
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Tự động kiểm tra trên bảng giá Bid/Ask hiện tại và báo nổi bật ngay tại Tổng quan
            </p>
          </div>
        </div>

        <div className="space-y-2">
          {evaluatedAlerts.map((ev) => (
            <div
              key={ev.rule.id}
              className={`p-3 rounded-xl sm:rounded-lg border flex flex-wrap items-center justify-between gap-3 text-xs ${
                ev.triggered
                  ? "bg-amber-50/70 dark:bg-amber-950/30 border-amber-300 dark:border-amber-800"
                  : "bg-slate-50/70 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800"
              }`}
            >
              <div className="space-y-0.5 min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-slate-900 dark:text-white">{ev.rule.label}</span>
                  <span className="text-[11px] font-bold tabular-nums text-slate-500 dark:text-slate-400">
                    {GOLD_CATEGORY_META[ev.rule.category].shortLabel} · Hiện tại {ev.currentValueLabel} · Ngưỡng {ev.thresholdLabel}
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-300">{ev.summary}</p>
              </div>

              <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto justify-end">
                <span
                  className={`text-[11px] font-black mr-auto sm:mr-0 ${
                    !ev.rule.enabled
                      ? "text-slate-400"
                      : ev.triggered
                        ? "text-amber-800 dark:text-amber-300"
                        : "text-emerald-700 dark:text-emerald-400"
                  }`}
                >
                  {!ev.rule.enabled ? "Đang tắt" : ev.triggered ? "Đang kích hoạt" : "Đang theo dõi"}
                </span>
                <button
                  type="button"
                  onClick={() => onToggleAlertRule(ev.rule.id)}
                  className="min-h-[40px] sm:min-h-[30px] px-3 sm:px-2.5 py-1 rounded-lg sm:rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs sm:text-[11px] font-bold cursor-pointer"
                >
                  {ev.rule.enabled ? "Tắt" : "Bật"}
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteAlertRule(ev.rule.id)}
                  aria-label="Xóa quy tắc cảnh báo"
                  title="Xóa quy tắc cảnh báo"
                  className="min-w-[40px] min-h-[40px] sm:min-w-[30px] sm:min-h-[30px] p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 flex items-center justify-center cursor-pointer"
                >
                  <Trash2 className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Inline Add Alert Rule Form */}
        <form
          onSubmit={handleAddRule}
          className="pt-3 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-12 gap-2.5 sm:gap-2 text-xs items-end"
        >
          <div className="sm:col-span-4 space-y-1 min-w-0">
            <label className="font-bold text-slate-600 dark:text-slate-300 block">
              Tên quy tắc cảnh báo
            </label>
            <input
              type="text"
              value={newAlertLabel}
              onChange={(e) => setNewAlertLabel(e.target.value)}
              placeholder="VD: Chốt 2 chỉ khi Nhẫn 9999 lên 9.8tr"
              className="w-full min-h-[44px] sm:min-h-[36px] px-3 sm:px-2.5 py-2 sm:py-1.5 rounded-xl sm:rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-base sm:text-xs"
            />
          </div>
          <div className="sm:col-span-2 space-y-1 min-w-0">
            <label className="font-bold text-slate-600 dark:text-slate-300 block">Loại vàng</label>
            <div className="sm:hidden">
              <MobileBottomPicker
                title="Chọn loại vàng cảnh báo"
                value={newAlertCat}
                options={categoryPickerOptions}
                onChange={(val) => setNewAlertCat(val as GoldCategory)}
              />
            </div>
            <select
              value={newAlertCat}
              onChange={(e) => setNewAlertCat(e.target.value as GoldCategory)}
              className="hidden sm:block w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-semibold"
            >
              {GOLD_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {GOLD_CATEGORY_META[c].shortLabel}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-3 space-y-1 min-w-0">
            <label className="font-bold text-slate-600 dark:text-slate-300 block">Điều kiện</label>
            <div className="sm:hidden">
              <MobileBottomPicker
                title="Chọn điều kiện cảnh báo"
                value={newAlertCond}
                options={conditionPickerOptions}
                onChange={(val) => {
                  const next = val as GoldAlertCondition;
                  setNewAlertCond(next);
                  setNewAlertThreshold(
                    next === "TARGET_BID_ABOVE"
                      ? "9800000"
                      : next === "WORLD_PREMIUM_BELOW_PCT"
                        ? "6"
                        : next === "SPREAD_ABOVE_PCT"
                          ? "3"
                          : "15"
                  );
                }}
              />
            </div>
            <select
              value={newAlertCond}
              onChange={(e) => {
                const next = e.target.value as GoldAlertCondition;
                setNewAlertCond(next);
                setNewAlertThreshold(
                  next === "TARGET_BID_ABOVE"
                    ? "9800000"
                    : next === "WORLD_PREMIUM_BELOW_PCT"
                      ? "6"
                      : next === "SPREAD_ABOVE_PCT"
                        ? "3"
                        : "15"
                );
              }}
              className="hidden sm:block w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-semibold"
            >
              {(Object.keys(GOLD_ALERT_CONDITION_META) as GoldAlertCondition[]).map((k) => (
                <option key={k} value={k}>
                  {GOLD_ALERT_CONDITION_META[k].shortLabel}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2 space-y-1 min-w-0">
            <label className="font-bold text-slate-600 dark:text-slate-300 block">
              Ngưỡng ({GOLD_ALERT_CONDITION_META[newAlertCond].unit})
            </label>
            {newAlertCond === "TARGET_BID_ABOVE" ? (
              <input
                type="text"
                inputMode="numeric"
                value={formatThousandDots(newAlertThreshold)}
                onChange={(e) => {
                  const digits = e.target.value.replace(/[^\d]/g, "");
                  setNewAlertThreshold(digits);
                }}
                className="w-full min-h-[44px] sm:min-h-[36px] px-3 sm:px-2.5 py-2 sm:py-1.5 rounded-xl sm:rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-base sm:text-xs font-bold tabular-nums"
              />
            ) : (
              <input
                type="number"
                inputMode="decimal"
                step="0.5"
                value={newAlertThreshold}
                onChange={(e) => setNewAlertThreshold(e.target.value)}
                className="w-full min-h-[44px] sm:min-h-[36px] px-3 sm:px-2.5 py-2 sm:py-1.5 rounded-xl sm:rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-base sm:text-xs font-bold tabular-nums"
              />
            )}
          </div>
          <div className="sm:col-span-1">
            <button
              type="submit"
              className="w-full min-h-[44px] sm:min-h-[36px] inline-flex items-center justify-center gap-1 px-3 sm:px-2.5 py-2 sm:py-1.5 rounded-xl sm:rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold cursor-pointer"
            >
              <Plus className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
              <span>Thêm</span>
            </button>
          </div>
        </form>
        {alertRuleError && (
          <p role="alert" className="text-xs font-semibold text-rose-600 dark:text-rose-400">
            {alertRuleError}
          </p>
        )}
      </div>
    </div>
  );
}

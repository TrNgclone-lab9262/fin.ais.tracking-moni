"use client";

import React, { useEffect, useState } from "react";
import {
  Building2,
  ChevronDown,
  FileCheck2,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  Unlock,
  X,
} from "lucide-react";
import {
  formatApproxVND,
  formatDateVN,
  formatShortVNDMasked,
  formatVNDInput,
  formatVNDMasked,
  parseVNDInput,
} from "@/lib/formatters";
import { useResponsive } from "@/src/hooks/useResponsive";
import {
  getPlannedDisbursementSummary,
  getTodayIsoDate,
  hasPinkBook5PctEnabled,
  MAX_MORTGAGE_TERM_MONTHS,
  MAX_MORTGAGE_TERM_YEARS,
  MortgageScheduleSummary,
  SkyOneTabSpecificMetrics,
} from "@/lib/mortgageEngine";
import { MortgageContract } from "@/types/finance";

interface SkyOneContractTabProps {
  contract: MortgageContract;
  schedule: MortgageScheduleSummary;
  tabMetrics: SkyOneTabSpecificMetrics;
  isPrivacyMode: boolean;
  onUpdateContract: (patch: Partial<MortgageContract>) => void;
  onTogglePinkBook5Pct: (enabled?: boolean) => void;
  onAddRateAdjustment: (input: {
    effectiveFromPeriod: number;
    annualRate: number;
    effectiveDate: string;
    note?: string;
  }) => void;
  onDeleteRateAdjustment: (id: string) => void;
  onRequestResetBidv: () => void;
  onShowToast: (message: string) => void;
}

export function SkyOneContractTab({
  contract,
  schedule,
  tabMetrics,
  isPrivacyMode,
  onUpdateContract,
  onTogglePinkBook5Pct,
  onAddRateAdjustment,
  onDeleteRateAdjustment,
  onRequestResetBidv,
  onShowToast,
}: SkyOneContractTabProps) {
  const { isMobile } = useResponsive();
  const [isFormUnlocked, setIsFormUnlocked] = useState(false);
  const [contractDraft, setContractDraft] = useState<MortgageContract>(() => contract);
  const [isDirty, setIsDirty] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<"identity" | "valuation" | "schedule" | "rates", boolean>>({
    identity: true,
    valuation: true,
    schedule: true,
    rates: true,
  });
  const hasAutoCollapsedMobileRef = React.useRef(false);

  // Rate Adjustment Form State
  const [adjFromPeriod, setAdjFromPeriod] = useState<string>(() =>
    String(contract.fixedRateMonths + 1)
  );
  const [adjRate, setAdjRate] = useState<string>("10.0");
  const [adjDate, setAdjDate] = useState<string>(() => getTodayIsoDate());
  const [adjNote, setAdjNote] = useState<string>("");
  const [adjError, setAdjError] = useState<string | null>(null);

  useEffect(() => {
    if (!isFormUnlocked || !isDirty) {
      setContractDraft(contract);
      setAdjFromPeriod(String(contract.fixedRateMonths + 1));
    }
  }, [contract, isFormUnlocked, isDirty]);

  useEffect(() => {
    if (!hasAutoCollapsedMobileRef.current && isMobile && !isFormUnlocked) {
      hasAutoCollapsedMobileRef.current = true;
      setOpenGroups({
        identity: true,
        valuation: true,
        schedule: false,
        rates: false,
      });
    }
  }, [isMobile, isFormUnlocked]);

  const pinkBookEnabled = hasPinkBook5PctEnabled(contract);
  const plannedSummary = getPlannedDisbursementSummary(contract);
  const maintenanceFee2Pct = Math.round(contract.propertyValue * 0.02);
  const pinkBook5PctAmount = Math.round(contract.propertyValue * 0.05);
  const tranche2BaseAmount = Math.max(
    0,
    plannedSummary.totalAmount - (pinkBookEnabled ? pinkBook5PctAmount : 0)
  );

  const toggleGroup = (key: "identity" | "valuation" | "schedule" | "rates") => {
    setOpenGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleUnlockForm = () => {
    setIsFormUnlocked(true);
    setOpenGroups({
      identity: true,
      valuation: true,
      schedule: true,
      rates: true,
    });
  };

  const updateDraftField = <K extends keyof MortgageContract>(
    key: K,
    value: MortgageContract[K]
  ) => {
    setContractDraft((prev) => ({ ...prev, [key]: value }));
    setIsDirty(true);
  };

  const handleCurrencyInputChange = (
    key:
      | "propertyValue"
      | "currentMarketValue"
      | "downPayment"
      | "creditLimit"
      | "loanAmount"
      | "monthlyPrincipalOverride",
    inputEl: HTMLInputElement
  ) => {
    const raw = inputEl.value;
    const caret = inputEl.selectionStart ?? raw.length;
    const digitsBeforeCaret = raw.slice(0, caret).replace(/[^\d]/g, "").length;
    const numericVal = parseVNDInput(raw);
    const formatted = formatVNDInput(numericVal);
    updateDraftField(key, numericVal);

    window.requestAnimationFrame(() => {
      if (document.activeElement !== inputEl) return;
      if (digitsBeforeCaret === 0) {
        inputEl.setSelectionRange(0, 0);
        return;
      }
      let seenDigits = 0;
      let nextCaret = formatted.length;
      for (let i = 0; i < formatted.length; i += 1) {
        if (/\d/.test(formatted[i])) {
          seenDigits += 1;
          if (seenDigits === digitsBeforeCaret) {
            nextCaret = i + 1;
            break;
          }
        }
      }
      inputEl.setSelectionRange(nextCaret, nextCaret);
    });
  };

  const handleSaveContract = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTerm = Math.max(
      12,
      Math.min(MAX_MORTGAGE_TERM_MONTHS, Math.round(contractDraft.termMonths || 360))
    );
    const cleanPayDay = Math.max(1, Math.min(28, Math.round(contractDraft.paymentDayOfMonth || 10)));
    const cleanFixedMonths = Math.max(
      0,
      Math.min(cleanTerm, Math.round(contractDraft.fixedRateMonths || 0))
    );

    onUpdateContract({
      projectName: contractDraft.projectName.trim() || contract.projectName,
      unitCode: contractDraft.unitCode.trim() || contract.unitCode,
      bankName: contractDraft.bankName.trim() || contract.bankName,
      disbursementDate: contractDraft.disbursementDate,
      propertyValue: Math.max(0, Math.round(contractDraft.propertyValue)),
      currentMarketValue: Math.max(0, Math.round(contractDraft.currentMarketValue)),
      downPayment: Math.max(0, Math.round(contractDraft.downPayment)),
      creditLimit: Math.max(
        Math.round(contractDraft.loanAmount),
        Math.round(contractDraft.creditLimit ?? contractDraft.loanAmount)
      ),
      loanAmount: Math.max(0, Math.round(contractDraft.loanAmount)),
      termMonths: cleanTerm,
      paymentDayOfMonth: cleanPayDay,
      fixedRateMonths: cleanFixedMonths,
      fixedInterestRate: Math.max(0, contractDraft.fixedInterestRate),
      floatingBaseRate: Math.max(0, contractDraft.floatingBaseRate),
      floatingSpread: Math.max(0, contractDraft.floatingSpread),
      monthlyPrincipalOverride: Math.max(0, Math.round(contractDraft.monthlyPrincipalOverride ?? 0)),
      interestBasis: contractDraft.interestBasis || "ACTUAL_365",
    });

    setIsDirty(false);
    setIsFormUnlocked(false);
    onShowToast("Đã lưu thông số gốc hợp đồng SKYONE và khóa bảo vệ trở lại.");
  };

  const handleCancelEdit = () => {
    setContractDraft(contract);
    setIsDirty(false);
    setIsFormUnlocked(false);
  };

  const handleAddRateAdjustment = (e: React.FormEvent) => {
    e.preventDefault();
    const fromP = parseInt(adjFromPeriod, 10);
    const rateVal = parseFloat(adjRate);
    if (!Number.isFinite(fromP) || fromP < 1 || fromP > contract.termMonths) {
      setAdjError(`Kỳ áp dụng phải nằm trong khoảng 1 đến ${contract.termMonths}.`);
      return;
    }
    if (!Number.isFinite(rateVal) || rateVal <= 0 || rateVal > 35) {
      setAdjError("Lãi suất điều chỉnh phải lớn hơn 0% và tối đa 35%/năm.");
      return;
    }
    setAdjError(null);
    onAddRateAdjustment({
      effectiveFromPeriod: fromP,
      annualRate: rateVal,
      effectiveDate: adjDate || getTodayIsoDate(),
      note: adjNote.trim() || `Điều chỉnh lãi suất từ kỳ #${fromP}`,
    });
    setAdjNote("");
    onShowToast(
      `Đã lưu mốc điều chỉnh ${rateVal}% từ kỳ #${fromP}. Các kỳ đã đóng giữ nguyên lịch sử.`
    );
  };

  return (
    <div className="space-y-6">
      {/* LEGAL DOSSIER & BIDV DISBURSEMENT PROGRESS */}
      <section className="bg-white dark:bg-slate-900 rounded-xl border border-[#DCE4EE] dark:border-slate-800 shadow-xs p-5 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-start gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-100 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 flex items-center justify-center shrink-0">
              <FileCheck2 className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-[#172B4D] dark:text-slate-100">
                Hồ sơ Hợp đồng Mua bán &amp; Tiến độ Giải ngân
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {contract.unitCode || "Căn hộ"} · {contract.projectName}
              </p>
            </div>
          </div>

          <button
            type="button"
            data-testid="contract-sync-bidv-btn"
            onClick={onRequestResetBidv}
            className="min-h-[44px] sm:min-h-[38px] px-3.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer tap-spring"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Đặt lại thông số hợp đồng</span>
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 text-xs">
          {/* Left: HDMB Pricing Summary */}
          <div className="lg:col-span-6 space-y-4">
            <div className="space-y-2">
              <h4 className="font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                <span>Cấu trúc giá trị Hợp đồng &amp; Vốn đối ứng</span>
              </h4>
              <dl className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200/80 dark:border-slate-800 rounded-lg px-3.5 tabular-nums">
                <div className="py-2 flex justify-between gap-2">
                  <dt className="font-bold text-slate-800 dark:text-slate-100">
                    Tổng giá trị HĐMB (gồm VAT)
                  </dt>
                  <dd className="font-black text-[#1E3A8A] dark:text-blue-300">
                    {formatVNDMasked(contract.propertyValue, isPrivacyMode)}
                  </dd>
                </div>
                <div className="py-2 flex justify-between gap-2">
                  <dt className="text-slate-500 dark:text-slate-400">Vốn tự có đã đóng</dt>
                  <dd className="font-bold text-emerald-700 dark:text-emerald-400">
                    {formatVNDMasked(contract.downPayment, isPrivacyMode)}
                  </dd>
                </div>
                <div className="py-2 flex justify-between gap-2">
                  <dt className="text-slate-500 dark:text-slate-400">Kinh phí bảo trì 2% (dự kiến)</dt>
                  <dd className="font-bold text-amber-700 dark:text-amber-300">
                    {formatVNDMasked(maintenanceFee2Pct, isPrivacyMode)}
                  </dd>
                </div>
                <div className="py-2 flex justify-between gap-2">
                  <dt className="text-slate-500 dark:text-slate-400">Đợt cuối 5% Sổ hồng</dt>
                  <dd className="font-semibold text-slate-800 dark:text-slate-200">
                    {formatVNDMasked(pinkBook5PctAmount, isPrivacyMode)}
                  </dd>
                </div>
              </dl>
            </div>
          </div>

          {/* Right: Bank Disbursement Tranches + 5% Pink Book Toggle */}
          <div className="lg:col-span-6 space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h4 className="font-bold text-slate-700 dark:text-slate-200">
                  Tiến độ giải ngân {contract.bankName}
                  {contract.accountNumber ? ` (TK ****${contract.accountNumber.slice(-4)})` : ""}
                </h4>
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                  Hạn mức: {formatShortVNDMasked(tabMetrics.creditLimit, isPrivacyMode)}
                </span>
              </div>

              <div className="space-y-2.5">
                <div className="p-3 rounded-lg bg-emerald-50/50 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/70 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-bold text-slate-900 dark:text-slate-100">
                      Đợt 1 · Đã giải ngân ({formatDateVN(contract.disbursementDate)})
                    </p>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5 tabular-nums">
                      Đã trả {formatShortVNDMasked(schedule.totalPrincipalPaid, isPrivacyMode)} gốc qua{" "}
                      {schedule.paidCount} kỳ · Dư nợ {formatShortVNDMasked(schedule.remainingBalance, isPrivacyMode)}
                    </p>
                  </div>
                  <span className="font-black text-emerald-700 dark:text-emerald-300 tabular-nums whitespace-nowrap">
                    {formatVNDMasked(contract.loanAmount, isPrivacyMode)}
                  </span>
                </div>

                <div className="p-3 rounded-lg bg-blue-50/50 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-800/70 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-bold text-slate-900 dark:text-slate-100">
                      Đợt 2 · Kế hoạch bàn giao (Kỳ #{plannedSummary.primaryPeriod})
                    </p>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
                      Tự động cộng vào dư nợ trên Lịch trả nợ, Biểu đồ &amp; Cố vấn
                    </p>
                  </div>
                  <span className="font-black text-[#1E3A8A] dark:text-blue-300 tabular-nums whitespace-nowrap">
                    +{formatVNDMasked(tranche2BaseAmount, isPrivacyMode)}
                  </span>
                </div>

                {/* Interactive Toggle for 5% Pink Book Tranche */}
                <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-[#DCE4EE] dark:border-slate-700 space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 dark:text-slate-100">
                        Mốc 5% nhận Sổ hồng ({formatVNDMasked(pinkBook5PctAmount, isPrivacyMode)})
                      </p>
                      <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">
                        {pinkBookEnabled
                          ? `Đang BẬT: gộp thêm +${formatShortVNDMasked(pinkBook5PctAmount, isPrivacyMode)} vào lịch giải ngân Q3/2027.`
                          : "Đang TẮT: giữ riêng như khoản tiền mặt gia đình tự chuẩn bị cùng PBT 2%."}
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={pinkBookEnabled}
                      data-testid="contract-pinkbook-toggle"
                      onClick={() => {
                        onTogglePinkBook5Pct(!pinkBookEnabled);
                        onShowToast(
                          !pinkBookEnabled
                            ? "Đã bật gộp mốc 5% Sổ hồng vào lịch giải ngân Q3/2027."
                            : "Đã tắt mốc 5% Sổ hồng khỏi dư nợ vay (chuyển về dự phòng tiền mặt)."
                        );
                      }}
                      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                        pinkBookEnabled
                          ? "bg-indigo-600 dark:bg-indigo-500"
                          : "bg-slate-300 dark:bg-slate-600"
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                          pinkBookEnabled ? "translate-x-6" : "translate-x-1"
                        }`}
                      />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SINGLE PROTECTED CONTRACT PARAMETER FORM + RATE ADJUSTMENTS / PENALTY TIERS */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={handleSaveContract}
          className="lg:col-span-7 bg-white dark:bg-slate-900 rounded-xl border border-[#DCE4EE] dark:border-slate-800 shadow-xs p-5 space-y-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="min-w-0">
              <h3 className="text-base font-bold text-[#172B4D] dark:text-slate-100">
                Thông số gốc Hợp đồng vay &amp; Tài sản
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {isFormUnlocked
                  ? "Đang mở khóa chỉnh sửa · Các số tiền tự động tách dấu chấm hàng nghìn"
                  : "Khóa mặc định để tránh sửa nhầm · Nếu cần chỉnh tay từng kỳ, thực hiện tại tab Lịch trả nợ"}
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {!isFormUnlocked ? (
                <button
                  type="button"
                  data-testid="contract-form-unlock-btn"
                  onClick={handleUnlockForm}
                  className="min-h-[44px] sm:min-h-[38px] px-3.5 py-1.5 rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/50 hover:bg-amber-100 dark:hover:bg-amber-900/60 text-amber-800 dark:text-amber-200 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Unlock className="w-3.5 h-3.5" />
                  <span>Mở khóa sửa hợp đồng</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleCancelEdit}
                  className="min-h-[44px] sm:min-h-[38px] px-3.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Hủy chỉnh sửa</span>
                </button>
              )}
            </div>
          </div>

          {(() => {
            const activeCreditLimit = contractDraft.creditLimit ?? contractDraft.loanAmount;
            const remainingLimitHeadroom = Math.max(0, activeCreditLimit - contractDraft.loanAmount);
            const contractLtvPct =
              contractDraft.propertyValue > 0
                ? Math.round((activeCreditLimit / contractDraft.propertyValue) * 1000) / 10
                : 0;
            const floatingTotalPct =
              Math.round((contractDraft.floatingBaseRate + contractDraft.floatingSpread) * 100) / 100;

            const renderReadOnlyCell = (
              label: string,
              primaryValue: string,
              helperText?: string
            ) => (
              <div className="py-2.5 sm:py-2 border-b border-slate-100 dark:border-slate-800/80 last:border-b-0 sm:last:border-b flex flex-col justify-between gap-0.5">
                <dt className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  {label}
                </dt>
                <dd className="flex items-baseline justify-between gap-2 flex-wrap tabular-nums">
                  <span className="text-xs sm:text-[13px] font-extrabold text-slate-900 dark:text-slate-100">
                    {primaryValue}
                  </span>
                  {helperText && (
                    <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      {helperText}
                    </span>
                  )}
                </dd>
              </div>
            );

            const renderCurrencyEditField = (
              label: string,
              fieldKey:
                | "propertyValue"
                | "currentMarketValue"
                | "downPayment"
                | "creditLimit"
                | "loanAmount"
                | "monthlyPrincipalOverride",
              zeroHint?: string
            ) => {
              const value =
                fieldKey === "creditLimit"
                  ? contractDraft.creditLimit ?? contractDraft.loanAmount
                  : fieldKey === "monthlyPrincipalOverride"
                  ? contractDraft.monthlyPrincipalOverride ?? 0
                  : contractDraft[fieldKey];
              const approxText =
                value > 0 ? formatApproxVND(value) : zeroHint || "";

              return (
                <div>
                  <div className="flex items-baseline justify-between gap-2 mb-1">
                    <label className="font-bold text-slate-600 dark:text-slate-300 text-xs">
                      {label}
                    </label>
                    {approxText && (
                      <span className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-300 tabular-nums shrink-0">
                        {approxText}
                      </span>
                    )}
                  </div>
                  <div className="relative">
                    <input
                      type="text"
                      inputMode="numeric"
                      value={formatVNDInput(value)}
                      onChange={(e) => handleCurrencyInputChange(fieldKey, e.target)}
                      className="w-full min-h-[44px] sm:min-h-[40px] pl-3 pr-8 rounded-lg bg-slate-50 dark:bg-slate-800 border border-[#DCE4EE] dark:border-slate-700 text-base sm:text-xs font-bold text-slate-800 dark:text-slate-100 tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
                    />
                    <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-bold text-slate-400">
                      ₫
                    </span>
                  </div>
                </div>
              );
            };

            return (
              <div className="space-y-4">
                {/* GROUP 1: ĐỊNH DANH & THỜI ĐIỂM GIẢI NGÂN */}
                <div className="border-b border-slate-100 dark:border-slate-800 pb-3">
                  <button
                    type="button"
                    aria-expanded={openGroups.identity}
                    onClick={() => toggleGroup("identity")}
                    className="w-full min-h-[44px] sm:min-h-[34px] flex items-center justify-between gap-2 text-left cursor-pointer"
                  >
                    <span className="text-xs font-extrabold text-[#172B4D] dark:text-slate-100">
                      1. Định danh &amp; Thời điểm giải ngân
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-slate-400 transition-transform duration-150 ${
                        openGroups.identity ? "rotate-180" : ""
                      }`}
                    />
                  </button>

                  {openGroups.identity && (
                    !isFormUnlocked ? (
                      <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 mt-1">
                        {renderReadOnlyCell("Tên dự án", contractDraft.projectName)}
                        {renderReadOnlyCell("Mã căn hiển thị", contractDraft.unitCode || "—")}
                        {renderReadOnlyCell("Ngân hàng giải ngân", contractDraft.bankName)}
                        {renderReadOnlyCell(
                          "Ngày giải ngân Đợt 1",
                          formatDateVN(contractDraft.disbursementDate)
                        )}
                      </dl>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs mt-2">
                        <div>
                          <label className="font-bold text-slate-600 dark:text-slate-300 block mb-1">
                            Tên dự án
                          </label>
                          <input
                            type="text"
                            value={contractDraft.projectName}
                            onChange={(e) => updateDraftField("projectName", e.target.value)}
                            className="w-full min-h-[44px] sm:min-h-[40px] px-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-[#DCE4EE] dark:border-slate-700 text-base sm:text-xs font-semibold text-slate-800 dark:text-slate-100"
                          />
                        </div>
                        <div>
                          <label className="font-bold text-slate-600 dark:text-slate-300 block mb-1">
                            Mã căn hiển thị (Header/Sidebar)
                          </label>
                          <input
                            type="text"
                            value={contractDraft.unitCode}
                            onChange={(e) => updateDraftField("unitCode", e.target.value)}
                            className="w-full min-h-[44px] sm:min-h-[40px] px-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-[#DCE4EE] dark:border-slate-700 text-base sm:text-xs font-semibold text-slate-800 dark:text-slate-100"
                          />
                        </div>
                        <div>
                          <label className="font-bold text-slate-600 dark:text-slate-300 block mb-1">
                            Ngân hàng giải ngân
                          </label>
                          <input
                            type="text"
                            value={contractDraft.bankName}
                            onChange={(e) => updateDraftField("bankName", e.target.value)}
                            className="w-full min-h-[44px] sm:min-h-[40px] px-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-[#DCE4EE] dark:border-slate-700 text-base sm:text-xs font-semibold text-slate-800 dark:text-slate-100"
                          />
                        </div>
                        <div>
                          <label className="font-bold text-slate-600 dark:text-slate-300 block mb-1">
                            Ngày giải ngân Đợt 1 ({formatDateVN(contractDraft.disbursementDate)})
                          </label>
                          <input
                            type="date"
                            value={contractDraft.disbursementDate}
                            onChange={(e) => updateDraftField("disbursementDate", e.target.value)}
                            className="w-full min-h-[44px] sm:min-h-[40px] px-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-[#DCE4EE] dark:border-slate-700 text-base sm:text-xs font-semibold text-slate-800 dark:text-slate-100"
                          />
                        </div>
                      </div>
                    )
                  )}
                </div>

                {/* GROUP 2: GIÁ TRỊ TÀI SẢN & VỐN VAY */}
                <div className="border-b border-slate-100 dark:border-slate-800 pb-3">
                  <button
                    type="button"
                    aria-expanded={openGroups.valuation}
                    onClick={() => toggleGroup("valuation")}
                    className="w-full min-h-[44px] sm:min-h-[34px] flex items-center justify-between gap-2 text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-2 flex-wrap min-w-0">
                      <span className="text-xs font-extrabold text-[#172B4D] dark:text-slate-100">
                        2. Giá trị Tài sản &amp; Vốn vay
                      </span>
                      <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                        LTV kế hoạch {contractLtvPct}% · Dư địa vay{" "}
                        {formatShortVNDMasked(remainingLimitHeadroom, isPrivacyMode)}
                      </span>
                    </div>
                    <ChevronDown
                      className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-150 ${
                        openGroups.valuation ? "rotate-180" : ""
                      }`}
                    />
                  </button>

                  {openGroups.valuation && (
                    !isFormUnlocked ? (
                      <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 mt-1">
                        {renderReadOnlyCell(
                          "Giá trị HĐMB (gồm VAT)",
                          formatVNDMasked(contractDraft.propertyValue, isPrivacyMode),
                          !isPrivacyMode ? formatApproxVND(contractDraft.propertyValue) : undefined
                        )}
                        {renderReadOnlyCell(
                          "Định giá thị trường",
                          formatVNDMasked(contractDraft.currentMarketValue, isPrivacyMode),
                          !isPrivacyMode
                            ? formatApproxVND(contractDraft.currentMarketValue)
                            : undefined
                        )}
                        {renderReadOnlyCell(
                          "Vốn tự có 5 đợt",
                          formatVNDMasked(contractDraft.downPayment, isPrivacyMode),
                          !isPrivacyMode ? formatApproxVND(contractDraft.downPayment) : undefined
                        )}
                        {renderReadOnlyCell(
                          "Hạn mức kế hoạch giải ngân",
                          formatVNDMasked(activeCreditLimit, isPrivacyMode),
                          !isPrivacyMode ? formatApproxVND(activeCreditLimit) : undefined
                        )}
                        {renderReadOnlyCell(
                          "Giải ngân Đợt 1 thực tế",
                          formatVNDMasked(contractDraft.loanAmount, isPrivacyMode),
                          !isPrivacyMode ? formatApproxVND(contractDraft.loanAmount) : undefined
                        )}
                        {renderReadOnlyCell(
                          "Dư địa giải ngân còn lại",
                          formatVNDMasked(remainingLimitHeadroom, isPrivacyMode),
                          !isPrivacyMode ? formatApproxVND(remainingLimitHeadroom) : undefined
                        )}
                      </dl>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs mt-2">
                        {renderCurrencyEditField("Giá trị HĐMB (gồm VAT)", "propertyValue")}
                        {renderCurrencyEditField("Định giá thị trường", "currentMarketValue")}
                        {renderCurrencyEditField("Vốn tự có 5 đợt", "downPayment")}
                        {renderCurrencyEditField("Hạn mức kế hoạch giải ngân", "creditLimit")}
                        {renderCurrencyEditField("Giải ngân Đợt 1 thực tế", "loanAmount")}
                      </div>
                    )
                  )}
                </div>

                {/* GROUP 3: KỲ HẠN & LỊCH TRẢ GỐC */}
                <div className="border-b border-slate-100 dark:border-slate-800 pb-3">
                  <button
                    type="button"
                    aria-expanded={openGroups.schedule}
                    onClick={() => toggleGroup("schedule")}
                    className="w-full min-h-[44px] sm:min-h-[34px] flex items-center justify-between gap-2 text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-2 flex-wrap min-w-0">
                      <span className="text-xs font-extrabold text-[#172B4D] dark:text-slate-100">
                        3. Kỳ hạn &amp; Lịch trả gốc
                      </span>
                      <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                        {contractDraft.termMonths} tháng · Ngày {contractDraft.paymentDayOfMonth} hàng tháng
                      </span>
                    </div>
                    <ChevronDown
                      className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-150 ${
                        openGroups.schedule ? "rotate-180" : ""
                      }`}
                    />
                  </button>

                  {openGroups.schedule && (
                    !isFormUnlocked ? (
                      <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 mt-1">
                        {renderReadOnlyCell(
                          "Kỳ hạn vay",
                          `${contractDraft.termMonths} tháng`,
                          `${(contractDraft.termMonths / 12).toFixed(1).replace(".0", "")} năm`
                        )}
                        {renderReadOnlyCell(
                          "Ngày trả hàng tháng",
                          `Ngày ${contractDraft.paymentDayOfMonth} (trong khoảng 1–28)`
                        )}
                        {renderReadOnlyCell(
                          "Số tháng lãi cố định",
                          `${contractDraft.fixedRateMonths} tháng`
                        )}
                        {renderReadOnlyCell(
                          "Gốc đều hợp đồng/tháng",
                          (contractDraft.monthlyPrincipalOverride ?? 0) > 0
                            ? formatVNDMasked(
                                contractDraft.monthlyPrincipalOverride ?? 0,
                                isPrivacyMode
                              )
                            : "Tự chia đều theo dư nợ",
                          !isPrivacyMode && (contractDraft.monthlyPrincipalOverride ?? 0) > 0
                            ? formatApproxVND(contractDraft.monthlyPrincipalOverride ?? 0)
                            : undefined
                        )}
                      </dl>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs mt-2">
                        <div>
                          <label className="font-bold text-slate-600 dark:text-slate-300 block mb-1">
                            Kỳ hạn vay (tháng · ≤ {MAX_MORTGAGE_TERM_YEARS} năm)
                          </label>
                          <input
                            type="number"
                            min={12}
                            max={MAX_MORTGAGE_TERM_MONTHS}
                            value={contractDraft.termMonths}
                            onChange={(e) =>
                              updateDraftField(
                                "termMonths",
                                Math.min(MAX_MORTGAGE_TERM_MONTHS, Number(e.target.value) || 12)
                              )
                            }
                            className="w-full min-h-[44px] sm:min-h-[40px] px-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-[#DCE4EE] dark:border-slate-700 text-base sm:text-xs font-bold text-slate-800 dark:text-slate-100 tabular-nums"
                          />
                        </div>
                        <div>
                          <label className="font-bold text-slate-600 dark:text-slate-300 block mb-1">
                            Ngày trả hàng tháng (1–28)
                          </label>
                          <input
                            type="number"
                            min={1}
                            max={28}
                            value={contractDraft.paymentDayOfMonth}
                            onChange={(e) =>
                              updateDraftField("paymentDayOfMonth", Number(e.target.value) || 10)
                            }
                            className="w-full min-h-[44px] sm:min-h-[40px] px-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-[#DCE4EE] dark:border-slate-700 text-base sm:text-xs font-bold text-slate-800 dark:text-slate-100 tabular-nums"
                          />
                        </div>
                        <div>
                          <label className="font-bold text-slate-600 dark:text-slate-300 block mb-1">
                            Số tháng lãi cố định
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={Math.min(MAX_MORTGAGE_TERM_MONTHS, contractDraft.termMonths)}
                            value={contractDraft.fixedRateMonths}
                            onChange={(e) =>
                              updateDraftField("fixedRateMonths", Number(e.target.value) || 0)
                            }
                            className="w-full min-h-[44px] sm:min-h-[40px] px-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-[#DCE4EE] dark:border-slate-700 text-base sm:text-xs font-bold text-slate-800 dark:text-slate-100 tabular-nums"
                          />
                        </div>
                        {renderCurrencyEditField(
                          "Gốc đều hợp đồng/tháng (0 = chia đều)",
                          "monthlyPrincipalOverride",
                          "Tự chia đều"
                        )}
                      </div>
                    )
                  )}
                </div>

                {/* GROUP 4: LÃI SUẤT & CHUẨN TÍNH LÃI */}
                <div>
                  <button
                    type="button"
                    aria-expanded={openGroups.rates}
                    onClick={() => toggleGroup("rates")}
                    className="w-full min-h-[44px] sm:min-h-[34px] flex items-center justify-between gap-2 text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-2 flex-wrap min-w-0">
                      <span className="text-xs font-extrabold text-[#172B4D] dark:text-slate-100">
                        4. Lãi suất &amp; Chuẩn tính lãi
                      </span>
                      <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                        Ưu đãi {contractDraft.fixedInterestRate}% · Thả nổi dự kiến {floatingTotalPct.toFixed(2)}%
                      </span>
                    </div>
                    <ChevronDown
                      className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-150 ${
                        openGroups.rates ? "rotate-180" : ""
                      }`}
                    />
                  </button>

                  {openGroups.rates && (
                    !isFormUnlocked ? (
                      <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 mt-1">
                        {renderReadOnlyCell(
                          "Lãi cố định ưu đãi",
                          `${contractDraft.fixedInterestRate}%/năm`
                        )}
                        {renderReadOnlyCell(
                          "Lãi cơ sở thả nổi",
                          `${contractDraft.floatingBaseRate}%/năm`
                        )}
                        {renderReadOnlyCell(
                          "Biên độ thả nổi",
                          `+${contractDraft.floatingSpread}%/năm`
                        )}
                        {renderReadOnlyCell(
                          "Chuẩn đếm ngày tính lãi",
                          contractDraft.interestBasis === "THIRTY_360"
                            ? "30/360 (Chia đều 12 tháng)"
                            : "Actual/365 (Chuẩn BIDV thực tế)"
                        )}
                      </dl>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs mt-2">
                        <div>
                          <label className="font-bold text-slate-600 dark:text-slate-300 block mb-1">
                            Lãi cố định ưu đãi (%/năm)
                          </label>
                          <input
                            type="number"
                            step="0.05"
                            value={contractDraft.fixedInterestRate}
                            onChange={(e) =>
                              updateDraftField("fixedInterestRate", Number(e.target.value) || 0)
                            }
                            className="w-full min-h-[44px] sm:min-h-[40px] px-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-[#DCE4EE] dark:border-slate-700 text-base sm:text-xs font-bold text-slate-800 dark:text-slate-100 tabular-nums"
                          />
                        </div>
                        <div>
                          <label className="font-bold text-slate-600 dark:text-slate-300 block mb-1">
                            Lãi cơ sở thả nổi (%/năm)
                          </label>
                          <input
                            type="number"
                            step="0.05"
                            value={contractDraft.floatingBaseRate}
                            onChange={(e) =>
                              updateDraftField("floatingBaseRate", Number(e.target.value) || 0)
                            }
                            className="w-full min-h-[44px] sm:min-h-[40px] px-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-[#DCE4EE] dark:border-slate-700 text-base sm:text-xs font-bold text-slate-800 dark:text-slate-100 tabular-nums"
                          />
                        </div>
                        <div>
                          <label className="font-bold text-slate-600 dark:text-slate-300 block mb-1">
                            Biên độ thả nổi (%/năm)
                          </label>
                          <input
                            type="number"
                            step="0.05"
                            value={contractDraft.floatingSpread}
                            onChange={(e) =>
                              updateDraftField("floatingSpread", Number(e.target.value) || 0)
                            }
                            className="w-full min-h-[44px] sm:min-h-[40px] px-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-[#DCE4EE] dark:border-slate-700 text-base sm:text-xs font-bold text-slate-800 dark:text-slate-100 tabular-nums"
                          />
                        </div>
                        <div>
                          <label className="font-bold text-slate-600 dark:text-slate-300 block mb-1">
                            Chuẩn đếm ngày tính lãi
                          </label>
                          <select
                            value={contractDraft.interestBasis || "ACTUAL_365"}
                            onChange={(e) =>
                              updateDraftField(
                                "interestBasis",
                                e.target.value === "THIRTY_360" ? "THIRTY_360" : "ACTUAL_365"
                              )
                            }
                            className="w-full min-h-[44px] sm:min-h-[40px] px-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-[#DCE4EE] dark:border-slate-700 text-base sm:text-xs font-semibold text-slate-800 dark:text-slate-100"
                          >
                            <option value="ACTUAL_365">Actual/365 (Chuẩn BIDV thực tế)</option>
                            <option value="THIRTY_360">30/360 (Chia đều 12 tháng)</option>
                          </select>
                        </div>
                      </div>
                    )
                  )}
                </div>
              </div>
            );
          })()}

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <span className="text-slate-500 dark:text-slate-400">
              Lãi suất thả nổi theo hợp đồng:{" "}
              <strong className="text-slate-800 dark:text-slate-100 tabular-nums">
                {(contractDraft.floatingBaseRate + contractDraft.floatingSpread).toFixed(2)}%/năm
              </strong>
            </span>
            {isFormUnlocked && (
              <div className="flex items-center gap-2 justify-end">
                <button
                  type="button"
                  onClick={handleCancelEdit}
                  className="min-h-[44px] sm:min-h-[40px] px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={!isDirty}
                  className="min-h-[44px] sm:min-h-[40px] px-4 py-2 rounded-lg bg-[#1E3A8A] hover:bg-blue-900 dark:bg-blue-600 dark:hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Lưu &amp; Khóa hợp đồng</span>
                </button>
              </div>
            )}
          </div>
        </form>

        {/* Right Column: Bank Rate Adjustment Milestones + Penalty Tiers */}
        <div className="lg:col-span-5 space-y-6">
          <form
            onSubmit={handleAddRateAdjustment}
            className="bg-white dark:bg-slate-900 rounded-xl border border-[#DCE4EE] dark:border-slate-800 shadow-xs p-5 space-y-3.5"
          >
            <div>
              <h3 className="text-sm font-bold text-[#172B4D] dark:text-slate-100">
                Mốc điều chỉnh lãi suất thực tế từ ngân hàng
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Các kỳ đã xác nhận <strong>Đã đóng</strong> luôn giữ nguyên snapshot lịch sử, chỉ tính lãi mới từ kỳ áp dụng trở đi.
              </p>
            </div>
            {adjError && (
              <p role="alert" className="text-xs font-semibold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 rounded-lg px-3 py-2">
                {adjError}
              </p>
            )}

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div>
                <label className="font-bold text-slate-600 dark:text-slate-300 block mb-1">Từ kỳ số #</label>
                <input
                  type="number"
                  min={1}
                  max={contract.termMonths}
                  value={adjFromPeriod}
                  onChange={(e) => setAdjFromPeriod(e.target.value)}
                  className="w-full min-h-[44px] sm:min-h-[40px] px-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-[#DCE4EE] dark:border-slate-700 text-base sm:text-xs font-bold text-slate-800 dark:text-slate-100 tabular-nums"
                />
              </div>
              <div>
                <label className="font-bold text-slate-600 dark:text-slate-300 block mb-1">Lãi suất mới (%/năm)</label>
                <input
                  type="number"
                  step="0.05"
                  value={adjRate}
                  onChange={(e) => setAdjRate(e.target.value)}
                  className="w-full min-h-[44px] sm:min-h-[40px] px-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-[#DCE4EE] dark:border-slate-700 text-base sm:text-xs font-bold text-slate-800 dark:text-slate-100 tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <div>
                <label className="font-bold text-slate-600 dark:text-slate-300 block mb-1">Ngày thông báo</label>
                <input
                  type="date"
                  value={adjDate}
                  onChange={(e) => setAdjDate(e.target.value)}
                  className="w-full min-h-[44px] sm:min-h-[40px] px-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-[#DCE4EE] dark:border-slate-700 text-base sm:text-xs font-semibold text-slate-800 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="font-bold text-slate-600 dark:text-slate-300 block mb-1">Ghi chú ngân hàng</label>
                <input
                  type="text"
                  value={adjNote}
                  onChange={(e) => setAdjNote(e.target.value)}
                  placeholder="VD: BIDV điều chỉnh thả nổi Q4"
                  className="w-full min-h-[44px] sm:min-h-[40px] px-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-[#DCE4EE] dark:border-slate-700 text-base sm:text-xs font-semibold text-slate-800 dark:text-slate-100"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full min-h-[44px] sm:min-h-[42px] px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer tap-spring"
            >
              <Plus className="w-4 h-4" />
              <span>Thêm mốc điều chỉnh lãi suất</span>
            </button>

            {contract.rateAdjustments.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                {contract.rateAdjustments.map((adj) => (
                  <div
                    key={adj.id}
                    className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-[#E9EEF5] dark:border-slate-700 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-slate-800 dark:text-slate-100 tabular-nums">
                        Từ kỳ #{adj.effectiveFromPeriod}: {adj.annualRate.toFixed(2)}%/năm
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {formatDateVN(adj.effectiveDate)}
                        {adj.note ? ` · ${adj.note}` : ""}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteRateAdjustment(adj.id)}
                      aria-label="Xóa mốc lãi suất"
                      className="p-1.5 rounded-md text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </form>

          {/* Penalty Tier Table */}
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-[#DCE4EE] dark:border-slate-800 shadow-xs p-5 space-y-2.5">
            <h3 className="text-sm font-bold text-[#172B4D] dark:text-slate-100">
              Biểu phí phạt trả nợ trước hạn theo năm
            </h3>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {contract.prepaymentPenaltyTiers.map((tier, idx) => (
                <div key={idx} className="py-2 flex items-center justify-between tabular-nums">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    {tier.fromYear === tier.toYear
                      ? `Năm thứ ${tier.fromYear}`
                      : `Từ năm ${tier.fromYear} đến năm ${tier.toYear}`}
                  </span>
                  <span className="font-black text-slate-900 dark:text-slate-100">{tier.feePercent}%</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

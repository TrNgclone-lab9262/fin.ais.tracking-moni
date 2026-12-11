"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  BadgeCheck,
  Calculator,
  Check,
  CheckCircle2,
  Clock,
  Crosshair,
  FileText,
  Lock,
  Pencil,
  RotateCcw,
  Undo2,
  Unlock,
} from "lucide-react";
import {
  formatDateVN,
  formatShortVNDMasked,
  formatVNDMasked,
} from "@/lib/formatters";
import { isValidIsoDate, MortgageScheduleRow } from "@/lib/mortgageEngine";
import { DetailPeekMode, MortgagePeriodCashflowOverride } from "@/types/finance";
import { TableSidePeekDrawer } from "@/components/common/table";

export interface ScheduleOverrideFormPatch {
  paidAt?: string;
  appliedRate?: number;
  principal?: number;
  interest?: number;
  note?: string;
}

interface ScheduleSidePeekProps {
  row: MortgageScheduleRow | null;
  override?: MortgagePeriodCashflowOverride;
  isPrivacyMode: boolean;
  isCashflowLocked: boolean;
  peekMode?: DetailPeekMode;
  focusSection?: "edit" | "note" | null;
  isSplitEmbedded: boolean;
  canGoPrev: boolean;
  canGoNext: boolean;
  personalNote: string;
  onSavePersonalNote: (period: number, note: string) => void;
  onSavePeriodOverride?: (period: number, patch: ScheduleOverrideFormPatch) => void;
  onClearPeriodOverride?: (period: number) => void;
  onGoPrev: () => void;
  onGoNext: () => void;
  onJumpToRow: (period: number) => void;
  onConfirmPeriod: (period: number) => void;
  onUndoPeriod: (period: number) => void;
  onUnlockToEdit: () => void;
  onClose: () => void;
}

export function ScheduleSidePeek({
  row,
  override,
  isPrivacyMode,
  isCashflowLocked,
  peekMode = "CENTER",
  focusSection = null,
  isSplitEmbedded,
  canGoPrev,
  canGoNext,
  personalNote,
  onSavePersonalNote,
  onSavePeriodOverride,
  onClearPeriodOverride,
  onGoPrev,
  onGoNext,
  onJumpToRow,
  onConfirmPeriod,
  onUndoPeriod,
  onUnlockToEdit,
  onClose,
}: ScheduleSidePeekProps) {
  const [noteDraft, setNoteDraft] = useState(personalNote);
  const [savedNotice, setSavedNotice] = useState(false);

  // Editable cashflow draft fields (active when !isCashflowLocked)
  const [dueDateDraft, setDueDateDraft] = useState("");
  const [rateDraft, setRateDraft] = useState("");
  const [principalDraft, setPrincipalDraft] = useState("");
  const [interestDraft, setInterestDraft] = useState("");
  const [overrideNoteDraft, setOverrideNoteDraft] = useState("");
  const [formSavedMsg, setFormSavedMsg] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const syncFormFromRow = useCallback(
    (targetRow: MortgageScheduleRow | null, targetOv?: MortgagePeriodCashflowOverride) => {
      if (!targetRow) return;
      setDueDateDraft(targetOv?.paidAt || targetRow.dueDate);
      setRateDraft(
        String(
          targetOv?.appliedRate !== undefined
            ? targetOv.appliedRate
            : Number(targetRow.appliedRate.toFixed(2))
        )
      );
      setPrincipalDraft(
        String(targetOv?.principal !== undefined ? targetOv.principal : targetRow.principal)
      );
      setInterestDraft(
        String(targetOv?.interest !== undefined ? targetOv.interest : targetRow.interest)
      );
      setOverrideNoteDraft(targetOv?.note || "");
      setFormError(null);
    },
    []
  );

  useEffect(() => {
    setNoteDraft(personalNote);
    setSavedNotice(false);
  }, [row?.period, personalNote]);

  useEffect(() => {
    syncFormFromRow(row, override);
    setFormSavedMsg(null);
  }, [row, override, syncFormFromRow]);

  useEffect(() => {
    if (!row || !focusSection || typeof document === "undefined") return;
    const timer = window.setTimeout(() => {
      if (focusSection === "note") {
        const noteEl = document.getElementById(
          `side-peek-note-${row.period}`
        ) as HTMLTextAreaElement | null;
        if (noteEl) {
          noteEl.scrollIntoView({ behavior: "smooth", block: "center" });
          noteEl.focus();
        }
      } else if (focusSection === "edit") {
        const editEl = document.getElementById(
          `side-peek-principal-${row.period}`
        ) as HTMLInputElement | null;
        if (editEl) {
          editEl.scrollIntoView({ behavior: "smooth", block: "center" });
          editEl.focus();
          editEl.select();
        }
      }
    }, 120);
    return () => window.clearTimeout(timer);
  }, [row?.period, focusSection, isCashflowLocked]);

  const handleNoteChange = (val: string) => {
    if (!row) return;
    setNoteDraft(val);
    onSavePersonalNote(row.period, val);
    setSavedNotice(true);
  };

  useEffect(() => {
    if (!savedNotice) return;
    const t = setTimeout(() => setSavedNotice(false), 1600);
    return () => clearTimeout(t);
  }, [savedNotice]);

  useEffect(() => {
    if (!formSavedMsg) return;
    const t = setTimeout(() => setFormSavedMsg(null), 2400);
    return () => clearTimeout(t);
  }, [formSavedMsg]);

  const baseDueDate = row ? override?.paidAt || row.dueDate : "";
  const baseRate = row
    ? String(
        override?.appliedRate !== undefined
          ? override.appliedRate
          : Number(row.appliedRate.toFixed(2))
      )
    : "";
  const basePrincipal = row
    ? String(override?.principal !== undefined ? override.principal : row.principal)
    : "";
  const baseInterest = row
    ? String(override?.interest !== undefined ? override.interest : row.interest)
    : "";
  const baseOvNote = override?.note || "";

  const isCashflowDirty = Boolean(
    row &&
      !isCashflowLocked &&
      (dueDateDraft !== baseDueDate ||
        rateDraft !== baseRate ||
        principalDraft !== basePrincipal ||
        interestDraft !== baseInterest ||
        overrideNoteDraft.trim() !== baseOvNote.trim())
  );

  const previewPrincipal = Math.max(0, Math.round(Number(principalDraft) || 0));
  const previewInterest = Math.max(0, Math.round(Number(interestDraft) || 0));
  const previewTotal = previewPrincipal + previewInterest;

  const handleSaveCashflowForm = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!row || !onSavePeriodOverride || isCashflowLocked) return;

    if (!dueDateDraft || !isValidIsoDate(dueDateDraft)) {
      setFormError("Ngày trả nợ không đúng định dạng hợp lệ.");
      return;
    }
    const parsedRate = Number(rateDraft);
    if (Number.isNaN(parsedRate) || parsedRate < 0 || parsedRate > 35) {
      setFormError("Lãi suất áp dụng phải nằm trong khoảng 0% - 35%/năm.");
      return;
    }
    const parsedPrincipal = Math.max(0, Math.round(Number(principalDraft) || 0));
    const parsedInterest = Math.max(0, Math.round(Number(interestDraft) || 0));
    const clampedRate = Math.min(35, Math.max(0, Number(parsedRate.toFixed(2))));

    setFormError(null);
    onSavePeriodOverride(row.period, {
      paidAt: dueDateDraft,
      appliedRate: clampedRate,
      principal: parsedPrincipal,
      interest: parsedInterest,
      note: overrideNoteDraft.trim() || undefined,
    });
    setFormSavedMsg(`Đã lưu thay đổi dòng tiền kỳ #${row.period} ✓`);
  };

  const renderStatusText = (targetRow: MortgageScheduleRow) => {
    if (targetRow.status === "PAID") {
      if (targetRow.isVerified) {
        return (
          <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 dark:text-emerald-300">
            <BadgeCheck className="w-4 h-4" />
            Đã xác thực sao kê BIDV
          </span>
        );
      }
      return (
        <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 dark:text-emerald-300">
          <CheckCircle2 className="w-4 h-4" />
          Đã đóng
        </span>
      );
    }
    if (targetRow.status === "OVERDUE") {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-bold text-rose-700 dark:text-rose-300">
          <AlertTriangle className="w-4 h-4" />
          Quá hạn {Math.abs(targetRow.daysUntilDue)} ngày
        </span>
      );
    }
    if (targetRow.status === "DUE_SOON") {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-700 dark:text-amber-300">
          <Clock className="w-4 h-4" />
          {targetRow.daysUntilDue === 0
            ? "Đến hạn hôm nay"
            : `Sắp đến hạn (còn ${targetRow.daysUntilDue} ngày)`}
        </span>
      );
    }
    return (
      <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
        Chưa đến kỳ
      </span>
    );
  };

  const expectedInterest =
    !row || row.isDateOrderInvalid || row.dayCountUsed <= 0
      ? 0
      : Math.round(
          (row.openingBalance * (row.appliedRate / 100) * row.dayCountUsed) / 365
        );

  const interestDiff = row ? row.interest - expectedInterest : 0;

  return (
    <TableSidePeekDrawer
      isOpen={Boolean(row)}
      peekMode={peekMode}
      title={row ? `Chi tiết Kỳ #${row.period} · ${formatDateVN(row.dueDate)}` : ""}
      subtitle={
        row ? (
          <>
            <span>Năm thứ {row.yearIndex}</span>
            <span aria-hidden="true">·</span>
            <span>{row.stage === "FIXED" ? "Lãi cố định" : "Lãi thả nổi"}</span>
            {row.isCashflowOverridden && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-bold text-indigo-700 dark:text-indigo-300">
                  Đã chỉnh tay
                </span>
              </>
            )}
          </>
        ) : undefined
      }
      isSplitEmbedded={isSplitEmbedded}
      canGoPrev={canGoPrev}
      canGoNext={canGoNext}
      onGoPrev={onGoPrev}
      onGoNext={onGoNext}
      prevAriaLabel="Kỳ trước"
      nextAriaLabel="Kỳ sau"
      closeAriaLabel="Đóng chi tiết kỳ"
      closeTestId="schedule-side-peek-close-btn"
      testId="schedule-side-peek"
      ariaLabel={row ? `Chi tiết kỳ ${row.period}` : "Chi tiết kỳ trả nợ"}
      isDirty={isCashflowDirty}
      onDiscardChanges={() => syncFormFromRow(row, override)}
      savedNotice={formSavedMsg}
      onClose={onClose}
      footerLeft={
        row ? (
          <span>
            Kỳ #{row.period} · {row.dayCountUsed} ngày lãi
          </span>
        ) : undefined
      }
      footerRight={
        row ? (
          row.status === "PAID" ? (
            <button
              type="button"
              onClick={() => onUndoPeriod(row.period)}
              className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-slate-200/80 dark:bg-slate-800 hover:bg-slate-300/80 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Undo2 className="w-3.5 h-3.5" />
              <span>Hoàn tác kỳ #{row.period}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onConfirmPeriod(row.period)}
              className="min-h-[36px] px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Xác nhận đóng kỳ #{row.period}</span>
            </button>
          )
        ) : undefined
      }
    >
      {row && (
        <>
          {/* Status & Read-Only Financial Summary */}
          <div className="space-y-2 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center justify-between gap-2">
              {renderStatusText(row)}
              <button
                type="button"
                onClick={() => onJumpToRow(row.period)}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer whitespace-nowrap"
              >
                <Crosshair className="w-3.5 h-3.5" />
                <span>Định vị trên bảng</span>
              </button>
            </div>
            <div className="flex items-baseline justify-between gap-2 pt-1">
              <span className="text-slate-500 dark:text-slate-400 font-medium">
                Tổng số tiền phải đóng
              </span>
              <span className="text-xl font-black text-slate-900 dark:text-slate-100 tabular-nums">
                {formatVNDMasked(row.totalPayment, isPrivacyMode)}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-x-4 gap-y-2 pt-2 tabular-nums">
              <div className="flex items-center justify-between py-1.5 border-b border-slate-100 dark:border-slate-800/80">
                <span className="text-slate-500 dark:text-slate-400">Trả Gốc</span>
                <span className="font-bold text-blue-700 dark:text-blue-400">
                  {formatVNDMasked(row.principal, isPrivacyMode)}
                </span>
              </div>
              <div className="flex items-center justify-between py-1.5 border-b border-slate-100 dark:border-slate-800/80">
                <span className="text-slate-500 dark:text-slate-400">Trả Lãi</span>
                <span className="font-bold text-amber-700 dark:text-amber-300">
                  {formatVNDMasked(row.interest, isPrivacyMode)}
                </span>
              </div>
              <div className="flex items-center justify-between py-1.5 border-b border-slate-100 dark:border-slate-800/80">
                <span className="text-slate-500 dark:text-slate-400">Dư đầu kỳ</span>
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  {formatVNDMasked(row.openingBalance, isPrivacyMode)}
                </span>
              </div>
              <div className="flex items-center justify-between py-1.5 border-b border-slate-100 dark:border-slate-800/80">
                <span className="text-slate-500 dark:text-slate-400">Dư cuối kỳ</span>
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  {formatVNDMasked(row.closingBalance, isPrivacyMode)}
                </span>
              </div>
            </div>
          </div>

          {/* Direct Cashflow Edit Form (when unlocked) OR Unlock CTA */}
          {!isCashflowLocked && onSavePeriodOverride ? (
            <form
              onSubmit={handleSaveCashflowForm}
              className="space-y-3 pb-4 border-b border-slate-100 dark:border-slate-800"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1.5 font-bold text-slate-900 dark:text-slate-100">
                  <Pencil className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                  <span>Chỉnh sửa dòng tiền kỳ #{row.period}</span>
                </div>
                {(override || row.isCashflowOverridden) && onClearPeriodOverride && (
                  <button
                    type="button"
                    onClick={() => {
                      onClearPeriodOverride(row.period);
                      setFormSavedMsg(`Đã khôi phục lịch gốc cho kỳ #${row.period} ✓`);
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Khôi phục gốc</span>
                  </button>
                )}
              </div>

              {formError && (
                <div
                  role="alert"
                  className="px-3 py-2 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-[11px] font-bold text-rose-700 dark:text-rose-300"
                >
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300">
                    Ngày trả nợ
                  </label>
                  <input
                    type="date"
                    value={dueDateDraft}
                    onChange={(e) => setDueDateDraft(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[#DCE4EE] dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold tabular-nums"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300">
                    Lãi suất áp dụng (%/năm)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min={0}
                    max={35}
                    value={rateDraft}
                    onChange={(e) => setRateDraft(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[#DCE4EE] dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold tabular-nums"
                  />
                </div>
                <div className="space-y-1">
                  <label
                    htmlFor={`side-peek-principal-${row.period}`}
                    className="block text-[11px] font-bold text-slate-600 dark:text-slate-300"
                  >
                    Trả Gốc (VNĐ)
                  </label>
                  <input
                    id={`side-peek-principal-${row.period}`}
                    type="number"
                    step={100_000}
                    min={0}
                    value={principalDraft}
                    onChange={(e) => setPrincipalDraft(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[#DCE4EE] dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold tabular-nums"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300">
                    Trả Lãi (VNĐ)
                  </label>
                  <input
                    type="number"
                    step={10_000}
                    min={0}
                    value={interestDraft}
                    onChange={(e) => setInterestDraft(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[#DCE4EE] dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold tabular-nums"
                  />
                </div>
                <div className="col-span-2 space-y-1">
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300">
                    Ghi chú đối soát / chỉnh tay (lưu vào hợp đồng)
                  </label>
                  <input
                    type="text"
                    value={overrideNoteDraft}
                    onChange={(e) => setOverrideNoteDraft(e.target.value)}
                    placeholder="VD: Điều chỉnh theo sao kê BIDV ngày 05/03..."
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[#DCE4EE] dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  Tạm tính:{" "}
                  <strong className="text-slate-800 dark:text-slate-100">
                    {formatVNDMasked(previewTotal, isPrivacyMode)}
                  </strong>
                </span>
                <div className="flex items-center gap-1.5">
                  {isCashflowDirty && (
                    <button
                      type="button"
                      onClick={() => syncFormFromRow(row, override)}
                      className="px-2.5 py-1.5 rounded-lg border border-[#DCE4EE] dark:border-slate-700 text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                    >
                      Đặt lại
                    </button>
                  )}
                  <button
                    type="submit"
                    disabled={!isCashflowDirty}
                    data-testid="schedule-side-peek-save-btn"
                    className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-45 text-white text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap transition-colors"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Lưu dòng tiền</span>
                  </button>
                </div>
              </div>
            </form>
          ) : (
            <div className="flex items-center justify-between gap-2 pb-4 border-b border-slate-100 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 shrink-0" />
                <span>Số liệu gốc đang khóa bảo vệ sao kê.</span>
              </span>
              <button
                type="button"
                onClick={onUnlockToEdit}
                className="inline-flex items-center gap-1 font-bold text-amber-700 dark:text-amber-300 hover:underline cursor-pointer whitespace-nowrap"
              >
                <Unlock className="w-3.5 h-3.5" />
                <span>Mở khóa để sửa tại đây</span>
              </button>
            </div>
          )}

          {/* Formula Audit Breakdown */}
          <div className="space-y-2 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-1.5 font-bold text-slate-900 dark:text-slate-100">
              <Calculator className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              <span>Diễn giải công thức tính lãi Actual/365</span>
            </div>

            {row.isDateOrderInvalid ? (
              <div className="rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 p-2.5 text-rose-800 dark:text-rose-200">
                Ngày trả ({formatDateVN(row.dueDate)}) phải lớn hơn mốc bắt đầu tính lãi (
                {formatDateVN(row.interestStartDate)}).
              </div>
            ) : (
              <div className="rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 p-3 space-y-1.5 tabular-nums">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Chu kỳ tính lãi: {formatDateVN(row.interestStartDate)} →{" "}
                  {formatDateVN(row.dueDate)} ({row.dayCountUsed} ngày)
                </div>
                <div className="font-mono text-[11px] text-slate-800 dark:text-slate-200 leading-relaxed">
                  {formatVNDMasked(row.openingBalance, isPrivacyMode, false)} ×{" "}
                  {row.appliedRate.toFixed(2)}% × {row.dayCountUsed} / 365 ={" "}
                  <strong className="text-amber-700 dark:text-amber-300">
                    {formatVNDMasked(expectedInterest, isPrivacyMode)}
                  </strong>
                </div>
                {Math.abs(interestDiff) > 5 && (
                  <div className="text-[11px] text-indigo-700 dark:text-indigo-300 font-semibold pt-1">
                    Chênh lệch so với công thức ({interestDiff > 0 ? "+" : "-"}
                    {formatVNDMasked(Math.abs(interestDiff), isPrivacyMode)}): theo{" "}
                    {row.isCashflowOverridden ? "số chỉnh tay" : "sao kê thực tế"}.
                  </div>
                )}
              </div>
            )}

            {(row.prepaidInPeriod > 0 || row.disbursedInPeriod > 0) && (
              <div className="space-y-1 pt-1 tabular-nums">
                {row.prepaidInPeriod > 0 && (
                  <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                    · Trả gốc trước hạn trong kỳ: +
                    {formatVNDMasked(row.prepaidInPeriod, isPrivacyMode)}
                  </div>
                )}
                {row.disbursedInPeriod > 0 && (
                  <div className="text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
                    · Giải ngân bổ sung trong kỳ: +
                    {formatVNDMasked(row.disbursedInPeriod, isPrivacyMode)}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Reconciliation & Cumulative Progress */}
          <div className="space-y-2 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div className="font-bold text-slate-900 dark:text-slate-100">
              Đối soát &amp; Tiến độ lũy kế
            </div>
            <dl className="space-y-1.5 tabular-nums">
              <div className="flex items-start justify-between gap-3">
                <dt className="text-slate-500 dark:text-slate-400">Nguồn đối soát</dt>
                <dd className="text-right font-semibold text-slate-800 dark:text-slate-200">
                  {row.verifiedSource ||
                    (row.isVerified ? "Sao kê BIDV SmartBanking" : "Dự phóng theo lịch hợp đồng")}
                </dd>
              </div>
              {row.paidRecord?.paidAt && (
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-slate-500 dark:text-slate-400">Ngày ghi nhận đóng</dt>
                  <dd className="font-semibold text-slate-800 dark:text-slate-200">
                    {formatDateVN(row.paidRecord.paidAt)}
                  </dd>
                </div>
              )}
              <div className="flex items-center justify-between gap-3">
                <dt className="text-slate-500 dark:text-slate-400">Gốc đã trả lũy kế</dt>
                <dd className="font-semibold text-blue-700 dark:text-blue-400">
                  {formatShortVNDMasked(row.cumulativePrincipalPaid, isPrivacyMode)} (
                  {formatVNDMasked(row.cumulativePrincipalPaid, isPrivacyMode)})
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-slate-500 dark:text-slate-400">Lãi đã trả lũy kế</dt>
                <dd className="font-semibold text-amber-700 dark:text-amber-300">
                  {formatShortVNDMasked(row.cumulativeInterestPaid, isPrivacyMode)} (
                  {formatVNDMasked(row.cumulativeInterestPaid, isPrivacyMode)})
                </dd>
              </div>
              {(row.rateNote || row.overrideNote || row.paidRecord?.note) && (
                <div className="flex items-start justify-between gap-3 pt-1">
                  <dt className="text-slate-500 dark:text-slate-400 shrink-0">
                    Ghi chú hợp đồng
                  </dt>
                  <dd className="text-right font-medium text-indigo-700 dark:text-indigo-300">
                    {row.overrideNote || row.paidRecord?.note || row.rateNote}
                  </dd>
                </div>
              )}
            </dl>
          </div>

          {/* Personal Period Note (Local Browser Persistence - Safe Even When Locked) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor={`side-peek-note-${row.period}`}
                className="inline-flex items-center gap-1.5 font-bold text-slate-900 dark:text-slate-100"
              >
                <FileText className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                <span>Ghi chú cá nhân kỳ #{row.period}</span>
              </label>
              <span className="text-[11px] text-slate-400 dark:text-slate-500">
                {savedNotice ? "Đã lưu trên trình duyệt" : "Tự động lưu cục bộ"}
              </span>
            </div>
            <textarea
              id={`side-peek-note-${row.period}`}
              rows={3}
              value={noteDraft}
              onChange={(e) => handleNoteChange(e.target.value)}
              placeholder="Nhập mã giao dịch BIDV, kế hoạch trả trước hạn hoặc nhắc nhở cho riêng kỳ này..."
              className="w-full rounded-lg border border-[#DCE4EE] dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/70 px-3 py-2 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 outline-none focus:border-blue-600 resize-y"
            />
          </div>
        </>
      )}
    </TableSidePeekDrawer>
  );
}

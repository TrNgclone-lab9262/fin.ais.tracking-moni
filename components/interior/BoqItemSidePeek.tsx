"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Check,
  History,
  Lock,
  Pencil,
  RotateCcw,
  Trash2,
  Wallet,
} from "lucide-react";
import { TableSidePeekDrawer } from "@/components/common/table";
import { formatShortVNDMasked, formatVNDMasked } from "@/lib/formatters";
import {
  BOQ_GROUP_META,
  BOQ_PAYMENT_STAGE_META,
  BoqUnifiedRow,
  EXECUTION_PHASE_META,
} from "@/lib/interiorBoqEngine";
import {
  DetailPeekMode,
  InteriorExecutionPhase,
  InteriorProcurementStatus,
} from "@/types/finance";

export interface BoqItemSidePeekPatch {
  name?: string;
  unitPriceVnd?: number;
  quantity?: number;
  unit?: string;
  executionPhase?: InteriorExecutionPhase;
  procurementStatus?: InteriorProcurementStatus;
  vendorName?: string;
  leadTimeDays?: number;
  warrantyMonths?: number;
  note?: string;
}

interface BoqItemSidePeekProps {
  row: BoqUnifiedRow | null;
  scenarioLabel: string;
  peekMode?: DetailPeekMode;
  isScenarioLocked: boolean;
  isPrivacyMode: boolean;
  canGoPrev: boolean;
  canGoNext: boolean;
  onGoPrev: () => void;
  onGoNext: () => void;
  onClose: () => void;
  onSaveChanges: (row: BoqUnifiedRow, patch: BoqItemSidePeekPatch) => boolean;
  onOpenPayModal: (row: BoqUnifiedRow) => void;
  onRequestDeletePayment: (payload: {
    origin: "3D_ITEM" | "EXTRA_LINE";
    itemId: string;
    itemName: string;
    paymentId: string;
    amountVnd: number;
    stageLabel: string;
    hasLinkedTx: boolean;
  }) => void;
  onRequestDeleteExtraRow?: (row: BoqUnifiedRow) => void;
}

const PROCUREMENT_STATUS_OPTIONS: Array<{
  value: InteriorProcurementStatus;
  label: string;
}> = [
  { value: "PLANNED", label: "Dự kiến" },
  { value: "QUOTED", label: "Đã báo giá" },
  { value: "DEPOSITED", label: "Đã đặt cọc" },
  { value: "INSTALLED", label: "Đã nghiệm thu" },
];

export function BoqItemSidePeek({
  row,
  scenarioLabel,
  peekMode = "CENTER",
  isScenarioLocked,
  isPrivacyMode,
  canGoPrev,
  canGoNext,
  onGoPrev,
  onGoNext,
  onClose,
  onSaveChanges,
  onOpenPayModal,
  onRequestDeletePayment,
  onRequestDeleteExtraRow,
}: BoqItemSidePeekProps) {
  const [nameDraft, setNameDraft] = useState("");
  const [unitPriceDraft, setUnitPriceDraft] = useState("0");
  const [quantityDraft, setQuantityDraft] = useState("1");
  const [unitDraft, setUnitDraft] = useState("gói");
  const [phaseDraft, setPhaseDraft] =
    useState<InteriorExecutionPhase>("PHASE_1_MOVE_IN");
  const [statusDraft, setStatusDraft] =
    useState<InteriorProcurementStatus>("PLANNED");
  const [vendorDraft, setVendorDraft] = useState("");
  const [leadTimeDraft, setLeadTimeDraft] = useState("");
  const [warrantyDraft, setWarrantyDraft] = useState("");
  const [noteDraft, setNoteDraft] = useState("");
  const [savedBanner, setSavedBanner] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const syncFromRow = useCallback((target: BoqUnifiedRow | null) => {
    if (!target) return;
    setNameDraft(target.name);
    setUnitPriceDraft(String(target.unitPriceVnd));
    setQuantityDraft(String(target.quantity ?? 1));
    setUnitDraft(target.unit || "gói");
    setPhaseDraft(target.executionPhase);
    setStatusDraft(target.procurementStatus);
    setVendorDraft(target.vendorName || "");
    setLeadTimeDraft(
      target.leadTimeDays !== undefined ? String(target.leadTimeDays) : ""
    );
    setWarrantyDraft(
      target.warrantyMonths !== undefined ? String(target.warrantyMonths) : ""
    );
    setNoteDraft(target.note || "");
    setFormError(null);
  }, []);

  useEffect(() => {
    syncFromRow(row);
    setSavedBanner(null);
  }, [row, syncFromRow]);

  useEffect(() => {
    if (!savedBanner) return;
    const t = window.setTimeout(() => setSavedBanner(null), 2600);
    return () => window.clearTimeout(t);
  }, [savedBanner]);

  const isDeveloperIncluded = row?.source === "DEVELOPER_INCLUDED";
  const canEditCatalogFields = Boolean(row) && !isScenarioLocked && !isDeveloperIncluded;
  const canEditStatus = Boolean(row) && !isDeveloperIncluded;
  const canEditQuantity =
    canEditCatalogFields && row?.origin === "EXTRA_LINE";

  const isDirty = useMemo(() => {
    if (!row) return false;
    const baseName = row.name;
    const basePrice = String(row.unitPriceVnd);
    const baseQty = String(row.quantity ?? 1);
    const baseUnit = row.unit || "gói";
    const baseVendor = row.vendorName || "";
    const baseLead =
      row.leadTimeDays !== undefined ? String(row.leadTimeDays) : "";
    const baseWarranty =
      row.warrantyMonths !== undefined ? String(row.warrantyMonths) : "";
    const baseNote = row.note || "";

    return (
      nameDraft !== baseName ||
      unitPriceDraft !== basePrice ||
      (row.origin === "EXTRA_LINE" &&
        (quantityDraft !== baseQty || unitDraft !== baseUnit)) ||
      phaseDraft !== row.executionPhase ||
      statusDraft !== row.procurementStatus ||
      vendorDraft !== baseVendor ||
      leadTimeDraft !== baseLead ||
      warrantyDraft !== baseWarranty ||
      noteDraft !== baseNote
    );
  }, [
    row,
    nameDraft,
    unitPriceDraft,
    quantityDraft,
    unitDraft,
    phaseDraft,
    statusDraft,
    vendorDraft,
    leadTimeDraft,
    warrantyDraft,
    noteDraft,
  ]);

  const parsedUnitPrice = useMemo(() => {
    const num = Number(unitPriceDraft.replace(/[^0-9]/g, ""));
    return Number.isFinite(num) && num >= 0 ? Math.round(num) : 0;
  }, [unitPriceDraft]);

  const parsedQty = useMemo(() => {
    const num = Number(quantityDraft);
    return Number.isFinite(num) && num >= 1 ? Math.round(num) : 1;
  }, [quantityDraft]);

  const previewTotalVnd = useMemo(() => {
    if (!row) return 0;
    if (isDeveloperIncluded) return 0;
    if (row.origin === "EXTRA_LINE") {
      return parsedUnitPrice * parsedQty;
    }
    if (row.unitPriceVnd > 0 && row.totalPriceVnd > row.unitPriceVnd) {
      const multiplier = row.totalPriceVnd / row.unitPriceVnd;
      return Math.round(parsedUnitPrice * multiplier);
    }
    return parsedUnitPrice;
  }, [row, isDeveloperIncluded, parsedUnitPrice, parsedQty]);

  const paymentRatioPct = useMemo(() => {
    if (!row || row.totalPriceVnd <= 0) return 0;
    return Math.min(100, Math.round((row.paidAmountVnd / row.totalPriceVnd) * 100));
  }, [row]);

  const handleSave = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!row) return;
    setFormError(null);

    const trimmedName = nameDraft.trim();
    if (canEditCatalogFields && !trimmedName) {
      setFormError("Vui lòng nhập tên hạng mục BOQ.");
      return;
    }

    const parsedLead =
      leadTimeDraft.trim() === "" ? undefined : Number(leadTimeDraft);
    if (
      parsedLead !== undefined &&
      (!Number.isFinite(parsedLead) || parsedLead < 0 || parsedLead > 365)
    ) {
      setFormError("Tiến độ sản xuất phải từ 0 đến 365 ngày.");
      return;
    }

    const parsedWarranty =
      warrantyDraft.trim() === "" ? undefined : Number(warrantyDraft);
    if (
      parsedWarranty !== undefined &&
      (!Number.isFinite(parsedWarranty) || parsedWarranty < 0 || parsedWarranty > 240)
    ) {
      setFormError("Thời gian bảo hành phải từ 0 đến 240 tháng.");
      return;
    }

    const patch: BoqItemSidePeekPatch = {
      vendorName: vendorDraft.trim() || undefined,
      leadTimeDays:
        parsedLead !== undefined ? Math.round(parsedLead) : undefined,
      warrantyMonths:
        parsedWarranty !== undefined ? Math.round(parsedWarranty) : undefined,
      note: noteDraft.trim() || undefined,
    };

    if (canEditStatus) {
      patch.procurementStatus = statusDraft;
    }

    if (canEditCatalogFields) {
      patch.name = trimmedName;
      patch.unitPriceVnd = parsedUnitPrice;
      patch.executionPhase = phaseDraft;
      if (canEditQuantity) {
        patch.quantity = parsedQty;
        patch.unit = unitDraft.trim() || "gói";
      }
    }

    const saved = onSaveChanges(row, patch);
    if (saved) {
      setSavedBanner("Đã lưu thay đổi hạng mục BOQ");
    }
  };

  const subtitleNode = row ? (
    <>
      <span>{scenarioLabel}</span>
      <span>·</span>
      <span>{BOQ_GROUP_META[row.boqGroup].shortLabel}</span>
      <span>·</span>
      <span>
        {row.origin === "3D_ITEM" ? "Từ mặt bằng 3D" : "Hạng mục ngoài 3D"}
      </span>
    </>
  ) : undefined;

  return (
    <TableSidePeekDrawer
      isOpen={Boolean(row)}
      peekMode={peekMode}
      title={row ? row.name : "Chi tiết hạng mục BOQ"}
      subtitle={subtitleNode}
      onClose={onClose}
      canGoPrev={canGoPrev}
      canGoNext={canGoNext}
      onGoPrev={onGoPrev}
      onGoNext={onGoNext}
      prevAriaLabel="Hạng mục trước"
      nextAriaLabel="Hạng mục sau"
      closeAriaLabel="Đóng chi tiết hạng mục BOQ"
      closeTestId="boq-side-peek-close"
      testId="boq-side-peek"
      isDirty={isDirty}
      onDiscardChanges={() => syncFromRow(row)}
      savedNotice={savedBanner}
      footerLeft={
        row && row.origin === "EXTRA_LINE" && !isScenarioLocked && onRequestDeleteExtraRow ? (
          <button
            type="button"
            onClick={() => onRequestDeleteExtraRow(row)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-bold cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Xóa dòng ngoài 3D</span>
          </button>
        ) : (
          <span>
            {row?.origin === "3D_ITEM"
              ? "Đồ 3D · xóa trực tiếp trên mặt bằng 3D"
              : "Chỉnh sửa & đối chiếu chi phí"}
          </span>
        )
      }
      footerRight={
        row ? (
          <>
            {isDirty && (
              <button
                type="button"
                onClick={() => syncFromRow(row)}
                className="px-3 py-1.5 rounded-lg border border-[#DCE4EE] dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Đặt lại</span>
              </button>
            )}
            <button
              type="button"
              disabled={!isDirty}
              onClick={() => handleSave()}
              data-testid="boq-side-peek-save"
              className="px-3.5 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 disabled:opacity-45 disabled:cursor-not-allowed text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Lưu thay đổi</span>
            </button>
          </>
        ) : null
      }
    >
      {row && (
        <>
          {/* Read-only Financial Snapshot */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Tổng quan chi phí &amp; quy cách
              </span>
              <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300 tabular-nums">
                {row.specLabel}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700/80">
                <p className="text-[10px] text-slate-500 dark:text-slate-400">
                  Thành tiền
                </p>
                <p className="text-sm font-black text-slate-900 dark:text-white tabular-nums mt-0.5">
                  {row.totalPriceVnd === 0
                    ? "0 đ"
                    : formatShortVNDMasked(row.totalPriceVnd, isPrivacyMode)}
                </p>
              </div>
              <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700/80">
                <p className="text-[10px] text-slate-500 dark:text-slate-400">
                  Đã thanh toán
                </p>
                <p className="text-sm font-black text-emerald-700 dark:text-emerald-400 tabular-nums mt-0.5">
                  {formatShortVNDMasked(row.paidAmountVnd, isPrivacyMode)}
                </p>
              </div>
              <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700/80">
                <p className="text-[10px] text-slate-500 dark:text-slate-400">
                  Còn phải trả
                </p>
                <p className="text-sm font-black text-slate-800 dark:text-slate-200 tabular-nums mt-0.5">
                  {formatShortVNDMasked(row.remainingAmountVnd, isPrivacyMode)}
                </p>
              </div>
            </div>

            {row.totalPriceVnd > 0 && (
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  <span>Tiến độ thanh toán</span>
                  <span className="font-bold text-slate-700 dark:text-slate-200">
                    {paymentRatioPct}% ({row.payments.length} đợt)
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                  <div
                    className="h-full bg-emerald-500 transition-all duration-300"
                    style={{ width: `${paymentRatioPct}%` }}
                  />
                </div>
              </div>
            )}
          </section>

          {/* Locked notice if scenario baseline or developer package */}
          {(isScenarioLocked || isDeveloperIncluded) && (
            <div className="p-2.5 rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 text-amber-800 dark:text-amber-200 text-[11px] font-semibold flex items-start gap-2">
              <Lock className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>
                {isDeveloperIncluded
                  ? "Hạng mục nằm trong gói bàn giao của Chủ đầu tư (đơn giá 0 đ). Bạn vẫn có thể cập nhật nhà cung cấp và ghi chú nghiệm thu."
                  : "Phương án đã khóa baseline — Tên, đơn giá và giai đoạn bị khóa; bạn vẫn sửa được trạng thái mua sắm, NCC, bảo hành và ghi chú."}
              </span>
            </div>
          )}

          {/* Editable Form */}
          <form onSubmit={handleSave} className="space-y-3.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 inline-flex items-center gap-1.5">
                <Pencil className="w-3 h-3" />
                <span>Chỉnh sửa hạng mục &amp; nhà cung cấp</span>
              </span>
              {isDirty && (
                <span className="text-[10px] font-bold text-amber-600 dark:text-amber-400">
                  Chưa lưu thay đổi
                </span>
              )}
            </div>

            {formError && (
              <p className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-bold">
                {formError}
              </p>
            )}

            <div>
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                Tên hạng mục
              </label>
              <input
                type="text"
                value={nameDraft}
                disabled={!canEditCatalogFields}
                onChange={(e) => setNameDraft(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 disabled:bg-slate-100 dark:disabled:bg-slate-800/50 disabled:text-slate-500 text-xs font-semibold"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                  Trạng thái mua sắm
                </label>
                <select
                  value={statusDraft}
                  disabled={!canEditStatus}
                  onChange={(e) =>
                    setStatusDraft(e.target.value as InteriorProcurementStatus)
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 disabled:opacity-55 text-xs font-bold"
                >
                  {PROCUREMENT_STATUS_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                  Giai đoạn thi công
                </label>
                <select
                  value={phaseDraft}
                  disabled={!canEditCatalogFields}
                  onChange={(e) =>
                    setPhaseDraft(e.target.value as InteriorExecutionPhase)
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 disabled:opacity-55 text-xs font-bold"
                >
                  <option value="PHASE_1_MOVE_IN">
                    {EXECUTION_PHASE_META.PHASE_1_MOVE_IN.shortLabel}
                  </option>
                  <option value="PHASE_2_UPGRADE">
                    {EXECUTION_PHASE_META.PHASE_2_UPGRADE.shortLabel}
                  </option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className={canEditQuantity ? "sm:col-span-1" : "sm:col-span-3"}>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                  Đơn giá (VNĐ)
                </label>
                <input
                  type="number"
                  min={0}
                  step={100_000}
                  value={unitPriceDraft}
                  disabled={!canEditCatalogFields}
                  onChange={(e) => setUnitPriceDraft(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 disabled:bg-slate-100 dark:disabled:bg-slate-800/50 text-xs font-bold tabular-nums"
                />
              </div>

              {row.origin === "EXTRA_LINE" && (
                <>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                      Số lượng
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={quantityDraft}
                      disabled={!canEditQuantity}
                      onChange={(e) => setQuantityDraft(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 disabled:bg-slate-100 dark:disabled:bg-slate-800/50 text-xs font-bold tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                      Đơn vị
                    </label>
                    <input
                      type="text"
                      value={unitDraft}
                      disabled={!canEditQuantity}
                      onChange={(e) => setUnitDraft(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 disabled:bg-slate-100 dark:disabled:bg-slate-800/50 text-xs"
                    />
                  </div>
                </>
              )}
            </div>

            {!isDeveloperIncluded && previewTotalVnd !== row.totalPriceVnd && (
              <div className="px-3 py-2 rounded-lg bg-teal-50/70 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-800 flex items-center justify-between text-xs tabular-nums">
                <span className="text-teal-800 dark:text-teal-300 font-semibold">
                  Thành tiền tạm tính sau sửa
                </span>
                <span className="font-black text-teal-900 dark:text-teal-100">
                  {formatVNDMasked(previewTotalVnd, isPrivacyMode)}
                </span>
              </div>
            )}

            <div>
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                Nhà cung cấp / Xưởng thi công
              </label>
              <input
                type="text"
                value={vendorDraft}
                onChange={(e) => setVendorDraft(e.target.value)}
                placeholder="VD: Xưởng mộc An Cường, Điện Máy Xanh..."
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                  Tiến độ sản xuất (ngày)
                </label>
                <input
                  type="number"
                  min={0}
                  max={365}
                  value={leadTimeDraft}
                  onChange={(e) => setLeadTimeDraft(e.target.value)}
                  placeholder="VD: 15"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                  Bảo hành (tháng)
                </label>
                <input
                  type="number"
                  min={0}
                  max={240}
                  value={warrantyDraft}
                  onChange={(e) => setWarrantyDraft(e.target.value)}
                  placeholder="VD: 24"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs tabular-nums"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                Ghi chú kỹ thuật / Báo giá
              </label>
              <textarea
                rows={2}
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                placeholder="Chất liệu, mã màu, điều kiện lắp đặt, bảo hành..."
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs resize-none"
              />
            </div>
          </form>

          {/* Payment Tranches Section */}
          {row.totalPriceVnd > 0 && (
            <section className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 inline-flex items-center gap-1.5">
                  <History className="w-3.5 h-3.5" />
                  <span>Các đợt thanh toán ({row.payments.length})</span>
                </span>
                <button
                  type="button"
                  onClick={() => onOpenPayModal(row)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold cursor-pointer"
                >
                  <Wallet className="w-3 h-3" />
                  <span>Ghi đợt chi mới</span>
                </button>
              </div>

              {row.payments.length === 0 ? (
                <p className="text-xs text-slate-400 dark:text-slate-500 italic">
                  Chưa ghi nhận đợt thanh toán nào cho hạng mục này.
                </p>
              ) : (
                <div className="divide-y divide-slate-200/80 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-800/20">
                  {row.payments.map((pm) => (
                    <div
                      key={pm.id}
                      className="px-3 py-2.5 flex items-start justify-between gap-2"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                            {pm.date}
                          </span>
                          <span className="text-[11px] font-extrabold text-blue-700 dark:text-blue-300">
                            {BOQ_PAYMENT_STAGE_META[pm.stage].label}
                          </span>
                          {pm.linkedTransactionId && (
                            <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                              · Nối Thu Chi
                            </span>
                          )}
                        </div>
                        {pm.note && (
                          <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
                            {pm.note}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-black text-slate-900 dark:text-white tabular-nums">
                          {formatVNDMasked(pm.amountVnd, isPrivacyMode)}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            onRequestDeletePayment({
                              origin: row.origin,
                              itemId: row.id,
                              itemName: row.name,
                              paymentId: pm.id,
                              amountVnd: pm.amountVnd,
                              stageLabel: BOQ_PAYMENT_STAGE_META[pm.stage].label,
                              hasLinkedTx: Boolean(pm.linkedTransactionId),
                            })
                          }
                          title="Hủy đợt thanh toán này"
                          aria-label={`Hủy đợt ${BOQ_PAYMENT_STAGE_META[pm.stage].label}`}
                          className="p-1 rounded text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}
        </>
      )}
    </TableSidePeekDrawer>
  );
}

"use client";

import React, { useMemo } from "react";
import { X } from "lucide-react";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { MobileBottomPicker, MobilePickerOption } from "@/components/common/MobileBottomPicker";
import { ModalFooter } from "@/components/common/ModalFooter";
import { MotionDialog } from "@/components/common/MotionPrimitives";
import { useHaptic } from "@/src/hooks/useHaptic";
import { formatChiWeight } from "@/lib/goldEngine";
import { formatShortVNDMasked, formatVNDMasked } from "@/lib/formatters";
import {
  BOQ_PAYMENT_STAGE_META,
  BoqUnifiedRow,
  ScenarioBoqSummary,
  ScenarioDiffSummary,
} from "@/lib/interiorBoqEngine";
import {
  Account,
  AppSettings,
  FamilyMember,
  InteriorBoqGroup,
  InteriorBoqPaymentStage,
  InteriorDesignScenario,
} from "@/types/finance";

export interface PendingDeleteBoqPayment {
  origin: "3D_ITEM" | "EXTRA_LINE";
  itemId: string;
  itemName: string;
  paymentId: string;
  amountVnd: number;
  stageLabel: string;
  hasLinkedTx: boolean;
}

interface BoqModalsProps {
  activeScenario: InteriorDesignScenario;
  allScenarioBoqs: { scenario: InteriorDesignScenario; boq: ScenarioBoqSummary }[];
  accounts: Account[];
  settings: AppSettings;
  isPrivacyMode: boolean;
  nhanBidPerChi: number;

  // Compare modal
  isCompareModalOpen: boolean;
  onCloseCompareModal: () => void;
  compareTargetScenario: InteriorDesignScenario | null;
  diffSummary: ScenarioDiffSummary | null;
  onChangeCompareTargetId: (id: string) => void;

  // Add extra BOQ modal
  isAddExtraModalOpen: boolean;
  onCloseAddExtraModal: () => void;
  extraError: string | null;
  extraName: string;
  onChangeExtraName: (val: string) => void;
  extraGroup: InteriorBoqGroup;
  onChangeExtraGroup: (val: InteriorBoqGroup) => void;
  extraQty: string;
  onChangeExtraQty: (val: string) => void;
  extraUnit: string;
  onChangeExtraUnit: (val: string) => void;
  extraPrice: string;
  onChangeExtraPrice: (val: string) => void;
  extraVendor: string;
  onChangeExtraVendor: (val: string) => void;
  extraLeadDays: string;
  onChangeExtraLeadDays: (val: string) => void;
  extraWarranty: string;
  onChangeExtraWarranty: (val: string) => void;
  extraNote: string;
  onChangeExtraNote: (val: string) => void;
  onSubmitAddExtraBoq: (e: React.FormEvent) => void;

  // Multi-tranche payment modal
  payRow: BoqUnifiedRow | null;
  onClosePayModal: () => void;
  payError: string | null;
  payStage: InteriorBoqPaymentStage;
  onChangePayStage: (val: InteriorBoqPaymentStage) => void;
  payAmount: string;
  onChangePayAmount: (val: string) => void;
  payDate: string;
  onChangePayDate: (val: string) => void;
  payAccountId: string;
  onChangePayAccountId: (val: string) => void;
  payMemberId: FamilyMember;
  onChangePayMemberId: (val: FamilyMember) => void;
  payNote: string;
  onChangePayNote: (val: string) => void;
  onSubmitBoqPayment: (e: React.FormEvent) => void;

  // Delete payment confirm
  pendingDeletePayment: PendingDeleteBoqPayment | null;
  onCancelDeletePayment: () => void;
  deleteLinkedWalletTx: boolean;
  onChangeDeleteLinkedWalletTx: (checked: boolean) => void;
  onConfirmDeletePayment: () => void;

  // Bulk delete extra BOQ confirm
  isBulkDeleteBoqOpen: boolean;
  extraLineIdsToDeleteCount: number;
  onCancelBulkDeleteBoq: () => void;
  onConfirmBulkDeleteBoq: () => void;
}

export function BoqModals({
  activeScenario,
  allScenarioBoqs,
  accounts,
  settings,
  isPrivacyMode,
  nhanBidPerChi,
  isCompareModalOpen,
  onCloseCompareModal,
  compareTargetScenario,
  diffSummary,
  onChangeCompareTargetId,
  isAddExtraModalOpen,
  onCloseAddExtraModal,
  extraError,
  extraName,
  onChangeExtraName,
  extraGroup,
  onChangeExtraGroup,
  extraQty,
  onChangeExtraQty,
  extraUnit,
  onChangeExtraUnit,
  extraPrice,
  onChangeExtraPrice,
  extraVendor,
  onChangeExtraVendor,
  extraLeadDays,
  onChangeExtraLeadDays,
  extraWarranty,
  onChangeExtraWarranty,
  extraNote,
  onChangeExtraNote,
  onSubmitAddExtraBoq,
  payRow,
  onClosePayModal,
  payError,
  payStage,
  onChangePayStage,
  payAmount,
  onChangePayAmount,
  payDate,
  onChangePayDate,
  payAccountId,
  onChangePayAccountId,
  payMemberId,
  onChangePayMemberId,
  payNote,
  onChangePayNote,
  onSubmitBoqPayment,
  pendingDeletePayment,
  onCancelDeletePayment,
  deleteLinkedWalletTx,
  onChangeDeleteLinkedWalletTx,
  onConfirmDeletePayment,
  isBulkDeleteBoqOpen,
  extraLineIdsToDeleteCount,
  onCancelBulkDeleteBoq,
  onConfirmBulkDeleteBoq,
}: BoqModalsProps) {
  const haptic = useHaptic();

  const compareOptions: MobilePickerOption[] = useMemo(
    () =>
      allScenarioBoqs
        .filter((x) => x.scenario.id !== activeScenario.id)
        .map((x) => ({
          value: x.scenario.id,
          label: x.scenario.shortLabel,
          rightText: formatShortVNDMasked(x.boq.grandTotalWithContingency, isPrivacyMode),
        })),
    [allScenarioBoqs, activeScenario.id, isPrivacyMode]
  );

  const extraGroupOptions: MobilePickerOption[] = useMemo(
    () => [
      { value: "WOOD_FURNITURE", label: "Nội thất gỗ" },
      { value: "APPLIANCES", label: "Điện máy" },
      { value: "FINISHING_DECOR", label: "Hoàn thiện & Decor" },
    ],
    []
  );

  const accountPickerOptions: MobilePickerOption[] = useMemo(
    () =>
      accounts.map((acc) => ({
        value: acc.id,
        label: acc.name,
        rightText: formatShortVNDMasked(acc.currentBalance, isPrivacyMode),
      })),
    [accounts, isPrivacyMode]
  );

  const memberPickerOptions: MobilePickerOption[] = useMemo(
    () => [
      { value: "HUSBAND", label: settings.husbandName },
      { value: "WIFE", label: settings.wifeName },
      { value: "SHARED", label: "Quỹ Chung" },
    ],
    [settings.husbandName, settings.wifeName]
  );

  return (
    <>
      {/* Modal: Scenario Diff (PA-A vs PA-B) */}
      <MotionDialog
        isOpen={Boolean(isCompareModalOpen && compareTargetScenario && diffSummary)}
        onClose={onCloseCompareModal}
        mobileVariant="sheet"
        zIndexClass="z-[55]"
        ariaLabelledBy="boq-compare-modal-title"
        panelClassName="w-full max-w-2xl max-h-[88dvh] flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden"
      >
        {compareTargetScenario && diffSummary && (
          <>
            <div className="sm:hidden pt-2.5 flex justify-center shrink-0">
              <span aria-hidden="true" className="w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-700" />
            </div>
            <div className="px-4 sm:px-5 py-3.5 sm:py-4 border-b border-slate-200 dark:border-slate-800 flex items-start sm:items-center justify-between gap-3">
              <div className="min-w-0 flex-1 space-y-1">
                <h3 id="boq-compare-modal-title" className="text-sm font-black text-slate-900 dark:text-white">
                  Đối chiếu Chênh lệch Phương án Thiết kế
                </h3>
                <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                  <span>
                    Đang so <strong>{activeScenario.shortLabel}</strong> với
                  </span>
                  <div className="sm:hidden min-w-[150px]">
                    <MobileBottomPicker
                      title="Chọn phương án đối chiếu"
                      value={compareTargetScenario.id}
                      options={compareOptions}
                      onChange={onChangeCompareTargetId}
                      zIndexClass="z-[75]"
                    />
                  </div>
                  <select
                    value={compareTargetScenario.id}
                    onChange={(e) => onChangeCompareTargetId(e.target.value)}
                    className="hidden sm:inline-block ml-1 px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-bold text-slate-800 dark:text-slate-100"
                  >
                    {allScenarioBoqs
                      .filter((x) => x.scenario.id !== activeScenario.id)
                      .map((x) => (
                        <option key={x.scenario.id} value={x.scenario.id}>
                          {x.scenario.shortLabel}
                        </option>
                      ))}
                  </select>
                </div>
              </div>
              <button
                type="button"
                onClick={onCloseCompareModal}
                aria-label="Đóng đối chiếu phương án"
                className="min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] overflow-y-auto space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs tabular-nums">
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/70">
                  <span className="text-slate-500 block">{activeScenario.shortLabel}</span>
                  <span className="text-sm font-black text-slate-900 dark:text-white block">
                    {formatShortVNDMasked(diffSummary.baseTotalVnd, isPrivacyMode)}
                  </span>
                  <span className="text-[10px] text-slate-500 block mt-0.5">
                    GĐ 1: {formatShortVNDMasked(diffSummary.basePhase1TotalVnd, isPrivacyMode)} · Công thái học {diffSummary.ergonomicPassCountA}/{diffSummary.ergonomicTotalChecks}
                  </span>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/70">
                  <span className="text-slate-500 block">{compareTargetScenario.shortLabel}</span>
                  <span className="text-sm font-black text-slate-900 dark:text-white block">
                    {formatShortVNDMasked(diffSummary.compareTotalVnd, isPrivacyMode)}
                  </span>
                  <span className="text-[10px] text-slate-500 block mt-0.5">
                    GĐ 1: {formatShortVNDMasked(diffSummary.comparePhase1TotalVnd, isPrivacyMode)} · Công thái học {diffSummary.ergonomicPassCountB}/{diffSummary.ergonomicTotalChecks}
                  </span>
                </div>
                <div className="p-3 rounded-lg bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800">
                  <span className="text-teal-700 dark:text-teal-300 block">Chênh lệch ròng (Trọn gói)</span>
                  <span
                    className={`text-sm font-black block ${
                      diffSummary.netDeltaVnd > 0
                        ? "text-rose-600 dark:text-rose-400"
                        : "text-emerald-700 dark:text-emerald-300"
                    }`}
                  >
                    {diffSummary.netDeltaVnd > 0 ? "+" : ""}
                    {formatShortVNDMasked(diffSummary.netDeltaVnd, isPrivacyMode)}
                  </span>
                  <span className="text-[10px] text-teal-800 dark:text-teal-300 block mt-0.5">
                    ≈ {formatChiWeight(Math.abs(diffSummary.netDeltaVnd) / nhanBidPerChi, isPrivacyMode)} vàng · GĐ 1: {diffSummary.phase1DeltaVnd > 0 ? "+" : ""}{formatShortVNDMasked(diffSummary.phase1DeltaVnd, isPrivacyMode)}
                  </span>
                </div>
              </div>

              {diffSummary.entries.length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-6">
                  Hai phương án hiện có cấu trúc hạng mục & đơn giá giống hệt nhau.
                </p>
              ) : (
                <>
                  {/* Mobile Cards (< md) */}
                  <div className="md:hidden space-y-2.5">
                    {diffSummary.entries.map((entry) => (
                      <div
                        key={`mobile-diff-${entry.key}`}
                        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 p-3 space-y-2 text-xs tabular-nums"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-bold text-slate-900 dark:text-white leading-snug">
                              {entry.name}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                              {entry.kind === "ONLY_IN_BASE"
                                ? `Chỉ có ở ${activeScenario.shortLabel}`
                                : entry.kind === "ONLY_IN_COMPARE"
                                  ? `Chỉ có ở ${compareTargetScenario.shortLabel}`
                                  : "Thay đổi kích thước / đơn giá"}
                            </p>
                          </div>
                          <span
                            className={`font-black shrink-0 ${
                              entry.deltaVnd > 0
                                ? "text-rose-600 dark:text-rose-400"
                                : "text-emerald-600 dark:text-emerald-400"
                            }`}
                          >
                            {entry.deltaVnd > 0 ? "+" : ""}
                            {formatShortVNDMasked(entry.deltaVnd, isPrivacyMode)}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-700/70 text-[11px]">
                          <div>
                            <span className="text-slate-500 block">{activeScenario.shortLabel}</span>
                            <span className="font-bold text-slate-800 dark:text-slate-200">
                              {entry.baseCostVnd > 0
                                ? formatShortVNDMasked(entry.baseCostVnd, isPrivacyMode)
                                : "—"}
                            </span>
                          </div>
                          <div className="text-right">
                            <span className="text-slate-500 block">{compareTargetScenario.shortLabel}</span>
                            <span className="font-bold text-slate-800 dark:text-slate-200">
                              {entry.compareCostVnd > 0
                                ? formatShortVNDMasked(entry.compareCostVnd, isPrivacyMode)
                                : "—"}
                            </span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Desktop Table (>= md) */}
                  <table className="hidden md:table w-full text-left border-collapse text-xs">
                    <thead className="sticky top-0 z-10 bg-white dark:bg-slate-900">
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 uppercase">
                        <th className="py-2 pr-2 text-left">Hạng mục khác biệt</th>
                        <th className="py-2 px-2 text-right">{activeScenario.shortLabel}</th>
                        <th className="py-2 px-2 text-right">{compareTargetScenario.shortLabel}</th>
                        <th className="py-2 pl-2 text-right">Chênh lệch</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {diffSummary.entries.map((entry) => (
                        <tr key={entry.key} className="align-top">
                          <td className="py-2 pr-2">
                            <p className="font-bold text-slate-900 dark:text-white">{entry.name}</p>
                            <p className="text-[10px] text-slate-500">
                              {entry.kind === "ONLY_IN_BASE"
                                ? `Chỉ có ở ${activeScenario.shortLabel}`
                                : entry.kind === "ONLY_IN_COMPARE"
                                  ? `Chỉ có ở ${compareTargetScenario.shortLabel}`
                                  : "Thay đổi kích thước / đơn giá"}
                            </p>
                          </td>
                          <td className="py-2 px-2 text-right tabular-nums">
                            {entry.baseCostVnd > 0
                              ? formatShortVNDMasked(entry.baseCostVnd, isPrivacyMode)
                              : "—"}
                          </td>
                          <td className="py-2 px-2 text-right tabular-nums">
                            {entry.compareCostVnd > 0
                              ? formatShortVNDMasked(entry.compareCostVnd, isPrivacyMode)
                              : "—"}
                          </td>
                          <td
                            className={`py-2 pl-2 text-right font-extrabold tabular-nums ${
                              entry.deltaVnd > 0
                                ? "text-rose-600 dark:text-rose-400"
                                : "text-emerald-600 dark:text-emerald-400"
                            }`}
                          >
                            {entry.deltaVnd > 0 ? "+" : ""}
                            {formatShortVNDMasked(entry.deltaVnd, isPrivacyMode)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </>
              )}
            </div>
          </>
        )}
      </MotionDialog>

      {/* Modal: Add Extra BOQ Line */}
      <MotionDialog
        isOpen={isAddExtraModalOpen}
        onClose={onCloseAddExtraModal}
        mobileVariant="sheet"
        zIndexClass="z-[55]"
        ariaLabelledBy="boq-add-extra-modal-title"
        panelClassName="w-full max-w-md max-h-[90dvh] overflow-y-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] shadow-2xl"
      >
        <form onSubmit={onSubmitAddExtraBoq} className="space-y-3.5">
          <div className="sm:hidden flex justify-center -mt-1 pb-1">
            <span aria-hidden="true" className="w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-700" />
          </div>
          <div className="flex items-center justify-between">
            <h3 id="boq-add-extra-modal-title" className="text-sm font-black text-slate-900 dark:text-white">
              Thêm hạng mục BOQ ngoài 3D
            </h3>
            <button
              type="button"
              onClick={onCloseAddExtraModal}
              aria-label="Đóng hộp thoại thêm hạng mục BOQ"
              className="min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          {extraError && (
            <div
              role="alert"
              className="px-3 py-2 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs font-bold text-rose-700 dark:text-rose-300"
            >
              {extraError}
            </div>
          )}
          <div className="space-y-1">
            <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
              Tên hạng mục
            </label>
            <input
              type="text"
              required
              value={extraName}
              onChange={(e) => onChangeExtraName(e.target.value)}
              placeholder="VD: Robot hút bụi lau nhà / Lưới an toàn ban công"
              className="w-full min-h-[44px] sm:min-h-[38px] px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-base sm:text-xs"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                Nhóm chi phí
              </label>
              <div className="sm:hidden">
                <MobileBottomPicker
                  title="Chọn nhóm chi phí BOQ"
                  value={extraGroup}
                  options={extraGroupOptions}
                  onChange={(val) => onChangeExtraGroup(val as InteriorBoqGroup)}
                  zIndexClass="z-[75]"
                />
              </div>
              <select
                value={extraGroup}
                onChange={(e) => onChangeExtraGroup(e.target.value as InteriorBoqGroup)}
                className="hidden sm:block w-full min-h-[38px] px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
              >
                <option value="WOOD_FURNITURE">Nội thất gỗ</option>
                <option value="APPLIANCES">Điện máy</option>
                <option value="FINISHING_DECOR">Hoàn thiện & Decor</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                Đơn vị & SL
              </label>
              <div className="flex gap-1.5">
                <input
                  type="number"
                  min={1}
                  value={extraQty}
                  onChange={(e) => onChangeExtraQty(e.target.value)}
                  className="w-20 sm:w-16 min-h-[44px] sm:min-h-[38px] px-2 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-base sm:text-xs tabular-nums"
                />
                <input
                  type="text"
                  value={extraUnit}
                  onChange={(e) => onChangeExtraUnit(e.target.value)}
                  className="flex-1 min-h-[44px] sm:min-h-[38px] px-2 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-base sm:text-xs"
                />
              </div>
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
              Đơn giá (VNĐ)
            </label>
            <input
              type="number"
              min={0}
              step={100000}
              value={extraPrice}
              onChange={(e) => onChangeExtraPrice(e.target.value)}
              className="w-full min-h-[44px] sm:min-h-[38px] px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-base sm:text-xs tabular-nums"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              type="text"
              value={extraVendor}
              onChange={(e) => onChangeExtraVendor(e.target.value)}
              placeholder="NCC / Xưởng"
              className="min-h-[44px] sm:min-h-[38px] px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-base sm:text-xs"
            />
            <div className="grid grid-cols-2 sm:contents gap-2">
              <input
                type="number"
                min={0}
                value={extraLeadDays}
                onChange={(e) => onChangeExtraLeadDays(e.target.value)}
                placeholder="Ngày giao"
                className="min-h-[44px] sm:min-h-[38px] px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-base sm:text-xs tabular-nums"
              />
              <input
                type="number"
                min={0}
                value={extraWarranty}
                onChange={(e) => onChangeExtraWarranty(e.target.value)}
                placeholder="BH (tháng)"
                className="min-h-[44px] sm:min-h-[38px] px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-base sm:text-xs tabular-nums"
              />
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
              Ghi chú (tùy chọn)
            </label>
            <input
              type="text"
              value={extraNote}
              onChange={(e) => onChangeExtraNote(e.target.value)}
              className="w-full min-h-[44px] sm:min-h-[38px] px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-base sm:text-xs"
            />
          </div>
          <ModalFooter
            onCancel={onCloseAddExtraModal}
            confirmLabel="Lưu hạng mục"
            tone="teal"
          />
        </form>
      </MotionDialog>

      {/* Modal: Multi-tranche BOQ Payment to Finance Ledger */}
      <MotionDialog
        isOpen={Boolean(payRow)}
        onClose={onClosePayModal}
        mobileVariant="sheet"
        zIndexClass="z-[55]"
        ariaLabelledBy="boq-payment-modal-title"
        panelClassName="w-full max-w-md max-h-[90dvh] overflow-y-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] shadow-2xl"
      >
        {payRow && (
          <form
            onSubmit={(e) => {
              haptic.success();
              onSubmitBoqPayment(e);
            }}
            className="space-y-3.5"
          >
            <div className="sm:hidden flex justify-center -mt-1 pb-1">
              <span aria-hidden="true" className="w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-700" />
            </div>
            <div className="flex items-center justify-between">
              <h3 id="boq-payment-modal-title" className="text-sm font-black text-slate-900 dark:text-white">
                Ghi chi theo đợt (40 / 40 / 20) sang Sổ Thu Chi
              </h3>
              <button
                type="button"
                onClick={onClosePayModal}
                aria-label="Đóng hộp thoại thanh toán BOQ"
                className="min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {payError && (
              <div
                role="alert"
                className="px-3 py-2 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs font-bold text-rose-700 dark:text-rose-300"
              >
                {payError}
              </div>
            )}

            <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/70 text-xs space-y-1">
              <p className="font-extrabold text-slate-900 dark:text-white">{payRow.name}</p>
              <div className="flex justify-between text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                <span>Tổng: {formatVNDMasked(payRow.totalPriceVnd, isPrivacyMode)}</span>
                <span>Đã chi: {formatShortVNDMasked(payRow.paidAmountVnd, isPrivacyMode)}</span>
                <span className="font-bold text-teal-700 dark:text-teal-300">
                  Còn: {formatShortVNDMasked(payRow.remainingAmountVnd, isPrivacyMode)}
                </span>
              </div>
              {payRow.payments.length > 0 && (
                <div className="pt-1.5 mt-1.5 border-t border-slate-200 dark:border-slate-700 space-y-0.5 max-h-20 overflow-y-auto">
                  {payRow.payments.map((p) => (
                    <div
                      key={p.id}
                      className="flex justify-between text-[10px] text-slate-500 dark:text-slate-400 tabular-nums"
                    >
                      <span>
                        {p.date} · {BOQ_PAYMENT_STAGE_META[p.stage].shortLabel}
                      </span>
                      <span className="font-bold text-emerald-700 dark:text-emerald-400">
                        {formatShortVNDMasked(p.amountVnd, isPrivacyMode)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                Đợt thanh toán
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {(["DEPOSIT", "DELIVERY", "ACCEPTANCE", "OTHER"] as InteriorBoqPaymentStage[]).map(
                  (st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => onChangePayStage(st)}
                      className={`min-h-[44px] sm:min-h-[34px] py-1.5 px-1 rounded-lg text-[11px] font-bold border tap-spring cursor-pointer ${
                        payStage === st
                          ? "bg-blue-600 border-blue-600 text-white"
                          : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                      }`}
                    >
                      {BOQ_PAYMENT_STAGE_META[st].shortLabel}
                    </button>
                  )
                )}
              </div>
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {[
                  { label: "40% cọc/giao", val: Math.round(payRow.totalPriceVnd * 0.4) },
                  { label: "20% nghiệm thu", val: Math.round(payRow.totalPriceVnd * 0.2) },
                  {
                    label: "Thanh toán đủ phần còn lại",
                    val: Math.max(10_000, payRow.remainingAmountVnd),
                  },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => onChangePayAmount(String(preset.val))}
                    className="min-h-[38px] sm:min-h-[26px] px-2.5 sm:px-2 py-1 sm:py-0.5 rounded-lg sm:rounded bg-slate-100 dark:bg-slate-800 hover:bg-teal-50 dark:hover:bg-teal-950/40 text-[11px] sm:text-[10px] font-bold text-slate-600 dark:text-slate-300 tap-spring cursor-pointer"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                  Số tiền đợt này (VNĐ)
                </label>
                <input
                  type="number"
                  min={10000}
                  step={50000}
                  required
                  value={payAmount}
                  onChange={(e) => onChangePayAmount(e.target.value)}
                  className="w-full min-h-[44px] sm:min-h-[38px] px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-base sm:text-xs font-bold tabular-nums"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                  Ngày chi
                </label>
                <input
                  type="date"
                  required
                  value={payDate}
                  onChange={(e) => onChangePayDate(e.target.value)}
                  className="w-full min-h-[44px] sm:min-h-[38px] px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-base sm:text-xs tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                  Tài khoản chi
                </label>
                {accounts.length === 0 ? (
                  <p className="text-[11px] font-semibold text-amber-600 dark:text-amber-400 py-1.5">
                    Chưa có tài khoản ví trong FINANCE.
                  </p>
                ) : (
                  <>
                    <div className="sm:hidden">
                      <MobileBottomPicker
                        title="Chọn tài khoản chi BOQ"
                        value={payAccountId}
                        options={accountPickerOptions}
                        onChange={onChangePayAccountId}
                        zIndexClass="z-[75]"
                      />
                    </div>
                    <select
                      value={payAccountId}
                      onChange={(e) => onChangePayAccountId(e.target.value)}
                      className="hidden sm:block w-full min-h-[38px] px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                    >
                      {accounts.map((acc) => (
                        <option key={acc.id} value={acc.id}>
                          {acc.name}
                        </option>
                      ))}
                    </select>
                  </>
                )}
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                  Người chi
                </label>
                <div className="sm:hidden">
                  <MobileBottomPicker
                    title="Chọn người chi"
                    value={payMemberId}
                    options={memberPickerOptions}
                    onChange={(val) => onChangePayMemberId(val as FamilyMember)}
                    zIndexClass="z-[75]"
                  />
                </div>
                <select
                  value={payMemberId}
                  onChange={(e) => onChangePayMemberId(e.target.value as FamilyMember)}
                  className="hidden sm:block w-full min-h-[38px] px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                >
                  <option value="HUSBAND">{settings.husbandName}</option>
                  <option value="WIFE">{settings.wifeName}</option>
                  <option value="SHARED">Quỹ Chung</option>
                </select>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                Ghi chú giao dịch (tùy chọn)
              </label>
              <input
                type="text"
                value={payNote}
                onChange={(e) => onChangePayNote(e.target.value)}
                placeholder="VD: Chuyển khoản cọc xưởng đợt 1"
                className="w-full min-h-[44px] sm:min-h-[38px] px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-base sm:text-xs"
              />
            </div>

            <ModalFooter
              onCancel={onClosePayModal}
              confirmLabel="Xác nhận ghi chi"
              tone="primary"
              disabled={accounts.length === 0}
            />
          </form>
        )}
      </MotionDialog>

      <ConfirmDialog
        isOpen={Boolean(pendingDeletePayment)}
        title="Hủy đợt thanh toán BOQ?"
        message={
          pendingDeletePayment
            ? `Bạn muốn hủy đợt "${pendingDeletePayment.stageLabel}" (${formatVNDMasked(
                pendingDeletePayment.amountVnd,
                isPrivacyMode
              )}) của hạng mục "${pendingDeletePayment.itemName}"? Tiến độ thanh toán BOQ sẽ được tính lại tự động.`
            : ""
        }
        confirmLabel="Xác nhận hủy đợt"
        cancelLabel="Giữ lại"
        isDanger
        onCancel={onCancelDeletePayment}
        onConfirm={onConfirmDeletePayment}
      >
        {pendingDeletePayment?.hasLinkedTx && (
          <label className="mt-2 flex items-start gap-2.5 p-3 rounded-lg bg-slate-50 dark:bg-slate-800/80 border border-[#DCE4EE] dark:border-slate-700 cursor-pointer text-left">
            <input
              type="checkbox"
              checked={deleteLinkedWalletTx}
              onChange={(e) => onChangeDeleteLinkedWalletTx(e.target.checked)}
              className="mt-0.5 rounded border-slate-300 text-rose-600 focus:ring-rose-500"
            />
            <span className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
              <strong>Xóa kèm giao dịch chi tương ứng trong Sổ Thu Chi (FINANCE)</strong> để hoàn lại số dư ví. Bỏ chọn nếu bạn chỉ muốn chỉnh sửa lịch sử BOQ và giữ nguyên sao kê ví.
            </span>
          </label>
        )}
      </ConfirmDialog>

      <ConfirmDialog
        isOpen={isBulkDeleteBoqOpen}
        title={`Xóa ${extraLineIdsToDeleteCount} hạng mục ngoài 3D đã chọn?`}
        message={`Chỉ các hạng mục BOQ ngoài 3D mới có thể xóa từ bảng này (các hạng mục gắn trên mặt bằng 3D và gói CĐT bàn giao sẽ được giữ nguyên). Bạn có chắc muốn xóa ${extraLineIdsToDeleteCount} dòng đã chọn khỏi phương án "${activeScenario.shortLabel}"?`}
        confirmLabel={`Xóa ${extraLineIdsToDeleteCount} dòng`}
        cancelLabel="Giữ lại"
        isDanger={true}
        onCancel={onCancelBulkDeleteBoq}
        onConfirm={onConfirmBulkDeleteBoq}
      />
    </>
  );
}

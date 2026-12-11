"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Check,
  Coins,
  History,
  Pencil,
  RotateCcw,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { TableSidePeekDrawer } from "@/components/common/table";
import { formatDateVN, formatShortVNDMasked, formatVNDMasked } from "@/lib/formatters";
import {
  GOLD_CATEGORY_META,
  GOLD_STORAGE_LABELS,
  GoldLotEvaluation,
  formatChiWeight,
} from "@/lib/goldEngine";
import {
  DetailPeekMode,
  FamilyMember,
  GoldCategory,
  GoldLot,
  GoldSaleEvent,
  GoldStorageLocation,
} from "@/types/finance";
import {
  BRAND_SUGGESTIONS,
  GOLD_CATEGORIES,
  PURITY_SUGGESTIONS,
  SALE_PURPOSE_LABELS,
} from "./goldConstants";

interface GoldLotSidePeekProps {
  evaluation: GoldLotEvaluation | null;
  sales: GoldSaleEvent[];
  peekMode?: DetailPeekMode;
  isPrivacyMode: boolean;
  husbandName: string;
  wifeName: string;
  canGoPrev: boolean;
  canGoNext: boolean;
  onGoPrev: () => void;
  onGoNext: () => void;
  onClose: () => void;
  onSaveLot: (id: string, patch: Partial<GoldLot>) => boolean;
  onSellLot: (lot: GoldLot) => void;
  onRequestDeleteLot: (lot: GoldLot) => void;
}

export function GoldLotSidePeek({
  evaluation,
  sales,
  peekMode = "CENTER",
  isPrivacyMode,
  husbandName,
  wifeName,
  canGoPrev,
  canGoNext,
  onGoPrev,
  onGoNext,
  onClose,
  onSaveLot,
  onSellLot,
  onRequestDeleteLot,
}: GoldLotSidePeekProps) {
  const lot = evaluation?.lot ?? null;

  const [categoryDraft, setCategoryDraft] = useState<GoldCategory>("NHAN_9999");
  const [brandDraft, setBrandDraft] = useState("");
  const [dateDraft, setDateDraft] = useState("");
  const [qtyDraft, setQtyDraft] = useState("");
  const [buyPriceDraft, setBuyPriceDraft] = useState("");
  const [makingFeeDraft, setMakingFeeDraft] = useState("0");
  const [memberDraft, setMemberDraft] = useState<FamilyMember>("SHARED");
  const [storageDraft, setStorageDraft] = useState<GoldStorageLocation>("HOME_SAFE");
  const [purityDraft, setPurityDraft] = useState("");
  const [serialDraft, setSerialDraft] = useState("");
  const [certificateDraft, setCertificateDraft] = useState("");
  const [storeDraft, setStoreDraft] = useState("");
  const [noteDraft, setNoteDraft] = useState("");
  const [savedBanner, setSavedBanner] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const syncFromLot = useCallback((target: GoldLot | null) => {
    if (!target) return;
    setCategoryDraft(target.category);
    setBrandDraft(target.brand);
    setDateDraft(target.purchaseDate);
    setQtyDraft(String(target.quantityChi));
    setBuyPriceDraft(String(target.unitBuyPricePerChi));
    setMakingFeeDraft(String(target.makingFee || 0));
    setMemberDraft(target.memberId);
    setStorageDraft(target.storageLocation);
    setPurityDraft(target.purityLabel || PURITY_SUGGESTIONS[target.category]);
    setSerialDraft(target.serialNumber || "");
    setCertificateDraft(target.certificateCode || "");
    setStoreDraft(target.storeName || "");
    setNoteDraft(target.invoiceNote || "");
    setFormError(null);
  }, []);

  useEffect(() => {
    syncFromLot(lot);
    setSavedBanner(null);
  }, [lot, syncFromLot]);

  useEffect(() => {
    if (!savedBanner) return;
    const t = window.setTimeout(() => setSavedBanner(null), 2600);
    return () => window.clearTimeout(t);
  }, [savedBanner]);

  const isDirty = useMemo(() => {
    if (!lot) return false;
    return (
      categoryDraft !== lot.category ||
      brandDraft !== lot.brand ||
      dateDraft !== lot.purchaseDate ||
      qtyDraft !== String(lot.quantityChi) ||
      buyPriceDraft !== String(lot.unitBuyPricePerChi) ||
      makingFeeDraft !== String(lot.makingFee || 0) ||
      memberDraft !== lot.memberId ||
      storageDraft !== lot.storageLocation ||
      purityDraft !== (lot.purityLabel || PURITY_SUGGESTIONS[lot.category]) ||
      serialDraft !== (lot.serialNumber || "") ||
      certificateDraft !== (lot.certificateCode || "") ||
      storeDraft !== (lot.storeName || "") ||
      noteDraft !== (lot.invoiceNote || "")
    );
  }, [
    lot,
    categoryDraft,
    brandDraft,
    dateDraft,
    qtyDraft,
    buyPriceDraft,
    makingFeeDraft,
    memberDraft,
    storageDraft,
    purityDraft,
    serialDraft,
    certificateDraft,
    storeDraft,
    noteDraft,
  ]);

  const relatedSales = useMemo(() => {
    if (!lot) return [];
    return sales
      .map((sale) => {
        const alloc = sale.allocations.find((a) => a.lotId === lot.id);
        return alloc ? { sale, alloc } : null;
      })
      .filter(
        (x): x is { sale: GoldSaleEvent; alloc: GoldSaleEvent["allocations"][number] } =>
          x !== null
      );
  }, [lot, sales]);

  const soldAlready = useMemo(() => {
    if (!lot) return 0;
    return Math.max(0, Number((lot.quantityChi - lot.remainingChi).toFixed(4)));
  }, [lot]);

  const handleSave = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!lot) return;
    setFormError(null);

    const rawQty = Number(qtyDraft);
    const buyPrice = Number(buyPriceDraft);
    const makingFee = Math.max(0, Number(makingFeeDraft) || 0);

    if (!Number.isFinite(rawQty) || rawQty <= 0) {
      setFormError("Số lượng (chỉ) phải lớn hơn 0.");
      return;
    }

    const quantityChi = Math.round(rawQty * 1000) / 1000;
    if (quantityChi + 0.0001 < soldAlready) {
      setFormError(
        `Không thể giảm khối lượng gốc dưới ${soldAlready} chỉ vì lô này đã bán bớt phần đó.`
      );
      return;
    }

    if (!Number.isFinite(buyPrice) || buyPrice <= 0) {
      setFormError("Giá mua mỗi chỉ phải lớn hơn 0.");
      return;
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateDraft)) {
      setFormError("Ngày mua không hợp lệ.");
      return;
    }

    const cleanBrand =
      brandDraft.trim() || GOLD_CATEGORY_META[categoryDraft].defaultBrand;
    const nextRemaining = Math.max(0, Number((quantityChi - soldAlready).toFixed(4)));
    const nextStatus: GoldLot["status"] =
      nextRemaining <= 0.0001
        ? "SOLD"
        : soldAlready > 0.0001
        ? "PARTIAL_SOLD"
        : "HOLDING";

    const ok = onSaveLot(lot.id, {
      category: categoryDraft,
      brand: cleanBrand,
      purchaseDate: dateDraft,
      quantityChi,
      remainingChi: nextRemaining,
      status: nextStatus,
      unitBuyPricePerChi: Math.round(buyPrice),
      makingFee: Math.round(makingFee),
      memberId: memberDraft,
      storageLocation: storageDraft,
      purityLabel: purityDraft.trim() || undefined,
      serialNumber: serialDraft.trim() || undefined,
      certificateCode: certificateDraft.trim() || undefined,
      storeName: storeDraft.trim() || undefined,
      invoiceNote: noteDraft.trim() || undefined,
    });

    if (ok) {
      setSavedBanner("Đã lưu hồ sơ lô vàng");
    }
  };

  const lotStatusLabel = lot
    ? lot.status === "SOLD"
      ? "Đã bán hết"
      : lot.status === "PARTIAL_SOLD"
      ? "Đã bán một phần"
      : "Đang nắm giữ"
    : "";

  const subtitleNode = lot ? (
    <>
      <span>{GOLD_CATEGORY_META[lot.category].shortLabel}</span>
      <span>·</span>
      <span>Mua {formatDateVN(lot.purchaseDate)}</span>
      <span>·</span>
      <span className="font-bold text-amber-700 dark:text-amber-300">
        {lotStatusLabel}
      </span>
    </>
  ) : undefined;

  return (
    <TableSidePeekDrawer
      isOpen={Boolean(evaluation)}
      peekMode={peekMode}
      title={lot ? lot.brand : "Chi tiết lô vàng"}
      subtitle={subtitleNode}
      onClose={onClose}
      canGoPrev={canGoPrev}
      canGoNext={canGoNext}
      onGoPrev={onGoPrev}
      onGoNext={onGoNext}
      prevAriaLabel="Lô trước"
      nextAriaLabel="Lô sau"
      closeAriaLabel="Đóng chi tiết lô vàng"
      closeTestId="gold-lot-side-peek-close"
      testId="gold-lot-side-peek"
      isDirty={isDirty}
      onDiscardChanges={() => syncFromLot(lot)}
      savedNotice={savedBanner}
      footerLeft={
        lot ? (
          <div className="flex items-center gap-1.5">
            {lot.remainingChi > 0.0001 && (
              <button
                type="button"
                onClick={() => onSellLot(lot)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200 hover:bg-amber-100 text-xs font-extrabold cursor-pointer"
              >
                <Coins className="w-3.5 h-3.5" />
                <span>Bán lô này</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onRequestDeleteLot(lot)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-bold cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Xóa</span>
            </button>
          </div>
        ) : null
      }
      footerRight={
        lot ? (
          <>
            {isDirty && (
              <button
                type="button"
                onClick={() => syncFromLot(lot)}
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
              data-testid="gold-lot-side-peek-save"
              className="px-3.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 disabled:opacity-45 disabled:cursor-not-allowed text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Lưu thay đổi</span>
            </button>
          </>
        ) : null
      }
    >
      {evaluation && lot && (
        <>
          {/* Read-only Valuation & Audit Metrics */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 inline-flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                <span>Định giá &amp; tồn kho lô vàng</span>
              </span>
              <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300 tabular-nums">
                {GOLD_STORAGE_LABELS[lot.storageLocation]}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700/80">
                <p className="text-[10px] text-slate-500 dark:text-slate-400">
                  Tồn kho hiện tại
                </p>
                <p className="text-sm font-black text-slate-900 dark:text-white tabular-nums mt-0.5">
                  {formatChiWeight(lot.remainingChi, isPrivacyMode)}
                </p>
                {soldAlready > 0.0001 && (
                  <p className="text-[10px] text-slate-400 tabular-nums">
                    Gốc {lot.quantityChi} · Đã bán {soldAlready} chỉ
                  </p>
                )}
              </div>

              <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700/80">
                <p className="text-[10px] text-slate-500 dark:text-slate-400">
                  Giá trị Bid hiện tại
                </p>
                <p className="text-sm font-black text-slate-900 dark:text-white tabular-nums mt-0.5">
                  {formatVNDMasked(evaluation.liquidationValueBid, isPrivacyMode)}
                </p>
                <p className="text-[10px] text-slate-400 tabular-nums">
                  Bid {formatShortVNDMasked(evaluation.currentBidPerChi, isPrivacyMode)}/chỉ
                </p>
              </div>

              <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700/80">
                <p className="text-[10px] text-slate-500 dark:text-slate-400">
                  Giá vốn thực (WAC)
                </p>
                <p className="text-sm font-black text-slate-800 dark:text-slate-200 tabular-nums mt-0.5">
                  {formatShortVNDMasked(evaluation.wacPerChi, isPrivacyMode)}/chỉ
                </p>
                <p className="text-[10px] text-slate-400 tabular-nums">
                  Tổng vốn {formatShortVNDMasked(evaluation.remainingCostBasis, isPrivacyMode)}
                </p>
              </div>

              <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700/80">
                <p className="text-[10px] text-slate-500 dark:text-slate-400">
                  Lãi / Lỗ tạm tính
                </p>
                <p
                  className={`text-sm font-black tabular-nums mt-0.5 ${
                    evaluation.unrealizedPnl >= 0
                      ? "text-emerald-700 dark:text-emerald-400"
                      : "text-rose-600 dark:text-rose-400"
                  }`}
                >
                  {evaluation.unrealizedPnl >= 0 ? "+" : ""}
                  {formatShortVNDMasked(evaluation.unrealizedPnl, isPrivacyMode)}
                </p>
                <p
                  className={`text-[10px] font-bold tabular-nums ${
                    evaluation.unrealizedPnl >= 0
                      ? "text-emerald-600 dark:text-emerald-400"
                      : "text-rose-600 dark:text-rose-400"
                  }`}
                >
                  {evaluation.unrealizedPnlPct >= 0 ? "+" : ""}
                  {evaluation.unrealizedPnlPct}%
                </p>
              </div>
            </div>
          </section>

          {/* Editable Lot Form */}
          <form onSubmit={handleSave} className="space-y-3.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 inline-flex items-center gap-1.5">
                <Pencil className="w-3 h-3" />
                <span>Chỉnh sửa thông tin lô &amp; chứng từ</span>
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

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                  Loại vàng
                </label>
                <select
                  value={categoryDraft}
                  onChange={(e) => {
                    const nextCat = e.target.value as GoldCategory;
                    setCategoryDraft(nextCat);
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold"
                >
                  {GOLD_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {GOLD_CATEGORY_META[cat].label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                  Ngày mua
                </label>
                <input
                  type="date"
                  value={dateDraft}
                  onChange={(e) => setDateDraft(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs tabular-nums"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                Thương hiệu / Tên lô vàng
              </label>
              <input
                type="text"
                value={brandDraft}
                onChange={(e) => setBrandDraft(e.target.value)}
                placeholder={GOLD_CATEGORY_META[categoryDraft].defaultBrand}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold"
              />
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {BRAND_SUGGESTIONS[categoryDraft].map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => setBrandDraft(suggestion)}
                    className={`px-2 py-0.5 rounded border text-[10.5px] font-semibold cursor-pointer transition-colors ${
                      brandDraft === suggestion
                        ? "bg-amber-50 dark:bg-amber-950/50 border-amber-400 dark:border-amber-700 text-amber-800 dark:text-amber-300"
                        : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-amber-300"
                    }`}
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                  Khối lượng gốc (chỉ)
                </label>
                <input
                  type="number"
                  min={Math.max(0.01, soldAlready)}
                  step="0.01"
                  value={qtyDraft}
                  onChange={(e) => setQtyDraft(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold tabular-nums"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                  Giá mua / chỉ (VNĐ)
                </label>
                <input
                  type="number"
                  min={100_000}
                  step={50_000}
                  value={buyPriceDraft}
                  onChange={(e) => setBuyPriceDraft(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold tabular-nums"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                  Tiền công (VNĐ)
                </label>
                <input
                  type="number"
                  min={0}
                  step={50_000}
                  value={makingFeeDraft}
                  onChange={(e) => setMakingFeeDraft(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                  Nơi cất giữ
                </label>
                <select
                  value={storageDraft}
                  onChange={(e) =>
                    setStorageDraft(e.target.value as GoldStorageLocation)
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold"
                >
                  {(Object.keys(GOLD_STORAGE_LABELS) as GoldStorageLocation[]).map(
                    (loc) => (
                      <option key={loc} value={loc}>
                        {GOLD_STORAGE_LABELS[loc]}
                      </option>
                    )
                  )}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                  Người đứng tên / sở hữu
                </label>
                <select
                  value={memberDraft}
                  onChange={(e) => setMemberDraft(e.target.value as FamilyMember)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold"
                >
                  <option value="SHARED">Chung gia đình</option>
                  <option value="HUSBAND">{husbandName}</option>
                  <option value="WIFE">{wifeName}</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                  Số Seri / Vỉ vàng
                </label>
                <input
                  type="text"
                  value={serialDraft}
                  onChange={(e) => setSerialDraft(e.target.value)}
                  placeholder="VD: AB 123456"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                  Mã hóa đơn / Chứng từ
                </label>
                <input
                  type="text"
                  value={certificateDraft}
                  onChange={(e) => setCertificateDraft(e.target.value)}
                  placeholder="VD: HD-PNJ-2026..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                  Cửa hàng / Tiệm vàng
                </label>
                <input
                  type="text"
                  value={storeDraft}
                  onChange={(e) => setStoreDraft(e.target.value)}
                  placeholder="VD: PNJ Nguyễn Văn Linh"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                  Hàm lượng / Tuổi vàng
                </label>
                <input
                  type="text"
                  value={purityDraft}
                  onChange={(e) => setPurityDraft(e.target.value)}
                  placeholder={PURITY_SUGGESTIONS[categoryDraft]}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                Ghi chú hóa đơn / Két chứng từ
              </label>
              <textarea
                rows={2}
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                placeholder="Ghi chú nguồn tiền, vị trí cất giữ cụ thể, điều kiện thu mua lại..."
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs resize-none"
              />
            </div>
          </form>

          {/* Related Sale Allocations */}
          {relatedSales.length > 0 && (
            <section className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 inline-flex items-center gap-1.5">
                <History className="w-3.5 h-3.5" />
                <span>Lịch sử xuất bán từ lô này ({relatedSales.length})</span>
              </span>
              <div className="divide-y divide-slate-200/80 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-800/20">
                {relatedSales.map(({ sale, alloc }) => (
                  <div
                    key={sale.id}
                    className="px-3 py-2 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-slate-800 dark:text-slate-200 truncate">
                        {SALE_PURPOSE_LABELS[sale.purpose]}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                        {formatDateVN(sale.saleDate)} ·{" "}
                        {formatChiWeight(alloc.soldChi, isPrivacyMode)}
                      </p>
                    </div>
                    <span className="font-black text-slate-900 dark:text-white tabular-nums shrink-0">
                      {formatShortVNDMasked(
                        Math.round(alloc.soldChi * sale.unitSellPricePerChi),
                        isPrivacyMode
                      )}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </TableSidePeekDrawer>
  );
}

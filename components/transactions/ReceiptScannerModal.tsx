/**
 * @file ReceiptScannerModal.tsx
 * @description Modal quét bóc tách hóa đơn thông minh + tách danh mục qua Server-side Gemini AI
 */

import React, { useState, useRef, useEffect, useMemo } from "react";
import {
  Camera,
  Upload,
  CheckCircle2,
  Sparkles,
  X,
  RefreshCw,
  AlertCircle,
  Split,
  Maximize2,
  Wallet,
} from "lucide-react";
import {
  parseReceiptWithGemini,
  ParsedReceiptResult,
} from "@/lib/geminiReceiptService";
import { assertAiUploadFileSize, resolveSupportedAiMimeType } from "@/lib/aiFetch";
import { formatVND, formatVNDMasked } from "@/lib/formatters";
import { useFinance, TransactionInput } from "@/context/FinanceContext";
import { useActiveTasks } from "@/context/ActiveTaskContext";
import { FamilyMember, ExpenseScope } from "@/types/finance";
import { useHaptic } from "@/src/hooks/useHaptic";
import { MotionDialog } from "@/components/common/MotionPrimitives";
import { MemberBadge, ScopeBadge } from "@/components/common/MemberBadge";
import { CategoryIcon } from "@/components/common/CategoryIcon";
import { MobileBottomPicker, MobilePickerOption } from "@/components/common/MobileBottomPicker";

interface ReceiptScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApplyReceipt: (result: ParsedReceiptResult) => void;
  onApplyTransactions?: (items: TransactionInput[]) => void;
}

export function ReceiptScannerModal({
  isOpen,
  onClose,
  onApplyReceipt,
  onApplyTransactions,
}: ReceiptScannerModalProps) {
  const { categories, accounts, activePerspective, settings, isPrivacyMode } = useFinance();
  const { startTask, finishTask } = useActiveTasks();
  const haptic = useHaptic();

  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [isImageZoomOpen, setIsImageZoomOpen] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [scanResult, setScanResult] = useState<ParsedReceiptResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Editable review state
  const [editAmount, setEditAmount] = useState<number>(0);
  const [editDate, setEditDate] = useState<string>(new Date().toISOString().slice(0, 10));
  const [editMerchant, setEditMerchant] = useState<string>("");
  const [editCategoryId, setEditCategoryId] = useState<string>("cat_expense_food");
  const [editAccountId, setEditAccountId] = useState<string>("");
  const [editMemberId, setEditMemberId] = useState<FamilyMember>("HUSBAND");
  const [editScope, setEditScope] = useState<ExpenseScope>("FAMILY");
  const [splitByItems, setSplitByItems] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const wasOpenRef = useRef(false);

  const expenseCategories = useMemo(
    () => categories.filter((c) => c.type === "EXPENSE" && !c.isHidden),
    [categories]
  );

  const categoryOptions: MobilePickerOption[] = useMemo(
    () =>
      expenseCategories.map((c) => ({
        value: c.id,
        label: c.name,
        icon: (
          <span
            className="w-5 h-5 rounded-md flex items-center justify-center"
            style={{ backgroundColor: `${c.color}20`, color: c.color }}
          >
            <CategoryIcon name={c.icon} className="w-3.5 h-3.5" />
          </span>
        ),
      })),
    [expenseCategories]
  );

  const accountOptions: MobilePickerOption[] = useMemo(
    () =>
      accounts.map((a) => ({
        value: a.id,
        label: a.name,
        subtitle: a.type === "CREDIT_CARD" ? "Thẻ tín dụng" : "Tài khoản / Ví",
        rightText:
          a.type === "CREDIT_CARD"
            ? `Nợ ${formatVNDMasked(a.currentBalance, isPrivacyMode)}`
            : formatVNDMasked(a.currentBalance, isPrivacyMode),
        icon: <Wallet className="w-4 h-4 text-blue-600 dark:text-blue-400" />,
      })),
    [accounts, isPrivacyMode]
  );

  useEffect(() => {
    if (!isOpen) {
      wasOpenRef.current = false;
      return;
    }
    if (wasOpenRef.current) return;
    wasOpenRef.current = true;

    const defMember: FamilyMember = activePerspective === "WIFE" ? "WIFE" : "HUSBAND";
    setEditMemberId(defMember);
    const preferredAcc =
      accounts.find((a) => a.owner === defMember) || accounts[0];
    if (preferredAcc) setEditAccountId(preferredAcc.id);
  }, [isOpen, activePerspective, accounts]);

  useEffect(() => {
    if (!isOpen || accounts.length === 0) return;
    if (!editAccountId || !accounts.some((a) => a.id === editAccountId)) {
      setEditAccountId(accounts[0].id);
    }
  }, [isOpen, accounts, editAccountId]);

  const hydrateEditableFields = (res: ParsedReceiptResult) => {
    setEditAmount(res.amount);
    setEditDate(res.date || new Date().toISOString().slice(0, 10));
    setEditMerchant(res.merchantName || "");
    setEditCategoryId(res.suggestedCategoryId || expenseCategories[0]?.id || "cat_expense_food");
    setSplitByItems(Boolean(res.items && res.items.length > 1));
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
    if (!file) return;

    setErrorMsg(null);
    setScanResult(null);
    setIsImageZoomOpen(false);

    try {
      assertAiUploadFileSize(file);
      resolveSupportedAiMimeType(file, false);
    } catch (validationErr) {
      haptic.error();
      setErrorMsg(
        validationErr instanceof Error
          ? validationErr.message
          : "Tệp ảnh hóa đơn không hợp lệ."
      );
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setImagePreview(reader.result as string);
    };
    reader.readAsDataURL(file);

    setIsScanning(true);
    startTask("ai-receipt-scan", "Đang đọc hóa đơn bằng AI…", "finance");
    try {
      const result = await parseReceiptWithGemini(file, categories);
      setScanResult(result);
      hydrateEditableFields(result);
      finishTask("ai-receipt-scan", "Đã bóc tách hóa đơn AI");
    } catch (err) {
      finishTask("ai-receipt-scan");
      haptic.error();
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Không thể bóc tách hóa đơn. Vui lòng thử lại với ảnh rõ nét hơn."
      );
    } finally {
      setIsScanning(false);
    }
  };

  const handleReset = () => {
    setImagePreview(null);
    setIsImageZoomOpen(false);
    setScanResult(null);
    setErrorMsg(null);
    setSplitByItems(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleCloseModal = () => {
    onClose();
    handleReset();
  };

  const handleConfirm = () => {
    if (!scanResult) return;

    const targetAccountId = editAccountId || accounts[0]?.id;
    if (!targetAccountId) {
      haptic.error();
      setErrorMsg("Vui lòng tạo ít nhất 1 ví/tài khoản trước khi lưu hóa đơn.");
      return;
    }

    if (
      splitByItems &&
      scanResult.items &&
      scanResult.items.length > 1 &&
      onApplyTransactions
    ) {
      const batch: TransactionInput[] = scanResult.items
        .filter((item) => item.price > 0)
        .map((item) => ({
          amount: Math.round(item.price),
          date: editDate,
          type: "EXPENSE",
          categoryId: item.suggestedCategoryId || editCategoryId,
          accountId: targetAccountId,
          memberId: editMemberId,
          scope: editScope,
          note: `${editMerchant ? editMerchant + ": " : ""}${item.name}`,
        }));
      if (batch.length > 0) {
        onApplyTransactions(batch);
        haptic.success();
        onClose();
        handleReset();
        return;
      }
    }

    if (!Number.isFinite(editAmount) || editAmount <= 0) {
      haptic.error();
      setErrorMsg("Vui lòng nhập tổng tiền hóa đơn hợp lệ lớn hơn 0.");
      return;
    }

    if (onApplyTransactions) {
      onApplyTransactions([
        {
          amount: Math.round(editAmount),
          date: editDate,
          type: "EXPENSE",
          categoryId: editCategoryId,
          accountId: targetAccountId,
          memberId: editMemberId,
          scope: editScope,
          note: `${editMerchant}${scanResult.notes ? " - " + scanResult.notes : ""}`,
        },
      ]);
    } else {
      onApplyReceipt({
        ...scanResult,
        amount: Math.round(editAmount),
        date: editDate,
        merchantName: editMerchant,
        suggestedCategoryId: editCategoryId,
      });
    }

    haptic.success();
    onClose();
    handleReset();
  };

  return (
    <>
      <MotionDialog
        isOpen={isOpen}
        onClose={handleCloseModal}
        zIndexClass="z-[60]"
        mobileVariant="fullscreen"
        backdropClassName="bg-slate-900/60 backdrop-blur-xs"
        panelClassName="w-full max-w-lg bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col max-h-[92dvh]"
        ariaLabel="Quét hóa đơn thông minh"
      >
        {/* Header with Safe-Area Top */}
        <div className="flex items-center justify-between px-4 sm:px-5 pt-[calc(0.875rem+env(safe-area-inset-top,0px))] sm:pt-4 pb-3.5 border-b border-slate-100 dark:border-slate-800 bg-[#F6F8FB] dark:bg-slate-800/80 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-600 to-blue-600 flex items-center justify-center text-white shadow-xs shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-extrabold text-slate-800 dark:text-slate-100 truncate">
                Quét Hóa Đơn Thông Minh
              </h3>
              <p className="text-[11px] text-blue-600 dark:text-blue-400 font-semibold truncate">
                Gemini Vision AI · Server-Side OCR
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleCloseModal}
            aria-label="Đóng quét hóa đơn"
            className="w-11 h-11 rounded-xl flex items-center justify-center text-slate-500 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {!imagePreview && (
            <div
              onClick={() => fileInputRef.current?.click()}
              className="border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-blue-500 dark:hover:border-blue-400 rounded-2xl p-8 flex flex-col items-center justify-center gap-3 bg-slate-50/70 dark:bg-slate-800/60 hover:bg-blue-50/30 dark:hover:bg-blue-500/10 transition-all cursor-pointer group"
            >
              <div className="w-14 h-14 rounded-2xl bg-blue-100 dark:bg-blue-500/20 text-blue-600 dark:text-blue-400 flex items-center justify-center group-hover:scale-105 transition-transform shadow-xs">
                <Camera className="w-7 h-7" />
              </div>
              <div className="text-center">
                <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
                  Chụp ảnh hoặc tải hóa đơn lên
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Hỗ trợ bóc tách từng món hàng & tách danh mục tự động
                </p>
              </div>
              <button
                type="button"
                className="mt-2 min-h-[44px] px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-xs transition-all pointer-events-none"
              >
                <Upload className="w-4 h-4" />
                Chọn ảnh hóa đơn
              </button>
            </div>
          )}

          {imagePreview && (
            <div className="space-y-3.5">
              {/* Compact Thumbnail Strip once OCR finishes; full preview while scanning or on error */}
              {scanResult && !isScanning ? (
                <div className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700">
                  <button
                    type="button"
                    onClick={() => setIsImageZoomOpen(true)}
                    className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer group"
                  >
                    <img
                      src={imagePreview}
                      alt="Ảnh hóa đơn thu gọn"
                      className="w-12 h-12 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                    />
                    <div className="min-w-0">
                      <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">
                          {scanResult.isDemoFallback
                            ? "Bóc tách mẫu offline"
                            : "Bóc tách thành công bằng AI"}
                        </span>
                      </span>
                      <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block mt-0.5 tabular-nums">
                        Độ tin cậy {Math.round(scanResult.confidence * 100)}% · Chạm để xem ảnh gốc
                      </span>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsImageZoomOpen(true)}
                    className="min-h-[40px] px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                    <span>Xem ảnh</span>
                  </button>
                </div>
              ) : (
                <div className="relative rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-900 max-h-52 flex items-center justify-center">
                  <img
                    src={imagePreview}
                    alt="Hóa đơn"
                    className="w-full h-auto object-contain max-h-52 opacity-90"
                  />
                  {isScanning && (
                    <div className="absolute inset-0 bg-slate-950/70 backdrop-blur-2xs flex flex-col items-center justify-center text-white gap-2.5 p-4 text-center">
                      <RefreshCw className="w-8 h-8 text-blue-400 animate-spin" />
                      <p className="text-xs font-bold text-slate-100">
                        Gemini Vision AI đang đọc hóa đơn...
                      </p>
                      <p className="text-[11px] text-slate-300">
                        Đang nhận diện số tiền, cửa hàng & tách món hàng
                      </p>
                    </div>
                  )}
                </div>
              )}

              {errorMsg && (
                <div className="p-3 bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 rounded-xl flex items-center gap-2 text-rose-700 dark:text-rose-300 text-xs font-semibold">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {scanResult && !isScanning && (
                <div className="space-y-3.5">
                  {/* Review & Edit Fields — 1-col on narrow mobile, 2-col on >= sm */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="min-w-0">
                      <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block mb-1">
                        Tổng tiền (VNĐ)
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={editAmount > 0 ? editAmount.toLocaleString("vi-VN") : ""}
                        onChange={(e) => {
                          const raw = e.target.value.replace(/[^0-9]/g, "");
                          setEditAmount(raw ? parseInt(raw, 10) : 0);
                        }}
                        placeholder="0"
                        className="w-full min-w-0 min-h-[44px] bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-base sm:text-sm font-black tabular-nums text-rose-600 dark:text-rose-400 outline-none focus:border-blue-500"
                      />
                    </div>

                    <div className="min-w-0">
                      <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block mb-1">
                        Ngày phát sinh
                      </label>
                      <input
                        type="date"
                        value={editDate}
                        onChange={(e) => setEditDate(e.target.value)}
                        className="w-full max-w-full min-w-0 min-h-[44px] bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-base sm:text-sm font-bold tabular-nums text-slate-700 dark:text-slate-100 dark:[color-scheme:dark] outline-none focus:border-blue-500"
                      />
                    </div>

                    <div className="sm:col-span-2 min-w-0">
                      <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block mb-1">
                        Cửa hàng / Nội dung
                      </label>
                      <input
                        type="text"
                        value={editMerchant}
                        onChange={(e) => setEditMerchant(e.target.value)}
                        className="w-full min-w-0 min-h-[44px] bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-base sm:text-sm font-bold text-slate-800 dark:text-slate-100 outline-none focus:border-blue-500"
                      />
                    </div>

                    <div className="min-w-0">
                      <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block mb-1">
                        Danh mục chính
                      </label>
                      <MobileBottomPicker
                        title="Chọn danh mục chính"
                        value={editCategoryId}
                        options={categoryOptions}
                        onChange={(val) => setEditCategoryId(val)}
                        zIndexClass="z-[70]"
                      />
                    </div>

                    <div className="min-w-0">
                      <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block mb-1">
                        Ví / Thẻ thanh toán
                      </label>
                      <MobileBottomPicker
                        title="Chọn ví / thẻ thanh toán"
                        value={editAccountId}
                        options={accountOptions}
                        onChange={(val) => setEditAccountId(val)}
                        zIndexClass="z-[70]"
                      />
                    </div>

                    {/* Full-Width Member Selector (No Truncation) */}
                    <div className="sm:col-span-2 min-w-0">
                      <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block mb-1">
                        Thành viên thực hiện
                      </label>
                      <div className="grid grid-cols-3 gap-2">
                        <button
                          type="button"
                          onClick={() => setEditMemberId("HUSBAND")}
                          className={`min-h-[44px] py-2 rounded-xl font-bold border text-xs flex items-center justify-center px-2 cursor-pointer transition-colors ${
                            editMemberId === "HUSBAND"
                              ? "bg-blue-600 text-white border-blue-600"
                              : "bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                          }`}
                        >
                          <MemberBadge
                            member="HUSBAND"
                            husbandName={settings.husbandName}
                            size="xs"
                            inheritColor={editMemberId === "HUSBAND"}
                          />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditMemberId("WIFE")}
                          className={`min-h-[44px] py-2 rounded-xl font-bold border text-xs flex items-center justify-center px-2 cursor-pointer transition-colors ${
                            editMemberId === "WIFE"
                              ? "bg-emerald-600 text-white border-emerald-600"
                              : "bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                          }`}
                        >
                          <MemberBadge
                            member="WIFE"
                            wifeName={settings.wifeName}
                            size="xs"
                            inheritColor={editMemberId === "WIFE"}
                          />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditMemberId("SHARED")}
                          className={`min-h-[44px] py-2 rounded-xl font-bold border text-xs flex items-center justify-center px-2 cursor-pointer transition-colors ${
                            editMemberId === "SHARED"
                              ? "bg-amber-600 text-white border-amber-600"
                              : "bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                          }`}
                        >
                          <MemberBadge
                            member="SHARED"
                            sharedLabel="Cả hai"
                            size="xs"
                            inheritColor={editMemberId === "SHARED"}
                          />
                        </button>
                      </div>
                    </div>

                    {/* Full-Width Scope Selector */}
                    <div className="sm:col-span-2 min-w-0">
                      <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block mb-1">
                        Phạm vi chi
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setEditScope("FAMILY")}
                          className={`min-h-[44px] py-2 rounded-xl font-bold border text-xs flex items-center justify-center px-2 cursor-pointer transition-colors ${
                            editScope === "FAMILY"
                              ? "bg-blue-50 dark:bg-blue-500/20 text-blue-700 dark:text-blue-300 border-blue-500"
                              : "bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                          }`}
                        >
                          <ScopeBadge
                            scope="SHARED"
                            label="Quỹ chung"
                            size="xs"
                            inheritColor={editScope === "FAMILY"}
                          />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditScope("PERSONAL")}
                          className={`min-h-[44px] py-2 rounded-xl font-bold border text-xs flex items-center justify-center px-2 cursor-pointer transition-colors ${
                            editScope === "PERSONAL"
                              ? "bg-purple-50 dark:bg-purple-500/20 text-purple-700 dark:text-purple-300 border-purple-500"
                              : "bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                          }`}
                        >
                          <ScopeBadge
                            scope="PRIVATE"
                            label="Cá nhân"
                            size="xs"
                            inheritColor={editScope === "PERSONAL"}
                          />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Itemized Breakdown & Split Toggle */}
                  {scanResult.items && scanResult.items.length > 0 && (
                    <div className="pt-3 border-t border-slate-200 dark:border-slate-700 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                          Chi tiết món hàng ({scanResult.items.length})
                        </span>
                        {scanResult.items.length > 1 && onApplyTransactions && (
                          <button
                            type="button"
                            onClick={() => setSplitByItems((v) => !v)}
                            className={`min-h-[36px] flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                              splitByItems
                                ? "bg-indigo-600 text-white border-indigo-600"
                                : "bg-white dark:bg-slate-900 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-500/40"
                            }`}
                          >
                            <Split className="w-3.5 h-3.5" />
                            <span>{splitByItems ? "Đang tách từng GD" : "Tách theo món"}</span>
                          </button>
                        )}
                      </div>
                      <div className="space-y-1.5 max-h-36 overflow-y-auto">
                        {scanResult.items.map((item, idx) => {
                          const itemCat = categories.find(
                            (c) => c.id === (item.suggestedCategoryId || editCategoryId)
                          );
                          return (
                            <div
                              key={idx}
                              className="flex items-center justify-between gap-2 text-xs bg-slate-50 dark:bg-slate-800/70 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700"
                            >
                              <span className="text-slate-700 dark:text-slate-200 font-medium truncate">
                                {item.name}
                                {itemCat && (
                                  <span className="ml-1.5 text-[11px] text-blue-600 dark:text-blue-400 font-semibold">
                                    ({itemCat.name})
                                  </span>
                                )}
                              </span>
                              <span className="font-bold text-slate-800 dark:text-slate-100 shrink-0 tabular-nums">
                                {formatVND(item.price)}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileSelect}
            accept="image/*"
            capture="environment"
            className="hidden"
          />
        </div>

        {/* Sticky Footer with Safe-Area Bottom */}
        <div className="px-4 sm:px-5 pt-3 pb-[calc(0.875rem+env(safe-area-inset-bottom,0px))] sm:pb-3.5 bg-slate-50 dark:bg-slate-800/80 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2.5 shrink-0">
          {imagePreview ? (
            <>
              <button
                type="button"
                onClick={handleReset}
                disabled={isScanning}
                className="min-h-[44px] px-4 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer shrink-0 disabled:opacity-50"
              >
                Chụp lại
              </button>
              <button
                type="button"
                onClick={handleConfirm}
                disabled={!scanResult || isScanning}
                className="flex-1 min-h-[44px] py-2.5 px-4 bg-blue-600 hover:bg-blue-700 active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none text-white text-xs sm:text-sm font-bold rounded-xl transition-all shadow-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span className="truncate">
                  {splitByItems && scanResult?.items && scanResult.items.length > 1
                    ? `Lưu ${scanResult.items.length} giao dịch tách món`
                    : "Xác nhận & Lưu giao dịch"}
                </span>
              </button>
            </>
          ) : (
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mx-auto text-center">
              Chụp rõ hóa đơn có số tiền và tên cửa hàng để AI nhận diện chuẩn xác nhất.
            </p>
          )}
        </div>
      </MotionDialog>

      {/* Lightbox xem ảnh gốc */}
      {isImageZoomOpen && imagePreview && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Xem ảnh hóa đơn phóng to"
          onClick={() => setIsImageZoomOpen(false)}
          className="fixed inset-0 z-[80] bg-black/90 flex flex-col items-center justify-center p-4 pt-safe pb-safe"
        >
          <div className="w-full max-w-lg flex justify-end mb-2">
            <button
              type="button"
              onClick={() => setIsImageZoomOpen(false)}
              aria-label="Đóng xem ảnh phóng to"
              className="w-11 h-11 rounded-full bg-white/15 text-white flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <img
            src={imagePreview}
            alt="Ảnh hóa đơn gốc"
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-[82dvh] object-contain rounded-xl"
          />
        </div>
      )}
    </>
  );
}

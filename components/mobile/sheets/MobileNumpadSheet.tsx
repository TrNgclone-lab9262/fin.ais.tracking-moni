"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
import {
  Delete,
  AlertCircle,
  Camera,
  Sparkles,
  Loader2,
  Wallet,
  ArrowLeftRight,
  ChevronUp,
  Keyboard,
  MessageSquareText,
  ClipboardPaste,
  CheckCircle2,
} from "lucide-react";
import { useFinance } from "@/context/FinanceContext";
import { FamilyMember, ExpenseScope, TransactionType } from "@/types/finance";
import { ReceiptScannerModal } from "@/components/transactions/ReceiptScannerModal";
import { ParsedReceiptResult, parseNaturalLanguageTransactions } from "@/lib/geminiReceiptService";
import { parseBankSmsMessages, ParsedBankSmsTransaction } from "@/lib/bankSmsParser";
import { formatVNDMasked } from "@/lib/formatters";
import { useHaptic } from "@/src/hooks/useHaptic";
import { MotionSheet } from "@/components/common/MotionPrimitives";
import { MemberBadge, ScopeBadge } from "@/components/common/MemberBadge";
import { CategoryIcon } from "@/components/common/CategoryIcon";
import { MobileBottomPicker, MobilePickerOption } from "@/components/common/MobileBottomPicker";

interface MobileNumpadSheetProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

export function MobileNumpadSheet({
  isOpen,
  onClose,
  onSuccess,
}: MobileNumpadSheetProps) {
  const {
    accounts,
    categories,
    addTransaction,
    addTransactionsBatch,
    activePerspective,
    settings,
    isPrivacyMode,
  } = useFinance();
  const haptic = useHaptic();

  const [type, setType] = useState<TransactionType>("EXPENSE");
  const [numericAmount, setNumericAmount] = useState<number>(0);
  const [categoryId, setCategoryId] = useState<string>("");
  const [accountId, setAccountId] = useState<string>("");
  const [toAccountId, setToAccountId] = useState<string>("");
  const [memberId, setMemberId] = useState<FamilyMember>("HUSBAND");
  const [scope, setScope] = useState<ExpenseScope>("FAMILY");
  const [note, setNote] = useState<string>("");
  const [date, setDate] = useState<string>(new Date().toISOString().slice(0, 10));
  const [error, setError] = useState<string | null>(null);
  const [isScannerOpen, setIsScannerOpen] = useState<boolean>(false);
  const [isParsingAi, setIsParsingAi] = useState<boolean>(false);
  const [isNoteFocused, setIsNoteFocused] = useState<boolean>(false);
  const [isSmsOpen, setIsSmsOpen] = useState<boolean>(false);
  const [smsText, setSmsText] = useState<string>("");

  const wasOpenRef = useRef(false);
  const noteInputRef = useRef<HTMLInputElement>(null);

  const handleApplyReceipt = (receipt: ParsedReceiptResult) => {
    setNumericAmount(receipt.amount);
    if (receipt.date) setDate(receipt.date);
    setType("EXPENSE");
    if (receipt.suggestedCategoryId) {
      setCategoryId(receipt.suggestedCategoryId);
    }
    const combinedNote = receipt.merchantName + (receipt.notes ? ` - ${receipt.notes}` : "");
    setNote(combinedNote);
  };

  useEffect(() => {
    if (!isOpen) {
      wasOpenRef.current = false;
      setIsNoteFocused(false);
      setIsSmsOpen(false);
      setSmsText("");
      return;
    }
    if (wasOpenRef.current) return;
    wasOpenRef.current = true;

    setType("EXPENSE");
    setNumericAmount(0);
    setNote("");
    setDate(new Date().toISOString().slice(0, 10));
    setError(null);
    setIsNoteFocused(false);
    setIsSmsOpen(false);
    setSmsText("");

    const defMember: FamilyMember = activePerspective === "WIFE" ? "WIFE" : "HUSBAND";
    setMemberId(defMember);

    const preferredAccount =
      activePerspective === "WIFE"
        ? accounts.find((a) => a.owner === "WIFE") || accounts[0]
        : accounts.find((a) => a.owner === "HUSBAND") || accounts[0];

    if (preferredAccount) {
      setAccountId(preferredAccount.id);
      const second = accounts.find((a) => a.id !== preferredAccount.id);
      setToAccountId(second ? second.id : "");
    } else {
      setAccountId("");
      setToAccountId("");
    }
  }, [isOpen, activePerspective, accounts]);

  useEffect(() => {
    if (!isOpen || accounts.length === 0) return;
    const validSrc = accounts.some((a) => a.id === accountId) ? accountId : accounts[0].id;
    if (validSrc !== accountId) {
      setAccountId(validSrc);
    }
    if (!toAccountId || toAccountId === validSrc || !accounts.some((a) => a.id === toAccountId)) {
      const other = accounts.find((a) => a.id !== validSrc);
      if (other && other.id !== toAccountId) {
        setToAccountId(other.id);
      }
    }
  }, [isOpen, accounts, accountId, toAccountId]);

  const availableCategories = useMemo(
    () => categories.filter((c) => c.type === type && !c.isHidden),
    [categories, type]
  );

  useEffect(() => {
    if (availableCategories.length > 0 && !availableCategories.some((c) => c.id === categoryId)) {
      setCategoryId(availableCategories[0].id);
    }
  }, [type, availableCategories, categoryId]);

  const accountOptions: MobilePickerOption[] = useMemo(
    () =>
      accounts.map((acc) => ({
        value: acc.id,
        label: acc.name,
        subtitle:
          acc.type === "CREDIT_CARD"
            ? "Thẻ tín dụng"
            : acc.type === "CASH"
              ? "Tiền mặt"
              : acc.type === "E_WALLET"
                ? "Ví điện tử"
                : "Ngân hàng",
        rightText:
          acc.type === "CREDIT_CARD"
            ? `Nợ ${formatVNDMasked(acc.currentBalance, isPrivacyMode)}`
            : formatVNDMasked(acc.currentBalance, isPrivacyMode),
        icon: <Wallet className="w-4 h-4 text-blue-600 dark:text-blue-400" />,
      })),
    [accounts, isPrivacyMode]
  );

  const toAccountOptions: MobilePickerOption[] = useMemo(
    () =>
      accounts
        .filter((a) => a.id !== accountId)
        .map((acc) => ({
          value: acc.id,
          label: acc.name,
          subtitle: "Tài khoản nhận",
          rightText: formatVNDMasked(acc.currentBalance, isPrivacyMode),
          icon: <ArrowLeftRight className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />,
        })),
    [accounts, accountId, isPrivacyMode]
  );

  const categoryOptions: MobilePickerOption[] = useMemo(
    () =>
      availableCategories.map((cat) => ({
        value: cat.id,
        label: cat.name,
        icon: (
          <span
            className="w-5 h-5 rounded-md flex items-center justify-center"
            style={{
              backgroundColor: `${cat.color}20`,
              color: cat.color,
            }}
          >
            <CategoryIcon name={cat.icon} className="w-3.5 h-3.5" />
          </span>
        ),
      })),
    [availableCategories]
  );

  const parsedSmsList = useMemo<ParsedBankSmsTransaction[]>(() => {
    if (!smsText.trim()) return [];
    return parseBankSmsMessages(smsText, accounts, categories, memberId, date);
  }, [smsText, accounts, categories, memberId, date]);

  const applyParsedSmsSingle = (item: ParsedBankSmsTransaction) => {
    setType(item.type);
    setNumericAmount(item.amount);
    setDate(item.date);
    setAccountId(item.accountId);
    if (item.toAccountId) setToAccountId(item.toAccountId);
    setCategoryId(item.categoryId);
    setMemberId(item.memberId);
    setScope(item.scope);
    setNote(item.note);
    setIsSmsOpen(false);
    setError(null);
    haptic.success();
  };

  const applyParsedSmsBatch = (items: ParsedBankSmsTransaction[]) => {
    if (items.length === 0) return;
    addTransactionsBatch(
      items.map((item) => ({
        amount: item.amount,
        date: item.date,
        type: item.type,
        categoryId: item.categoryId,
        accountId: item.accountId,
        toAccountId: item.toAccountId,
        memberId: item.memberId,
        scope: item.scope,
        note: item.note,
      }))
    );
    haptic.success();
    if (onSuccess) onSuccess();
    onClose();
  };

  const handleOpenSmsPanel = async () => {
    const nextOpen = !isSmsOpen;
    setIsSmsOpen(nextOpen);
    setIsNoteFocused(false);
    setError(null);
    if (nextOpen && !smsText.trim() && typeof navigator !== "undefined" && navigator.clipboard?.readText) {
      try {
        const clip = await navigator.clipboard.readText();
        if (clip && clip.trim()) {
          setSmsText(clip.trim());
        }
      } catch {
        // Safari/iOS có thể yêu cầu chạm nút Dán thủ công nếu chưa cấp quyền Clipboard
      }
    }
  };

  const handlePasteClipboard = async () => {
    if (typeof navigator === "undefined" || !navigator.clipboard?.readText) return;
    try {
      const clip = await navigator.clipboard.readText();
      if (clip && clip.trim()) {
        setSmsText(clip.trim());
        haptic.light();
      }
    } catch {
      setError("Chạm giữ vào ô bên dưới rồi chọn Dán để nhập tin nhắn SMS.");
    }
  };

  const handleDigit = (digit: string) => {
    if (error) setError(null);
    if (numericAmount === 0) {
      setNumericAmount(parseInt(digit, 10));
    } else {
      const nextStr = numericAmount.toString() + digit;
      if (nextStr.length <= 11) {
        setNumericAmount(parseInt(nextStr, 10));
      }
    }
  };

  const handleBackspace = () => {
    const s = numericAmount.toString();
    if (s.length <= 1) {
      setNumericAmount(0);
    } else {
      setNumericAmount(parseInt(s.slice(0, -1), 10));
    }
  };

  const handleClear = () => {
    setNumericAmount(0);
  };

  const handleAppendZeros = () => {
    if (numericAmount > 0) {
      const next = numericAmount * 1000;
      if (next.toString().length <= 12) {
        setNumericAmount(next);
      }
    }
  };

  const handleAddQuick = (delta: number) => {
    if (error) setError(null);
    setNumericAmount((prev) => prev + delta);
  };

  const handleSave = () => {
    if (numericAmount <= 0) {
      haptic.error();
      setError("Vui lòng nhập số tiền lớn hơn 0");
      return;
    }

    const resolvedAccId = accountId || accounts[0]?.id;
    if (!resolvedAccId) {
      haptic.error();
      setError("Vui lòng tạo ví/tài khoản trước khi ghi giao dịch.");
      return;
    }

    if (type === "TRANSFER" && (!toAccountId || toAccountId === resolvedAccId)) {
      haptic.error();
      setError("Vui lòng chọn ví đích khác ví nguồn để chuyển khoản.");
      return;
    }

    try {
      addTransaction({
        amount: numericAmount,
        date: date || new Date().toISOString().split("T")[0],
        type,
        categoryId: type === "TRANSFER" ? "cat_expense_other" : categoryId || "cat_expense_food",
        accountId: resolvedAccId,
        toAccountId: type === "TRANSFER" ? toAccountId : undefined,
        memberId,
        scope,
        note: note.trim() || undefined,
      });

      haptic.success();
      if (onSuccess) onSuccess();
      onClose();
    } catch {
      haptic.error();
      setError("Lỗi khi ghi nhận giao dịch!");
    }
  };

  const isExpense = type === "EXPENSE";

  return (
    <>
      <MotionSheet
        isOpen={isOpen}
        onClose={onClose}
        zIndexClass="z-[55]"
        panelClassName="w-full max-w-lg mx-auto bg-white dark:bg-slate-900 rounded-t-[28px] shadow-2xl border-t border-slate-200 dark:border-slate-800 px-4 pt-2.5 pb-[calc(1rem+env(safe-area-inset-bottom,0px))] space-y-2.5 max-h-[94dvh] overflow-y-auto flex flex-col select-none"
        ariaLabel="Ghi chép giao dịch nhanh"
      >
        {/* Drag Handle */}
        <div
          aria-hidden="true"
          className="w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-700 mx-auto shrink-0"
        />

        {/* Header Bar: Clear Hierarchy (Secondary Quét vs Single Primary Lưu GD) */}
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] px-3 rounded-xl text-xs font-bold text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition-colors"
          >
            Hủy
          </button>

          <div className="flex items-center gap-2 min-w-0">
            <h3 className="text-sm sm:text-base font-extrabold text-[#0F172A] dark:text-slate-100 truncate">
              Ghi Chép Nhanh
            </h3>
            <button
              type="button"
              onClick={() => setIsScannerOpen(true)}
              className="min-h-[38px] inline-flex items-center gap-1 px-2.5 py-1 bg-indigo-50 dark:bg-indigo-500/15 hover:bg-indigo-100 dark:hover:bg-indigo-500/25 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-500/30 rounded-xl text-xs font-bold transition-all active:scale-95 cursor-pointer shrink-0"
              title="Quét hóa đơn bằng Gemini AI"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>Quét</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleSave}
            className="min-h-[44px] text-xs font-extrabold bg-[#2563EB] text-white px-4 py-2 rounded-xl shadow-sm hover:bg-blue-700 transition-all tap-spring cursor-pointer shrink-0"
          >
            Lưu GD
          </button>
        </div>

        {error && (
          <div className="p-2.5 bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs font-semibold rounded-xl flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Member & Scope Separated Clearly (No "Chung | Chung" Ambiguity) */}
        <div className="space-y-1.5">
          <div className="grid grid-cols-3 gap-1.5 text-xs">
            <button
              type="button"
              onClick={() => setMemberId("HUSBAND")}
              className={`min-h-[38px] py-1.5 px-2 rounded-xl font-bold border transition-all flex items-center justify-center truncate cursor-pointer ${
                memberId === "HUSBAND"
                  ? "bg-blue-50 dark:bg-blue-500/15 border-blue-600 text-blue-700 dark:text-blue-300"
                  : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
              }`}
            >
              <MemberBadge
                member="HUSBAND"
                husbandName={settings.husbandName}
                size="xs"
                inheritColor={memberId === "HUSBAND"}
              />
            </button>

            <button
              type="button"
              onClick={() => setMemberId("WIFE")}
              className={`min-h-[38px] py-1.5 px-2 rounded-xl font-bold border transition-all flex items-center justify-center truncate cursor-pointer ${
                memberId === "WIFE"
                  ? "bg-rose-50 dark:bg-rose-500/15 border-rose-500 text-rose-700 dark:text-rose-300"
                  : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
              }`}
            >
              <MemberBadge
                member="WIFE"
                wifeName={settings.wifeName}
                size="xs"
                inheritColor={memberId === "WIFE"}
              />
            </button>

            <button
              type="button"
              onClick={() => setMemberId("SHARED")}
              className={`min-h-[38px] py-1.5 px-2 rounded-xl font-bold border transition-all flex items-center justify-center truncate cursor-pointer ${
                memberId === "SHARED"
                  ? "bg-amber-50 dark:bg-amber-500/15 border-amber-500 text-amber-700 dark:text-amber-300"
                  : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
              }`}
            >
              <MemberBadge
                member="SHARED"
                sharedLabel="Cả hai"
                size="xs"
                inheritColor={memberId === "SHARED"}
              />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-1.5 text-xs">
            <button
              type="button"
              onClick={() => setScope("FAMILY")}
              className={`min-h-[36px] py-1 px-2.5 rounded-xl font-bold border transition-all flex items-center justify-center cursor-pointer ${
                scope === "FAMILY"
                  ? "bg-emerald-50 dark:bg-emerald-500/15 border-emerald-600 text-emerald-700 dark:text-emerald-300"
                  : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
              }`}
            >
              <ScopeBadge
                scope="SHARED"
                label="Quỹ chung"
                size="xs"
                inheritColor={scope === "FAMILY"}
              />
            </button>

            <button
              type="button"
              onClick={() => setScope("PERSONAL")}
              className={`min-h-[36px] py-1 px-2.5 rounded-xl font-bold border transition-all flex items-center justify-center cursor-pointer ${
                scope === "PERSONAL"
                  ? "bg-purple-50 dark:bg-purple-500/15 border-purple-500 text-purple-700 dark:text-purple-300"
                  : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
              }`}
            >
              <ScopeBadge
                scope="PRIVATE"
                label="Cá nhân"
                size="xs"
                inheritColor={scope === "PERSONAL"}
              />
            </button>
          </div>
        </div>

        {/* Type Switcher */}
        <div className="grid grid-cols-3 gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl text-xs font-bold">
          <button
            type="button"
            onClick={() => setType("EXPENSE")}
            className={`min-h-[36px] py-1.5 rounded-lg transition-all cursor-pointer ${
              type === "EXPENSE" ? "bg-rose-600 text-white shadow-xs" : "text-slate-600 dark:text-slate-300"
            }`}
          >
            Chi tiêu
          </button>
          <button
            type="button"
            onClick={() => setType("INCOME")}
            className={`min-h-[36px] py-1.5 rounded-lg transition-all cursor-pointer ${
              type === "INCOME" ? "bg-emerald-600 text-white shadow-xs" : "text-slate-600 dark:text-slate-300"
            }`}
          >
            Thu nhập
          </button>
          <button
            type="button"
            onClick={() => setType("TRANSFER")}
            className={`min-h-[36px] py-1.5 rounded-lg transition-all cursor-pointer ${
              type === "TRANSFER" ? "bg-blue-600 text-white shadow-xs" : "text-slate-600 dark:text-slate-300"
            }`}
          >
            Chuyển ví
          </button>
        </div>

        {/* Amount Display (Tap while typing note to return to numpad) */}
        <div
          onClick={() => {
            if (isNoteFocused) {
              noteInputRef.current?.blur();
              setIsNoteFocused(false);
            }
          }}
          className={`bg-[#F8FAFC] dark:bg-slate-800/80 border border-[#E2E8F0] dark:border-slate-700 rounded-xl px-3 py-2.5 text-center ${
            isNoteFocused ? "cursor-pointer" : ""
          }`}
        >
          <span className="text-[10px] font-bold text-slate-400 dark:text-slate-400 uppercase tracking-widest block">
            Số tiền giao dịch
          </span>
          <div
            className={`text-2xl sm:text-3xl font-black tracking-tight tabular-nums ${
              isExpense ? "text-[#BE123C] dark:text-rose-400" : "text-[#047857] dark:text-emerald-400"
            }`}
          >
            {numericAmount > 0 ? (
              <>
                {isExpense ? "-" : "+"} {numericAmount.toLocaleString("vi-VN")} ₫
              </>
            ) : (
              <span className="text-slate-300 dark:text-slate-600">0 ₫</span>
            )}
          </div>
        </div>

        {/* Account & Category Custom Bottom Pickers (Zero Truncation) */}
        <div className="grid grid-cols-2 gap-2">
          <MobileBottomPicker
            title={type === "TRANSFER" ? "Chọn ví nguồn" : "Chọn ví / thẻ thanh toán"}
            value={accountId}
            options={accountOptions}
            onChange={(val) => setAccountId(val)}
            placeholder="Chọn ví"
            zIndexClass="z-[70]"
          />

          {type === "TRANSFER" ? (
            <MobileBottomPicker
              title="Chọn ví nhận"
              value={toAccountId}
              options={toAccountOptions}
              onChange={(val) => setToAccountId(val)}
              placeholder="Ví nhận"
              zIndexClass="z-[70]"
            />
          ) : (
            <MobileBottomPicker
              title="Chọn danh mục"
              value={categoryId}
              options={categoryOptions}
              onChange={(val) => setCategoryId(val)}
              placeholder="Danh mục"
              zIndexClass="z-[70]"
            />
          )}
        </div>

        {/* Note Input + AI Parse (16px font on mobile to prevent iOS zoom) */}
        <div className="flex gap-1.5 items-center">
          <input
            ref={noteInputRef}
            type="text"
            value={note}
            onFocus={() => {
              setIsSmsOpen(false);
              setIsNoteFocused(true);
            }}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Ghi chú nhanh (VD: Cafe 55k bằng ACB)..."
            className="flex-1 min-w-0 min-h-[44px] bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-base sm:text-xs text-slate-800 dark:text-slate-100 outline-none focus:border-blue-500"
          />
          <button
            type="button"
            onClick={() => void handleOpenSmsPanel()}
            data-testid="mobile-numpad-sms-toggle-btn"
            className={`min-h-[44px] px-2.5 rounded-xl border text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0 tap-spring ${
              isSmsOpen
                ? "bg-emerald-600 border-emerald-600 text-white"
                : "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30"
            }`}
            title="Dán tin nhắn biến động số dư ngân hàng"
          >
            <MessageSquareText className="w-3.5 h-3.5" />
            <span>SMS</span>
          </button>
          <button
            type="button"
            disabled={isParsingAi || !note.trim()}
            onMouseDown={(e) => e.preventDefault()}
            onClick={async () => {
              if (!note.trim()) return;
              setIsParsingAi(true);
              setError(null);
              try {
                const list = await parseNaturalLanguageTransactions(note, accounts, categories, memberId);
                if (list.length > 0) {
                  const first = list[0];
                  setType(first.type);
                  setNumericAmount(first.amount);
                  setCategoryId(first.categoryId);
                  setAccountId(first.accountId);
                  setMemberId(first.memberId);
                  setScope(first.scope);
                  noteInputRef.current?.blur();
                  setIsNoteFocused(false);
                } else {
                  setError("Chưa nhận diện được số tiền từ câu nhập. VD: 'Cafe 55k bằng ACB'");
                }
              } catch (err) {
                haptic.error();
                setError(
                  err instanceof Error
                    ? err.message
                    : "Không thể phân tích câu giao dịch bằng AI lúc này."
                );
              } finally {
                setIsParsingAi(false);
              }
            }}
            className="min-h-[44px] px-3 rounded-xl bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-500/30 text-xs font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50 shrink-0"
          >
            {isParsingAi ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
            <span>AI</span>
          </button>
        </div>

        {/* Bank SMS Paste Drawer */}
        {isSmsOpen ? (
          <div
            data-testid="mobile-numpad-sms-drawer"
            className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/60 space-y-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-emerald-900 dark:text-emerald-200">
                Dán SMS / Thông báo ngân hàng
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void handlePasteClipboard()}
                  className="min-h-[34px] px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer tap-spring"
                >
                  <ClipboardPaste className="w-3.5 h-3.5" />
                  <span>Dán bộ nhớ tạm</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsSmsOpen(false)}
                  className="min-h-[34px] px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[11px] font-bold cursor-pointer"
                >
                  Đóng
                </button>
              </div>
            </div>

            <textarea
              rows={3}
              value={smsText}
              onChange={(e) => setSmsText(e.target.value)}
              placeholder="Dán 1 hoặc nhiều tin nhắn VietinBank, BIDV, VCB, Techcombank, MB, MoMo..."
              className="w-full bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800 rounded-xl p-2.5 text-base sm:text-xs text-slate-800 dark:text-slate-100 outline-none focus:border-emerald-500"
            />

            {parsedSmsList.length > 0 ? (
              <div className="space-y-2">
                <div className="max-h-36 overflow-y-auto space-y-1.5">
                  {parsedSmsList.map((item) => (
                    <div
                      key={item.id}
                      className="p-2 rounded-lg bg-white dark:bg-slate-900 border border-emerald-200/80 dark:border-emerald-800/60 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-slate-800 dark:text-slate-100 truncate">
                          {item.bankName} · {item.note}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                          {item.date} · {item.type === "INCOME" ? "Thu" : item.type === "TRANSFER" ? "Chuyển/Trả thẻ" : "Chi"}
                        </p>
                      </div>
                      <span
                        className={`font-black tabular-nums shrink-0 ${
                          item.type === "INCOME"
                            ? "text-emerald-600 dark:text-emerald-400"
                            : item.type === "TRANSFER"
                              ? "text-blue-600 dark:text-blue-400"
                              : "text-rose-600 dark:text-rose-400"
                        }`}
                      >
                        {item.type === "INCOME" ? "+" : "-"}
                        {formatVNDMasked(item.amount, isPrivacyMode)}
                      </span>
                    </div>
                  ))}
                </div>

                {parsedSmsList.length === 1 ? (
                  <button
                    type="button"
                    onClick={() => applyParsedSmsSingle(parsedSmsList[0])}
                    className="w-full min-h-[42px] py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 tap-spring cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Điền vào giao dịch</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => applyParsedSmsBatch(parsedSmsList)}
                    className="w-full min-h-[42px] py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 tap-spring cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Nhập nhanh {parsedSmsList.length} giao dịch</span>
                  </button>
                )}
              </div>
            ) : smsText.trim() ? (
              <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                Chưa tìm thấy số tiền biến động số dư trong đoạn văn bản này.
              </p>
            ) : null}
          </div>
        ) : isNoteFocused ? (
          <div className="flex items-center justify-between gap-2 pt-1">
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Đang nhập ghi chú — bàn phím số tạm thu gọn
            </span>
            <button
              type="button"
              onClick={() => {
                noteInputRef.current?.blur();
                setIsNoteFocused(false);
              }}
              className="min-h-[40px] px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <Keyboard className="w-3.5 h-3.5" />
              <span>Hiện phím số</span>
              <ChevronUp className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <>
            {/* Quick Amount Chips */}
            <div className="grid grid-cols-5 gap-1.5">
              <button
                type="button"
                onClick={handleAppendZeros}
                className="h-10 rounded-xl bg-blue-50 dark:bg-blue-500/15 hover:bg-blue-100 dark:hover:bg-blue-500/25 text-blue-700 dark:text-blue-300 text-xs font-black border border-blue-200 dark:border-blue-500/30 transition-colors cursor-pointer tabular-nums"
              >
                +000
              </button>
              <button
                type="button"
                onClick={() => handleAddQuick(50000)}
                className="h-10 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer tabular-nums"
              >
                +50k
              </button>
              <button
                type="button"
                onClick={() => handleAddQuick(100000)}
                className="h-10 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer tabular-nums"
              >
                +100k
              </button>
              <button
                type="button"
                onClick={() => handleAddQuick(200000)}
                className="h-10 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer tabular-nums"
              >
                +200k
              </button>
              <button
                type="button"
                onClick={() => handleAddQuick(500000)}
                className="h-10 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer tabular-nums"
              >
                +500k
              </button>
            </div>

            {/* 4x3 Ergonomic Numpad Grid (Thumb-Zone) */}
            <div className="grid grid-cols-3 gap-1.5 pt-0.5">
              {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((digit) => (
                <button
                  key={digit}
                  type="button"
                  onClick={() => handleDigit(digit)}
                  className="h-11 rounded-xl bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 active:bg-slate-200 dark:active:bg-slate-600 active:scale-95 border border-slate-200/80 dark:border-slate-700 text-lg font-black text-[#172B4D] dark:text-slate-100 shadow-2xs transition-all flex items-center justify-center cursor-pointer tabular-nums"
                >
                  {digit}
                </button>
              ))}

              <button
                type="button"
                onClick={handleClear}
                aria-label="Xóa toàn bộ số tiền"
                className="h-11 rounded-xl bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-700 active:bg-slate-300 dark:active:bg-slate-600 active:scale-95 text-sm font-bold text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 transition-all flex items-center justify-center cursor-pointer"
              >
                C
              </button>

              <button
                type="button"
                onClick={() => handleDigit("0")}
                className="h-11 rounded-xl bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 active:bg-slate-200 dark:active:bg-slate-600 active:scale-95 border border-slate-200/80 dark:border-slate-700 text-lg font-black text-[#172B4D] dark:text-slate-100 shadow-2xs transition-all flex items-center justify-center cursor-pointer tabular-nums"
              >
                0
              </button>

              <button
                type="button"
                onClick={handleBackspace}
                aria-label="Xóa một chữ số"
                className="h-11 rounded-xl bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-700 active:bg-slate-300 dark:active:bg-slate-600 active:scale-95 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 transition-all flex items-center justify-center cursor-pointer"
              >
                <Delete className="w-5 h-5" />
              </button>
            </div>
          </>
        )}
      </MotionSheet>

      <ReceiptScannerModal
        isOpen={isScannerOpen}
        onClose={() => setIsScannerOpen(false)}
        onApplyReceipt={handleApplyReceipt}
        onApplyTransactions={(batch) => {
          addTransactionsBatch(batch);
          if (onSuccess) onSuccess();
          onClose();
        }}
      />
    </>
  );
}

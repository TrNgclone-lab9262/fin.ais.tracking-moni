"use client";

import React, { useState, useEffect, useRef, useMemo } from "react";
import {
  X,
  ArrowUpRight,
  ArrowDownLeft,
  ArrowLeftRight,
  Tag,
  CreditCard,
  FileText,
  Users,
  Check,
  Sparkles,
  Loader2,
  Home,
  Wallet,
  MessageSquareText,
  ClipboardPaste,
} from "lucide-react";
import { useFinance } from "@/context/FinanceContext";
import { formatVND } from "@/lib/formatters";
import { parseNaturalLanguageTransactions } from "@/lib/geminiReceiptService";
import { parseBankSmsMessages, ParsedBankSmsTransaction } from "@/lib/bankSmsParser";
import { DatePicker, SelectInput, TextInput } from "@/components/common/inputs";
import { MobileBottomPicker } from "@/components/common/MobileBottomPicker";
import { CategoryIcon } from "@/components/common/CategoryIcon";
import { MemberBadge, ScopeBadge } from "@/components/common/MemberBadge";
import { useHaptic } from "@/src/hooks/useHaptic";
import { useIsFinePointer } from "@/src/hooks/useDialogA11y";
import { MotionDialog } from "@/components/common/MotionPrimitives";
import { FamilyMember, ExpenseScope, TransactionType, Transaction } from "@/types/finance";

interface TransactionFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultType?: TransactionType;
  editTransaction?: Transaction | null;
}

export function TransactionFormModal({
  isOpen,
  onClose,
  defaultType = "EXPENSE",
  editTransaction = null,
}: TransactionFormModalProps) {
  const {
    accounts,
    categories,
    addTransaction,
    addTransactionsBatch,
    updateTransaction,
    activePerspective,
    settings,
  } = useFinance();
  const haptic = useHaptic();
  const isFinePointer = useIsFinePointer();

  const [type, setType] = useState<TransactionType>(defaultType);
  const [amountInput, setAmountInput] = useState("");
  const [numericAmount, setNumericAmount] = useState<number>(0);
  const [categoryId, setCategoryId] = useState("");
  const [accountId, setAccountId] = useState("");
  const [toAccountId, setToAccountId] = useState("");
  const [date, setDate] = useState(new Date().toISOString().split("T")[0]);
  const [note, setNote] = useState("");
  const [memberId, setMemberId] = useState<FamilyMember>("HUSBAND");
  const [scope, setScope] = useState<ExpenseScope>("FAMILY");
  const [error, setError] = useState<string | null>(null);
  const [smartText, setSmartText] = useState("");
  const [isParsingAI, setIsParsingAI] = useState(false);
  const [smartMode, setSmartMode] = useState<"AI" | "SMS">("AI");
  const [smsText, setSmsText] = useState("");

  const wasOpenRef = useRef(false);
  const prevEditIdRef = useRef<string | null>(null);

  // Chỉ khởi tạo khi mở modal hoặc chuyển giao dịch đang sửa (không ghi đè khi accounts đồng bộ nền)
  useEffect(() => {
    if (!isOpen) {
      wasOpenRef.current = false;
      prevEditIdRef.current = null;
      return;
    }

    const editId = editTransaction?.id ?? null;
    if (wasOpenRef.current && prevEditIdRef.current === editId) {
      return;
    }
    wasOpenRef.current = true;
    prevEditIdRef.current = editId;

    setSmartText("");
    setSmsText("");
    setSmartMode("AI");
    if (editTransaction) {
      setType(editTransaction.type);
      setAmountInput(new Intl.NumberFormat("vi-VN").format(editTransaction.amount));
      setNumericAmount(editTransaction.amount);
      setDate(editTransaction.date);
      setCategoryId(editTransaction.categoryId);
      setAccountId(editTransaction.accountId);
      setToAccountId(editTransaction.toAccountId || "");
      setNote(editTransaction.note || "");
      setMemberId(editTransaction.memberId || "HUSBAND");
      setScope(editTransaction.scope || "FAMILY");
      setError(null);
    } else {
      setType(defaultType);
      setAmountInput("");
      setNumericAmount(0);
      setDate(new Date().toISOString().split("T")[0]);
      setNote("");
      setError(null);

      setMemberId(activePerspective === "WIFE" ? "WIFE" : "HUSBAND");

      if (accounts.length > 0) {
        const preferred =
          activePerspective === "WIFE"
            ? accounts.find((a) => a.owner === "WIFE") || accounts[0]
            : accounts.find((a) => a.owner === "HUSBAND") || accounts[0];
        setAccountId(preferred.id);
        const second = accounts.find((a) => a.id !== preferred.id);
        setToAccountId(second ? second.id : "");
      } else {
        setAccountId("");
        setToAccountId("");
      }
    }
  }, [isOpen, defaultType, editTransaction, activePerspective, accounts]);

  // Chỉ đối chiếu lại accountId / toAccountId khi mở modal mà tài khoản đang chọn không còn tồn tại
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
    () =>
      categories.filter(
        (c) =>
          c.type === type &&
          (!c.isHidden || Boolean(editTransaction && c.id === editTransaction.categoryId))
      ),
    [categories, type, editTransaction]
  );

  const accountPickerOptions = useMemo(
    () =>
      accounts.map((acc) => ({
        value: acc.id,
        label: acc.name,
        subtitle:
          acc.type === "CREDIT_CARD"
            ? "Thẻ tín dụng (Dư nợ)"
            : acc.type === "CASH"
            ? "Tiền mặt"
            : "Tài khoản / Ví",
        rightText: formatVND(acc.currentBalance),
        icon: <CreditCard className="w-4 h-4 text-blue-600 dark:text-blue-400" />,
      })),
    [accounts]
  );

  const toAccountPickerOptions = useMemo(
    () =>
      accounts
        .filter((a) => a.id !== accountId)
        .map((acc) => ({
          value: acc.id,
          label: acc.name,
          subtitle: acc.type === "CREDIT_CARD" ? "Thanh toán thẻ" : "Ví nhận",
          rightText: formatVND(acc.currentBalance),
          icon: <Wallet className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />,
        })),
    [accounts, accountId]
  );

  const categoryPickerOptions = useMemo(
    () =>
      availableCategories.map((cat) => ({
        value: cat.id,
        label: cat.name,
        icon: (
          <span
            className="w-6 h-6 rounded-md flex items-center justify-center"
            style={{ backgroundColor: `${cat.color}20`, color: cat.color }}
          >
            <CategoryIcon name={cat.icon} className="w-3.5 h-3.5" />
          </span>
        ),
      })),
    [availableCategories]
  );

  useEffect(() => {
    if (!editTransaction && availableCategories.length > 0 && !availableCategories.some((c) => c.id === categoryId)) {
      setCategoryId(availableCategories[0].id);
    }
  }, [type, availableCategories, categoryId, editTransaction]);

  const parsedSmsList = useMemo<ParsedBankSmsTransaction[]>(() => {
    if (!smsText.trim()) return [];
    return parseBankSmsMessages(smsText, accounts, categories, memberId, date);
  }, [smsText, accounts, categories, memberId, date]);

  const applyParsedSmsSingle = (item: ParsedBankSmsTransaction) => {
    setType(item.type);
    setNumericAmount(item.amount);
    setAmountInput(item.amount.toLocaleString("vi-VN"));
    setCategoryId(item.categoryId);
    setAccountId(item.accountId);
    if (item.toAccountId) setToAccountId(item.toAccountId);
    setMemberId(item.memberId);
    setScope(item.scope);
    setDate(item.date);
    setNote(item.note);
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
    onClose();
  };

  const handlePasteSmsClipboard = async () => {
    if (typeof navigator === "undefined" || !navigator.clipboard?.readText) return;
    try {
      const clip = await navigator.clipboard.readText();
      if (clip && clip.trim()) {
        setSmsText(clip.trim());
        haptic.light();
      }
    } catch {
      setError("Vui lòng nhấn giữ ô bên dưới rồi chọn Dán tin nhắn ngân hàng.");
    }
  };

  const handleAmountChange = (val: string) => {
    const rawNumber = val.replace(/[^0-9]/g, "");
    if (!rawNumber) {
      setAmountInput("");
      setNumericAmount(0);
      return;
    }
    const num = parseInt(rawNumber, 10);
    setNumericAmount(num);
    setAmountInput(num.toLocaleString("vi-VN"));
  };

  const addQuickAmount = (delta: number) => {
    const next = numericAmount + delta;
    setNumericAmount(next);
    setAmountInput(next.toLocaleString("vi-VN"));
  };

  const appendZeros = () => {
    if (numericAmount <= 0) return;
    const next = numericAmount * 1000;
    setNumericAmount(next);
    setAmountInput(next.toLocaleString("vi-VN"));
  };

  const handleSmartParse = async () => {
    if (!smartText.trim()) return;
    setIsParsingAI(true);
    setError(null);
    try {
      const parsedList = await parseNaturalLanguageTransactions(
        smartText,
        accounts,
        categories,
        memberId
      );
      if (parsedList.length === 0) {
        setError(`Chưa nhận diện được số tiền từ câu nhập. VD: '${settings.wifeName} ăn trưa 120k bằng ACB'`);
      } else if (parsedList.length === 1) {
        const first = parsedList[0];
        setType(first.type);
        setNumericAmount(first.amount);
        setAmountInput(first.amount.toLocaleString("vi-VN"));
        setCategoryId(first.categoryId);
        setAccountId(first.accountId);
        setMemberId(first.memberId);
        setScope(first.scope);
        setDate(first.date);
        setNote(first.note);
      } else {
        addTransactionsBatch(
          parsedList.map((item) => ({
            amount: item.amount,
            date: item.date,
            type: item.type,
            categoryId: item.categoryId,
            accountId: item.accountId,
            memberId: item.memberId,
            scope: item.scope,
            note: item.note,
          }))
        );
        onClose();
      }
    } catch (err) {
      haptic.error();
      setError(
        err instanceof Error
          ? err.message
          : "Không thể phân tích câu giao dịch bằng AI lúc này."
      );
    } finally {
      setIsParsingAI(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (numericAmount <= 0) {
      haptic.error();
      setError("Vui lòng nhập số tiền lớn hơn 0");
      return;
    }

    if (!accountId) {
      haptic.error();
      setError("Vui lòng tạo hoặc chọn tài khoản thanh toán trước khi ghi giao dịch.");
      return;
    }

    if (type === "TRANSFER" && (!toAccountId || accountId === toAccountId)) {
      haptic.error();
      setError("Tài khoản nguồn và tài khoản nhận phải hợp lệ và khác nhau");
      return;
    }

    const payload = {
      amount: numericAmount,
      date,
      type,
      categoryId: type === "TRANSFER" ? "cat_expense_other" : categoryId,
      accountId,
      toAccountId: type === "TRANSFER" ? toAccountId : undefined,
      note: note.trim() || undefined,
      memberId,
      scope,
    };

    if (editTransaction) {
      updateTransaction(editTransaction.id, payload);
    } else {
      addTransaction(payload);
    }
    haptic.success();
    onClose();
  };

  return (
    <MotionDialog
      isOpen={isOpen}
      onClose={onClose}
      mobileVariant="sheet"
      ariaLabel={editTransaction ? "Chỉnh sửa giao dịch" : "Ghi chép giao dịch gia đình"}
      zIndexClass="z-[55]"
      backdropClassName="bg-black/60 backdrop-blur-xs"
      panelClassName="w-full max-w-lg bg-white dark:bg-slate-900 rounded-t-[24px] sm:rounded-xl shadow-2xl overflow-hidden border border-[#DCE4EE] dark:border-slate-800 flex flex-col max-h-[92dvh]"
    >
      <div
        aria-hidden="true"
        className="w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-700 mx-auto mt-2.5 mb-0.5 shrink-0 sm:hidden"
      />
      {/* Header Modal */}
      <div className="px-4 sm:px-6 py-3 sm:py-4 border-b border-[#E9EEF5] dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-800/70 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-7 h-7 rounded-lg bg-blue-50 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0" aria-hidden="true">
            <Home className="w-4 h-4" />
          </span>
          <h2 className="text-base sm:text-lg font-bold text-[#172B4D] dark:text-slate-100 truncate">
            {editTransaction ? "Chỉnh sửa giao dịch" : "Ghi chép giao dịch gia đình"}
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng hộp thoại giao dịch"
          className="w-10 h-10 sm:w-9 sm:h-9 rounded-full sm:rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-400 flex items-center justify-center transition-colors cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

        <form onSubmit={handleSubmit} className="flex-1 min-h-0 flex flex-col">
          <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 space-y-4">
          {!editTransaction && (
            <div className="p-3 rounded-xl bg-indigo-50/70 dark:bg-indigo-500/15 border border-indigo-200/80 dark:border-indigo-500/30 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-indigo-700 dark:text-indigo-300 flex items-center gap-1.5">
                  {smartMode === "AI" ? (
                    <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <MessageSquareText className="w-3.5 h-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  )}
                  <span>
                    {smartMode === "AI"
                      ? `Nhập nhanh câu tự nhiên (VD: "${settings.wifeName} đi WinMart 350k")`
                      : "Dán SMS biến động số dư (VietinBank, BIDV, VCB, TCB, MB, MoMo)"}
                  </span>
                </span>
                <div className="inline-flex rounded-lg bg-white/80 dark:bg-slate-900 p-0.5 border border-indigo-200/80 dark:border-indigo-500/30 shrink-0">
                  <button
                    type="button"
                    onClick={() => setSmartMode("AI")}
                    className={`min-h-[30px] px-2.5 py-1 rounded-md text-[11px] font-bold cursor-pointer transition-colors ${
                      smartMode === "AI"
                        ? "bg-indigo-600 text-white"
                        : "text-slate-600 dark:text-slate-300"
                    }`}
                  >
                    Câu tự nhiên
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSmartMode("SMS");
                      if (!smsText.trim()) void handlePasteSmsClipboard();
                    }}
                    className={`min-h-[30px] px-2.5 py-1 rounded-md text-[11px] font-bold cursor-pointer transition-colors ${
                      smartMode === "SMS"
                        ? "bg-emerald-600 text-white"
                        : "text-slate-600 dark:text-slate-300"
                    }`}
                  >
                    Dán SMS
                  </button>
                </div>
              </div>

              {smartMode === "AI" ? (
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={smartText}
                    onChange={(e) => setSmartText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleSmartParse();
                      }
                    }}
                    placeholder="Gõ mô tả giao dịch hoặc nhiều khoản cách nhau bằng 'và'..."
                    className="flex-1 min-w-0 min-h-[44px] sm:min-h-[36px] bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-500/40 rounded-lg px-3 py-2 sm:py-1.5 text-base sm:text-xs text-slate-800 dark:text-slate-100 outline-none focus:border-indigo-500 placeholder:text-slate-400"
                  />
                  <button
                    type="button"
                    onClick={handleSmartParse}
                    disabled={isParsingAI || !smartText.trim()}
                    className="min-h-[44px] sm:min-h-[36px] px-3.5 py-2 sm:py-1.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    {isParsingAI ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                    <span>Điền AI</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  <textarea
                    rows={3}
                    value={smsText}
                    onChange={(e) => setSmsText(e.target.value)}
                    placeholder="Dán tin nhắn SMS ngân hàng vào đây..."
                    className="w-full bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-700 rounded-lg p-2.5 text-base sm:text-xs text-slate-800 dark:text-slate-100 outline-none focus:border-emerald-500"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => void handlePasteSmsClipboard()}
                      className="min-h-[38px] sm:min-h-[32px] px-3 py-1 rounded-lg bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <ClipboardPaste className="w-3.5 h-3.5" />
                      <span>Dán bộ nhớ tạm</span>
                    </button>

                    {parsedSmsList.length === 1 && (
                      <button
                        type="button"
                        onClick={() => applyParsedSmsSingle(parsedSmsList[0])}
                        className="min-h-[38px] sm:min-h-[32px] px-3.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer tap-spring"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Điền ({formatVND(parsedSmsList[0].amount)})</span>
                      </button>
                    )}

                    {parsedSmsList.length > 1 && (
                      <button
                        type="button"
                        onClick={() => applyParsedSmsBatch(parsedSmsList)}
                        className="min-h-[38px] sm:min-h-[32px] px-3.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer tap-spring"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Nhập luôn {parsedSmsList.length} giao dịch</span>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {error && (
            <div className="p-3 bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs font-semibold rounded-lg">
              {error}
            </div>
          )}

          {/* 1. Chọn Ai là người chi/thu? */}
          <div>
            <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              Thành viên thực hiện
            </label>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setMemberId("HUSBAND")}
                className={`min-h-[44px] flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs sm:text-sm font-bold border transition-all cursor-pointer ${
                  memberId === "HUSBAND"
                    ? "bg-blue-50 dark:bg-blue-500/20 border-blue-600 text-blue-700 dark:text-blue-300 shadow-xs"
                    : "border-[#DCE4EE] dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                }`}
              >
                <MemberBadge member="HUSBAND" husbandName={settings.husbandName} size="sm" inheritColor={memberId === "HUSBAND"} />
              </button>
              <button
                type="button"
                onClick={() => setMemberId("WIFE")}
                className={`min-h-[44px] flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs sm:text-sm font-bold border transition-all cursor-pointer ${
                  memberId === "WIFE"
                    ? "bg-emerald-50 dark:bg-emerald-500/20 border-emerald-600 text-emerald-700 dark:text-emerald-300 shadow-xs"
                    : "border-[#DCE4EE] dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                }`}
              >
                <MemberBadge member="WIFE" wifeName={settings.wifeName} size="sm" inheritColor={memberId === "WIFE"} />
              </button>
              <button
                type="button"
                onClick={() => setMemberId("SHARED")}
                className={`min-h-[44px] flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs sm:text-sm font-bold border transition-all cursor-pointer ${
                  memberId === "SHARED"
                    ? "bg-amber-50 dark:bg-amber-500/20 border-amber-600 text-amber-700 dark:text-amber-300 shadow-xs"
                    : "border-[#DCE4EE] dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                }`}
              >
                <MemberBadge member="SHARED" sharedLabel="Quỹ chung" size="sm" inheritColor={memberId === "SHARED"} />
              </button>
            </div>
          </div>

          {/* 2. Loại giao dịch */}
          <div className="grid grid-cols-3 gap-1.5 bg-slate-100 dark:bg-slate-800 p-1.5 rounded-lg border border-[#E9EEF5] dark:border-slate-700">
            <button
              type="button"
              onClick={() => setType("EXPENSE")}
              className={`min-h-[42px] sm:min-h-[36px] flex items-center justify-center gap-1 py-1.5 rounded-md text-xs font-bold transition-all cursor-pointer ${
                type === "EXPENSE"
                  ? "bg-rose-600 text-white shadow-xs"
                  : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <ArrowUpRight className="w-3.5 h-3.5" />
              Chi tiêu
            </button>
            <button
              type="button"
              onClick={() => setType("INCOME")}
              className={`min-h-[42px] sm:min-h-[36px] flex items-center justify-center gap-1 py-1.5 rounded-md text-xs font-bold transition-all cursor-pointer ${
                type === "INCOME"
                  ? "bg-emerald-600 text-white shadow-xs"
                  : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <ArrowDownLeft className="w-3.5 h-3.5" />
              Thu nhập
            </button>
            <button
              type="button"
              onClick={() => setType("TRANSFER")}
              className={`min-h-[42px] sm:min-h-[36px] flex items-center justify-center gap-1 py-1.5 rounded-md text-xs font-bold transition-all cursor-pointer ${
                type === "TRANSFER"
                  ? "bg-blue-600 text-white shadow-xs"
                  : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
              Chuyển khoản
            </button>
          </div>

          {/* 3. Ô Nhập Số Tiền & Numpad Quick Buttons */}
          <div className="bg-slate-50 dark:bg-slate-800/80 rounded-lg p-4 border border-[#DCE4EE] dark:border-slate-700 text-center">
            <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">
              Số tiền giao dịch (VND)
            </label>
            <input
              type="text"
              inputMode="numeric"
              value={amountInput}
              onChange={(e) => handleAmountChange(e.target.value)}
              placeholder="0"
              autoFocus={isFinePointer}
              className="w-full text-center text-3xl sm:text-4xl font-black font-tabular bg-transparent outline-none text-[#172B4D] dark:text-slate-100 placeholder:text-slate-300 dark:placeholder:text-slate-600"
            />
            <p className="text-xs font-semibold text-blue-600 dark:text-blue-400 mt-1">
              {numericAmount > 0 ? formatVND(numericAmount) : "Nhập số tiền..."}
            </p>

            {/* Quick Numpad Shortcuts */}
            <div className="flex flex-wrap items-center justify-center gap-1.5 mt-3 pt-3 border-t border-[#E9EEF5] dark:border-slate-700">
              <button
                type="button"
                onClick={appendZeros}
                className="min-h-[38px] sm:min-h-0 px-3 py-1.5 sm:py-1 bg-white dark:bg-slate-900 border border-[#DCE4EE] dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg text-xs font-black text-slate-700 dark:text-slate-200 shadow-2xs cursor-pointer tabular-nums"
              >
                +000
              </button>
              <button
                type="button"
                onClick={() => addQuickAmount(50000)}
                className="min-h-[38px] sm:min-h-0 px-3 py-1.5 sm:py-1 bg-white dark:bg-slate-900 border border-[#DCE4EE] dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg text-xs font-bold text-slate-700 dark:text-slate-200 shadow-2xs cursor-pointer tabular-nums"
              >
                +50k
              </button>
              <button
                type="button"
                onClick={() => addQuickAmount(100000)}
                className="min-h-[38px] sm:min-h-0 px-3 py-1.5 sm:py-1 bg-white dark:bg-slate-900 border border-[#DCE4EE] dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg text-xs font-bold text-slate-700 dark:text-slate-200 shadow-2xs cursor-pointer tabular-nums"
              >
                +100k
              </button>
              <button
                type="button"
                onClick={() => addQuickAmount(200000)}
                className="min-h-[38px] sm:min-h-0 px-3 py-1.5 sm:py-1 bg-white dark:bg-slate-900 border border-[#DCE4EE] dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg text-xs font-bold text-slate-700 dark:text-slate-200 shadow-2xs cursor-pointer tabular-nums"
              >
                +200k
              </button>
              <button
                type="button"
                onClick={() => addQuickAmount(500000)}
                className="min-h-[38px] sm:min-h-0 px-3 py-1.5 sm:py-1 bg-white dark:bg-slate-900 border border-[#DCE4EE] dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg text-xs font-bold text-slate-700 dark:text-slate-200 shadow-2xs cursor-pointer tabular-nums"
              >
                +500k
              </button>
            </div>
          </div>

          {/* 4. Phạm vi chi tiêu */}
          {type === "EXPENSE" && (
            <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-800/80 p-2 rounded-lg border border-[#DCE4EE] dark:border-slate-700 text-xs">
              <span className="font-bold text-slate-600 dark:text-slate-300 shrink-0">Phạm vi:</span>
              <button
                type="button"
                onClick={() => setScope("FAMILY")}
                className={`min-h-[40px] flex-1 py-2 px-2 rounded-md font-bold inline-flex items-center justify-center transition-all cursor-pointer ${
                  scope === "FAMILY"
                    ? "bg-blue-600 text-white shadow-xs"
                    : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
                }`}
              >
                <ScopeBadge scope="SHARED" label="Quỹ chung" size="xs" inheritColor={scope === "FAMILY"} />
              </button>
              <button
                type="button"
                onClick={() => setScope("PERSONAL")}
                className={`min-h-[40px] flex-1 py-2 px-2 rounded-md font-bold inline-flex items-center justify-center transition-all cursor-pointer ${
                  scope === "PERSONAL"
                    ? "bg-purple-600 text-white shadow-xs"
                    : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
                }`}
              >
                <ScopeBadge scope="PRIVATE" label="Cá nhân" size="xs" inheritColor={scope === "PERSONAL"} />
              </button>
            </div>
          )}

          {/* 5. Chọn Tài Khoản Nguồn */}
          <div className="sm:hidden space-y-1.5">
            <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              {type === "TRANSFER"
                ? "Từ tài khoản (Nguồn)"
                : "Tài khoản / Thẻ thanh toán"}
            </label>
            <MobileBottomPicker
              title={type === "TRANSFER" ? "Chọn tài khoản nguồn" : "Chọn tài khoản / thẻ"}
              value={accountId}
              onChange={(val) => setAccountId(val)}
              options={accountPickerOptions}
              leadingIcon={<CreditCard className="w-4 h-4" />}
              zIndexClass="z-[75]"
            />
          </div>
          <div className="hidden sm:block">
            <SelectInput
              label={
                type === "TRANSFER"
                  ? "Từ tài khoản (Nguồn)"
                  : "Tài khoản / Thẻ thanh toán"
              }
              value={accountId}
              onChange={(val) => setAccountId(val)}
              leadingIcon={<CreditCard className="w-3.5 h-3.5" />}
              options={accounts.map((acc) => ({
                value: acc.id,
                label: `${acc.name} ${
                  acc.type === "CREDIT_CARD"
                    ? `(Dư nợ: ${formatVND(acc.currentBalance)})`
                    : `(Số dư: ${formatVND(acc.currentBalance)})`
                }`,
              }))}
            />
          </div>

          {/* Nếu là Chuyển Khoản -> Chọn Tài Khoản Nhận */}
          {type === "TRANSFER" ? (
            <>
              <div className="sm:hidden space-y-1.5">
                <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  Đến tài khoản (Đích)
                </label>
                <MobileBottomPicker
                  title="Chọn tài khoản nhận"
                  value={toAccountId}
                  onChange={(val) => setToAccountId(val)}
                  options={toAccountPickerOptions}
                  leadingIcon={<Wallet className="w-4 h-4" />}
                  zIndexClass="z-[75]"
                />
              </div>
              <div className="hidden sm:block">
                <SelectInput
                  label="Đến tài khoản (Đích)"
                  value={toAccountId}
                  onChange={(val) => setToAccountId(val)}
                  leadingIcon={<CreditCard className="w-3.5 h-3.5" />}
                  options={accounts
                    .filter((a) => a.id !== accountId)
                    .map((acc) => ({
                      value: acc.id,
                      label: acc.name,
                    }))}
                />
              </div>
            </>
          ) : (
            <>
              <div className="sm:hidden space-y-1.5">
                <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  Chọn danh mục
                </label>
                <MobileBottomPicker
                  title="Chọn danh mục"
                  value={categoryId}
                  onChange={(val) => setCategoryId(val)}
                  options={categoryPickerOptions}
                  leadingIcon={<Tag className="w-4 h-4" />}
                  zIndexClass="z-[75]"
                />
              </div>
              <div className="hidden sm:block">
                <SelectInput
                  label="Chọn danh mục"
                  value={categoryId}
                  onChange={(val) => setCategoryId(val)}
                  leadingIcon={<Tag className="w-3.5 h-3.5" />}
                  options={availableCategories.map((cat) => ({
                    value: cat.id,
                    label: cat.name,
                  }))}
                />
              </div>
            </>
          )}

          {/* Ngày Giao dịch & Ghi chú */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <DatePicker
              label="Ngày giao dịch"
              value={date}
              onChange={(val) => setDate(val)}
            />
            <TextInput
              label="Ghi chú"
              value={note}
              onChange={(val) => setNote(val)}
              placeholder="VD: Tiền chợ, Tiền nhà..."
              leadingIcon={<FileText className="w-3.5 h-3.5" />}
            />
          </div>

          </div>

          <div className="shrink-0 px-4 sm:px-6 py-3 sm:py-4 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] sm:pb-4 border-t border-[#E9EEF5] dark:border-slate-800 bg-white dark:bg-slate-900 flex gap-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 min-h-[46px] py-2.5 px-4 rounded-xl sm:rounded-md text-xs sm:text-sm font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              className={`flex-1 min-h-[46px] py-2.5 px-4 rounded-xl sm:rounded-md text-xs sm:text-sm font-bold text-white shadow-xs transition-all active:scale-95 flex items-center justify-center gap-2 cursor-pointer ${
                type === "EXPENSE"
                  ? "bg-rose-600 hover:bg-rose-700"
                  : type === "INCOME"
                  ? "bg-emerald-600 hover:bg-emerald-700"
                  : "bg-blue-600 hover:bg-blue-700"
              }`}
            >
              <Check className="w-4 h-4" />
              {editTransaction ? "Lưu thay đổi" : "Lưu giao dịch"}
            </button>
          </div>
        </form>
    </MotionDialog>
  );
}

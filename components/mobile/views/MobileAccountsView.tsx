"use client";

import React, { useState, useMemo } from "react";
import { CreditCard, Plus, Pencil, Trash2, X, Eye, Banknote, Landmark, Wallet } from "lucide-react";
import { useFinance, CreditCardInfo } from "@/context/FinanceContext";
import { Account, AccountType, FamilyMember } from "@/types/finance";
import { formatVNDMasked, formatDateVN } from "@/lib/formatters";
import { CreditCardRepaymentSheet } from "@/components/mobile/sheets/CreditCardRepaymentSheet";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import {
  HorizontalCardCarousel,
  MotionDialog,
  MotionSheet,
} from "@/components/common/MotionPrimitives";
import { MemberBadge } from "@/components/common/MemberBadge";
import { MobileBottomPicker } from "@/components/common/MobileBottomPicker";

interface MobileAccountsViewProps {
  onOpenAddAccount?: () => void;
}

export function MobileAccountsView({ onOpenAddAccount: _onOpenAddAccount }: MobileAccountsViewProps) {
  const {
    accounts,
    transactions,
    husbandCreditCard,
    wifeCreditCard,
    activePerspective,
    isPrivacyMode,
    settings,
    addAccount,
    updateAccount,
    deleteAccount,
    getCategoryById,
  } = useFinance();

  const [repayingCard, setRepayingCard] = useState<CreditCardInfo | null>(null);
  const [detailAccountId, setDetailAccountId] = useState<string | null>(null);
  const detailAccount = useMemo(
    () => accounts.find((a) => a.id === detailAccountId) || null,
    [accounts, detailAccountId]
  );
  const [isAccountModalOpen, setIsAccountModalOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<Account | null>(null);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  // Form states
  const [name, setName] = useState("");
  const [owner, setOwner] = useState<FamilyMember>("HUSBAND");
  const [type, setType] = useState<AccountType>("BANK");
  const [initialBalance, setInitialBalance] = useState("");
  const [creditLimit, setCreditLimit] = useState("");
  const [statementDay, setStatementDay] = useState("20");
  const [dueDay, setDueDay] = useState("6");

  const filteredAccounts = useMemo(() => {
    if (activePerspective === "HUSBAND") {
      return accounts.filter((a) => a.owner === "HUSBAND" || a.owner === "SHARED");
    }
    if (activePerspective === "WIFE") {
      return accounts.filter((a) => a.owner === "WIFE" || a.owner === "SHARED");
    }
    return accounts;
  }, [accounts, activePerspective]);

  const totalAvailable = useMemo(() => {
    return filteredAccounts
      .filter((a) => a.type !== "CREDIT_CARD")
      .reduce((sum, a) => sum + Math.max(0, a.currentBalance), 0);
  }, [filteredAccounts]);

  const totalCreditDebt = useMemo(() => {
    return filteredAccounts
      .filter((a) => a.type === "CREDIT_CARD")
      .reduce((sum, a) => sum + Math.max(0, a.currentBalance), 0);
  }, [filteredAccounts]);

  const bankAndCashAccounts = filteredAccounts.filter((a) => a.type !== "CREDIT_CARD");

  const openAdd = () => {
    setEditingAccount(null);
    setFormError(null);
    setName("");
    setOwner(activePerspective === "WIFE" ? "WIFE" : "HUSBAND");
    setType("BANK");
    setInitialBalance("0");
    setCreditLimit("50.000.000");
    setStatementDay("20");
    setDueDay("6");
    setIsAccountModalOpen(true);
  };

  const openEdit = (acc: Account) => {
    setEditingAccount(acc);
    setFormError(null);
    setName(acc.name);
    setOwner(acc.owner);
    setType(acc.type);
    setInitialBalance(new Intl.NumberFormat("vi-VN").format(acc.initialBalance));
    setCreditLimit(acc.creditLimit ? new Intl.NumberFormat("vi-VN").format(acc.creditLimit) : "");
    setStatementDay(String(acc.statementDay || 20));
    setDueDay(String(acc.dueDay || 6));
    setIsAccountModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setFormError("Vui lòng nhập tên tài khoản.");
      return;
    }
    const trimmedInit = initialBalance.trim();
    const isNegInit = trimmedInit.startsWith("-");
    const initDigits = trimmedInit.replace(/[^0-9]/g, "");
    const initVal = initDigits ? (isNegInit ? -parseFloat(initDigits) : parseFloat(initDigits)) : 0;
    const limitVal = type === "CREDIT_CARD" ? parseFloat(creditLimit.replace(/[^0-9]/g, "")) || 0 : undefined;
    if (type === "CREDIT_CARD" && (!limitVal || limitVal <= 0)) {
      setFormError("Hạn mức thẻ tín dụng phải lớn hơn 0.");
      return;
    }
    setFormError(null);
    const stDay = type === "CREDIT_CARD" ? Math.min(28, Math.max(1, parseInt(statementDay, 10) || 20)) : undefined;
    const duDay = type === "CREDIT_CARD" ? Math.min(28, Math.max(1, parseInt(dueDay, 10) || 6)) : undefined;

    if (editingAccount) {
      updateAccount(editingAccount.id, {
        name: name.trim(),
        owner,
        initialBalance: initVal,
        creditLimit: limitVal,
        statementDay: stDay,
        dueDay: duDay,
      });
    } else {
      addAccount({
        name: name.trim(),
        owner,
        type,
        initialBalance: initVal,
        creditLimit: limitVal,
        statementDay: stDay,
        dueDay: duDay,
      });
    }
    setIsAccountModalOpen(false);
  };

  const accountTxList = useMemo(() => {
    if (!detailAccount) return [];
    return transactions
      .filter((tx) => tx.accountId === detailAccount.id || tx.toAccountId === detailAccount.id)
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [detailAccount, transactions]);

  const getBarColor = (level: CreditCardInfo["statusLevel"]) => {
    if (level === "DANGER") return "bg-rose-400";
    if (level === "WARNING") return "bg-orange-400";
    if (level === "WATCH") return "bg-amber-400";
    return "bg-emerald-400";
  };

  return (
    <div className="space-y-3.5">
      {deleteError && (
        <div
          role="alert"
          className="px-3.5 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs font-semibold flex items-center justify-between gap-2"
        >
          <span>{deleteError}</span>
          <button
            type="button"
            onClick={() => setDeleteError(null)}
            className="p-1 text-rose-500 hover:text-rose-700 cursor-pointer shrink-0"
            aria-label="Đóng thông báo lỗi"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
      {/* 1. HEADER 2 CHỈ SỐ TÀI CHÍNH TỔNG */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-[#DCE4EE] dark:border-slate-800 shadow-xs space-y-1">
          <span className="text-[10px] text-blue-600 dark:text-blue-400 font-bold uppercase tracking-wider block">
            Tổng khả dụng (Ví & Bank)
          </span>
          <span className="text-base sm:text-lg font-black text-blue-600 dark:text-blue-400 block">
            {formatVNDMasked(totalAvailable, isPrivacyMode)}
          </span>
          <span className="text-[10px] text-slate-400 dark:text-slate-500 font-medium block">
            Sẵn sàng chi tiêu sinh hoạt
          </span>
        </div>

        <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-[#DCE4EE] dark:border-slate-800 shadow-xs space-y-1">
          <span className="text-[10px] text-amber-600 dark:text-amber-400 font-bold uppercase tracking-wider block">
            Dư nợ thẻ tín dụng
          </span>
          <span className="text-base sm:text-lg font-black text-amber-600 dark:text-amber-400 block">
            {formatVNDMasked(totalCreditDebt, isPrivacyMode)}
          </span>
          <span className="text-[10px] text-slate-400 dark:text-slate-500 font-medium block">
            Sao kê {husbandCreditCard?.statementDay || 20} · Hạn {husbandCreditCard?.dueDateDisplay || "06"}
          </span>
        </div>
      </div>

      {/* 2. KHỐI QUẢN TRỊ 2 THẺ TÍN DỤNG BIDV CREDIT */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-200 px-0.5">
          <span className="flex items-center gap-1.5">
            <CreditCard className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
            <span>Thẻ Tín Dụng BIDV Gia Đình</span>
          </span>
          <span className="text-[10px] text-slate-400 dark:text-slate-500 font-medium">Mốc an toàn ≤ 30%</span>
        </div>

        {(() => {
          const showHusband = Boolean(
            husbandCreditCard && (activePerspective === "ALL" || activePerspective === "HUSBAND")
          );
          const showWife = Boolean(
            wifeCreditCard && (activePerspective === "ALL" || activePerspective === "WIFE")
          );
          const cardCount = Number(showHusband) + Number(showWife);
          if (cardCount === 0) return null;

          const cardWidthCls =
            cardCount > 1 ? "w-[88%] sm:w-auto shrink-0 snap-center" : "w-full";
          const slideLabels: string[] = [];
          if (showHusband && husbandCreditCard) slideLabels.push(husbandCreditCard.account.name);
          if (showWife && wifeCreditCard) slideLabels.push(wifeCreditCard.account.name);

          return (
            <HorizontalCardCarousel
              itemCount={cardCount}
              ariaLabel="Thẻ tín dụng BIDV gia đình"
              slideLabels={slideLabels}
              trackClassName={
                cardCount > 1
                  ? "sm:grid sm:grid-cols-2 sm:gap-3 sm:overflow-visible sm:pb-0"
                  : ""
              }
              dotsClassName="sm:hidden"
            >
              {showHusband && husbandCreditCard && (
                <div
                  className={`${cardWidthCls} rounded-xl p-4 bg-gradient-to-br from-[#0F172A] via-[#172B4D] to-[#1E3A8A] text-white shadow-xs flex flex-col justify-between space-y-3`}
                >
                  <div className="flex items-center justify-between text-xs gap-2">
                    <div className="min-w-0">
                      <span className="text-[10px] text-blue-300 font-bold uppercase tracking-widest block">
                        BIDV PLATINUM CASHBACK
                      </span>
                      <span className="font-extrabold text-white text-sm truncate block">
                        {husbandCreditCard.account.name} ({Math.round(husbandCreditCard.creditLimit / 1_000_000)}M)
                      </span>
                    </div>
                    <span className="font-mono text-slate-300 text-xs shrink-0">
                      {husbandCreditCard.account.accountNumber || "•••• 8868"}
                    </span>
                  </div>

                  <div>
                    <div className="flex items-baseline justify-between text-xs mb-1">
                      <span className="text-slate-300 text-[11px]">Dư nợ đã dùng:</span>
                      <span className="font-black text-base text-amber-300 tabular-nums">
                        {formatVNDMasked(husbandCreditCard.usedAmount, isPrivacyMode)}
                      </span>
                    </div>
                    <div className="relative w-full h-2 rounded-full bg-white/20 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${getBarColor(husbandCreditCard.statusLevel)}`}
                        style={{ width: `${Math.min(husbandCreditCard.usagePercentage, 100)}%` }}
                      />
                      <div className="absolute top-0 bottom-0 w-0.5 bg-white/80" style={{ left: "30%" }} />
                    </div>
                    <div className="flex justify-between text-[10px] text-slate-300 mt-1.5 tabular-nums">
                      <span>Khả dụng: {formatVNDMasked(husbandCreditCard.availableAmount, isPrivacyMode)}</span>
                      <span className="font-bold text-amber-300">
                        {husbandCreditCard.usagePercentage}% ({husbandCreditCard.statusLabel})
                      </span>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-white/15 flex items-center justify-between gap-2">
                    <span className="text-[10px] text-slate-300">
                      Sao kê: ngày {husbandCreditCard.statementDay} · Hạn trả:{" "}
                      <strong>{husbandCreditCard.dueDateDisplay}</strong>
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setDetailAccountId(husbandCreditCard.account.id)}
                        aria-label="Xem sao kê thẻ"
                        className="w-10 h-10 rounded-xl bg-white/15 hover:bg-white/25 text-white flex items-center justify-center tap-spring cursor-pointer"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setRepayingCard(husbandCreditCard)}
                        className="min-h-[40px] px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs shadow-xs tap-spring cursor-pointer"
                      >
                        Thanh toán
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {showWife && wifeCreditCard && (
                <div
                  className={`${cardWidthCls} rounded-xl p-4 bg-gradient-to-br from-[#451A03] via-[#78350F] to-[#B45309] text-white shadow-xs flex flex-col justify-between space-y-3`}
                >
                  <div className="flex items-center justify-between text-xs gap-2">
                    <div className="min-w-0">
                      <span className="text-[10px] text-amber-200 font-bold uppercase tracking-widest block">
                        BIDV GOLD FLEXI
                      </span>
                      <span className="font-extrabold text-white text-sm truncate block">
                        {wifeCreditCard.account.name} ({Math.round(wifeCreditCard.creditLimit / 1_000_000)}M)
                      </span>
                    </div>
                    <span className="font-mono text-amber-200 text-xs shrink-0">
                      {wifeCreditCard.account.accountNumber || "•••• 2020"}
                    </span>
                  </div>

                  <div>
                    <div className="flex items-baseline justify-between text-xs mb-1">
                      <span className="text-amber-100 text-[11px]">Dư nợ đã dùng:</span>
                      <span className="font-black text-base text-amber-200 tabular-nums">
                        {formatVNDMasked(wifeCreditCard.usedAmount, isPrivacyMode)}
                      </span>
                    </div>
                    <div className="relative w-full h-2 rounded-full bg-white/20 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${getBarColor(wifeCreditCard.statusLevel)}`}
                        style={{ width: `${Math.min(wifeCreditCard.usagePercentage, 100)}%` }}
                      />
                      <div className="absolute top-0 bottom-0 w-0.5 bg-white/80" style={{ left: "30%" }} />
                    </div>
                    <div className="flex justify-between text-[10px] text-amber-100 mt-1.5 tabular-nums">
                      <span>Khả dụng: {formatVNDMasked(wifeCreditCard.availableAmount, isPrivacyMode)}</span>
                      <span className="font-bold text-amber-200">
                        {wifeCreditCard.usagePercentage}% ({wifeCreditCard.statusLabel})
                      </span>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-white/15 flex items-center justify-between gap-2">
                    <span className="text-[10px] text-amber-100">
                      Sao kê: ngày {wifeCreditCard.statementDay} · Hạn trả:{" "}
                      <strong>{wifeCreditCard.dueDateDisplay}</strong>
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setDetailAccountId(wifeCreditCard.account.id)}
                        aria-label="Xem sao kê thẻ vợ"
                        className="w-10 h-10 rounded-xl bg-white/15 hover:bg-white/25 text-white flex items-center justify-center tap-spring cursor-pointer"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setRepayingCard(wifeCreditCard)}
                        className="min-h-[40px] px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs shadow-xs tap-spring cursor-pointer"
                      >
                        Thanh toán
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </HorizontalCardCarousel>
          );
        })()}
      </div>

      {/* 3. DANH SÁCH VÍ & TÀI KHOẢN THANH TOÁN */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-200 px-0.5">
          <span>Tài Khoản & Tiền Mặt ({bankAndCashAccounts.length})</span>
          <button
            type="button"
            onClick={openAdd}
            className="min-h-[36px] inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold shadow-xs cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Thêm ví/thẻ</span>
          </button>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-xl border border-[#DCE4EE] dark:border-slate-800 shadow-xs divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
          {bankAndCashAccounts.length === 0 ? (
            <div className="p-6 text-center space-y-2">
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Chưa có ví tiền mặt hoặc tài khoản ngân hàng nào.
              </p>
              <button
                type="button"
                onClick={openAdd}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-bold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Thêm ví ngay</span>
              </button>
            </div>
          ) : bankAndCashAccounts.map((acc) => {
            const isHusband = acc.owner === "HUSBAND";
            const isCash = acc.type === "CASH";

            return (
              <div
                key={acc.id}
                className="p-3.5 flex items-center justify-between gap-2 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
              >
                <div
                  onClick={() => setDetailAccountId(acc.id)}
                  className="flex items-center gap-3 min-w-0 flex-1 cursor-pointer"
                >
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center text-sm font-bold shrink-0 ${
                      isCash
                        ? "bg-amber-50 dark:bg-amber-500/15 text-amber-600 dark:text-amber-400"
                        : isHusband
                        ? "bg-blue-50 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400"
                        : "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                    }`}
                  >
                    {isCash ? (
                      <Banknote className="w-4 h-4" />
                    ) : (
                      <Landmark className="w-4 h-4" />
                    )}
                  </div>

                  <div className="min-w-0">
                    <span className="font-bold text-xs sm:text-sm text-slate-800 dark:text-slate-100 block truncate">
                      {acc.name}
                    </span>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 flex items-center gap-1 font-medium">
                      <MemberBadge
                        member={acc.owner}
                        husbandName={settings.husbandName}
                        wifeName={settings.wifeName}
                        sharedLabel="Quỹ chung"
                        size="xs"
                      />
                      {acc.accountNumber ? <span className="truncate">· {acc.accountNumber}</span> : null}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <div className="text-right">
                    <span className="font-black text-xs sm:text-sm text-blue-600 dark:text-blue-400 block">
                      {formatVNDMasked(acc.currentBalance, isPrivacyMode)}
                    </span>
                    <span className="text-[10px] text-slate-400 dark:text-slate-500 font-medium block">Khả dụng</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => openEdit(acc)}
                    aria-label={`Sửa tài khoản ${acc.name}`}
                    className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 flex items-center justify-center cursor-pointer"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTargetId(acc.id)}
                    aria-label={`Xóa tài khoản ${acc.name}`}
                    className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Sheet Chi tiết sổ giao dịch của ví */}
      <MotionSheet
        isOpen={detailAccount !== null}
        onClose={() => setDetailAccountId(null)}
        ariaLabel={detailAccount ? `Sổ chi tiết ${detailAccount.name}` : "Sổ chi tiết ví"}
        zIndexClass="z-[55]"
        panelClassName="w-full max-w-lg mx-auto bg-white dark:bg-slate-900 rounded-t-3xl border-t border-slate-200 dark:border-slate-800 p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] max-h-[82dvh] flex flex-col space-y-3"
      >
        {detailAccount && (
          <>
            <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-700 mx-auto -mt-1 shrink-0" />
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">{detailAccount.name}</h3>
                <p className="text-xs font-bold text-blue-600 dark:text-blue-400 tabular-nums">
                  {detailAccount.type === "CREDIT_CARD" ? "Dư nợ hiện tại: " : "Số dư hiện tại: "}
                  {formatVNDMasked(detailAccount.currentBalance, isPrivacyMode)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailAccountId(null)}
                aria-label="Đóng sổ chi tiết"
                className="w-10 h-10 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
              {accountTxList.length === 0 ? (
                <p className="py-10 text-center text-xs text-slate-400 dark:text-slate-500">Chưa có giao dịch phát sinh</p>
              ) : (
                accountTxList.map((tx) => {
                  const cat = getCategoryById(tx.categoryId);
                  return (
                    <div key={tx.id} className="py-2.5 flex items-center justify-between text-xs gap-2">
                      <div className="min-w-0">
                        <span className="font-bold text-slate-800 dark:text-slate-100 block truncate">
                          {tx.note || cat?.name || "Giao dịch"}
                        </span>
                        <span className="text-[10px] text-slate-400 dark:text-slate-500">
                          {formatDateVN(tx.date)} · {cat?.name || tx.type}
                        </span>
                      </div>
                      <span
                        className={`font-black shrink-0 ${
                          tx.type === "EXPENSE"
                            ? "text-rose-600 dark:text-rose-400"
                            : tx.type === "INCOME"
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-blue-600 dark:text-blue-400"
                        }`}
                      >
                        {formatVNDMasked(tx.amount, isPrivacyMode)}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </>
        )}
      </MotionSheet>

      {/* Modal Thêm / Sửa Tài khoản */}
      <MotionDialog
        isOpen={isAccountModalOpen}
        onClose={() => setIsAccountModalOpen(false)}
        mobileVariant="sheet"
        ariaLabel={editingAccount ? "Sửa ví / thẻ" : "Thêm ví / thẻ mới"}
        zIndexClass="z-[55]"
        backdropClassName="bg-black/60 backdrop-blur-xs"
        panelClassName="w-full max-w-sm bg-white dark:bg-slate-900 rounded-t-[24px] sm:rounded-2xl p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] sm:pb-5 border border-[#DCE4EE] dark:border-slate-800 shadow-2xl space-y-3 max-h-[90dvh] overflow-y-auto"
      >
        <div
          aria-hidden="true"
          className="w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-700 mx-auto -mt-1 shrink-0 sm:hidden"
        />
        <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
          <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">
            {editingAccount ? "Sửa ví / thẻ" : "Thêm ví / thẻ mới"}
          </h3>
          <button
            type="button"
            onClick={() => setIsAccountModalOpen(false)}
            aria-label="Đóng hộp thoại ví"
            className="w-10 h-10 rounded-full sm:rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 bg-slate-100 dark:bg-slate-800 sm:bg-transparent hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

            <form onSubmit={handleSubmit} className="space-y-3">
              {formError && (
                <p role="alert" className="text-xs font-semibold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 rounded-lg px-3 py-2">
                  {formError}
                </p>
              )}
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Chủ sở hữu</label>
                <div className="grid grid-cols-3 gap-1.5 text-xs font-bold">
                  {(["HUSBAND", "WIFE", "SHARED"] as FamilyMember[]).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setOwner(m)}
                      className={`min-h-[44px] py-2 px-1.5 rounded-lg border flex items-center justify-center cursor-pointer ${
                        owner === m
                          ? "bg-blue-600 text-white border-blue-600"
                          : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                      }`}
                    >
                      <MemberBadge
                        member={m}
                        husbandName={settings.husbandName}
                        wifeName={settings.wifeName}
                        sharedLabel="Quỹ chung"
                        size="xs"
                        inheritColor={owner === m}
                      />
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Tên tài khoản</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full min-h-[44px] bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl sm:rounded-lg px-3 py-2 text-base sm:text-sm font-semibold text-slate-800 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Loại</label>
                <div className="sm:hidden">
                  <MobileBottomPicker
                    title="Chọn loại tài khoản"
                    value={type}
                    disabled={editingAccount !== null}
                    onChange={(val) => setType(val as AccountType)}
                    zIndexClass="z-[75]"
                    leadingIcon={<Wallet className="w-4 h-4" />}
                    options={[
                      {
                        value: "BANK",
                        label: "Ngân hàng",
                        icon: <Landmark className="w-4 h-4 text-blue-600 dark:text-blue-400" />,
                      },
                      {
                        value: "CREDIT_CARD",
                        label: "Thẻ tín dụng",
                        icon: <CreditCard className="w-4 h-4 text-amber-600 dark:text-amber-400" />,
                      },
                      {
                        value: "CASH",
                        label: "Tiền mặt",
                        icon: <Banknote className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />,
                      },
                      {
                        value: "E_WALLET",
                        label: "Ví điện tử",
                        icon: <Wallet className="w-4 h-4 text-purple-600 dark:text-purple-400" />,
                      },
                    ]}
                  />
                </div>
                <select
                  disabled={editingAccount !== null}
                  value={type}
                  onChange={(e) => setType(e.target.value as AccountType)}
                  className="hidden sm:block w-full min-h-[42px] bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm font-semibold text-slate-800 dark:text-slate-100"
                >
                  <option value="BANK">Ngân hàng</option>
                  <option value="CREDIT_CARD">Thẻ tín dụng</option>
                  <option value="CASH">Tiền mặt</option>
                  <option value="E_WALLET">Ví điện tử</option>
                </select>
              </div>

              {type === "CREDIT_CARD" ? (
                <>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Hạn mức thẻ (VND)</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      required
                      value={creditLimit}
                      onChange={(e) => {
                        const raw = e.target.value.replace(/[^0-9]/g, "");
                        setCreditLimit(raw ? new Intl.NumberFormat("vi-VN").format(parseInt(raw, 10)) : "");
                      }}
                      className="w-full min-h-[44px] bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl sm:rounded-lg px-3 py-2 text-base sm:text-sm font-bold text-slate-800 dark:text-slate-100 tabular-nums"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Ngày sao kê</label>
                      <input
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={28}
                        value={statementDay}
                        onChange={(e) => setStatementDay(e.target.value)}
                        className="w-full min-h-[44px] bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl sm:rounded-lg px-3 py-2 text-base sm:text-sm font-bold text-slate-800 dark:text-slate-100 tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Ngày đáo hạn</label>
                      <input
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={28}
                        value={dueDay}
                        onChange={(e) => setDueDay(e.target.value)}
                        className="w-full min-h-[44px] bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl sm:rounded-lg px-3 py-2 text-base sm:text-sm font-bold text-slate-800 dark:text-slate-100 tabular-nums"
                      />
                    </div>
                  </div>
                </>
              ) : (
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Số dư đầu kỳ (VND)</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={initialBalance}
                    onChange={(e) => {
                      const trimmed = e.target.value.trim();
                      const isNeg = trimmed.startsWith("-");
                      const raw = trimmed.replace(/[^0-9]/g, "");
                      if (!raw) {
                        setInitialBalance(isNeg ? "-" : "");
                      } else {
                        const formatted = new Intl.NumberFormat("vi-VN").format(parseInt(raw, 10));
                        setInitialBalance(isNeg ? `-${formatted}` : formatted);
                      }
                    }}
                    className="w-full min-h-[44px] bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl sm:rounded-lg px-3 py-2 text-base sm:text-sm font-bold text-slate-800 dark:text-slate-100 tabular-nums"
                  />
                </div>
              )}

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAccountModalOpen(false)}
                  className="flex-1 min-h-[44px] py-2 rounded-xl sm:rounded-lg bg-slate-100 dark:bg-slate-800 text-xs sm:text-sm font-bold text-slate-600 dark:text-slate-300 cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="flex-1 min-h-[44px] py-2 rounded-xl sm:rounded-lg bg-blue-600 hover:bg-blue-700 text-xs sm:text-sm font-bold text-white cursor-pointer"
                >
                  Lưu
                </button>
              </div>
            </form>
      </MotionDialog>

      {/* Action Sheet trả nợ thẻ BIDV */}
      <CreditCardRepaymentSheet
        cardInfo={repayingCard}
        isOpen={repayingCard !== null}
        onClose={() => setRepayingCard(null)}
      />

      <ConfirmDialog
        isOpen={deleteTargetId !== null}
        title="Xóa tài khoản này?"
        message="Tài khoản sẽ bị xóa khỏi danh sách ví của gia đình."
        confirmLabel="Xóa"
        cancelLabel="Hủy"
        isDanger={true}
        onConfirm={() => {
          if (deleteTargetId) {
            const res = deleteAccount(deleteTargetId);
            if (!res.ok) {
              setDeleteError(
                res.error || "Không thể xóa tài khoản đang có giao dịch hoặc quy tắc định kỳ liên kết."
              );
            } else {
              setDeleteError(null);
            }
            setDeleteTargetId(null);
          }
        }}
        onCancel={() => setDeleteTargetId(null)}
      />
    </div>
  );
}

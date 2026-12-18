"use client";

import React, { useEffect, useRef, useState } from "react";
import { CheckCircle2, X, Landmark, TrendingUp } from "lucide-react";
import { useFinanceLedger, useFinanceShell } from "@/context/FinanceContext";
import { DebtItem, DebtType, FamilyMember, InvestmentItem, InvestmentType } from "@/types/finance";
import { formatDateVN, formatVNDMasked } from "@/lib/formatters";
import { copyTextToClipboard } from "@/lib/rowClipboard";
import { getScopedStorageKey } from "@/lib/storage";
import { useTableDensity } from "@/components/common/table";
import { useHaptic } from "@/src/hooks/useHaptic";
import { MotionDirectionalTabPanel, useTabDirection } from "@/components/common/MotionPrimitives";
import {
  DEBTS_COLS_STORAGE_KEY,
  DebtColumnId,
  DEFAULT_DEBT_COL_VISIBILITY,
  DEFAULT_INVEST_COL_VISIBILITY,
  getInvestmentTypeLabel,
  INVEST_COLS_STORAGE_KEY,
  InvestColumnId,
  readStoredCols,
} from "@/components/debts-invest/debtsInvestConfig";
import { DebtsSection } from "@/components/debts-invest/DebtsSection";
import { InvestmentsSection } from "@/components/debts-invest/InvestmentsSection";
import { DebtAndInvestModals } from "@/components/debts-invest/DebtAndInvestModals";

export function DebtsInvestView() {
  const { isPrivacyMode } = useFinanceShell();
  const {
    debts,
    investments,
    accounts,
    settings,
    addDebt,
    updateDebt,
    payDebt,
    deleteDebt,
    addInvestment,
    updateInvestment,
    deleteInvestment,
  } = useFinanceLedger();

  const { density, setDensity, config: densityConfig } = useTableDensity("debts_invest");
  const haptic = useHaptic();
  const [mobileSectionTab, setMobileSectionTab] = useState<"DEBTS" | "INVESTMENTS">("DEBTS");
  const mobileTabDirection = useTabDirection(["DEBTS", "INVESTMENTS"] as const, mobileSectionTab);

  const [isDebtModalOpen, setIsDebtModalOpen] = useState(false);
  const [editingDebt, setEditingDebt] = useState<DebtItem | null>(null);
  const [isInvestModalOpen, setIsInvestModalOpen] = useState(false);
  const [editingInvest, setEditingInvest] = useState<InvestmentItem | null>(null);
  const [payTargetDebt, setPayTargetDebt] = useState<DebtItem | null>(null);
  const [payAmount, setPayAmount] = useState("");
  const [paySourceAccountId, setPaySourceAccountId] = useState("");
  const [deleteDebtId, setDeleteDebtId] = useState<string | null>(null);
  const [deleteInvestId, setDeleteInvestId] = useState<string | null>(null);

  // Debt Form
  const [debtName, setDebtName] = useState("");
  const [debtType, setDebtType] = useState<DebtType>("BORROW");
  const [debtMemberId, setDebtMemberId] = useState<FamilyMember>("SHARED");
  const [debtTotal, setDebtTotal] = useState("");
  const [debtInterest, setDebtInterest] = useState("0");
  const [debtStartDate, setDebtStartDate] = useState("");
  const [debtDueDate, setDebtDueDate] = useState("");

  // Investment Form
  const [invName, setInvName] = useState("");
  const [invType, setInvType] = useState<InvestmentType>("SAVINGS");
  const [invMemberId, setInvMemberId] = useState<FamilyMember>("SHARED");
  const [invAmount, setInvAmount] = useState("");
  const [invCurrentValue, setInvCurrentValue] = useState("");
  const [invProfit, setInvProfit] = useState("6.5");
  const [invStartDate, setInvStartDate] = useState("");

  const [debtFormError, setDebtFormError] = useState<string | null>(null);
  const [investFormError, setInvestFormError] = useState<string | null>(null);
  const [payFormError, setPayFormError] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);
  const noticeTimerRef = useRef<number | null>(null);

  const [debtColVisibility, setDebtColVisibility] = useState<Record<DebtColumnId, boolean>>(() =>
    readStoredCols<DebtColumnId>(DEBTS_COLS_STORAGE_KEY, DEFAULT_DEBT_COL_VISIBILITY, "name")
  );
  const [investColVisibility, setInvestColVisibility] = useState<Record<InvestColumnId, boolean>>(
    () =>
      readStoredCols<InvestColumnId>(INVEST_COLS_STORAGE_KEY, DEFAULT_INVEST_COL_VISIBILITY, "name")
  );

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const key = getScopedStorageKey(DEBTS_COLS_STORAGE_KEY) || DEBTS_COLS_STORAGE_KEY;
      window.localStorage.setItem(key, JSON.stringify(debtColVisibility));
    } catch {
      // Ignore quota errors
    }
  }, [debtColVisibility]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const key = getScopedStorageKey(INVEST_COLS_STORAGE_KEY) || INVEST_COLS_STORAGE_KEY;
      window.localStorage.setItem(key, JSON.stringify(investColVisibility));
    } catch {
      // Ignore quota errors
    }
  }, [investColVisibility]);

  const flashNotice = (msg: string) => {
    setNoticeMsg(msg);
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current);
    }
    noticeTimerRef.current = window.setTimeout(() => {
      setNoticeMsg(null);
      noticeTimerRef.current = null;
    }, 3000);
  };

  const handleOpenAddDebt = () => {
    setEditingDebt(null);
    setDebtFormError(null);
    setDebtName("");
    setDebtType("BORROW");
    setDebtMemberId("SHARED");
    setDebtTotal("");
    setDebtInterest("0");
    setDebtStartDate(new Date().toISOString().split("T")[0]);
    setDebtDueDate("");
    setIsDebtModalOpen(true);
  };

  const handleOpenEditDebt = (d: DebtItem) => {
    setEditingDebt(d);
    setDebtFormError(null);
    setDebtName(d.name);
    setDebtType(d.type || "BORROW");
    setDebtMemberId(d.memberId || "SHARED");
    setDebtTotal(new Intl.NumberFormat("vi-VN").format(d.totalAmount));
    setDebtInterest(String(d.interestRate || 0));
    setDebtStartDate(d.startDate || "");
    setDebtDueDate(d.dueDate || "");
    setIsDebtModalOpen(true);
  };

  const handleDuplicateDebt = (d: DebtItem) => {
    setEditingDebt(null);
    setDebtFormError(null);
    setDebtName(`${d.name} (Bản sao)`);
    setDebtType(d.type || "BORROW");
    setDebtMemberId(d.memberId || "SHARED");
    setDebtTotal(new Intl.NumberFormat("vi-VN").format(d.totalAmount));
    setDebtInterest(String(d.interestRate || 0));
    setDebtStartDate(new Date().toISOString().split("T")[0]);
    setDebtDueDate(d.dueDate || "");
    setIsDebtModalOpen(true);
  };

  const handleCopyDebtSummary = async (d: DebtItem) => {
    const remaining = Math.max(0, d.totalAmount - d.paidAmount);
    const kindLabel = d.type === "LEND" ? "Cho vay" : "Đi vay";
    const summary = [
      `[${kindLabel}] ${d.name}`,
      `Tổng: ${formatVNDMasked(d.totalAmount, isPrivacyMode)}`,
      `Còn lại: ${formatVNDMasked(remaining, isPrivacyMode)}`,
      `Đáo hạn: ${formatDateVN(d.dueDate)}`,
      `Lãi suất: ${d.interestRate}%/năm`,
    ].join(" | ");
    const ok = await copyTextToClipboard(summary);
    flashNotice(
      ok ? "Đã sao chép tóm tắt khoản nợ ✓" : "Không thể truy cập Clipboard trên trình duyệt."
    );
  };

  const handleSaveDebt = (e: React.FormEvent) => {
    e.preventDefault();
    if (!debtName.trim()) {
      haptic.error();
      setDebtFormError("Vui lòng nhập tên khoản nợ.");
      return;
    }

    const total = parseFloat(debtTotal.replace(/[^0-9]/g, "")) || 0;
    if (total <= 0) {
      haptic.error();
      setDebtFormError("Số tiền gốc phải lớn hơn 0.");
      return;
    }
    const interest = Math.max(0, parseFloat(debtInterest) || 0);
    setDebtFormError(null);

    if (editingDebt) {
      updateDebt(editingDebt.id, {
        name: debtName.trim(),
        type: debtType,
        memberId: debtMemberId,
        totalAmount: total,
        interestRate: interest,
        startDate: debtStartDate,
        dueDate: debtDueDate,
      });
    } else {
      addDebt({
        name: debtName.trim(),
        type: debtType,
        memberId: debtMemberId,
        totalAmount: total,
        paidAmount: 0,
        interestRate: interest,
        startDate: debtStartDate || new Date().toISOString().split("T")[0],
        dueDate: debtDueDate || new Date().toISOString().split("T")[0],
        status: "ACTIVE",
      });
    }

    haptic.success();
    setIsDebtModalOpen(false);
    setEditingDebt(null);
  };

  const handlePayDebtSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payTargetDebt) return;

    const amt = parseFloat(payAmount.replace(/[^0-9]/g, "")) || 0;
    if (amt <= 0) {
      haptic.error();
      setPayFormError("Số tiền thanh toán phải lớn hơn 0.");
      return;
    }
    setPayFormError(null);
    payDebt(payTargetDebt.id, amt, paySourceAccountId || undefined);
    haptic.success();
    setPayTargetDebt(null);
    setPayAmount("");
    setPaySourceAccountId("");
  };

  const handleOpenAddInvest = () => {
    setEditingInvest(null);
    setInvestFormError(null);
    setInvName("");
    setInvType("SAVINGS");
    setInvMemberId("SHARED");
    setInvAmount("");
    setInvCurrentValue("");
    setInvProfit("6.5");
    setInvStartDate(new Date().toISOString().split("T")[0]);
    setIsInvestModalOpen(true);
  };

  const handleOpenEditInvest = (inv: InvestmentItem) => {
    setEditingInvest(inv);
    setInvestFormError(null);
    setInvName(inv.name);
    setInvType(inv.type);
    setInvMemberId(inv.memberId || "SHARED");
    setInvAmount(new Intl.NumberFormat("vi-VN").format(inv.amount));
    setInvCurrentValue(new Intl.NumberFormat("vi-VN").format(inv.currentValue ?? inv.amount));
    setInvProfit(String(inv.expectedProfitRate || 0));
    setInvStartDate(inv.startDate || "");
    setIsInvestModalOpen(true);
  };

  const handleDuplicateInvest = (inv: InvestmentItem) => {
    setEditingInvest(null);
    setInvestFormError(null);
    setInvName(`${inv.name} (Bản sao)`);
    setInvType(inv.type);
    setInvMemberId(inv.memberId || "SHARED");
    setInvAmount(new Intl.NumberFormat("vi-VN").format(inv.amount));
    setInvCurrentValue(new Intl.NumberFormat("vi-VN").format(inv.currentValue ?? inv.amount));
    setInvProfit(String(inv.expectedProfitRate || 0));
    setInvStartDate(new Date().toISOString().split("T")[0]);
    setIsInvestModalOpen(true);
  };

  const handleCopyInvestSummary = async (inv: InvestmentItem) => {
    const curVal = inv.currentValue ?? inv.amount;
    const roi = inv.amount > 0 ? Math.round(((curVal - inv.amount) / inv.amount) * 1000) / 10 : 0;
    const typeLabel = getInvestmentTypeLabel(inv.type);
    const summary = [
      `[${typeLabel}] ${inv.name}`,
      `Vốn: ${formatVNDMasked(inv.amount, isPrivacyMode)}`,
      `Hiện tại: ${formatVNDMasked(curVal, isPrivacyMode)}`,
      `ROI: ${roi >= 0 ? "+" : ""}${roi}%`,
      `Ngày bắt đầu: ${formatDateVN(inv.startDate)}`,
    ].join(" | ");
    const ok = await copyTextToClipboard(summary);
    flashNotice(
      ok ? "Đã sao chép tóm tắt khoản đầu tư ✓" : "Không thể truy cập Clipboard trên trình duyệt."
    );
  };

  const handleSaveInvest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!invName.trim()) {
      haptic.error();
      setInvestFormError("Vui lòng nhập tên khoản đầu tư.");
      return;
    }

    const amt = parseFloat(invAmount.replace(/[^0-9]/g, "")) || 0;
    if (amt <= 0) {
      haptic.error();
      setInvestFormError("Số tiền vốn gốc phải lớn hơn 0.");
      return;
    }
    const profit = parseFloat(invProfit) || 0;
    const rawCur = invCurrentValue.replace(/[^0-9]/g, "");
    const parsedCur = rawCur !== "" ? parseFloat(rawCur) : NaN;
    const currentVal =
      !isNaN(parsedCur) && parsedCur >= 0 ? parsedCur : Math.round(amt * (1 + profit / 100));
    setInvestFormError(null);

    if (editingInvest) {
      updateInvestment(editingInvest.id, {
        name: invName.trim(),
        type: invType,
        memberId: invMemberId,
        amount: amt,
        currentValue: currentVal,
        expectedProfitRate: profit,
        startDate: invStartDate,
      });
    } else {
      addInvestment({
        name: invName.trim(),
        type: invType,
        memberId: invMemberId,
        amount: amt,
        currentValue: currentVal,
        expectedProfitRate: profit,
        startDate: invStartDate || new Date().toISOString().split("T")[0],
        status: "ACTIVE",
      });
    }

    haptic.success();
    setIsInvestModalOpen(false);
    setEditingInvest(null);
  };

  return (
    <div className="space-y-8">
      {noticeMsg && (
        <div
          role="status"
          className="px-3.5 py-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center justify-between gap-2 shadow-xs"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{noticeMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setNoticeMsg(null)}
            aria-label="Đóng thông báo"
            className="p-0.5 text-emerald-600 dark:text-emerald-300 hover:opacity-80 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Mobile Segmented Switcher (< md) with ~150ms directional slide */}
      <div className="md:hidden space-y-4">
        <div
          role="tablist"
          aria-label="Phân khu Công nợ và Đầu tư"
          className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-white dark:bg-slate-900 border border-[#DCE4EE] dark:border-slate-800 shadow-xs"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mobileSectionTab === "DEBTS"}
            onClick={() => setMobileSectionTab("DEBTS")}
            className={`min-h-[42px] px-3 py-1.5 rounded-lg text-xs font-extrabold inline-flex items-center justify-center gap-1.5 tap-spring cursor-pointer tabular-nums ${
              mobileSectionTab === "DEBTS"
                ? "bg-[#1E3A8A] dark:bg-blue-600 text-white shadow-xs"
                : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            }`}
          >
            <Landmark className="w-3.5 h-3.5 shrink-0" />
            <span>Công nợ ({debts.length})</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mobileSectionTab === "INVESTMENTS"}
            onClick={() => setMobileSectionTab("INVESTMENTS")}
            className={`min-h-[42px] px-3 py-1.5 rounded-lg text-xs font-extrabold inline-flex items-center justify-center gap-1.5 tap-spring cursor-pointer tabular-nums ${
              mobileSectionTab === "INVESTMENTS"
                ? "bg-[#1E3A8A] dark:bg-blue-600 text-white shadow-xs"
                : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            }`}
          >
            <TrendingUp className="w-3.5 h-3.5 shrink-0" />
            <span>Đầu tư ({investments.length})</span>
          </button>
        </div>

        <MotionDirectionalTabPanel
          tabKey={mobileSectionTab}
          direction={mobileTabDirection}
          role="tabpanel"
          ariaLabel={mobileSectionTab === "DEBTS" ? "Công nợ" : "Đầu tư"}
        >
          {mobileSectionTab === "DEBTS" ? (
            <DebtsSection
              debts={debts}
              isPrivacyMode={isPrivacyMode}
              density={density}
              onDensityChange={setDensity}
              densityConfig={densityConfig}
              debtColVisibility={debtColVisibility}
              onToggleDebtCol={(colId) => {
                const id = colId as DebtColumnId;
                if (id === "name") return;
                setDebtColVisibility((prev) => ({ ...prev, [id]: !prev[id] }));
              }}
              onResetDebtCols={() => setDebtColVisibility(DEFAULT_DEBT_COL_VISIBILITY)}
              onOpenAddDebt={handleOpenAddDebt}
              onOpenEditDebt={handleOpenEditDebt}
              onDuplicateDebt={handleDuplicateDebt}
              onCopyDebtSummary={handleCopyDebtSummary}
              onOpenPayDebt={(d) => {
                setPayTargetDebt(d);
                setPayAmount("");
                setPayFormError(null);
                setPaySourceAccountId(accounts[0]?.id || "");
              }}
              onRequestDeleteDebt={setDeleteDebtId}
              onFlashNotice={flashNotice}
            />
          ) : (
            <InvestmentsSection
              investments={investments}
              isPrivacyMode={isPrivacyMode}
              density={density}
              onDensityChange={setDensity}
              densityConfig={densityConfig}
              investColVisibility={investColVisibility}
              onToggleInvestCol={(colId) => {
                const id = colId as InvestColumnId;
                if (id === "name") return;
                setInvestColVisibility((prev) => ({ ...prev, [id]: !prev[id] }));
              }}
              onResetInvestCols={() => setInvestColVisibility(DEFAULT_INVEST_COL_VISIBILITY)}
              onOpenAddInvest={handleOpenAddInvest}
              onOpenEditInvest={handleOpenEditInvest}
              onDuplicateInvest={handleDuplicateInvest}
              onCopyInvestSummary={handleCopyInvestSummary}
              onUpdateInvestment={updateInvestment}
              onRequestDeleteInvest={setDeleteInvestId}
              onFlashNotice={flashNotice}
            />
          )}
        </MotionDirectionalTabPanel>
      </div>

      {/* Desktop Stacked View (md+) */}
      <div className="hidden md:block space-y-8">
        <DebtsSection
          debts={debts}
          isPrivacyMode={isPrivacyMode}
          density={density}
          onDensityChange={setDensity}
          densityConfig={densityConfig}
          debtColVisibility={debtColVisibility}
          onToggleDebtCol={(colId) => {
            const id = colId as DebtColumnId;
            if (id === "name") return;
            setDebtColVisibility((prev) => ({ ...prev, [id]: !prev[id] }));
          }}
          onResetDebtCols={() => setDebtColVisibility(DEFAULT_DEBT_COL_VISIBILITY)}
          onOpenAddDebt={handleOpenAddDebt}
          onOpenEditDebt={handleOpenEditDebt}
          onDuplicateDebt={handleDuplicateDebt}
          onCopyDebtSummary={handleCopyDebtSummary}
          onOpenPayDebt={(d) => {
            setPayTargetDebt(d);
            setPayAmount("");
            setPayFormError(null);
            setPaySourceAccountId(accounts[0]?.id || "");
          }}
          onRequestDeleteDebt={setDeleteDebtId}
          onFlashNotice={flashNotice}
        />

        <InvestmentsSection
          investments={investments}
          isPrivacyMode={isPrivacyMode}
          density={density}
          onDensityChange={setDensity}
          densityConfig={densityConfig}
          investColVisibility={investColVisibility}
          onToggleInvestCol={(colId) => {
            const id = colId as InvestColumnId;
            if (id === "name") return;
            setInvestColVisibility((prev) => ({ ...prev, [id]: !prev[id] }));
          }}
          onResetInvestCols={() => setInvestColVisibility(DEFAULT_INVEST_COL_VISIBILITY)}
          onOpenAddInvest={handleOpenAddInvest}
          onOpenEditInvest={handleOpenEditInvest}
          onDuplicateInvest={handleDuplicateInvest}
          onCopyInvestSummary={handleCopyInvestSummary}
          onUpdateInvestment={updateInvestment}
          onRequestDeleteInvest={setDeleteInvestId}
          onFlashNotice={flashNotice}
        />
      </div>

      <DebtAndInvestModals
        accounts={accounts}
        settings={settings}
        isPrivacyMode={isPrivacyMode}
        payTargetDebt={payTargetDebt}
        payAmount={payAmount}
        paySourceAccountId={paySourceAccountId}
        payFormError={payFormError}
        onChangePayAmount={setPayAmount}
        onChangePaySourceAccountId={setPaySourceAccountId}
        onClosePayModal={() => setPayTargetDebt(null)}
        onSubmitPayDebt={handlePayDebtSubmit}
        isDebtModalOpen={isDebtModalOpen}
        editingDebt={editingDebt}
        debtFormError={debtFormError}
        debtType={debtType}
        debtName={debtName}
        debtTotal={debtTotal}
        debtMemberId={debtMemberId}
        debtStartDate={debtStartDate}
        debtDueDate={debtDueDate}
        debtInterest={debtInterest}
        onChangeDebtType={setDebtType}
        onChangeDebtName={setDebtName}
        onChangeDebtTotal={setDebtTotal}
        onChangeDebtMemberId={setDebtMemberId}
        onChangeDebtStartDate={setDebtStartDate}
        onChangeDebtDueDate={setDebtDueDate}
        onChangeDebtInterest={setDebtInterest}
        onCloseDebtModal={() => {
          setIsDebtModalOpen(false);
          setEditingDebt(null);
        }}
        onSubmitDebt={handleSaveDebt}
        isInvestModalOpen={isInvestModalOpen}
        editingInvest={editingInvest}
        investFormError={investFormError}
        invName={invName}
        invType={invType}
        invMemberId={invMemberId}
        invAmount={invAmount}
        invCurrentValue={invCurrentValue}
        invProfit={invProfit}
        invStartDate={invStartDate}
        onChangeInvName={setInvName}
        onChangeInvType={setInvType}
        onChangeInvMemberId={setInvMemberId}
        onChangeInvAmount={setInvAmount}
        onChangeInvCurrentValue={setInvCurrentValue}
        onChangeInvProfit={setInvProfit}
        onChangeInvStartDate={setInvStartDate}
        onCloseInvestModal={() => {
          setIsInvestModalOpen(false);
          setEditingInvest(null);
        }}
        onSubmitInvest={handleSaveInvest}
        deleteDebtId={deleteDebtId}
        onConfirmDeleteDebt={() => {
          if (deleteDebtId) {
            deleteDebt(deleteDebtId);
            setDeleteDebtId(null);
          }
        }}
        onCancelDeleteDebt={() => setDeleteDebtId(null)}
        deleteInvestId={deleteInvestId}
        onConfirmDeleteInvest={() => {
          if (deleteInvestId) {
            deleteInvestment(deleteInvestId);
            setDeleteInvestId(null);
          }
        }}
        onCancelDeleteInvest={() => setDeleteInvestId(null)}
      />
    </div>
  );
}

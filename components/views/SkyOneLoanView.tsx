"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Wallet,
} from "lucide-react";
import { SkyOneAdvisorView } from "@/components/views/SkyOneAdvisorView";
import { SkyOneOverviewTab } from "@/components/skyone/tabs/SkyOneOverviewTab";
import { SkyOneScheduleTab } from "@/components/skyone/tabs/SkyOneScheduleTab";
import { SkyOnePrepaymentTab } from "@/components/skyone/tabs/SkyOnePrepaymentTab";
import { SkyOneContractTab } from "@/components/skyone/tabs/SkyOneContractTab";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { MobileBottomPicker, MobilePickerOption } from "@/components/common/MobileBottomPicker";
import {
  MotionDialog,
  MotionDirectionalTabPanel,
  useTabDirection,
} from "@/components/common/MotionPrimitives";
import { useFinance } from "@/context/FinanceContext";
import { useActiveTasks } from "@/context/ActiveTaskContext";
import { useHaptic } from "@/src/hooks/useHaptic";
import { useResponsive } from "@/src/hooks/useResponsive";
import { formatDateVN, formatVNDMasked } from "@/lib/formatters";
import {
  applyActualPaymentDateOverrides,
  calculateFamilyMonthlyIncome,
  calculateRateStressTest,
  calculateRealEstateMetrics,
  calculateSkyOneTabMetrics,
  generateMortgageSchedule,
  getTodayIsoDate,
  isValidIsoDate,
} from "@/lib/mortgageEngine";
import { MortgagePrepayStrategy, SkyOneSubTab } from "@/types/finance";

interface PendingConfirmState {
  kind: "PERIODS" | "PREPAYMENT";
  periods?: number[];
  prepayAmount?: number;
  prepayAfterPeriod?: number;
  prepayStrategy?: MortgagePrepayStrategy;
  title: string;
  description: string;
  totalCashOutflow: number;
}

const SKYONE_TAB_ORDER: readonly SkyOneSubTab[] = [
  "OVERVIEW",
  "ADVISOR",
  "SCHEDULE",
  "PREPAYMENT",
  "CONTRACT",
];

export function SkyOneLoanView() {
  const {
    skyoneLoan,
    skyoneTab,
    setSkyoneTab,
    skyoneHighlightPeriod,
    clearSkyoneHighlightPeriod,
    transactions,
    accounts,
    selectedMonth,
    themeMode,
    isPrivacyMode,
    settings,
    updateSkyOneContract,
    toggleSkyOnePinkBook5Pct,
    confirmSkyOnePeriods,
    undoSkyOnePeriod,
    addSkyOnePrepayment,
    deleteSkyOnePrepayment,
    addSkyOneRateAdjustment,
    deleteSkyOneRateAdjustment,
    resetSkyOneLoan,
  } = useFinance();
  const { startTask, finishTask } = useActiveTasks();

  const isDark = themeMode === "dark";
  const { isMobile } = useResponsive();
  const haptic = useHaptic();

  const subTab: SkyOneSubTab =
    skyoneTab === "ADVISOR" ||
    skyoneTab === "SCHEDULE" ||
    skyoneTab === "PREPAYMENT" ||
    skyoneTab === "CONTRACT"
      ? skyoneTab
      : "OVERVIEW";
  const tabDir = useTabDirection(SKYONE_TAB_ORDER, subTab);

  const [statusFeedback, setStatusFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  // Payment / Prepayment Confirmation Modal (Independent default + Opt-in Wallet link)
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirmState | null>(null);
  const [confirmPaidDate, setConfirmPaidDate] = useState<string>(() => getTodayIsoDate());
  const [confirmNote, setConfirmNote] = useState<string>("");
  const [linkToWallet, setLinkToWallet] = useState<boolean>(false);
  const [linkAccountId, setLinkAccountId] = useState<string>("");

  // Single Contract Reset Confirmation Modal (triggered from Contract tab)
  const [isResetModalOpen, setIsResetModalOpen] = useState(false);

  const nonCreditAccounts = useMemo(
    () => accounts.filter((a) => a.type !== "CREDIT_CARD"),
    [accounts]
  );

  const accountPickerOptions = useMemo<MobilePickerOption[]>(
    () =>
      nonCreditAccounts.map((acc) => ({
        value: acc.id,
        label: acc.name,
        rightText: formatVNDMasked(acc.currentBalance, isPrivacyMode),
        icon: <Wallet className="w-4 h-4 text-blue-600 dark:text-blue-400" />,
      })),
    [nonCreditAccounts, isPrivacyMode]
  );

  // Core Shared Calculations (Single Source of Truth across all 5 tabs)
  const schedule = useMemo(() => generateMortgageSchedule(skyoneLoan), [skyoneLoan]);

  const incomeInfo = useMemo(
    () => calculateFamilyMonthlyIncome(transactions, selectedMonth),
    [transactions, selectedMonth]
  );

  const realEstateMetrics = useMemo(
    () =>
      calculateRealEstateMetrics(
        skyoneLoan,
        schedule,
        incomeInfo.monthlyIncome,
        incomeInfo.sourceLabel
      ),
    [skyoneLoan, schedule, incomeInfo]
  );

  const stressScenarios = useMemo(
    () =>
      calculateRateStressTest(
        skyoneLoan,
        schedule,
        incomeInfo.monthlyIncome,
        [0, 1, 2, 3]
      ),
    [skyoneLoan, schedule, incomeInfo.monthlyIncome]
  );

  const tabMetrics = useMemo(
    () => calculateSkyOneTabMetrics(skyoneLoan, schedule),
    [skyoneLoan, schedule]
  );

  const showToast = (msg: string, type: "success" | "error" = "success") => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setStatusFeedback({ type, message: msg });
    toastTimerRef.current = window.setTimeout(() => {
      setStatusFeedback(null);
      toastTimerRef.current = null;
    }, 4500);
  };

  const openConfirmPeriodsModal = (periods: number[]) => {
    const unpaidTargets = schedule.rows.filter(
      (r) => periods.includes(r.period) && r.status !== "PAID"
    );
    if (unpaidTargets.length === 0) return;

    const totalCash = unpaidTargets.reduce((s, r) => s + r.totalPayment, 0);
    const defaultAccId =
      nonCreditAccounts.find((a) => a.owner === "HUSBAND")?.id ||
      nonCreditAccounts[0]?.id ||
      "";

    // Mặc định lấy đúng Ngày trả của kỳ khi xác nhận đơn kỳ để tính Actual/365 chuẩn ngay từ đầu
    setConfirmPaidDate(
      unpaidTargets.length === 1 ? unpaidTargets[0].dueDate : getTodayIsoDate()
    );
    setConfirmNote(
      unpaidTargets.length === 1
        ? `Thanh toán kỳ #${unpaidTargets[0].period}`
        : `Thanh toán gộp ${unpaidTargets.length} kỳ`
    );
    setLinkToWallet(false);
    setLinkAccountId(defaultAccId);
    setPendingConfirm({
      kind: "PERIODS",
      periods: unpaidTargets.map((r) => r.period),
      title:
        unpaidTargets.length === 1
          ? `Xác nhận đóng kỳ #${unpaidTargets[0].period}`
          : `Xác nhận đóng ${unpaidTargets.length} kỳ đã chọn`,
      description:
        unpaidTargets.length === 1
          ? `Ngày trả ${formatDateVN(unpaidTargets[0].dueDate)} · Gốc ${formatVNDMasked(
              unpaidTargets[0].principal,
              isPrivacyMode
            )} + Lãi ${formatVNDMasked(unpaidTargets[0].interest, isPrivacyMode)}.`
          : `Tổng thanh toán ${unpaidTargets.length} kỳ từ kỳ #${unpaidTargets[0].period} đến kỳ #${
              unpaidTargets[unpaidTargets.length - 1].period
            }.`,
      totalCashOutflow: totalCash,
    });
  };

  // Tính lại trực tiếp số tiền gốc + lãi Actual/365 khi người dùng đổi Ngày thanh toán trong hộp thoại
  const confirmPeriodsPreview = useMemo(() => {
    if (!pendingConfirm || pendingConfirm.kind !== "PERIODS" || !pendingConfirm.periods?.length) {
      return null;
    }
    const validDate = isValidIsoDate(confirmPaidDate);
    if (!validDate) {
      return {
        rows: [],
        totalPrincipal: 0,
        totalInterest: 0,
        totalCashOutflow: pendingConfirm.totalCashOutflow,
        invalidRow: null as (typeof schedule.rows)[number] | null,
        isDateInvalid: true,
        invalidMessage: "Vui lòng chọn Ngày thanh toán hợp lệ.",
      };
    }

    const previewContract = applyActualPaymentDateOverrides(
      skyoneLoan,
      pendingConfirm.periods,
      confirmPaidDate
    );
    const previewSchedule = generateMortgageSchedule(previewContract);
    const periodSet = new Set(pendingConfirm.periods);
    const targetRows = previewSchedule.rows.filter(
      (r) => periodSet.has(r.period) && r.status !== "PAID"
    );
    const invalidRow = targetRows.find((r) => r.isDateOrderInvalid) || null;
    const totalPrincipal = targetRows.reduce((s, r) => s + r.principal, 0);
    const totalInterest = targetRows.reduce((s, r) => s + r.interest, 0);

    return {
      rows: targetRows,
      totalPrincipal,
      totalInterest,
      totalCashOutflow: totalPrincipal + totalInterest,
      invalidRow,
      isDateInvalid: Boolean(invalidRow),
      invalidMessage: invalidRow
        ? `Ngày thanh toán kỳ #${invalidRow.period} phải sau ${formatDateVN(
            invalidRow.interestStartDate
          )} để tính lãi Actual/365.`
        : null,
    };
  }, [pendingConfirm, confirmPaidDate, skyoneLoan]);

  const openConfirmPrepaymentModal = (input: {
    amount: number;
    afterPeriod: number;
    strategy: MortgagePrepayStrategy;
    date: string;
    note: string;
    penaltyAmount: number;
    penaltyFeePercent: number;
    netInterestSaved: number;
    remainingBalanceBefore: number;
  }) => {
    const defaultAccId =
      nonCreditAccounts.find((a) => a.owner === "HUSBAND")?.id ||
      nonCreditAccounts[0]?.id ||
      "";
    const appliedPrincipal = Math.min(input.amount, input.remainingBalanceBefore);
    setConfirmPaidDate(input.date);
    setConfirmNote(input.note);
    setLinkToWallet(false);
    setLinkAccountId(defaultAccId);
    setPendingConfirm({
      kind: "PREPAYMENT",
      prepayAmount: input.amount,
      prepayAfterPeriod: input.afterPeriod,
      prepayStrategy: input.strategy,
      title: "Xác nhận lưu đợt trả gốc trước hạn",
      description: `Trả gốc ${formatVNDMasked(appliedPrincipal, isPrivacyMode)} (sau kỳ #${
        input.afterPeriod
      }) + phí phạt ${formatVNDMasked(input.penaltyAmount, isPrivacyMode)} (${
        input.penaltyFeePercent
      }%). Tiết kiệm lãi ròng dự kiến ${formatVNDMasked(
        input.netInterestSaved,
        isPrivacyMode
      )}.`,
      totalCashOutflow: appliedPrincipal + input.penaltyAmount,
    });
  };

  const executePendingConfirm = () => {
    if (!pendingConfirm) return;
    if (pendingConfirm.kind === "PERIODS" && confirmPeriodsPreview?.isDateInvalid) {
      haptic.error();
      return;
    }
    const accountToLink = linkToWallet && linkAccountId ? linkAccountId : undefined;

    if (pendingConfirm.kind === "PERIODS" && pendingConfirm.periods) {
      const count = confirmSkyOnePeriods(pendingConfirm.periods, {
        paidAt: confirmPaidDate,
        note: confirmNote.trim() || undefined,
        linkAccountId: accountToLink,
      });
      haptic.success();
      showToast(
        accountToLink
          ? `Đã xác nhận ${count} kỳ và ghi khoản chi vào Sổ giao dịch.`
          : `Đã xác nhận ${count} kỳ trên lịch vay Phú Đông SKYONE (theo dõi độc lập).`
      );
    } else if (pendingConfirm.kind === "PREPAYMENT" && pendingConfirm.prepayAmount) {
      addSkyOnePrepayment({
        amount: pendingConfirm.prepayAmount,
        afterPeriod: pendingConfirm.prepayAfterPeriod,
        strategy: pendingConfirm.prepayStrategy || "SHORTEN_TERM",
        date: confirmPaidDate,
        note: confirmNote.trim() || undefined,
        linkAccountId: accountToLink,
      });
      haptic.success();
      showToast(
        accountToLink
          ? "Đã ghi nhận đợt trả gốc trước hạn và trừ ví trong Sổ giao dịch."
          : "Đã ghi nhận đợt trả gốc trước hạn vào lịch sử căn hộ."
      );
    }

    setPendingConfirm(null);
  };

  return (
    <div className="space-y-6">
      {/* Toast Feedback */}
      {statusFeedback && (
        <div
          role={statusFeedback.type === "error" ? "alert" : "status"}
          className={`p-3.5 rounded-xl border text-xs sm:text-sm font-semibold flex items-center gap-2 ${
            statusFeedback.type === "error"
              ? "bg-rose-50 dark:bg-rose-950/60 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200"
              : "bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200"
          }`}
        >
          {statusFeedback.type === "error" ? (
            <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          )}
          <span>{statusFeedback.message}</span>
        </div>
      )}

      {/* 5 UNIFIED MODULAR SUB-TABS WITH DIRECTIONAL TRANSITION */}
      <MotionDirectionalTabPanel tabKey={subTab} direction={tabDir} className="w-full">
        {subTab === "OVERVIEW" && (
          <SkyOneOverviewTab
            contract={skyoneLoan}
            schedule={schedule}
            realEstateMetrics={realEstateMetrics}
            stressScenarios={stressScenarios}
            isPrivacyMode={isPrivacyMode}
            isDark={isDark}
            isMobile={isMobile}
            onConfirmNextPeriod={(period) => openConfirmPeriodsModal([period])}
            onOpenAdvisor={() => setSkyoneTab("ADVISOR")}
            onOpenContract={() => setSkyoneTab("CONTRACT")}
          />
        )}

        {subTab === "ADVISOR" && <SkyOneAdvisorView hideAutoSyncNotice />}

        {subTab === "SCHEDULE" && (
          <SkyOneScheduleTab
            contract={skyoneLoan}
            schedule={schedule}
            tabMetrics={tabMetrics}
            isPrivacyMode={isPrivacyMode}
            peekMode={settings.detailPeekMode ?? "CENTER"}
            highlightPeriod={skyoneHighlightPeriod}
            onClearHighlightPeriod={clearSkyoneHighlightPeriod}
            onOpenConfirmPeriods={openConfirmPeriodsModal}
            onUndoPeriod={undoSkyOnePeriod}
            onOpenContractTab={() => setSkyoneTab("CONTRACT")}
          />
        )}

        {subTab === "PREPAYMENT" && (
          <SkyOnePrepaymentTab
            contract={skyoneLoan}
            schedule={schedule}
            tabMetrics={tabMetrics}
            isPrivacyMode={isPrivacyMode}
            onRequestConfirmPrepayment={openConfirmPrepaymentModal}
            onDeletePrepayment={deleteSkyOnePrepayment}
          />
        )}

        {subTab === "CONTRACT" && (
          <SkyOneContractTab
            contract={skyoneLoan}
            schedule={schedule}
            tabMetrics={tabMetrics}
            isPrivacyMode={isPrivacyMode}
            onUpdateContract={updateSkyOneContract}
            onTogglePinkBook5Pct={toggleSkyOnePinkBook5Pct}
            onAddRateAdjustment={addSkyOneRateAdjustment}
            onDeleteRateAdjustment={deleteSkyOneRateAdjustment}
            onRequestResetBidv={() => setIsResetModalOpen(true)}
            onShowToast={showToast}
          />
        )}
      </MotionDirectionalTabPanel>

      {/* SHARED PAYMENT / PREPAYMENT CONFIRMATION MODAL */}
      <MotionDialog
        isOpen={pendingConfirm !== null}
        onClose={() => setPendingConfirm(null)}
        mobileVariant="sheet"
        zIndexClass="z-[55]"
        backdropClassName="bg-black/60 backdrop-blur-xs"
        panelClassName="w-full max-w-md bg-white dark:bg-slate-900 rounded-t-[24px] sm:rounded-xl border border-[#DCE4EE] dark:border-slate-700 shadow-2xl overflow-hidden max-h-[92dvh] overflow-y-auto"
        ariaLabel={pendingConfirm?.title || "Xác nhận thanh toán"}
      >
        {pendingConfirm && (
          <>
            <div
              aria-hidden="true"
              className="w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-700 mx-auto mt-2.5 sm:hidden"
            />
            <div className="px-5 py-4 border-b border-[#E9EEF5] dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/60">
              <h3 className="text-base font-extrabold text-[#0F172A] dark:text-slate-100">
                {pendingConfirm.title}
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed tabular-nums">
                {confirmPeriodsPreview && confirmPeriodsPreview.rows.length === 1
                  ? `Ngày trả ${formatDateVN(confirmPeriodsPreview.rows[0].dueDate)} (${
                      confirmPeriodsPreview.rows[0].dayCountUsed
                    } ngày Actual/365) · Gốc ${formatVNDMasked(
                      confirmPeriodsPreview.rows[0].principal,
                      isPrivacyMode
                    )} + Lãi ${formatVNDMasked(
                      confirmPeriodsPreview.rows[0].interest,
                      isPrivacyMode
                    )}.`
                  : pendingConfirm.description}
              </p>
            </div>

            <div className="p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] sm:pb-5 space-y-4 text-xs">
              <div className="p-3 rounded-lg bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-blue-900 dark:text-blue-200">
                    Tổng số tiền thực chi
                  </span>
                  <span className="text-base font-black text-[#1E3A8A] dark:text-blue-300 tabular-nums">
                    {formatVNDMasked(
                      confirmPeriodsPreview
                        ? confirmPeriodsPreview.totalCashOutflow
                        : pendingConfirm.totalCashOutflow,
                      isPrivacyMode
                    )}
                  </span>
                </div>
                {confirmPeriodsPreview && confirmPeriodsPreview.rows.length > 0 && (
                  <p className="text-[11px] text-blue-800/85 dark:text-blue-300/85 tabular-nums">
                    Gốc {formatVNDMasked(confirmPeriodsPreview.totalPrincipal, isPrivacyMode)} + Lãi{" "}
                    {formatVNDMasked(confirmPeriodsPreview.totalInterest, isPrivacyMode)} (tự tính theo Actual/365)
                  </p>
                )}
              </div>

              {confirmPeriodsPreview?.invalidMessage && (
                <div
                  role="alert"
                  className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs font-semibold flex items-start gap-2 tabular-nums"
                >
                  <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                  <span>{confirmPeriodsPreview.invalidMessage}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-600 dark:text-slate-300 block mb-1">
                    Ngày thanh toán (Ngày trả)
                  </label>
                  <input
                    type="date"
                    value={confirmPaidDate}
                    onChange={(e) => setConfirmPaidDate(e.target.value)}
                    className={`w-full min-h-[44px] sm:min-h-[40px] px-3 rounded-lg bg-slate-50 dark:bg-slate-800 border text-base sm:text-xs font-semibold tabular-nums ${
                      confirmPeriodsPreview?.isDateInvalid
                        ? "border-rose-500 text-rose-700 dark:text-rose-300"
                        : "border-[#DCE4EE] dark:border-slate-700 text-slate-800 dark:text-slate-100"
                    }`}
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-600 dark:text-slate-300 block mb-1">
                    Ghi chú
                  </label>
                  <input
                    type="text"
                    value={confirmNote}
                    onChange={(e) => setConfirmNote(e.target.value)}
                    className="w-full min-h-[44px] sm:min-h-[40px] px-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-[#DCE4EE] dark:border-slate-700 text-base sm:text-xs font-semibold text-slate-800 dark:text-slate-100"
                  />
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-[#E9EEF5] dark:border-slate-700 space-y-2.5">
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={linkToWallet}
                    onChange={(e) => setLinkToWallet(e.target.checked)}
                    className="w-4 h-4 accent-blue-600 mt-0.5 shrink-0"
                  />
                  <div>
                    <span className="font-bold text-slate-800 dark:text-slate-100 block">
                      Ghi kèm khoản chi vào Sổ giao dịch &amp; trừ ví sinh hoạt
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 block mt-0.5">
                      {linkToWallet
                        ? "Sẽ tự động tạo giao dịch Chi (tag Nợ) và trừ số dư ví bên dưới."
                        : "Mặc định tắt: chỉ theo dõi độc lập trên lịch Phú Đông SKYONE, không làm lệch ví chi tiêu."}
                    </span>
                  </div>
                </label>

                {linkToWallet && (
                  <div className="pt-1">
                    <label className="font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1.5 mb-1">
                      <Wallet className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                      <span>Chọn ví thanh toán</span>
                    </label>
                    <div className="sm:hidden">
                      <MobileBottomPicker
                        title="Chọn ví thanh toán"
                        value={linkAccountId}
                        options={accountPickerOptions}
                        onChange={setLinkAccountId}
                        zIndexClass="z-[75]"
                      />
                    </div>
                    <select
                      value={linkAccountId}
                      onChange={(e) => setLinkAccountId(e.target.value)}
                      className="hidden sm:block w-full min-h-[40px] px-3 rounded-lg bg-white dark:bg-slate-900 border border-[#DCE4EE] dark:border-slate-700 font-semibold text-slate-800 dark:text-slate-100"
                    >
                      {nonCreditAccounts.map((acc) => (
                        <option key={acc.id} value={acc.id}>
                          {acc.name} ({formatVNDMasked(acc.currentBalance, isPrivacyMode)})
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div className="flex gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setPendingConfirm(null)}
                  className="min-h-[44px] px-4 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold cursor-pointer tap-spring"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  disabled={Boolean(confirmPeriodsPreview?.isDateInvalid)}
                  onClick={executePendingConfirm}
                  className="flex-1 min-h-[44px] px-4 py-2 rounded-lg bg-[#1E3A8A] hover:bg-blue-900 dark:bg-blue-600 dark:hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-extrabold cursor-pointer tap-spring"
                >
                  Xác nhận lưu
                </button>
              </div>
            </div>
          </>
        )}
      </MotionDialog>

      {/* CENTRALIZED CONTRACT RESET CONFIRMATION MODAL */}
      <ConfirmDialog
        isOpen={isResetModalOpen}
        title="Đặt lại thông số hợp đồng khoản vay?"
        message="Hệ thống sẽ đặt lại hồ sơ khoản vay bất động sản về cấu hình mặc định ban đầu. Giao dịch trong Sổ Thu Chi sẽ không bị ảnh hưởng."
        confirmLabel="Đặt lại thông số"
        cancelLabel="Hủy"
        isDanger={true}
        onConfirm={() => {
          resetSkyOneLoan();
          setIsResetModalOpen(false);
          showToast("Đã đặt lại thông số hợp đồng khoản vay về mặc định.");
        }}
        onCancel={() => setIsResetModalOpen(false)}
      />
    </div>
  );
}

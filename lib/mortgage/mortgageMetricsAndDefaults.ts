import {
  MortgageContract,
  MortgagePrepayStrategy,
  Transaction,
} from "@/types/finance";
import {
  MAX_MORTGAGE_TERM_MONTHS,
  MAX_MORTGAGE_TERM_YEARS,
  MortgageScheduleSummary,
  generateMortgageSchedule,
  getPenaltyRateForYear,
  getTodayIsoDate,
} from "./mortgageScheduleEngine";

export interface PrepaymentSimulationResult {
  penaltyFeePercent: number;
  penaltyAmount: number;
  grossInterestSaved: number;
  netInterestSaved: number;
  monthsSaved: number;
  baselinePayoffDate: string;
  newPayoffDate: string;
  firstNextPaymentBefore: number;
  firstNextPaymentAfter: number;
  monthlyPaymentReduction: number;
  remainingBalanceBefore: number;
  remainingBalanceAfter: number;
  appliedAfterPeriod: number;
  loanYearAtExecution: number;
}

export interface RealEstateMetrics {
  propertyValue: number;
  currentMarketValue: number;
  equityContractAmount: number;
  equityContractPct: number;
  equityMarketAmount: number;
  equityMarketPct: number;
  ltvPct: number;
  monthlyFamilyIncome: number;
  incomeSourceLabel: string;
  currentMonthlyPayment: number;
  dtiPct: number;
  dtiStatus: "SAFE" | "WATCH" | "HIGH" | "NO_INCOME";
  dtiLabel: string;
}

export interface RateStressScenario {
  shockPercent: number;
  label: string;
  floatingRate: number;
  peakMonthlyPayment: number;
  firstFloatingPayment: number;
  monthlyDeltaFromCurrent: number;
  dtiPct: number;
  status: "SAFE" | "WATCH" | "HIGH" | "NO_INCOME";
}

export interface SkyOneReminderItem {
  id: string;
  severity: "danger" | "warning" | "info";
  title: string;
  message: string;
  targetPeriod?: number;
}

export function simulatePrepayment(
  contract: MortgageContract,
  params: {
    amount: number;
    afterPeriod?: number;
    strategy: MortgagePrepayStrategy;
    referenceDate?: string;
  }
): PrepaymentSimulationResult {
  const refDate = params.referenceDate || getTodayIsoDate();
  const baseline = generateMortgageSchedule(contract, refDate);
  const lastPaid =
    contract.paidRecords.length > 0
      ? Math.max(...contract.paidRecords.map((p) => p.period))
      : 0;

  const appliedAfterPeriod =
    params.afterPeriod !== undefined ? params.afterPeriod : lastPaid;

  const nextRowBefore =
    baseline.rows.find((r) => r.period > appliedAfterPeriod) ||
    baseline.nextUnpaidInstallment;

  const remainingBalanceBefore = nextRowBefore
    ? nextRowBefore.openingBalance
    : baseline.remainingBalance;

  const effectiveAmount = Math.max(
    0,
    Math.min(params.amount, remainingBalanceBefore)
  );

  const loanYearAtExecution = Math.max(1, Math.ceil((appliedAfterPeriod + 1) / 12));
  const penaltyFeePercent = getPenaltyRateForYear(
    loanYearAtExecution,
    contract.prepaymentPenaltyTiers
  );
  const penaltyAmount = Math.round(effectiveAmount * (penaltyFeePercent / 100));

  const simulatedContract: MortgageContract = {
    ...contract,
    prepayments: [
      ...contract.prepayments,
      {
        id: "sim_prepay",
        date: refDate,
        afterPeriod: appliedAfterPeriod,
        amount: effectiveAmount,
        penaltyAmount,
        feePercent: penaltyFeePercent,
        strategy: params.strategy,
      },
    ],
  };

  const simulated = generateMortgageSchedule(simulatedContract, refDate);
  const grossInterestSaved = Math.max(
    0,
    baseline.totalProjectedInterest - simulated.totalProjectedInterest
  );
  const netInterestSaved = grossInterestSaved - penaltyAmount;

  const nextRowAfter =
    simulated.rows.find((r) => r.period > appliedAfterPeriod) || null;

  const firstNextPaymentBefore = nextRowBefore?.totalPayment || 0;
  const firstNextPaymentAfter = nextRowAfter?.totalPayment || 0;

  return {
    penaltyFeePercent,
    penaltyAmount,
    grossInterestSaved,
    netInterestSaved,
    monthsSaved: Math.max(0, baseline.rows.length - simulated.rows.length),
    baselinePayoffDate: baseline.estimatedPayoffDate,
    newPayoffDate: simulated.estimatedPayoffDate,
    firstNextPaymentBefore,
    firstNextPaymentAfter,
    monthlyPaymentReduction: Math.max(
      0,
      firstNextPaymentBefore - firstNextPaymentAfter
    ),
    remainingBalanceBefore,
    remainingBalanceAfter: Math.max(0, remainingBalanceBefore - effectiveAmount),
    appliedAfterPeriod,
    loanYearAtExecution,
  };
}

export interface FamilyMonthlyIncomeInfo {
  monthlyIncome: number;
  sourceLabel: string;
  currentMonthIncome: number;
  latestMonthIncome: number;
  latestMonthKey: string | null;
  averageMonthlyIncome: number;
  monthCountWithIncome: number;
}

export function calculateFamilyMonthlyIncome(
  transactions: Transaction[],
  selectedMonth: string
): FamilyMonthlyIncomeInfo {
  const byMonth = new Map<string, number>();
  for (const tx of transactions) {
    if (tx.type === "INCOME" && tx.amount > 0) {
      const m = tx.date.slice(0, 7);
      byMonth.set(m, (byMonth.get(m) || 0) + tx.amount);
    }
  }

  const positiveEntries = Array.from(byMonth.entries())
    .filter(([, total]) => total > 0)
    .sort(([a], [b]) => b.localeCompare(a));

  const latestEntry = positiveEntries[0] ?? null;
  const latestMonthKey = latestEntry ? latestEntry[0] : null;
  const latestMonthIncome = latestEntry ? Math.round(latestEntry[1]) : 0;

  const monthTotals = positiveEntries.map(([, total]) => total);
  const averageMonthlyIncome =
    monthTotals.length > 0
      ? Math.round(monthTotals.reduce((s, v) => s + v, 0) / monthTotals.length)
      : 0;

  const currentMonthIncome =
    selectedMonth !== "ALL" ? Math.round(byMonth.get(selectedMonth) || 0) : 0;

  if (selectedMonth !== "ALL" && currentMonthIncome > 0) {
    return {
      monthlyIncome: currentMonthIncome,
      sourceLabel: `Thu nhập thực tế tháng ${selectedMonth}`,
      currentMonthIncome,
      latestMonthIncome,
      latestMonthKey,
      averageMonthlyIncome,
      monthCountWithIncome: monthTotals.length,
    };
  }

  if (monthTotals.length === 0) {
    return {
      monthlyIncome: 0,
      sourceLabel: "Chưa có dữ liệu thu nhập gia đình",
      currentMonthIncome: 0,
      latestMonthIncome: 0,
      latestMonthKey: null,
      averageMonthlyIncome: 0,
      monthCountWithIncome: 0,
    };
  }

  return {
    monthlyIncome: averageMonthlyIncome,
    sourceLabel: `Thu nhập bình quân ${monthTotals.length} tháng trong HOME MONI`,
    currentMonthIncome,
    latestMonthIncome,
    latestMonthKey,
    averageMonthlyIncome,
    monthCountWithIncome: monthTotals.length,
  };
}

export function calculateRealEstateMetrics(
  contract: MortgageContract,
  schedule: MortgageScheduleSummary,
  monthlyFamilyIncome: number,
  incomeSourceLabel: string
): RealEstateMetrics {
  const remainingBalance = schedule.remainingBalance;
  const paidPrincipalViaLoan = Math.max(0, contract.loanAmount - remainingBalance);
  const equityContractAmount = Math.min(
    contract.propertyValue,
    contract.downPayment + paidPrincipalViaLoan
  );
  const equityContractPct =
    contract.propertyValue > 0
      ? Math.min(
          100,
          Math.round((equityContractAmount / contract.propertyValue) * 1000) / 10
        )
      : 0;

  const equityMarketAmount = Math.max(
    0,
    contract.currentMarketValue - remainingBalance
  );
  const equityMarketPct =
    contract.currentMarketValue > 0
      ? Math.min(
          100,
          Math.round((equityMarketAmount / contract.currentMarketValue) * 1000) /
            10
        )
      : 0;

  const ltvPct =
    contract.currentMarketValue > 0
      ? Math.round((remainingBalance / contract.currentMarketValue) * 1000) / 10
      : 0;

  const currentMonthlyPayment = schedule.nextUnpaidInstallment?.totalPayment || 0;
  const hasIncome = Number.isFinite(monthlyFamilyIncome) && monthlyFamilyIncome > 0;
  const dtiPct = hasIncome
    ? Math.round((currentMonthlyPayment / monthlyFamilyIncome) * 1000) / 10
    : 0;

  let dtiStatus: RealEstateMetrics["dtiStatus"] = "SAFE";
  let dtiLabel = "An toàn (≤ 30%)";
  if (!hasIncome) {
    dtiStatus = "NO_INCOME";
    dtiLabel = "Chưa có thu nhập";
  } else if (dtiPct > 40) {
    dtiStatus = "HIGH";
    dtiLabel = "Áp lực cao (> 40%)";
  } else if (dtiPct > 30) {
    dtiStatus = "WATCH";
    dtiLabel = "Cân nhắc (31–40%)";
  }

  return {
    propertyValue: contract.propertyValue,
    currentMarketValue: contract.currentMarketValue,
    equityContractAmount,
    equityContractPct,
    equityMarketAmount,
    equityMarketPct,
    ltvPct,
    monthlyFamilyIncome: hasIncome ? monthlyFamilyIncome : 0,
    incomeSourceLabel,
    currentMonthlyPayment,
    dtiPct,
    dtiStatus,
    dtiLabel,
  };
}

export function calculateRateStressTest(
  contract: MortgageContract,
  baselineSchedule: MortgageScheduleSummary,
  monthlyFamilyIncome: number,
  shocks: number[] = [0, 1, 2, 3],
  referenceDate: string = getTodayIsoDate()
): RateStressScenario[] {
  const baseFloating = contract.floatingBaseRate + contract.floatingSpread;
  const currentPayment =
    baselineSchedule.nextUnpaidInstallment?.totalPayment || 0;
  const hasIncome = Number.isFinite(monthlyFamilyIncome) && monthlyFamilyIncome > 0;

  return shocks.map((shock) => {
    const shockedContract: MortgageContract = {
      ...contract,
      floatingBaseRate: contract.floatingBaseRate + shock,
    };
    const shockedSchedule = generateMortgageSchedule(shockedContract, referenceDate);
    const floatingRows = shockedSchedule.rows.filter(
      (r) => r.status !== "PAID" && r.stage === "FLOATING"
    );
    const fallbackRows = shockedSchedule.rows.filter((r) => r.status !== "PAID");
    const targetRows = floatingRows.length > 0 ? floatingRows : fallbackRows;

    const firstFloatingPayment = targetRows[0]?.totalPayment || 0;
    const peakMonthlyPayment = targetRows.reduce(
      (max, r) => (r.totalPayment > max ? r.totalPayment : max),
      0
    );

    const refPay = peakMonthlyPayment || firstFloatingPayment;
    const dtiPct = hasIncome
      ? Math.round((refPay / monthlyFamilyIncome) * 1000) / 10
      : 0;
    const status: RateStressScenario["status"] = !hasIncome
      ? "NO_INCOME"
      : dtiPct > 40
      ? "HIGH"
      : dtiPct > 30
      ? "WATCH"
      : "SAFE";

    return {
      shockPercent: shock,
      label: shock === 0 ? "Kịch bản chuẩn (+0%)" : `Biến động +${shock}%`,
      floatingRate: Math.round((baseFloating + shock) * 100) / 100,
      peakMonthlyPayment,
      firstFloatingPayment,
      monthlyDeltaFromCurrent: refPay - currentPayment,
      dtiPct,
      status,
    };
  });
}

export function evaluateSkyOneReminders(
  contract: MortgageContract,
  schedule: MortgageScheduleSummary
): SkyOneReminderItem[] {
  const reminders: SkyOneReminderItem[] = [];

  if (schedule.overdueCount > 0) {
    const firstOverdue = schedule.rows.find((r) => r.status === "OVERDUE");
    reminders.push({
      id: "skyone_overdue",
      severity: "danger",
      title: `Có ${schedule.overdueCount} kỳ trả góp đã quá hạn`,
      message: firstOverdue
        ? `Kỳ #${firstOverdue.period} (${firstOverdue.dueDate}) đang quá hạn ${Math.abs(
            firstOverdue.daysUntilDue
          )} ngày. Vui lòng đối soát và bấm Xác nhận đóng để tránh phí phạt chậm trả.`
        : "Có kỳ trả góp quá hạn cần xử lý.",
      targetPeriod: firstOverdue?.period,
    });
  }

  const nextRow = schedule.nextUnpaidInstallment;
  if (nextRow && nextRow.status === "DUE_SOON") {
    reminders.push({
      id: `skyone_due_soon_${nextRow.period}`,
      severity: "warning",
      title:
        nextRow.daysUntilDue === 0
          ? `Hôm nay đến hạn đóng kỳ #${nextRow.period}`
          : `Còn ${nextRow.daysUntilDue} ngày đến hạn kỳ #${nextRow.period} (${nextRow.dueDate})`,
      message: `Chuẩn bị nguồn tiền thanh toán cho ngân hàng ${contract.bankName} (kỳ thứ ${nextRow.period}/${schedule.totalScheduledMonths}).`,
      targetPeriod: nextRow.period,
    });
  }

  if (
    schedule.currentStage === "FIXED" &&
    schedule.remainingFixedMonths > 0 &&
    schedule.remainingFixedMonths <= 6
  ) {
    reminders.push({
      id: "skyone_fixed_ending",
      severity: "warning",
      title: `Sắp hết ưu đãi lãi cố định (còn ${schedule.remainingFixedMonths} tháng)`,
      message: `Từ kỳ #${
        contract.fixedRateMonths + 1
      }, lãi suất dự kiến chuyển sang thả nổi ${(
        contract.floatingBaseRate + contract.floatingSpread
      ).toFixed(2)}%/năm. Cân nhắc trích quỹ dự phòng hoặc trả bớt gốc trước hạn.`,
    });
  }

  return reminders;
}

export interface SkyOneTabSpecificMetrics {
  totalProjectedPrincipal: number;
  interestToPrincipalRatioPct: number;
  principalExceedsInterestPeriod: { period: number; dueDate: string } | null;
  currentLoanYear: number;
  currentPenaltyPercent: number;
  zeroPenaltyFromYear: number | null;
  actualPrepaymentInterestSaved: number;
  creditLimit: number;
  disbursedRatioPct: number;
  remainingCreditHeadroom: number;
}

export function calculateSkyOneTabMetrics(
  contract: MortgageContract,
  schedule: MortgageScheduleSummary,
  referenceDate: string = getTodayIsoDate()
): SkyOneTabSpecificMetrics {
  const totalProjectedPrincipal = schedule.rows.reduce(
    (sum, r) => sum + r.principal + r.prepaidInPeriod,
    0
  );
  const interestToPrincipalRatioPct =
    totalProjectedPrincipal > 0
      ? Math.round((schedule.totalProjectedInterest / totalProjectedPrincipal) * 1000) / 10
      : 0;

  const crossoverRow = schedule.rows.find(
    (r) => r.principal > 0 && r.principal > r.interest
  );
  const principalExceedsInterestPeriod = crossoverRow
    ? { period: crossoverRow.period, dueDate: crossoverRow.dueDate }
    : null;

  const currentLoanYear = schedule.nextUnpaidInstallment
    ? schedule.nextUnpaidInstallment.yearIndex
    : Math.max(1, Math.ceil(schedule.currentReferencePeriod / 12));
  const currentPenaltyPercent = getPenaltyRateForYear(
    currentLoanYear,
    contract.prepaymentPenaltyTiers
  );
  const zeroPenaltyTier = [...contract.prepaymentPenaltyTiers]
    .sort((a, b) => a.fromYear - b.fromYear)
    .find((t) => t.feePercent === 0);
  const zeroPenaltyFromYear = zeroPenaltyTier ? zeroPenaltyTier.fromYear : null;

  let actualPrepaymentInterestSaved = 0;
  if (contract.prepayments.length > 0) {
    const noPrepaySchedule = generateMortgageSchedule(
      { ...contract, prepayments: [] },
      referenceDate
    );
    actualPrepaymentInterestSaved = Math.max(
      0,
      noPrepaySchedule.totalProjectedInterest -
        schedule.totalProjectedInterest -
        schedule.totalPrepaymentPenaltyPaid
    );
  }

  const creditLimit = Math.max(
    contract.loanAmount,
    contract.creditLimit ?? contract.loanAmount
  );
  const disbursedRatioPct =
    creditLimit > 0
      ? Math.min(100, Math.round((contract.loanAmount / creditLimit) * 1000) / 10)
      : 100;
  const remainingCreditHeadroom = Math.max(0, creditLimit - contract.loanAmount);

  return {
    totalProjectedPrincipal,
    interestToPrincipalRatioPct,
    principalExceedsInterestPeriod,
    currentLoanYear,
    currentPenaltyPercent,
    zeroPenaltyFromYear,
    actualPrepaymentInterestSaved,
    creditLimit,
    disbursedRatioPct,
    remainingCreditHeadroom,
  };
}

export const SKYONE_TRANCHE2_ID = "skyone_tranche2_q3_2027";
export const SKYONE_PINKBOOK_5PCT_ID = "skyone_pinkbook_5pct_q3_2027";
export const SKYONE_SHORT_UNIT_LABEL = "Chưa thiết lập";

export function hasPinkBook5PctEnabled(contract: MortgageContract): boolean {
  return (contract.plannedDisbursements || []).some(
    (d) => d.id === SKYONE_PINKBOOK_5PCT_ID
  );
}

export function togglePinkBook5PctDisbursement(
  contract: MortgageContract,
  enabled?: boolean,
  override?: { afterPeriod?: number; date?: string; amount?: number }
): MortgageContract {
  const currentlyEnabled = hasPinkBook5PctEnabled(contract);
  const nextEnabled = enabled !== undefined ? enabled : !currentlyEnabled;
  const existing = (contract.plannedDisbursements || []).filter(
    (d) => d.id !== SKYONE_PINKBOOK_5PCT_ID
  );
  const tranche2 = existing.find((d) => d.id === SKYONE_TRANCHE2_ID) || existing[0];
  const computed5PctAmount =
    override?.amount ??
    (contract.propertyValue > 0 ? Math.round((contract.propertyValue / 1.088) * 0.05) : 0);

  const nextDisbursements = nextEnabled
    ? [
        ...existing,
        {
          id: SKYONE_PINKBOOK_5PCT_ID,
          afterPeriod: override?.afterPeriod ?? tranche2?.afterPeriod ?? 24,
          date: override?.date ?? tranche2?.date ?? "2027-08-10",
          amount: computed5PctAmount,
          note: "Giải ngân bổ sung 5% nhận Giấy chứng nhận QSHNƠ (Sổ hồng)",
        },
      ]
    : existing;

  return {
    ...contract,
    plannedDisbursements: nextDisbursements,
  };
}

export function getPlannedDisbursementSummary(contract: MortgageContract): {
  totalAmount: number;
  primaryPeriod: number;
  hasPinkBook5Pct: boolean;
  pinkBookAmount: number;
  tranche2Amount: number;
} {
  const list = contract.plannedDisbursements || [];
  const totalAmount = list.reduce((sum, item) => sum + Math.max(0, item.amount), 0);
  const tranche2 = list.find((d) => d.id === SKYONE_TRANCHE2_ID);
  const pinkBook = list.find((d) => d.id === SKYONE_PINKBOOK_5PCT_ID);
  const primaryPeriod = tranche2?.afterPeriod ?? list[0]?.afterPeriod ?? 24;

  return {
    totalAmount,
    primaryPeriod,
    hasPinkBook5Pct: Boolean(pinkBook),
    pinkBookAmount: pinkBook?.amount ?? 0,
    tranche2Amount: tranche2?.amount ?? 0,
  };
}

export function isRealBidvProfileSynced(contract: MortgageContract): boolean {
  return Boolean(
    contract.accountNumber &&
      contract.loanAmount > 0 &&
      contract.paidRecords.some((r) => r.isVerified)
  );
}

export function reconcileBidvSkyOneContract(
  contract?: MortgageContract | null,
  referenceDate: string = getTodayIsoDate()
): { contract: MortgageContract; didAutoSync: boolean } {
  if (!contract) {
    return { contract: createDefaultSkyOneLoan(referenceDate), didAutoSync: false };
  }
  return { contract, didAutoSync: false };
}

export function createDefaultSkyOneLoan(
  referenceDate: string = getTodayIsoDate()
): MortgageContract {
  return {
    id: "skyone_apartment_loan",
    projectName: "Hợp đồng vay mua nhà",
    unitCode: SKYONE_SHORT_UNIT_LABEL,
    bankName: "Chưa thiết lập",
    accountNumber: "",
    branchName: "",
    propertyValue: 0,
    currentMarketValue: 0,
    downPayment: 0,
    creditLimit: 0,
    loanAmount: 0,
    termMonths: MAX_MORTGAGE_TERM_MONTHS,
    disbursementDate: referenceDate,
    paymentDayOfMonth: 10,
    fixedRateMonths: 36,
    fixedInterestRate: 5.5,
    floatingBaseRate: 6.5,
    floatingSpread: 3.5,
    interestBasis: "ACTUAL_365",
    prepayStrategyDefault: "REDUCE_MONTHLY",
    prepaymentPenaltyTiers: [
      { fromYear: 1, toYear: 1, feePercent: 2.0 },
      { fromYear: 2, toYear: 2, feePercent: 1.5 },
      { fromYear: 3, toYear: 3, feePercent: 1.0 },
      { fromYear: 4, toYear: MAX_MORTGAGE_TERM_YEARS, feePercent: 0 },
    ],
    rateAdjustments: [],
    paidRecords: [],
    prepayments: [],
    plannedDisbursements: [],
    cashflowLocked: true,
    periodOverrides: [],
    updatedAt: `${referenceDate}T08:00:00.000Z`,
  };
}

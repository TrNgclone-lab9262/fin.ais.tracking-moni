import {
  MortgageContract,
  MortgageInstallmentStatus,
  MortgagePaidInstallmentRecord,
  MortgagePeriodCashflowOverride,
  MortgagePrepaymentPenaltyTier,
  MortgageStage,
} from "@/types/finance";

export const MAX_MORTGAGE_TERM_YEARS = 30;
export const MAX_MORTGAGE_TERM_MONTHS = MAX_MORTGAGE_TERM_YEARS * 12;

export interface MortgageScheduleRow {
  period: number;
  dueDate: string;
  monthKey: string;
  yearIndex: number;
  stage: MortgageStage;
  appliedRate: number;
  isCustomRateAdjusted: boolean;
  rateNote?: string;
  openingBalance: number;
  principal: number;
  interest: number;
  totalPayment: number;
  prepaidInPeriod: number;
  disbursedInPeriod: number;
  closingBalance: number;
  cumulativePrincipalPaid: number;
  cumulativeInterestPaid: number;
  status: MortgageInstallmentStatus;
  daysUntilDue: number;
  dayCountUsed: number;
  interestStartDate: string;
  isDateOrderInvalid: boolean;
  paidRecord?: MortgagePaidInstallmentRecord;
  isVerified: boolean;
  verifiedSource?: string;
  isCashflowOverridden?: boolean;
  overrideNote?: string;
}

export interface MortgageYearlyAggregate {
  yearIndex: number;
  label: string;
  openingBalance: number;
  principalPaid: number;
  interestPaid: number;
  totalPaid: number;
  endingBalance: number;
  cumulativeEquity: number;
  equityPercent: number;
}

export interface MortgageScheduleSummary {
  rows: MortgageScheduleRow[];
  yearlySummary: MortgageYearlyAggregate[];
  remainingBalance: number;
  totalScheduledMonths: number;
  paidCount: number;
  verifiedCount: number;
  unpaidCount: number;
  overdueCount: number;
  dueSoonCount: number;
  totalPrincipalPaid: number;
  totalInterestPaid: number;
  totalPrepaidAmount: number;
  totalPrepaymentPenaltyPaid: number;
  totalProjectedInterest: number;
  totalProjectedCost: number;
  nextUnpaidInstallment: MortgageScheduleRow | null;
  currentReferencePeriod: number;
  estimatedPayoffDate: string;
  monthsShortenedFromOriginal: number;
  currentApplicableRate: number;
  currentStage: MortgageStage;
  remainingFixedMonths: number;
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function addMonthsToDay(
  startDateStr: string,
  monthsToAdd: number,
  targetDay: number
): string {
  const parts = startDateStr.split("-").map((n) => parseInt(n, 10));
  const baseYear = parts[0] || 2025;
  const baseMonth = (parts[1] || 1) - 1; // 0-indexed

  const totalMonths = baseYear * 12 + baseMonth + monthsToAdd;
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonth = totalMonths % 12;

  const daysInTargetMonth = new Date(targetYear, targetMonth + 1, 0).getDate();
  const clampedDay = Math.min(Math.max(1, targetDay), daysInTargetMonth);

  return `${targetYear}-${String(targetMonth + 1).padStart(2, "0")}-${String(clampedDay).padStart(2, "0")}`;
}

export function isValidIsoDate(dateStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const [y, m, d] = dateStr.split("-").map((n) => parseInt(n, 10));
  const utc = new Date(Date.UTC(y, m - 1, d));
  return (
    utc.getUTCFullYear() === y &&
    utc.getUTCMonth() === m - 1 &&
    utc.getUTCDate() === d
  );
}

export function diffDaysIso(fromDateStr: string, toDateStr: string): number {
  const [fy, fm, fd] = fromDateStr.split("-").map((n) => parseInt(n, 10));
  const [ty, tm, td] = toDateStr.split("-").map((n) => parseInt(n, 10));
  const fromUtc = Date.UTC(fy, (fm || 1) - 1, fd || 1);
  const toUtc = Date.UTC(ty, (tm || 1) - 1, td || 1);
  return Math.round((toUtc - fromUtc) / (1000 * 60 * 60 * 24));
}

export interface Actual365InterestResult {
  dayCount: number;
  interest: number;
  isDateOrderInvalid: boolean;
}

/**
 * Chuẩn tính lãi ngân hàng Actual/365 dựa trên mốc ngày thanh toán thực tế.
 * Công thức: Math.round(openingBalance × (annualRatePercent / 100) × actualDays / 365).
 */
export function calculateActual365Interest(
  openingBalance: number,
  annualRatePercent: number,
  fromDateIso: string,
  toDateIso: string
): Actual365InterestResult {
  if (!isValidIsoDate(fromDateIso) || !isValidIsoDate(toDateIso)) {
    return { dayCount: 0, interest: 0, isDateOrderInvalid: true };
  }
  const rawDays = diffDaysIso(fromDateIso, toDateIso);
  if (rawDays <= 0) {
    return { dayCount: 0, interest: 0, isDateOrderInvalid: true };
  }
  const safeBalance = Math.max(0, openingBalance);
  const safeRate = Math.max(0, annualRatePercent);
  const interest = Math.round((safeBalance * (safeRate / 100) * rawDays) / 365);
  return {
    dayCount: rawDays,
    interest,
    isDateOrderInvalid: false,
  };
}

/**
 * Áp dụng ngày trả thực tế (paidAt) cho kỳ mục tiêu khi xác nhận đóng hoặc xem trước,
 * đồng thời tự động gỡ bỏ lãi sửa tay cũ ở kỳ đó và kỳ liền kề để kích hoạt tính lại Actual/365.
 */
export function applyActualPaymentDateOverrides(
  contract: MortgageContract,
  periods: number[],
  paidAt: string
): MortgageContract {
  if (periods.length === 0 || !isValidIsoDate(paidAt)) return contract;

  const sortedPeriods = [...new Set(periods)].sort((a, b) => a - b);
  const existingOverrides = [...(contract.periodOverrides || [])];
  const overrideMap = new Map<number, MortgagePeriodCashflowOverride>(
    existingOverrides.map((ov) => [ov.period, { ...ov }])
  );

  let targetPeriodForPaidAt: number | null = null;
  if (sortedPeriods.length === 1) {
    targetPeriodForPaidAt = sortedPeriods[0];
  } else {
    const baseSched = generateMortgageSchedule(contract);
    const prevTargetPeriod = sortedPeriods[sortedPeriods.length - 2];
    const lastTargetPeriod = sortedPeriods[sortedPeriods.length - 1];
    const prevRow = baseSched.rows.find((r) => r.period === prevTargetPeriod);
    if (prevRow && diffDaysIso(prevRow.dueDate, paidAt) > 0) {
      targetPeriodForPaidAt = lastTargetPeriod;
    }
  }

  if (targetPeriodForPaidAt !== null) {
    const currentOv = overrideMap.get(targetPeriodForPaidAt) || {
      period: targetPeriodForPaidAt,
    };
    const nextCurrent: MortgagePeriodCashflowOverride = {
      ...currentOv,
      paidAt,
      interest: undefined,
    };
    overrideMap.set(targetPeriodForPaidAt, nextCurrent);

    const nextPeriod = targetPeriodForPaidAt + 1;
    const nextPeriodOv = overrideMap.get(nextPeriod);
    if (nextPeriodOv && nextPeriodOv.interest !== undefined) {
      const cleanedNext: MortgagePeriodCashflowOverride = {
        ...nextPeriodOv,
        interest: undefined,
      };
      const hasAnyField =
        cleanedNext.principal !== undefined ||
        cleanedNext.appliedRate !== undefined ||
        Boolean(cleanedNext.paidAt) ||
        Boolean(cleanedNext.note);
      if (hasAnyField) {
        overrideMap.set(nextPeriod, cleanedNext);
      } else {
        overrideMap.delete(nextPeriod);
      }
    }
  }

  return {
    ...contract,
    periodOverrides: Array.from(overrideMap.values()).sort(
      (a, b) => a.period - b.period
    ),
  };
}

export function getPenaltyRateForYear(
  yearNumber: number,
  tiers: MortgagePrepaymentPenaltyTier[]
): number {
  const matched = tiers.find(
    (t) => yearNumber >= t.fromYear && yearNumber <= t.toYear
  );
  return matched ? matched.feePercent : 0;
}

export function generateMortgageSchedule(
  contract: MortgageContract,
  referenceDate: string = getTodayIsoDate()
): MortgageScheduleSummary {
  const effectiveTermMonths = Math.max(
    1,
    Math.min(MAX_MORTGAGE_TERM_MONTHS, Math.round(contract.termMonths || MAX_MORTGAGE_TERM_MONTHS))
  );
  const effectiveFixedMonths = Math.max(0, Math.min(effectiveTermMonths, contract.fixedRateMonths));

  const paidMap = new Map<number, MortgagePaidInstallmentRecord>();
  contract.paidRecords.forEach((rec) => paidMap.set(rec.period, rec));

  const overrideMap = new Map<number, MortgagePeriodCashflowOverride>();
  (contract.periodOverrides || []).forEach((ov) => overrideMap.set(ov.period, ov));

  const sortedAdjustments = [...contract.rateAdjustments].sort(
    (a, b) => a.effectiveFromPeriod - b.effectiveFromPeriod
  );

  const prepayByPeriod = new Map<number, typeof contract.prepayments>();
  contract.prepayments.forEach((p) => {
    const arr = prepayByPeriod.get(p.afterPeriod) || [];
    arr.push(p);
    prepayByPeriod.set(p.afterPeriod, arr);
  });

  const plannedByPeriod = new Map<
    number,
    NonNullable<MortgageContract["plannedDisbursements"]>
  >();
  (contract.plannedDisbursements || []).forEach((d) => {
    const arr = plannedByPeriod.get(d.afterPeriod) || [];
    arr.push(d);
    plannedByPeriod.set(d.afterPeriod, arr);
  });

  const rows: MortgageScheduleRow[] = [];
  let remainingBalance = Math.max(0, contract.loanAmount);
  let scheduledMonthlyPrincipal =
    contract.monthlyPrincipalOverride && contract.monthlyPrincipalOverride > 0
      ? Math.round(contract.monthlyPrincipalOverride)
      : Math.round(contract.loanAmount / effectiveTermMonths);
  let totalPrepaidAmount = 0;
  let cumulativeDisbursed = Math.max(0, contract.loanAmount);

  const prepayZero = prepayByPeriod.get(0);
  if (prepayZero && prepayZero.length > 0) {
    for (const p of prepayZero) {
      const applied = Math.min(remainingBalance, p.amount);
      remainingBalance = Math.max(0, remainingBalance - applied);
      totalPrepaidAmount += applied;
      if (p.strategy === "REDUCE_MONTHLY" && remainingBalance > 0) {
        scheduledMonthlyPrincipal = Math.round(
          remainingBalance / effectiveTermMonths
        );
      }
    }
  }

  let cumulativePrincipalPaid = totalPrepaidAmount;
  let cumulativeInterestPaid = 0;
  let totalPrincipalPaidActual = totalPrepaidAmount;
  let totalInterestPaidActual = 0;
  let totalProjectedInterest = 0;
  let paidCount = 0;
  let verifiedCount = 0;
  let overdueCount = 0;
  let dueSoonCount = 0;
  let prevDueDateForDays = contract.disbursementDate;
  let prevDateWasOverridden = false;

  for (
    let period = 1;
    period <= effectiveTermMonths && remainingBalance > 0;
    period++
  ) {
    const periodOverride = overrideMap.get(period);
    const defaultDueDate = addMonthsToDay(
      contract.disbursementDate,
      period,
      contract.paymentDayOfMonth
    );
    const paidRec = paidMap.get(period);
    const basePaymentDate = paidRec?.paidAt || defaultDueDate;
    const hasCustomDateOverride = Boolean(
      periodOverride?.paidAt && isValidIsoDate(periodOverride.paidAt)
    );
    const isDateOverridden = Boolean(
      hasCustomDateOverride && periodOverride?.paidAt !== basePaymentDate
    );
    const dueDate = hasCustomDateOverride
      ? periodOverride!.paidAt!
      : basePaymentDate;
    const interestStartDate = prevDueDateForDays;
    const monthKey = dueDate.slice(0, 7);
    const yearIndex = Math.ceil(period / 12);
    const stage: MortgageStage =
      period <= effectiveFixedMonths ? "FIXED" : "FLOATING";

    const openingBalance = remainingBalance;

    let appliedRate =
      stage === "FIXED"
        ? contract.fixedInterestRate
        : contract.floatingBaseRate + contract.floatingSpread;
    let isCustomRateAdjusted = false;
    let rateNote: string | undefined;

    let principal = 0;
    let interest = 0;

    if (paidRec) {
      appliedRate =
        periodOverride?.appliedRate !== undefined
          ? periodOverride.appliedRate
          : paidRec.appliedRate;
    } else {
      const activeAdj = [...sortedAdjustments]
        .reverse()
        .find((a) => a.effectiveFromPeriod <= period);
      if (activeAdj) {
        appliedRate = activeAdj.annualRate;
        isCustomRateAdjusted = true;
        rateNote = activeAdj.note;
      }

      if (periodOverride?.appliedRate !== undefined) {
        appliedRate = periodOverride.appliedRate;
        isCustomRateAdjusted = true;
        rateNote = periodOverride.note || "Điều chỉnh lãi suất thủ công";
      }
    }

    const actual365 = calculateActual365Interest(
      openingBalance,
      appliedRate,
      interestStartDate,
      dueDate
    );
    const dayCountUsed = actual365.dayCount;
    const isDateOrderInvalid = actual365.isDateOrderInvalid;

    if (paidRec) {
      principal = Math.min(
        openingBalance,
        Math.max(
          0,
          Math.round(
            periodOverride?.principal !== undefined
              ? periodOverride.principal
              : paidRec.paidPrincipal
          )
        )
      );
      if (periodOverride?.interest !== undefined) {
        interest = Math.max(0, Math.round(periodOverride.interest));
      } else if (isDateOverridden || prevDateWasOverridden) {
        interest = actual365.interest;
      } else if (periodOverride?.appliedRate !== undefined) {
        interest =
          contract.interestBasis === "THIRTY_360"
            ? Math.round((openingBalance * (appliedRate / 100)) / 12)
            : actual365.interest;
      } else {
        interest = Math.max(0, Math.round(paidRec.paidInterest));
      }
    } else {
      if (periodOverride?.interest !== undefined) {
        interest = Math.max(0, Math.round(periodOverride.interest));
      } else if (
        isDateOverridden ||
        prevDateWasOverridden ||
        contract.interestBasis !== "THIRTY_360"
      ) {
        interest = actual365.interest;
      } else {
        interest = Math.round((openingBalance * (appliedRate / 100)) / 12);
      }

      if (periodOverride?.principal !== undefined) {
        principal = Math.min(openingBalance, Math.max(0, Math.round(periodOverride.principal)));
      } else {
        const isFinalTerm = period === effectiveTermMonths;
        if (isFinalTerm || scheduledMonthlyPrincipal >= openingBalance) {
          principal = openingBalance;
        } else {
          principal = scheduledMonthlyPrincipal;
        }
      }
    }

    const closingBeforePrepay = Math.max(0, openingBalance - principal);
    let prepaidInPeriod = 0;
    const periodPrepays = prepayByPeriod.get(period);

    let closingBalance = closingBeforePrepay;
    if (periodPrepays && periodPrepays.length > 0 && closingBalance > 0) {
      for (const p of periodPrepays) {
        const applied = Math.min(closingBalance, p.amount);
        prepaidInPeriod += applied;
        closingBalance = Math.max(0, closingBalance - applied);
        totalPrepaidAmount += applied;

        if (p.strategy === "REDUCE_MONTHLY" && closingBalance > 0) {
          const remainingMonths = Math.max(1, effectiveTermMonths - period);
          scheduledMonthlyPrincipal = Math.round(closingBalance / remainingMonths);
        }
      }
    }

    let disbursedInPeriod = 0;
    const periodPlanned = plannedByPeriod.get(period);
    if (periodPlanned && periodPlanned.length > 0) {
      for (const d of periodPlanned) {
        if (d.amount > 0) {
          disbursedInPeriod += d.amount;
          closingBalance += d.amount;
          cumulativeDisbursed += d.amount;
          if (!contract.monthlyPrincipalOverride) {
            const remainingMonths = Math.max(1, effectiveTermMonths - period);
            scheduledMonthlyPrincipal = Math.round(closingBalance / remainingMonths);
          }
        }
      }
    }

    const totalPayment = principal + interest;
    cumulativeInterestPaid += interest;
    totalProjectedInterest += interest;

    if (paidRec) {
      cumulativePrincipalPaid += principal + prepaidInPeriod;
      totalPrincipalPaidActual += principal;
      totalInterestPaidActual += interest;
      paidCount += 1;
      if (paidRec.isVerified) {
        verifiedCount += 1;
      }
    } else {
      cumulativePrincipalPaid += prepaidInPeriod;
    }

    const daysUntilDue = diffDaysIso(referenceDate, dueDate);
    let status: MortgageInstallmentStatus = "UPCOMING";
    if (paidRec) {
      status = "PAID";
    } else if (daysUntilDue < 0) {
      status = "OVERDUE";
      overdueCount += 1;
    } else if (daysUntilDue <= 10) {
      status = "DUE_SOON";
      dueSoonCount += 1;
    }

    rows.push({
      period,
      dueDate,
      monthKey,
      yearIndex,
      stage,
      appliedRate,
      isCustomRateAdjusted,
      rateNote,
      openingBalance,
      principal,
      interest,
      totalPayment,
      prepaidInPeriod,
      disbursedInPeriod,
      closingBalance,
      cumulativePrincipalPaid,
      cumulativeInterestPaid,
      status,
      daysUntilDue,
      dayCountUsed,
      interestStartDate,
      isDateOrderInvalid,
      paidRecord: paidRec,
      isVerified: Boolean(paidRec?.isVerified),
      verifiedSource: paidRec?.verifiedSource,
      isCashflowOverridden: Boolean(periodOverride),
      overrideNote: periodOverride?.note,
    });

    remainingBalance = closingBalance;
    prevDueDateForDays = isValidIsoDate(dueDate) ? dueDate : basePaymentDate;
    prevDateWasOverridden = isDateOverridden;
  }

  const yearlyMap = new Map<number, MortgageYearlyAggregate>();
  let runningDisbursed = Math.max(0, contract.loanAmount);

  for (const row of rows) {
    runningDisbursed += row.disbursedInPeriod;
    const existing = yearlyMap.get(row.yearIndex) || {
      yearIndex: row.yearIndex,
      label: `Năm ${row.yearIndex}`,
      openingBalance: row.openingBalance,
      principalPaid: 0,
      interestPaid: 0,
      totalPaid: 0,
      endingBalance: row.closingBalance,
      cumulativeEquity: 0,
      equityPercent: 0,
    };

    existing.principalPaid += row.principal + row.prepaidInPeriod;
    existing.interestPaid += row.interest;
    existing.totalPaid += row.totalPayment + row.prepaidInPeriod;
    existing.endingBalance = row.closingBalance;
    const equityAmt = Math.min(
      contract.propertyValue,
      Math.max(0, contract.downPayment + (runningDisbursed - row.closingBalance))
    );
    existing.cumulativeEquity = equityAmt;
    existing.equityPercent =
      contract.propertyValue > 0
        ? Math.min(100, Math.round((equityAmt / contract.propertyValue) * 1000) / 10)
        : 0;

    yearlyMap.set(row.yearIndex, existing);
  }

  const yearlySummary = Array.from(yearlyMap.values()).sort(
    (a, b) => a.yearIndex - b.yearIndex
  );

  const nextUnpaidInstallment =
    rows.find((r) => r.status !== "PAID") || null;

  const actualRemainingBalance = nextUnpaidInstallment
    ? nextUnpaidInstallment.openingBalance
    : 0;

  const lastPaidPeriod =
    contract.paidRecords.length > 0
      ? Math.max(...contract.paidRecords.map((r) => r.period))
      : 0;

  const currentReferencePeriod = nextUnpaidInstallment
    ? nextUnpaidInstallment.period
    : rows[rows.length - 1]?.period || 1;

  const currentApplicableRate = nextUnpaidInstallment
    ? nextUnpaidInstallment.appliedRate
    : rows[rows.length - 1]?.appliedRate ?? contract.fixedInterestRate;

  const currentStage: MortgageStage = nextUnpaidInstallment
    ? nextUnpaidInstallment.stage
    : currentReferencePeriod <= contract.fixedRateMonths
    ? "FIXED"
    : "FLOATING";

  const remainingFixedMonths =
    currentStage === "FIXED"
      ? Math.max(0, contract.fixedRateMonths - lastPaidPeriod)
      : 0;

  const totalPrepaymentPenaltyPaid = contract.prepayments.reduce(
    (s, p) => s + p.penaltyAmount,
    0
  );

  return {
    rows,
    yearlySummary,
    remainingBalance: actualRemainingBalance,
    totalScheduledMonths: rows.length,
    paidCount,
    verifiedCount,
    unpaidCount: rows.length - paidCount,
    overdueCount,
    dueSoonCount,
    totalPrincipalPaid: totalPrincipalPaidActual,
    totalInterestPaid: totalInterestPaidActual,
    totalPrepaidAmount,
    totalPrepaymentPenaltyPaid,
    totalProjectedInterest,
    totalProjectedCost:
      cumulativeDisbursed + totalProjectedInterest + totalPrepaymentPenaltyPaid,
    nextUnpaidInstallment,
    currentReferencePeriod,
    estimatedPayoffDate:
      rows[rows.length - 1]?.dueDate || contract.disbursementDate,
    monthsShortenedFromOriginal: Math.max(0, effectiveTermMonths - rows.length),
    currentApplicableRate,
    currentStage,
    remainingFixedMonths,
  };
}

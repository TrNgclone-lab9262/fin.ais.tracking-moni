import { MortgageContract } from "@/types/finance";
import {
  MAX_MORTGAGE_TERM_MONTHS,
  MAX_MORTGAGE_TERM_YEARS,
  MortgageScheduleSummary,
  addMonthsToDay,
  generateMortgageSchedule,
  getPenaltyRateForYear,
  getTodayIsoDate,
} from "./mortgageScheduleEngine";

export interface SkyOneYearlyChartPoint {
  yearIndex: number;
  name: string;
  openingBalance: number;
  principal: number;
  interest: number;
  totalPaid: number;
  endingBalance: number;
  cumulativeEquity: number;
  equityPercent: number;
  remainingDebtRatioPct: number;
  principalSharePct: number;
  interestSharePct: number;
}

export interface SkyOneChartMilestones {
  fixedEndYearIndex: number | null;
  fixedEndYearLabel: string | null;
  currentYearIndex: number | null;
  currentYearLabel: string | null;
  equity50YearIndex: number | null;
  equity50YearLabel: string | null;
  alreadyAtEquity50AtStart: boolean;
}

export interface SkyOneAmortizationChartDataset {
  points: SkyOneYearlyChartPoint[];
  milestones: SkyOneChartMilestones;
}

export function buildSkyOneAmortizationChartData(
  contract: MortgageContract,
  schedule: MortgageScheduleSummary
): SkyOneAmortizationChartDataset {
  const peakDebtBase = Math.max(
    contract.loanAmount,
    ...schedule.yearlySummary.map((y) => Math.max(y.openingBalance, y.endingBalance))
  );

  const points: SkyOneYearlyChartPoint[] = schedule.yearlySummary.map((y) => {
    const remainingDebtRatioPct =
      peakDebtBase > 0
        ? Math.min(100, Math.max(0, Number(((y.endingBalance / peakDebtBase) * 100).toFixed(1))))
        : 0;

    const principalSharePct =
      y.totalPaid > 0
        ? Math.min(100, Math.max(0, Number(((y.principalPaid / y.totalPaid) * 100).toFixed(1))))
        : 0;
    const interestSharePct =
      y.totalPaid > 0 ? Number(Math.max(0, 100 - principalSharePct).toFixed(1)) : 0;

    return {
      yearIndex: y.yearIndex,
      name: y.label,
      openingBalance: y.openingBalance,
      principal: y.principalPaid,
      interest: y.interestPaid,
      totalPaid: y.totalPaid,
      endingBalance: y.endingBalance,
      cumulativeEquity: y.cumulativeEquity,
      equityPercent: Math.min(100, Math.max(0, Number(y.equityPercent.toFixed(1)))),
      remainingDebtRatioPct,
      principalSharePct,
      interestSharePct,
    };
  });

  if (points.length === 0) {
    return {
      points: [],
      milestones: {
        fixedEndYearIndex: null,
        fixedEndYearLabel: null,
        currentYearIndex: null,
        currentYearLabel: null,
        equity50YearIndex: null,
        equity50YearLabel: null,
        alreadyAtEquity50AtStart: false,
      },
    };
  }

  const fixedCandidate =
    contract.fixedRateMonths > 0 ? Math.max(1, Math.ceil(contract.fixedRateMonths / 12)) : null;
  const fixedPoint = fixedCandidate
    ? points.find((p) => p.yearIndex === fixedCandidate)
    : undefined;

  const lastYearIndex = points[points.length - 1].yearIndex;
  const currentCandidate = Math.min(
    lastYearIndex,
    Math.max(1, Math.ceil(schedule.currentReferencePeriod / 12))
  );
  const currentPoint = points.find((p) => p.yearIndex === currentCandidate) ?? points[0];

  const alreadyAtEquity50AtStart =
    contract.propertyValue > 0 && contract.downPayment / contract.propertyValue >= 0.5;
  const equity50Point = points.find((p) => p.equityPercent >= 50);

  return {
    points,
    milestones: {
      fixedEndYearIndex: fixedPoint?.yearIndex ?? null,
      fixedEndYearLabel: fixedPoint?.name ?? null,
      currentYearIndex: currentPoint?.yearIndex ?? null,
      currentYearLabel: currentPoint?.name ?? null,
      equity50YearIndex: equity50Point?.yearIndex ?? null,
      equity50YearLabel: equity50Point?.name ?? null,
      alreadyAtEquity50AtStart,
    },
  };
}

export interface SkyOneStrategySimulationParams {
  nextDisbursementAmount: number;
  nextDisbursementAfterPeriod: number;
  projectedFloatingRate: number;
  safeSavingsYieldRate: number;
  monthlyBufferContribution: number;
  expectedMonthlyRent: number;
  monthlyFamilyIncome: number;
  referenceDate?: string;
}

export interface SkyOneStrategyTimelinePoint {
  period: number;
  label: string;
  dueDate: string;
  stage: "FIXED_CURRENT" | "FIXED_DISBURSED" | "FLOATING";
  paymentNoStrategy: number;
  paymentWithStrike: number;
  dtiThreshold30: number;
  expectedRent: number;
  balanceNoStrategy: number;
  balanceWithStrike: number;
}

export type SkyOneDtiStatus = "SAFE" | "WATCH" | "HIGH" | "NO_INCOME";

export interface SkyOneDtiDiagnostics {
  hasIncomeData: boolean;
  monthlyIncome: number;
  safeMonthlyCeiling: number;
  watchMonthlyCeiling: number;
  currentStatus: SkyOneDtiStatus;
  postDisbursementStatus: SkyOneDtiStatus;
  noStrikeStatus: SkyOneDtiStatus;
  withStrikeStatus: SkyOneDtiStatus;
  hasWarningAtAnyStage: boolean;
  worstStageLabel: string;
  worstDtiPct: number;
  recommendedMonthlyContributionForSafeDti: number;
  requiredRentForSafeDti: number;
  requiredIncomeForSafeDti: number;
}

export interface SkyOneStrategyAnalysis {
  monthsRemainingFixed: number;
  fixedEndPeriod: number;
  fixedEndDate: string;
  firstFloatingPeriod: number;
  firstFloatingDate: string;
  currentMonthlyPayment: number;
  postDisbursementMonthlyPayment: number;
  postResetMonthlyPaymentNoStrike: number;
  postResetMonthlyPaymentWithStrike: number;
  monthlyShockIncreaseNoStrike: number;
  monthlySavingsPostResetWithStrike: number;
  dtiCurrentPct: number;
  dtiPostDisbursementPct: number;
  dtiNoStrikePct: number;
  dtiWithStrikePct: number;
  dtiDiagnostics: SkyOneDtiDiagnostics;
  balanceAtResetBeforeStrike: number;
  balanceAtResetAfterStrike: number;
  bufferPrincipalSaved: number;
  bufferInterestEarned: number;
  totalBufferAtReset: number;
  penaltyAtResetPct: number;
  penaltyAtResetAmount: number;
  earlyPenaltyAvoidedAmount: number;
  rateCarryGainAmount: number;
  netStrategyAdvantage: number;
  lifetimeInterestSavedByStrike: number;
  positiveCarrySpreadPct: number;
  rentCoverageCurrentPct: number;
  rentCoveragePostDisbursementPct: number;
  rentCoveragePostResetPct: number;
  netMonthlyCarryWithRent: number;
  timelinePoints: SkyOneStrategyTimelinePoint[];
}

export function analyzeSkyOneStrategy(
  contract: MortgageContract,
  params: SkyOneStrategySimulationParams
): SkyOneStrategyAnalysis {
  const refDate = params.referenceDate || getTodayIsoDate();
  const baseSchedule = generateMortgageSchedule(contract, refDate);
  const currentPeriod = baseSchedule.currentReferencePeriod;
  const fixedEndPeriod = Math.max(currentPeriod, contract.fixedRateMonths);
  const firstFloatingPeriod = fixedEndPeriod + 1;
  const monthsRemainingFixed = Math.max(0, fixedEndPeriod - currentPeriod + 1);

  const floatingRate = Math.max(1, params.projectedFloatingRate);
  const tranchePeriod = Math.max(
    currentPeriod,
    Math.min(fixedEndPeriod, params.nextDisbursementAfterPeriod)
  );
  const trancheAmount = Math.max(0, params.nextDisbursementAmount);

  const noStrategyContract: MortgageContract = {
    ...contract,
    floatingBaseRate: floatingRate,
    floatingSpread: 0,
    plannedDisbursements:
      trancheAmount > 0
        ? [
            {
              id: "sim_tranche_future",
              afterPeriod: tranchePeriod,
              date: addMonthsToDay(
                contract.disbursementDate,
                tranchePeriod,
                contract.paymentDayOfMonth
              ),
              amount: trancheAmount,
              note: "Giải ngân bổ sung theo tiến độ dự án",
            },
          ]
        : [],
  };

  const noStrategySchedule = generateMortgageSchedule(noStrategyContract, refDate);

  const contrib = Math.max(0, params.monthlyBufferContribution);
  const monthlySaveRate = Math.max(0, params.safeSavingsYieldRate) / 100 / 12;
  let bufferFund = 0;
  let immediatePrepayInterestCost = 0;
  let immediatePenaltySum = 0;

  for (let i = 0; i < monthsRemainingFixed; i++) {
    bufferFund = (bufferFund + contrib) * (1 + monthlySaveRate);

    const simPeriod = currentPeriod + i;
    const simYear = Math.max(1, Math.ceil(simPeriod / 12));
    const earlyPenaltyRate = getPenaltyRateForYear(
      simYear,
      contract.prepaymentPenaltyTiers
    );
    immediatePenaltySum += Math.round(contrib * (earlyPenaltyRate / 100));
    const monthsToFixedEnd = Math.max(0, monthsRemainingFixed - i);
    immediatePrepayInterestCost += Math.round(
      contrib * (contract.fixedInterestRate / 100 / 12) * monthsToFixedEnd
    );
  }

  const bufferPrincipalSaved = contrib * monthsRemainingFixed;
  const totalBufferAtReset = Math.round(bufferFund);
  const bufferInterestEarned = Math.max(
    0,
    totalBufferAtReset - bufferPrincipalSaved
  );

  const fixedEndRowNoStrategy =
    noStrategySchedule.rows.find((r) => r.period === fixedEndPeriod) ||
    noStrategySchedule.rows[noStrategySchedule.rows.length - 1];
  const balanceAtResetBeforeStrike = fixedEndRowNoStrategy?.closingBalance || 0;

  const yearAtReset = Math.max(1, Math.ceil(firstFloatingPeriod / 12));
  const penaltyAtResetPct = getPenaltyRateForYear(
    yearAtReset,
    contract.prepaymentPenaltyTiers
  );
  const strikePrincipal = Math.min(
    balanceAtResetBeforeStrike,
    Math.round(totalBufferAtReset / (1 + penaltyAtResetPct / 100))
  );
  const penaltyAtResetAmount = Math.round(
    strikePrincipal * (penaltyAtResetPct / 100)
  );

  const strikeContract: MortgageContract = {
    ...noStrategyContract,
    prepayments: [
      ...noStrategyContract.prepayments,
      ...(strikePrincipal > 0
        ? [
            {
              id: "sim_strike_reset",
              date: addMonthsToDay(
                contract.disbursementDate,
                fixedEndPeriod,
                contract.paymentDayOfMonth
              ),
              afterPeriod: fixedEndPeriod,
              amount: strikePrincipal,
              penaltyAmount: penaltyAtResetAmount,
              feePercent: penaltyAtResetPct,
              strategy: "REDUCE_MONTHLY" as const,
              note: "Đánh chặn Quỹ Đệm ngay trước thả nổi",
            },
          ]
        : []),
    ],
  };

  const strikeSchedule = generateMortgageSchedule(strikeContract, refDate);

  const currentRow =
    noStrategySchedule.rows.find((r) => r.period === currentPeriod) ||
    noStrategySchedule.nextUnpaidInstallment;
  const currentMonthlyPayment = currentRow?.totalPayment || 0;

  const postTranchePeriod = Math.min(fixedEndPeriod, tranchePeriod + 1);
  const postDisbursementRow = noStrategySchedule.rows.find(
    (r) => r.period === postTranchePeriod
  );
  const postDisbursementMonthlyPayment =
    postDisbursementRow?.totalPayment || currentMonthlyPayment;

  const firstFloatNoStrike = noStrategySchedule.rows.find(
    (r) => r.period === firstFloatingPeriod
  );
  const firstFloatWithStrike = strikeSchedule.rows.find(
    (r) => r.period === firstFloatingPeriod
  );

  const postResetMonthlyPaymentNoStrike = firstFloatNoStrike?.totalPayment || 0;
  const postResetMonthlyPaymentWithStrike =
    firstFloatWithStrike?.totalPayment || 0;

  const monthlyShockIncreaseNoStrike = Math.max(
    0,
    postResetMonthlyPaymentNoStrike - currentMonthlyPayment
  );
  const monthlySavingsPostResetWithStrike = Math.max(
    0,
    postResetMonthlyPaymentNoStrike - postResetMonthlyPaymentWithStrike
  );

  const rawIncome =
    Number.isFinite(params.monthlyFamilyIncome) && params.monthlyFamilyIncome > 0
      ? Math.round(params.monthlyFamilyIncome)
      : 0;
  const hasIncomeData = rawIncome > 0;
  const dtiCurrentPct = hasIncomeData
    ? Math.round((currentMonthlyPayment / rawIncome) * 1000) / 10
    : 0;
  const dtiPostDisbursementPct = hasIncomeData
    ? Math.round((postDisbursementMonthlyPayment / rawIncome) * 1000) / 10
    : 0;
  const dtiNoStrikePct = hasIncomeData
    ? Math.round((postResetMonthlyPaymentNoStrike / rawIncome) * 1000) / 10
    : 0;
  const dtiWithStrikePct = hasIncomeData
    ? Math.round((postResetMonthlyPaymentWithStrike / rawIncome) * 1000) / 10
    : 0;

  const balanceAtResetAfterStrike = Math.max(
    0,
    balanceAtResetBeforeStrike - strikePrincipal
  );

  const earlyPenaltyAvoidedAmount = Math.max(
    0,
    immediatePenaltySum - penaltyAtResetAmount
  );
  const rateCarryGainAmount = bufferInterestEarned - immediatePrepayInterestCost;
  const netStrategyAdvantage = earlyPenaltyAvoidedAmount + rateCarryGainAmount;
  const lifetimeInterestSavedByStrike = Math.max(
    0,
    noStrategySchedule.totalProjectedInterest -
      strikeSchedule.totalProjectedInterest -
      penaltyAtResetAmount
  );

  const rent = Math.max(0, params.expectedMonthlyRent);
  const rentCoverageCurrentPct =
    currentMonthlyPayment > 0
      ? Math.round((rent / currentMonthlyPayment) * 1000) / 10
      : 0;
  const rentCoveragePostDisbursementPct =
    postDisbursementMonthlyPayment > 0
      ? Math.round((rent / postDisbursementMonthlyPayment) * 1000) / 10
      : 0;
  const rentCoveragePostResetPct =
    postResetMonthlyPaymentWithStrike > 0
      ? Math.round((rent / postResetMonthlyPaymentWithStrike) * 1000) / 10
      : 0;

  const dtiThreshold30 = hasIncomeData ? Math.round(rawIncome * 0.3) : 0;
  const timelineEndPeriod = Math.min(
    contract.termMonths,
    Math.max(firstFloatingPeriod + 24, currentPeriod + 48)
  );
  const strikeMap = new Map(strikeSchedule.rows.map((r) => [r.period, r]));

  const timelinePoints: SkyOneStrategyTimelinePoint[] = noStrategySchedule.rows
    .filter((r) => r.period >= currentPeriod && r.period <= timelineEndPeriod)
    .map((r) => {
      const sRow = strikeMap.get(r.period);
      const stage: SkyOneStrategyTimelinePoint["stage"] =
        r.period > fixedEndPeriod
          ? "FLOATING"
          : trancheAmount > 0 && r.period > tranchePeriod
          ? "FIXED_DISBURSED"
          : "FIXED_CURRENT";
      return {
        period: r.period,
        label: `${r.dueDate.slice(5, 7)}/${r.dueDate.slice(2, 4)}`,
        dueDate: r.dueDate,
        stage,
        paymentNoStrategy: r.totalPayment,
        paymentWithStrike: sRow?.totalPayment ?? r.totalPayment,
        dtiThreshold30,
        expectedRent: rent,
        balanceNoStrategy: r.closingBalance,
        balanceWithStrike: sRow?.closingBalance ?? r.closingBalance,
      };
    });

  const classifyDti = (pct: number): SkyOneDtiStatus =>
    !hasIncomeData
      ? "NO_INCOME"
      : pct > 40
      ? "HIGH"
      : pct > 30
      ? "WATCH"
      : "SAFE";

  const currentStatus = classifyDti(dtiCurrentPct);
  const postDisbursementStatus = classifyDti(dtiPostDisbursementPct);
  const noStrikeStatus = classifyDti(dtiNoStrikePct);
  const withStrikeStatus = classifyDti(dtiWithStrikePct);

  const stageRank: { label: string; pct: number }[] = [
    { label: "Hiện tại (5,5%)", pct: dtiCurrentPct },
    { label: "Sau giải ngân thêm (5,5%)", pct: dtiPostDisbursementPct },
    {
      label: `Thả nổi ${floatingRate.toFixed(1)}% (09/2028)`,
      pct: dtiNoStrikePct,
    },
  ];
  const worstStage = hasIncomeData
    ? stageRank.reduce(
        (max, item) => (item.pct > max.pct ? item : max),
        stageRank[0]
      )
    : { label: "Chưa có dữ liệu thu nhập", pct: 0 };

  const safeMonthlyCeiling = hasIncomeData ? Math.round(rawIncome * 0.3) : 0;
  const watchMonthlyCeiling = hasIncomeData ? Math.round(rawIncome * 0.4) : 0;

  let recommendedMonthlyContributionForSafeDti = 0;
  if (
    hasIncomeData &&
    postResetMonthlyPaymentNoStrike > safeMonthlyCeiling &&
    monthsRemainingFixed > 0 &&
    balanceAtResetBeforeStrike > 0
  ) {
    let unitAcc = 0;
    for (let i = 0; i < monthsRemainingFixed; i++) {
      unitAcc = (unitAcc + 1) * (1 + monthlySaveRate);
    }
    const maxContribNeeded = Math.ceil(
      (balanceAtResetBeforeStrike * (1 + penaltyAtResetPct / 100)) /
        Math.max(1, unitAcc) /
        500_000
    ) * 500_000;

    const basePrincipalAtReset =
      firstFloatNoStrike?.principal ??
      (contract.monthlyPrincipalOverride ||
        Math.round(
          balanceAtResetBeforeStrike /
            Math.max(1, contract.termMonths - fixedEndPeriod)
        ));
    const dayCountAtFirstFloat = firstFloatNoStrike?.dayCountUsed || 31;

    let found = Math.min(30_000_000, maxContribNeeded);
    for (let cand = 500_000; cand <= Math.min(35_000_000, maxContribNeeded); cand += 500_000) {
      const candBuffer = Math.round(cand * unitAcc);
      const candStrike = Math.min(
        balanceAtResetBeforeStrike,
        Math.round(candBuffer / (1 + penaltyAtResetPct / 100))
      );
      const remainingAtReset = Math.max(0, balanceAtResetBeforeStrike - candStrike);
      const candPrincipal =
        remainingAtReset <= 0
          ? 0
          : Math.min(
              remainingAtReset,
              contract.monthlyPrincipalOverride && contract.monthlyPrincipalOverride > 0
                ? contract.monthlyPrincipalOverride
                : Math.round(
                    remainingAtReset /
                      Math.max(1, contract.termMonths - fixedEndPeriod)
                  )
            );
      const candInterest =
        contract.interestBasis === "THIRTY_360"
          ? Math.round((remainingAtReset * (floatingRate / 100)) / 12)
          : Math.round(
              (remainingAtReset * (floatingRate / 100) * dayCountAtFirstFloat) / 365
            );
      if (candPrincipal + candInterest <= safeMonthlyCeiling) {
        found = cand;
        break;
      }
      void basePrincipalAtReset;
    }
    recommendedMonthlyContributionForSafeDti = found;
  }

  const requiredRentForSafeDti =
    hasIncomeData && postResetMonthlyPaymentNoStrike > safeMonthlyCeiling
      ? Math.ceil((postResetMonthlyPaymentNoStrike - safeMonthlyCeiling) / 500_000) *
        500_000
      : 0;

  const requiredIncomeForSafeDti =
    postResetMonthlyPaymentNoStrike > 0
      ? Math.ceil(postResetMonthlyPaymentNoStrike / 0.3 / 1_000_000) * 1_000_000
      : rawIncome;

  const dtiDiagnostics: SkyOneDtiDiagnostics = {
    hasIncomeData,
    monthlyIncome: rawIncome,
    safeMonthlyCeiling,
    watchMonthlyCeiling,
    currentStatus,
    postDisbursementStatus,
    noStrikeStatus,
    withStrikeStatus,
    hasWarningAtAnyStage:
      hasIncomeData &&
      (currentStatus !== "SAFE" ||
        postDisbursementStatus !== "SAFE" ||
        noStrikeStatus !== "SAFE"),
    worstStageLabel: worstStage.label,
    worstDtiPct: worstStage.pct,
    recommendedMonthlyContributionForSafeDti,
    requiredRentForSafeDti,
    requiredIncomeForSafeDti,
  };

  return {
    monthsRemainingFixed,
    fixedEndPeriod,
    fixedEndDate: addMonthsToDay(
      contract.disbursementDate,
      fixedEndPeriod,
      contract.paymentDayOfMonth
    ),
    firstFloatingPeriod,
    firstFloatingDate: addMonthsToDay(
      contract.disbursementDate,
      firstFloatingPeriod,
      contract.paymentDayOfMonth
    ),
    currentMonthlyPayment,
    postDisbursementMonthlyPayment,
    postResetMonthlyPaymentNoStrike,
    postResetMonthlyPaymentWithStrike,
    monthlyShockIncreaseNoStrike,
    monthlySavingsPostResetWithStrike,
    dtiCurrentPct,
    dtiPostDisbursementPct,
    dtiNoStrikePct,
    dtiWithStrikePct,
    dtiDiagnostics,
    balanceAtResetBeforeStrike,
    balanceAtResetAfterStrike,
    bufferPrincipalSaved,
    bufferInterestEarned,
    totalBufferAtReset,
    penaltyAtResetPct,
    penaltyAtResetAmount,
    earlyPenaltyAvoidedAmount,
    rateCarryGainAmount,
    netStrategyAdvantage,
    lifetimeInterestSavedByStrike,
    positiveCarrySpreadPct:
      Math.round((params.safeSavingsYieldRate - contract.fixedInterestRate) * 100) /
      100,
    rentCoverageCurrentPct,
    rentCoveragePostDisbursementPct,
    rentCoveragePostResetPct,
    netMonthlyCarryWithRent: postDisbursementMonthlyPayment - rent,
    timelinePoints,
  };
}

export interface TermReductionSimulationParams {
  targetYears: number;
  projectedFloatingRate?: number;
  extraDisbursementAmount?: number;
  extraDisbursementAfterPeriod?: number;
  referenceDate?: string;
}

export interface TermReductionTransitionPoint {
  yearIndex: number;
  name: string;
  stage: "FIXED" | "TRANSITION" | "FLOATING" | "PAID_OFF";
  baselinePrincipal: number;
  baselineInterest: number;
  baselineTotalPayment: number;
  baselineEndingBalance: number;
  baselinePrincipalSharePct: number;
  baselineInterestSharePct: number;
  targetPrincipal: number;
  targetInterest: number;
  targetTotalPayment: number;
  targetEndingBalance: number;
  targetPrincipalSharePct: number;
  targetInterestSharePct: number;
  cumulativeBaselineInterest: number;
  cumulativeInterestSaved: number;
}

export interface TermReductionSweepPoint {
  years: number;
  months: number;
  requiredMonthlyPrincipal: number;
  firstTargetMonthlyPayment: number;
  totalProjectedInterest: number;
  interestSavedVs30Y: number;
  crossoverYear: number | null;
}

export interface TermReductionSimulationResult {
  maxTermYears: number;
  minSelectableYears: number;
  targetYears: number;
  targetMonths: number;
  baseline30PayoffDate: string;
  targetPayoffDate: string;
  yearsSavedVs30Y: number;
  monthsSavedVs30Y: number;
  baseline30TotalInterest: number;
  targetTotalInterest: number;
  interestSavedVs30Y: number;
  baselineMonthlyPrincipal: number;
  requiredMonthlyPrincipal: number;
  monthlyPrincipalDelta: number;
  firstBaselineMonthlyPayment: number;
  firstTargetMonthlyPayment: number;
  peakTargetMonthlyPayment: number;
  crossoverYearBaseline: number | null;
  crossoverYearTarget: number | null;
  transitionStartYear: number;
  transitionEndYear: number;
  transitionPoints: TermReductionTransitionPoint[];
  sweepByYears: TermReductionSweepPoint[];
}

function buildScenarioScheduleForYears(
  contract: MortgageContract,
  years: number,
  remainingBalanceAtRef: number,
  lastPaidPeriod: number,
  floatingRate: number,
  extraDisbursementAmount: number,
  extraDisbursementAfterPeriod: number,
  refDate: string
): {
  schedule: MortgageScheduleSummary;
  monthlyPrincipal: number;
  months: number;
} {
  const months = Math.max(
    lastPaidPeriod + 1,
    Math.min(MAX_MORTGAGE_TERM_MONTHS, Math.round(years * 12))
  );
  const remainingMonths = Math.max(1, months - lastPaidPeriod);
  const totalRemainingPool = Math.max(0, remainingBalanceAtRef + extraDisbursementAmount);
  const monthlyPrincipal = Math.max(1, Math.round(totalRemainingPool / remainingMonths));

  const scenarioContract: MortgageContract = {
    ...contract,
    termMonths: months,
    floatingBaseRate: floatingRate,
    floatingSpread: 0,
    monthlyPrincipalOverride: monthlyPrincipal,
    plannedDisbursements:
      extraDisbursementAmount > 0
        ? [
            {
              id: "term_sim_tranche",
              afterPeriod: Math.max(
                lastPaidPeriod,
                Math.min(months - 1, extraDisbursementAfterPeriod)
              ),
              date: addMonthsToDay(
                contract.disbursementDate,
                Math.max(lastPaidPeriod, Math.min(months - 1, extraDisbursementAfterPeriod)),
                contract.paymentDayOfMonth
              ),
              amount: extraDisbursementAmount,
              note: "Giải ngân bổ sung mô phỏng dải chuyển",
            },
          ]
        : [],
  };

  return {
    schedule: generateMortgageSchedule(scenarioContract, refDate),
    monthlyPrincipal,
    months,
  };
}

/**
 * Mô phỏng chiến lược giảm số năm vay (trần tối đa 30 năm / 360 tháng)
 * và chuyển động Lãi trả nợ / Gốc trả khi chạy trong dải chuyển.
 */
export function simulateTermReductionStrategy(
  contract: MortgageContract,
  params: TermReductionSimulationParams
): TermReductionSimulationResult {
  const refDate = params.referenceDate || getTodayIsoDate();
  const baseSchedule = generateMortgageSchedule(contract, refDate);
  const lastPaidPeriod =
    contract.paidRecords.length > 0
      ? Math.max(...contract.paidRecords.map((r) => r.period))
      : 0;
  const currentPeriod = baseSchedule.currentReferencePeriod;
  const remainingAtRef = baseSchedule.remainingBalance;
  const extraAmount = Math.max(0, params.extraDisbursementAmount ?? 0);
  const extraPeriod = Math.max(
    currentPeriod,
    params.extraDisbursementAfterPeriod ?? Math.max(currentPeriod, contract.fixedRateMonths - 15)
  );
  const floatingRate = Math.max(
    1,
    params.projectedFloatingRate ?? contract.floatingBaseRate + contract.floatingSpread
  );

  const minSelectableYears = Math.min(
    MAX_MORTGAGE_TERM_YEARS,
    Math.max(3, Math.ceil((lastPaidPeriod + 6) / 12))
  );
  const clampedTargetYears = Math.min(
    MAX_MORTGAGE_TERM_YEARS,
    Math.max(minSelectableYears, Math.round(params.targetYears))
  );

  const baseline30 = buildScenarioScheduleForYears(
    contract,
    MAX_MORTGAGE_TERM_YEARS,
    remainingAtRef,
    lastPaidPeriod,
    floatingRate,
    extraAmount,
    extraPeriod,
    refDate
  );

  const targetScenario = buildScenarioScheduleForYears(
    contract,
    clampedTargetYears,
    remainingAtRef,
    lastPaidPeriod,
    floatingRate,
    extraAmount,
    extraPeriod,
    refDate
  );

  const fixedEndYear =
    contract.fixedRateMonths > 0 ? Math.max(1, Math.ceil(contract.fixedRateMonths / 12)) : 1;
  const transitionStartYear = Math.max(1, Math.ceil(currentPeriod / 12));
  const transitionEndYear = Math.min(MAX_MORTGAGE_TERM_YEARS, fixedEndYear + 1);

  const baselineByYear = new Map(
    baseline30.schedule.yearlySummary.map((y) => [y.yearIndex, y])
  );
  const targetByYear = new Map(
    targetScenario.schedule.yearlySummary.map((y) => [y.yearIndex, y])
  );

  const maxChartYears = Math.max(
    baseline30.schedule.yearlySummary.length,
    targetScenario.schedule.yearlySummary.length
  );

  const transitionPoints: TermReductionTransitionPoint[] = [];
  let runningSaved = 0;
  let runningBaselineInterest = 0;

  for (let yr = 1; yr <= maxChartYears; yr++) {
    const b = baselineByYear.get(yr);
    const t = targetByYear.get(yr);

    const bPrincipal = b?.principalPaid ?? 0;
    const bInterest = b?.interestPaid ?? 0;
    const bTotal = b?.totalPaid ?? 0;
    const bEnd = b?.endingBalance ?? 0;

    const tPrincipal = t?.principalPaid ?? 0;
    const tInterest = t?.interestPaid ?? 0;
    const tTotal = t?.totalPaid ?? 0;
    const tEnd = t?.endingBalance ?? 0;

    runningBaselineInterest += bInterest;
    runningSaved += bInterest - tInterest;

    const bPrincipalShare =
      bTotal > 0 ? Number(((bPrincipal / bTotal) * 100).toFixed(1)) : 0;
    const bInterestShare =
      bTotal > 0 ? Number(Math.max(0, 100 - bPrincipalShare).toFixed(1)) : 0;
    const tPrincipalShare =
      tTotal > 0 ? Number(((tPrincipal / tTotal) * 100).toFixed(1)) : 0;
    const tInterestShare =
      tTotal > 0 ? Number(Math.max(0, 100 - tPrincipalShare).toFixed(1)) : 0;

    let stage: TermReductionTransitionPoint["stage"] = "FLOATING";
    if (!t) {
      stage = "PAID_OFF";
    } else if (yr < fixedEndYear) {
      stage = "FIXED";
    } else if (yr >= fixedEndYear && yr <= transitionEndYear) {
      stage = "TRANSITION";
    }

    transitionPoints.push({
      yearIndex: yr,
      name: `Năm ${yr}`,
      stage,
      baselinePrincipal: bPrincipal,
      baselineInterest: bInterest,
      baselineTotalPayment: bTotal,
      baselineEndingBalance: bEnd,
      baselinePrincipalSharePct: bPrincipalShare,
      baselineInterestSharePct: bInterestShare,
      targetPrincipal: tPrincipal,
      targetInterest: tInterest,
      targetTotalPayment: tTotal,
      targetEndingBalance: tEnd,
      targetPrincipalSharePct: tPrincipalShare,
      targetInterestSharePct: tInterestShare,
      cumulativeBaselineInterest: runningBaselineInterest,
      cumulativeInterestSaved: Math.max(0, runningSaved),
    });
  }

  const crossoverBaselineRow = baseline30.schedule.yearlySummary.find(
    (y) => y.principalPaid > y.interestPaid
  );
  const crossoverTargetRow = targetScenario.schedule.yearlySummary.find(
    (y) => y.principalPaid > y.interestPaid
  );

  const firstBaselineUnpaid = baseline30.schedule.rows.find(
    (r) => r.period > lastPaidPeriod
  );
  const firstTargetUnpaid = targetScenario.schedule.rows.find(
    (r) => r.period > lastPaidPeriod
  );
  const peakTargetMonthlyPayment = targetScenario.schedule.rows
    .filter((r) => r.period > lastPaidPeriod)
    .reduce((max, r) => (r.totalPayment > max ? r.totalPayment : max), 0);

  const monthsSavedVs30Y = Math.max(
    0,
    baseline30.schedule.rows.length - targetScenario.schedule.rows.length
  );
  const yearsSavedVs30Y = Math.round((monthsSavedVs30Y / 12) * 10) / 10;

  const interestSavedVs30Y = Math.max(
    0,
    baseline30.schedule.totalProjectedInterest -
      targetScenario.schedule.totalProjectedInterest
  );

  const candidateYears = [5, 10, 15, 20, 25, 30].filter(
    (y) => y >= minSelectableYears && y <= MAX_MORTGAGE_TERM_YEARS
  );
  if (!candidateYears.includes(minSelectableYears)) {
    candidateYears.unshift(minSelectableYears);
  }

  const sweepByYears: TermReductionSweepPoint[] = candidateYears.map((yrs) => {
    const s = buildScenarioScheduleForYears(
      contract,
      yrs,
      remainingAtRef,
      lastPaidPeriod,
      floatingRate,
      extraAmount,
      extraPeriod,
      refDate
    );
    const firstRow = s.schedule.rows.find((r) => r.period > lastPaidPeriod);
    const cross = s.schedule.yearlySummary.find(
      (y) => y.principalPaid > y.interestPaid
    );
    return {
      years: yrs,
      months: s.schedule.rows.length,
      requiredMonthlyPrincipal: s.monthlyPrincipal,
      firstTargetMonthlyPayment: firstRow?.totalPayment || 0,
      totalProjectedInterest: s.schedule.totalProjectedInterest,
      interestSavedVs30Y: Math.max(
        0,
        baseline30.schedule.totalProjectedInterest - s.schedule.totalProjectedInterest
      ),
      crossoverYear: cross?.yearIndex ?? null,
    };
  });

  return {
    maxTermYears: MAX_MORTGAGE_TERM_YEARS,
    minSelectableYears,
    targetYears: clampedTargetYears,
    targetMonths: targetScenario.schedule.rows.length,
    baseline30PayoffDate: baseline30.schedule.estimatedPayoffDate,
    targetPayoffDate: targetScenario.schedule.estimatedPayoffDate,
    yearsSavedVs30Y,
    monthsSavedVs30Y,
    baseline30TotalInterest: baseline30.schedule.totalProjectedInterest,
    targetTotalInterest: targetScenario.schedule.totalProjectedInterest,
    interestSavedVs30Y,
    baselineMonthlyPrincipal: baseline30.monthlyPrincipal,
    requiredMonthlyPrincipal: targetScenario.monthlyPrincipal,
    monthlyPrincipalDelta: Math.max(
      0,
      targetScenario.monthlyPrincipal - baseline30.monthlyPrincipal
    ),
    firstBaselineMonthlyPayment: firstBaselineUnpaid?.totalPayment || 0,
    firstTargetMonthlyPayment: firstTargetUnpaid?.totalPayment || 0,
    peakTargetMonthlyPayment,
    crossoverYearBaseline: crossoverBaselineRow?.yearIndex ?? null,
    crossoverYearTarget: crossoverTargetRow?.yearIndex ?? null,
    transitionStartYear,
    transitionEndYear,
    transitionPoints,
    sweepByYears,
  };
}

import assert from 'node:assert/strict';
import test from 'node:test';
import {
  WHAT_IF_PRESETS,
  computeMonthlyAnnuityPayment,
  createDefaultWhatIfParams,
  runHouseholdWhatIfSimulation,
  type HouseholdWhatIfBaseline,
} from './whatIfEngine';

const SAMPLE_BASELINE: HouseholdWhatIfBaseline = {
  monthlyIncomeVnd: 65_000_000,
  monthlyExpenseVnd: 35_000_000,
  liquidCashVnd: 220_000_000,
  shortTermDebtVnd: 12_000_000,
  goldTotalChi: 14,
  goldBidValueVnd: 126_000_000,
  goldBidPricePerChiVnd: 9_000_000,
  skyoneRemainingDebtVnd: 1_200_000_000,
  skyoneCurrentRatePct: 6.5,
  skyoneFloatingRatePct: 9.8,
  skyoneRemainingMonths: 140,
  skyoneMonthlyPaymentVnd: 12_200_000,
  interiorRemainingBudgetVnd: 250_000_000,
  interiorTargetMaxVnd: 350_000_000,
  totalHouseholdNetWorthVnd: 1_850_000_000,
};

test('createDefaultWhatIfParams preserves baseline floating rate', () => {
  const params = createDefaultWhatIfParams(SAMPLE_BASELINE);
  assert.equal(params.expenseDeltaPct, 0);
  assert.equal(params.extraSkyOnePrepayVnd, 0);
  assert.equal(params.floatingRateStressPct, 9.8);
});

test('cutting expenses by 20% boosts monthly surplus and annual extra wealth', () => {
  const baseParams = createDefaultWhatIfParams(SAMPLE_BASELINE);
  const res = runHouseholdWhatIfSimulation(SAMPLE_BASELINE, {
    ...baseParams,
    expenseDeltaPct: -20,
  });

  assert.equal(res.baselineMonthlySurplusVnd, 30_000_000);
  assert.equal(res.projectedMonthlyExpenseVnd, 28_000_000);
  assert.equal(res.projectedMonthlySurplusVnd, 37_000_000);
  assert.equal(res.monthlySurplusDeltaVnd, 7_000_000);
  assert.equal(res.annualExtraWealthVnd, 84_000_000);
  assert.equal(res.stressHealthLevel, 'SAFE');
});

test('prepaying SKYONE reduces principal, saves interest, and flags tight liquidity if over-prepaid', () => {
  const baseParams = createDefaultWhatIfParams(SAMPLE_BASELINE);
  const res = runHouseholdWhatIfSimulation(SAMPLE_BASELINE, {
    ...baseParams,
    extraSkyOnePrepayVnd: 210_000_000,
  });

  assert.equal(res.skyoneRemainingAfterPrepayVnd, 990_000_000);
  assert.ok(res.skyoneAnnualInterestSavedVnd > 18_000_000);
  assert.ok(res.skyoneMonthsSavedEst > 0);
  assert.equal(res.projectedPostPrepayCashVnd, 10_000_000);
  assert.equal(res.stressHealthLevel, 'TIGHT');
});

test('selling gold adds cash proceeds and reduces remaining gold holdings', () => {
  const baseParams = createDefaultWhatIfParams(SAMPLE_BASELINE);
  const res = runHouseholdWhatIfSimulation(SAMPLE_BASELINE, {
    ...baseParams,
    sellGoldChi: 4,
    extraSkyOnePrepayVnd: 50_000_000,
  });

  assert.equal(res.goldProceedsVnd, 36_000_000);
  assert.equal(res.remainingGoldChi, 10);
  assert.equal(res.projectedPostPrepayCashVnd, 220_000_000 + 36_000_000 - 50_000_000);
});

test('computeMonthlyAnnuityPayment handles 0% interest and positive rates cleanly', () => {
  assert.equal(computeMonthlyAnnuityPayment(120_000_000, 0, 12), 10_000_000);
  assert.ok(computeMonthlyAnnuityPayment(1_000_000_000, 9.5, 120) > 12_000_000);
  assert.equal(WHAT_IF_PRESETS.length, 4);
});

/**
 * @file whatIfEngine.ts
 * @description Bộ mô phỏng kịch bản tài chính What-if liên thông 4 phân hệ HOME MONI
 * (FINANCE x SKYONE x GOLD x INTERIOR) — thuần túy, không phụ thuộc DOM, test được bằng Node.
 */

export interface HouseholdWhatIfBaseline {
  monthlyIncomeVnd: number;
  monthlyExpenseVnd: number;
  liquidCashVnd: number;
  shortTermDebtVnd: number;
  goldTotalChi: number;
  goldBidValueVnd: number;
  goldBidPricePerChiVnd: number;
  skyoneRemainingDebtVnd: number;
  skyoneCurrentRatePct: number;
  skyoneFloatingRatePct: number;
  skyoneRemainingMonths: number;
  skyoneMonthlyPaymentVnd: number;
  interiorRemainingBudgetVnd: number;
  interiorTargetMaxVnd: number;
  totalHouseholdNetWorthVnd: number;
}

export interface WhatIfParameters {
  /** % thay đổi chi tiêu hàng tháng (-30 đến +20) */
  expenseDeltaPct: number;
  /** Thu nhập thay đổi hàng tháng theo VNĐ (-10tr đến +30tr) */
  incomeDeltaVnd: number;
  /** Trả gốc trước hạn SKYONE ngay lập tức (VNĐ) */
  extraSkyOnePrepayVnd: number;
  /** Số chỉ vàng 9999 bán chốt lời ngay (chỉ) */
  sellGoldChi: number;
  /** Kịch bản lãi suất thả nổi SKYONE sau ưu đãi (%/năm) */
  floatingRateStressPct: number;
}

export interface WhatIfSimulationResult {
  baselineMonthlySurplusVnd: number;
  projectedMonthlyIncomeVnd: number;
  projectedMonthlyExpenseVnd: number;
  projectedMonthlySurplusVnd: number;
  monthlySurplusDeltaVnd: number;
  baselineSavingsRatePct: number;
  projectedSavingsRatePct: number;
  annualExtraWealthVnd: number;
  goldProceedsVnd: number;
  remainingGoldChi: number;
  skyoneRemainingAfterPrepayVnd: number;
  skyoneAnnualInterestSavedVnd: number;
  skyoneMonthsSavedEst: number;
  skyoneStressMonthlyPaymentVnd: number;
  skyoneStressPaymentDeltaVnd: number;
  projectedPostPrepayCashVnd: number;
  interiorFundingCoveragePct: number;
  interiorShortfallVnd: number;
  stressHealthLevel: 'SAFE' | 'WATCH' | 'TIGHT';
  summaryVerdict: string;
}

export interface WhatIfPreset {
  id: string;
  label: string;
  description: string;
  buildParams: (baseline: HouseholdWhatIfBaseline) => WhatIfParameters;
}

export function createDefaultWhatIfParams(
  baseline: Pick<HouseholdWhatIfBaseline, 'skyoneFloatingRatePct'>
): WhatIfParameters {
  return {
    expenseDeltaPct: 0,
    incomeDeltaVnd: 0,
    extraSkyOnePrepayVnd: 0,
    sellGoldChi: 0,
    floatingRateStressPct:
      baseline.skyoneFloatingRatePct > 0
        ? Math.round(baseline.skyoneFloatingRatePct * 10) / 10
        : 9.5,
  };
}

/**
 * Công thức trả góp đều (Annuity) theo tháng
 */
export function computeMonthlyAnnuityPayment(
  principalVnd: number,
  annualRatePct: number,
  months: number
): number {
  if (principalVnd <= 0 || months <= 0) return 0;
  const r = Math.max(0, annualRatePct) / 100 / 12;
  if (r === 0) return Math.round(principalVnd / months);
  const factor = Math.pow(1 + r, months);
  return Math.round((principalVnd * r * factor) / (factor - 1));
}

export function runHouseholdWhatIfSimulation(
  baseline: HouseholdWhatIfBaseline,
  params: WhatIfParameters
): WhatIfSimulationResult {
  const safeBaseIncome = Math.max(0, Math.round(baseline.monthlyIncomeVnd));
  const safeBaseExpense = Math.max(0, Math.round(baseline.monthlyExpenseVnd));
  const baselineMonthlySurplusVnd = safeBaseIncome - safeBaseExpense;

  const clampedExpensePct = Math.max(-50, Math.min(50, params.expenseDeltaPct));
  const projectedMonthlyIncomeVnd = Math.max(
    0,
    Math.round(safeBaseIncome + params.incomeDeltaVnd)
  );
  const projectedMonthlyExpenseVnd = Math.max(
    0,
    Math.round(safeBaseExpense * (1 + clampedExpensePct / 100))
  );
  const projectedMonthlySurplusVnd = projectedMonthlyIncomeVnd - projectedMonthlyExpenseVnd;
  const monthlySurplusDeltaVnd = projectedMonthlySurplusVnd - baselineMonthlySurplusVnd;

  const baselineSavingsRatePct =
    safeBaseIncome > 0
      ? Math.round(((safeBaseIncome - safeBaseExpense) / safeBaseIncome) * 1000) / 10
      : 0;
  const projectedSavingsRatePct =
    projectedMonthlyIncomeVnd > 0
      ? Math.round(
          ((projectedMonthlyIncomeVnd - projectedMonthlyExpenseVnd) / projectedMonthlyIncomeVnd) *
            1000
        ) / 10
      : 0;

  const safeSellGoldChi = Math.max(0, Math.min(baseline.goldTotalChi, params.sellGoldChi));
  const effectiveBidPerChi =
    baseline.goldBidPricePerChiVnd > 0
      ? baseline.goldBidPricePerChiVnd
      : baseline.goldTotalChi > 0
        ? baseline.goldBidValueVnd / baseline.goldTotalChi
        : 0;
  const goldProceedsVnd = Math.round(safeSellGoldChi * effectiveBidPerChi);
  const remainingGoldChi = Math.max(0, Math.round((baseline.goldTotalChi - safeSellGoldChi) * 100) / 100);

  const maxPrepay = Math.max(0, Math.round(baseline.skyoneRemainingDebtVnd));
  const actualPrepay = Math.max(0, Math.min(maxPrepay, Math.round(params.extraSkyOnePrepayVnd)));
  const skyoneRemainingAfterPrepayVnd = Math.max(0, maxPrepay - actualPrepay);

  const effectiveRate =
    params.floatingRateStressPct > 0
      ? params.floatingRateStressPct
      : baseline.skyoneCurrentRatePct || 8.5;

  const skyoneAnnualInterestSavedVnd = Math.round(
    actualPrepay * (Math.max(0, effectiveRate) / 100)
  );

  // Ước lượng số tháng trả góp được rút ngắn khi trả trước gốc nhưng giữ nguyên nhịp đóng
  let skyoneMonthsSavedEst = 0;
  if (
    actualPrepay > 0 &&
    baseline.skyoneRemainingMonths > 0 &&
    baseline.skyoneRemainingDebtVnd > 0
  ) {
    const paymentBaseline =
      baseline.skyoneMonthlyPaymentVnd > 0
        ? baseline.skyoneMonthlyPaymentVnd
        : computeMonthlyAnnuityPayment(
            baseline.skyoneRemainingDebtVnd,
            effectiveRate,
            baseline.skyoneRemainingMonths
          );
    const monthlyRate = Math.max(0.0001, effectiveRate / 100 / 12);
    if (skyoneRemainingAfterPrepayVnd <= 0) {
      skyoneMonthsSavedEst = baseline.skyoneRemainingMonths;
    } else if (paymentBaseline > skyoneRemainingAfterPrepayVnd * monthlyRate) {
      const nNew = Math.ceil(
        Math.log(paymentBaseline / (paymentBaseline - skyoneRemainingAfterPrepayVnd * monthlyRate)) /
          Math.log(1 + monthlyRate)
      );
      skyoneMonthsSavedEst = Math.max(0, baseline.skyoneRemainingMonths - nNew);
    }
  }

  const skyoneStressMonthlyPaymentVnd = computeMonthlyAnnuityPayment(
    skyoneRemainingAfterPrepayVnd,
    effectiveRate,
    Math.max(1, baseline.skyoneRemainingMonths || 1)
  );
  const baselineStressPayment = computeMonthlyAnnuityPayment(
    baseline.skyoneRemainingDebtVnd,
    baseline.skyoneCurrentRatePct > 0 ? baseline.skyoneCurrentRatePct : effectiveRate,
    Math.max(1, baseline.skyoneRemainingMonths || 1)
  );
  const skyoneStressPaymentDeltaVnd =
    baseline.skyoneRemainingDebtVnd > 0
      ? skyoneStressMonthlyPaymentVnd - baselineStressPayment
      : 0;

  const projectedPostPrepayCashVnd = Math.round(
    baseline.liquidCashVnd + goldProceedsVnd - actualPrepay
  );

  const neededInterior = Math.max(0, Math.round(baseline.interiorRemainingBudgetVnd));
  // Vốn khả dụng cho nội thất = Tiền ròng sau trả nợ + phần vàng còn lại + thặng dư 6 tháng
  const projectedSixMonthSavings = Math.max(0, projectedMonthlySurplusVnd * 6);
  const remainingGoldValue = Math.round(remainingGoldChi * effectiveBidPerChi);
  const interiorAvailableBuffer = Math.max(
    0,
    projectedPostPrepayCashVnd + remainingGoldValue + projectedSixMonthSavings
  );
  const interiorFundingCoveragePct =
    neededInterior > 0
      ? Math.min(100, Math.round((interiorAvailableBuffer / neededInterior) * 100))
      : 100;
  const interiorShortfallVnd = Math.max(0, neededInterior - interiorAvailableBuffer);

  const annualExtraWealthVnd = Math.round(
    monthlySurplusDeltaVnd * 12 + skyoneAnnualInterestSavedVnd
  );

  let stressHealthLevel: 'SAFE' | 'WATCH' | 'TIGHT' = 'SAFE';
  if (
    projectedPostPrepayCashVnd < 30_000_000 ||
    projectedMonthlySurplusVnd < 0 ||
    interiorShortfallVnd > 50_000_000
  ) {
    stressHealthLevel = 'TIGHT';
  } else if (
    projectedPostPrepayCashVnd < 80_000_000 ||
    projectedSavingsRatePct < 20 ||
    skyoneStressPaymentDeltaVnd > 3_500_000
  ) {
    stressHealthLevel = 'WATCH';
  }

  let summaryVerdict = 'Cấu trúc dòng tiền & tài sản gia đình ổn định trong kịch bản này.';
  if (stressHealthLevel === 'TIGHT') {
    summaryVerdict =
      projectedPostPrepayCashVnd < 30_000_000
        ? 'Cảnh báo thanh khoản: Tiền mặt dự phòng sau trả gốc xuống quá thấp (< 30tr).'
        : projectedMonthlySurplusVnd < 0
          ? 'Cảnh báo thâm hụt: Chi tiêu vượt thu nhập tháng ở kịch bản này.'
          : 'Áp lực vốn Nội thất: Cần bổ sung thêm quỹ dự phòng trước bàn giao Q3/2027.';
  } else if (stressHealthLevel === 'WATCH') {
    summaryVerdict =
      skyoneStressPaymentDeltaVnd > 3_500_000
        ? 'Cần quỹ đệm lãi suất: Kỳ đóng SKYONE tăng đáng kể khi sang giai đoạn thả nổi.'
        : 'Khả thi nhưng nên giữ tỷ lệ tiết kiệm ≥ 20% để bảo vệ đệm an toàn.';
  } else if (annualExtraWealthVnd > 30_000_000) {
    summaryVerdict = `Kịch bản tối ưu: Gia tăng tài sản ròng thêm ~${Math.round(annualExtraWealthVnd / 1_000_000)}tr/năm.`;
  }

  return {
    baselineMonthlySurplusVnd,
    projectedMonthlyIncomeVnd,
    projectedMonthlyExpenseVnd,
    projectedMonthlySurplusVnd,
    monthlySurplusDeltaVnd,
    baselineSavingsRatePct,
    projectedSavingsRatePct,
    annualExtraWealthVnd,
    goldProceedsVnd,
    remainingGoldChi,
    skyoneRemainingAfterPrepayVnd,
    skyoneAnnualInterestSavedVnd,
    skyoneMonthsSavedEst,
    skyoneStressMonthlyPaymentVnd,
    skyoneStressPaymentDeltaVnd,
    projectedPostPrepayCashVnd,
    interiorFundingCoveragePct,
    interiorShortfallVnd,
    stressHealthLevel,
    summaryVerdict,
  };
}

export const WHAT_IF_PRESETS: WhatIfPreset[] = [
  {
    id: 'trim_15',
    label: 'Tiết kiệm -15% chi',
    description: 'Cắt 15% chi linh hoạt hàng tháng',
    buildParams: (b) => ({
      ...createDefaultWhatIfParams(b),
      expenseDeltaPct: -15,
    }),
  },
  {
    id: 'prepay_100m',
    label: 'Trả gốc 100tr',
    description: 'Trả trước 100tr gốc vay SKYONE',
    buildParams: (b) => ({
      ...createDefaultWhatIfParams(b),
      extraSkyOnePrepayVnd: Math.min(b.skyoneRemainingDebtVnd, 100_000_000),
    }),
  },
  {
    id: 'stress_115',
    label: 'Lãi nổi 11.5%',
    description: 'Kiểm tra sức chịu đựng lãi suất thả nổi 11.5%',
    buildParams: (b) => ({
      ...createDefaultWhatIfParams(b),
      floatingRateStressPct: 11.5,
    }),
  },
  {
    id: 'interior_gold',
    label: 'Chốt vàng + Nội thất',
    description: 'Bán tối đa 5 chỉ vàng + siết chi 10% cho Q3/2027',
    buildParams: (b) => ({
      ...createDefaultWhatIfParams(b),
      expenseDeltaPct: -10,
      sellGoldChi: Math.min(Math.floor(b.goldTotalChi), 5),
    }),
  },
];

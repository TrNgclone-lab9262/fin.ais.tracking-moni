import test from "node:test";
import assert from "node:assert/strict";
import {
  createDefaultSkyOneLoan,
  generateMortgageSchedule,
  simulatePrepayment,
  calculateRealEstateMetrics,
  calculateRateStressTest,
  evaluateSkyOneReminders,
  buildSkyOneAmortizationChartData,
  analyzeSkyOneStrategy,
  reconcileBidvSkyOneContract,
  calculateSkyOneTabMetrics,
  simulateTermReductionStrategy,
  hasPinkBook5PctEnabled,
  togglePinkBook5PctDisbursement,
  getPlannedDisbursementSummary,
  isValidIsoDate,
  calculateActual365Interest,
  applyActualPaymentDateOverrides,
  calculateFamilyMonthlyIncome,
  SKYONE_SHORT_UNIT_LABEL,
  MAX_MORTGAGE_TERM_MONTHS,
  MAX_MORTGAGE_TERM_YEARS,
} from "./mortgageEngine";
import {
  formatVNDInput,
  parseVNDInput,
  formatApproxVND,
} from "./formatters";
import {
  TEST_BIDV_SNAPSHOT,
  TEST_SKYONE_UNIT_LABEL,
  createTestSkyOneLoan,
} from "@/constants/testFixtures";
import { MortgageContract } from "@/types/finance";

test("createTestSkyOneLoan cố định gốc đều 3.056.000đ xuyên suốt (708,07tr -> 662.226.194đ, 5.5%/năm, 36 tháng)", () => {
  const contract = createTestSkyOneLoan("2026-11-14");
  const schedule = generateMortgageSchedule(contract, "2026-11-14");

  // Mã căn mẫu + Giải ngân Đợt 1 = 708.066.194đ
  assert.equal(contract.unitCode, TEST_SKYONE_UNIT_LABEL);
  assert.equal(contract.loanAmount, 708_066_194);

  // 3 kỳ đầu (09-11/2025: 9.168.000đ gốc) + 12 kỳ sao kê thật (10/12/2025 - 10/11/2026: 36.672.000đ gốc) = 15 kỳ PAID
  assert.equal(contract.paidRecords.length, 15);
  assert.equal(schedule.paidCount, 15);
  assert.equal(schedule.verifiedCount, 12);
  const first3Principal = contract.paidRecords
    .filter((r) => r.period <= 3)
    .reduce((sum, r) => sum + r.paidPrincipal, 0);
  assert.equal(first3Principal, TEST_BIDV_SNAPSHOT.initial3PeriodsPrincipal);
  assert.equal(schedule.rows.find((r) => r.period === 1)?.principal, 3_056_000);
  assert.equal(schedule.rows.find((r) => r.period === 3)?.isVerified, false);
  assert.equal(schedule.rows.find((r) => r.period === 4)?.openingBalance, TEST_BIDV_SNAPSHOT.openingBalanceBeforeDec2025);
  assert.equal(schedule.rows.find((r) => r.period === 4)?.isVerified, true);
  assert.equal(schedule.rows.find((r) => r.period === 5)?.dueDate, "2026-01-12");
  assert.equal(schedule.rows.find((r) => r.period === 15)?.isVerified, true);
  assert.equal(schedule.remainingBalance, TEST_BIDV_SNAPSHOT.verifiedRemainingBalanceNov2026);
  assert.equal(schedule.totalPrincipalPaid, TEST_BIDV_SNAPSHOT.verifiedPaidPrincipal15M);
  assert.equal(schedule.totalInterestPaid, TEST_BIDV_SNAPSHOT.verifiedPaidInterest12M);

  // Mọi kỳ thường từ #1 đến #359 đều cố định gốc 3.056.000đ
  for (let p = 1; p <= 359; p++) {
    assert.equal(
      schedule.rows.find((r) => r.period === p)?.principal,
      3_056_000,
      `Kỳ #${p} phải cố định gốc 3.056.000đ`
    );
  }

  // Kỳ kế tiếp #16 đến hạn 2026-12-10
  assert.equal(schedule.nextUnpaidInstallment?.period, 16);
  assert.equal(schedule.nextUnpaidInstallment?.dueDate, "2026-12-10");
  assert.equal(schedule.nextUnpaidInstallment?.principal, 3_056_000);
  assert.equal(schedule.overdueCount, 0);

  // Xác minh đồng bộ dữ liệu test snapshot + Giải ngân Đợt 2 Q3/2027
  assert.equal(contract.propertyValue, 1_573_480_430);
  assert.equal(contract.downPayment, 323_655_950);
  assert.equal(contract.creditLimit, 1_101_436_304);
  assert.equal(contract.plannedDisbursements?.length, 1);
  assert.equal(contract.plannedDisbursements?.[0]?.amount, 393_370_110);
  assert.equal(contract.plannedDisbursements?.[0]?.afterPeriod, 24);
  assert.equal(hasPinkBook5PctEnabled(contract), false);

  // Kỳ #36 rơi đúng tháng 08/2028 (cố định 36 tháng) và kỳ #37 (09/2028) chuyển sang thả nổi
  const period36 = schedule.rows.find((r) => r.period === 36);
  const period37 = schedule.rows.find((r) => r.period === 37);
  assert.equal(period36?.dueDate, "2028-08-10");
  assert.equal(period36?.stage, "FIXED");
  assert.equal(period36?.appliedRate, 5.5);
  assert.equal(period37?.dueDate, "2028-09-10");
  assert.equal(period37?.stage, "FLOATING");
});

test("togglePinkBook5PctDisbursement bật/tắt linh hoạt mốc 5% Sổ hồng tại kỳ #24", () => {
  const base = createTestSkyOneLoan("2026-11-14");
  const expected5Pct = Math.round((base.propertyValue / 1.088) * 0.05);
  assert.equal(hasPinkBook5PctEnabled(base), false);
  assert.equal(getPlannedDisbursementSummary(base).totalAmount, 393_370_110);

  const withPinkBook = togglePinkBook5PctDisbursement(base, true);
  assert.equal(hasPinkBook5PctEnabled(withPinkBook), true);
  assert.equal(getPlannedDisbursementSummary(withPinkBook).totalAmount, 393_370_110 + expected5Pct);

  const schedWithPinkBook = generateMortgageSchedule(withPinkBook, "2026-11-14");
  const period24 = schedWithPinkBook.rows.find((r) => r.period === 24);
  assert.equal(period24?.disbursedInPeriod, 393_370_110 + expected5Pct);

  const turnedOff = togglePinkBook5PctDisbursement(withPinkBook, false);
  assert.equal(hasPinkBook5PctEnabled(turnedOff), false);
  assert.equal(getPlannedDisbursementSummary(turnedOff).totalAmount, 393_370_110);
});

test("generateMortgageSchedule giữ nguyên lịch sử và hỗ trợ 30/360 hoặc Actual/365 + giải ngân bổ sung", () => {
  const contract: MortgageContract = {
    ...createTestSkyOneLoan("2026-11-13"),
    loanAmount: 1_200_000_000,
    termMonths: 120,
    fixedRateMonths: 12,
    fixedInterestRate: 6.0,
    floatingBaseRate: 7.0,
    floatingSpread: 3.0,
    monthlyPrincipalOverride: 0,
    interestBasis: "THIRTY_360",
    paidRecords: [
      {
        period: 1,
        paidAt: "2025-12-15",
        paidPrincipal: 10_000_000,
        paidInterest: 6_000_000,
        appliedRate: 6.0,
      },
    ],
    rateAdjustments: [
      {
        id: "adj_1",
        effectiveFromPeriod: 2,
        annualRate: 9.0,
        effectiveDate: "2026-01-15",
        note: "Điều chỉnh thử",
      },
    ],
    plannedDisbursements: [
      {
        id: "tranche_test",
        afterPeriod: 2,
        date: "2025-10-10",
        amount: 200_000_000,
      },
    ],
  };

  const schedule = generateMortgageSchedule(contract, "2026-01-10");
  assert.equal(schedule.rows[0].appliedRate, 6.0);
  assert.equal(schedule.rows[0].interest, 6_000_000);
  assert.equal(schedule.rows[0].principal, 10_000_000);

  // Kỳ 2 chưa đóng áp dụng 9%/năm trên dư nợ 1.190.000.000đ
  assert.equal(schedule.rows[1].appliedRate, 9.0);
  assert.equal(schedule.rows[1].openingBalance, 1_190_000_000);
  assert.equal(schedule.rows[1].interest, 8_925_000);
  // Sau kỳ 2 cộng thêm giải ngân 200tr -> đầu kỳ 3 = 1.180tr + 200tr = 1.380tr
  assert.equal(schedule.rows[1].disbursedInPeriod, 200_000_000);
  assert.equal(schedule.rows[2].openingBalance, 1_380_000_000);
});

test("simulatePrepayment tính đúng phí phạt theo năm, lãi tiết kiệm ròng và rút ngắn kỳ hạn", () => {
  const contract = createTestSkyOneLoan("2026-11-14");

  const simShorten = simulatePrepayment(contract, {
    amount: 200_000_000,
    strategy: "SHORTEN_TERM",
    referenceDate: "2026-11-14",
  });

  // Đang sau kỳ 15 (năm vay thứ 2) => phí phạt năm 2 là 1.5% của 200tr = 3.000.000đ
  assert.equal(simShorten.penaltyFeePercent, 1.5);
  assert.equal(simShorten.penaltyAmount, 3_000_000);
  assert.ok(simShorten.monthsSaved > 20);
  assert.ok(simShorten.netInterestSaved > 50_000_000);

  const simReduce = simulatePrepayment(contract, {
    amount: 200_000_000,
    strategy: "REDUCE_MONTHLY",
    referenceDate: "2026-11-14",
  });

  assert.equal(simReduce.monthsSaved, 0);
  assert.ok(simReduce.monthlyPaymentReduction > 500_000);
});

test("calculateRealEstateMetrics & calculateRateStressTest tính chuẩn Equity %, DTI % và kịch bản +1/+2/+3%", () => {
  const contract = createTestSkyOneLoan("2026-11-14");
  const schedule = generateMortgageSchedule(contract, "2026-11-14");

  const metrics = calculateRealEstateMetrics(
    contract,
    schedule,
    50_000_000,
    "Thu nhập mẫu 2 vợ chồng"
  );

  assert.ok(metrics.equityContractPct > 20 && metrics.equityContractPct < 30);
  assert.ok(metrics.dtiPct > 5 && metrics.dtiPct < 25);

  const stress = calculateRateStressTest(
    contract,
    schedule,
    50_000_000,
    [0, 1, 2, 3],
    "2026-11-14"
  );
  assert.equal(stress.length, 4);
  assert.ok(stress[1].peakMonthlyPayment > stress[0].peakMonthlyPayment);
  assert.ok(stress[3].dtiPct > stress[0].dtiPct);

  // > 10 ngày trước hạn (2026-11-14 -> 2026-12-10 là 26 ngày): không hiện thanh nhắc liên trang
  const farReminders = evaluateSkyOneReminders(contract, schedule);
  assert.equal(farReminders.length, 0);

  // Điều chỉnh ngày tham chiếu gần kỳ #16 (2026-12-10, <= 10 ngày) để kích hoạt DUE_SOON
  const nearDueSchedule = generateMortgageSchedule(contract, "2026-12-05");
  const reminders = evaluateSkyOneReminders(contract, nearDueSchedule);
  assert.ok(reminders.some((r) => r.id.startsWith("skyone_due_soon_")));

  // Kiểm tra các chỉ số chuyên biệt từng tab SKYONE
  const tabMetrics = calculateSkyOneTabMetrics(contract, schedule, "2026-11-14");
  assert.equal(tabMetrics.creditLimit, 1_101_436_304);
  assert.ok(tabMetrics.disbursedRatioPct > 60 && tabMetrics.disbursedRatioPct < 70);
  assert.equal(tabMetrics.currentLoanYear, 2);
  assert.equal(tabMetrics.currentPenaltyPercent, 1.5);
  assert.equal(tabMetrics.zeroPenaltyFromYear, 4);
  assert.ok(tabMetrics.interestToPrincipalRatioPct > 0);
  assert.ok(tabMetrics.principalExceedsInterestPeriod !== null);
});

test("analyzeSkyOneStrategy lượng hóa đúng lợi thế Positive Carry + Đánh chặn Quỹ Đệm 08/2028", () => {
  const contract = createTestSkyOneLoan("2026-11-14");
  const result = analyzeSkyOneStrategy(contract, {
    nextDisbursementAmount: 437_933_807,
    nextDisbursementAfterPeriod: 21,
    projectedFloatingRate: 10.0,
    safeSavingsYieldRate: 6.2,
    monthlyBufferContribution: 8_000_000,
    expectedMonthlyRent: 7_500_000,
    monthlyFamilyIncome: 50_000_000,
    referenceDate: "2026-11-14",
  });

  // Từ kỳ 16 đến kỳ 36 là 21 tháng còn lại ở mức 5.5%
  assert.equal(result.monthsRemainingFixed, 21);
  assert.equal(result.fixedEndDate, "2028-08-10");
  assert.equal(result.firstFloatingDate, "2028-09-10");
  assert.equal(result.penaltyAtResetPct, 0);
  assert.ok(result.totalBufferAtReset > 168_000_000);
  // Gửi 6.2% > vay 5.5% + tránh phạt năm 2-3 => chênh lệch lợi thế ròng > 0
  assert.ok(result.netStrategyAdvantage > 0);
  assert.ok(result.postResetMonthlyPaymentWithStrike < result.postResetMonthlyPaymentNoStrike);
  assert.ok(result.timelinePoints.length >= 40);

  // Kiểm tra cảnh báo DTI 3 mốc + gợi ý giảm DTI (thu nhập 25tr để kích hoạt mốc 3 > 30%)
  const tightIncomeResult = analyzeSkyOneStrategy(contract, {
    nextDisbursementAmount: 437_933_807,
    nextDisbursementAfterPeriod: 21,
    projectedFloatingRate: 10.0,
    safeSavingsYieldRate: 6.2,
    monthlyBufferContribution: 8_000_000,
    expectedMonthlyRent: 7_500_000,
    monthlyFamilyIncome: 25_000_000,
    referenceDate: "2026-11-14",
  });
  assert.equal(tightIncomeResult.dtiDiagnostics.currentStatus, "SAFE");
  assert.equal(tightIncomeResult.dtiDiagnostics.hasWarningAtAnyStage, true);
  assert.equal(tightIncomeResult.dtiDiagnostics.noStrikeStatus, "HIGH");
  assert.ok(tightIncomeResult.dtiDiagnostics.recommendedMonthlyContributionForSafeDti > 0);
  assert.ok(tightIncomeResult.dtiDiagnostics.requiredRentForSafeDti > 0);
  assert.ok(tightIncomeResult.dtiDiagnostics.requiredIncomeForSafeDti > 25_000_000);
});

test("createDefaultSkyOneLoan khởi tạo rỗng Zero-Exposure và reconcileBidvSkyOneContract bảo toàn hợp đồng an toàn", () => {
  const emptyContract = createDefaultSkyOneLoan("2026-11-14");
  assert.equal(emptyContract.unitCode, SKYONE_SHORT_UNIT_LABEL);
  assert.equal(emptyContract.loanAmount, 0);
  assert.equal(emptyContract.propertyValue, 0);
  assert.equal(emptyContract.accountNumber, "");
  assert.equal(emptyContract.paidRecords.length, 0);
  assert.equal(emptyContract.plannedDisbursements?.length, 0);

  const fromNull = reconcileBidvSkyOneContract(null, "2026-11-14");
  assert.equal(fromNull.didAutoSync, false);
  assert.equal(fromNull.contract.loanAmount, 0);

  // Hợp đồng tùy chỉnh của người dùng không bị ghi đè hay tự chèn số liệu cá nhân
  const customLoan: MortgageContract = {
    ...createTestSkyOneLoan("2026-11-14"),
    id: "custom_vcb",
    bankName: "Vietcombank",
    accountNumber: "999888777",
    loanAmount: 900_000_000,
    paidRecords: [],
  };
  const untouched = reconcileBidvSkyOneContract(customLoan, "2026-11-14");
  assert.equal(untouched.didAutoSync, false);
  assert.equal(untouched.contract.bankName, "Vietcombank");
  assert.equal(untouched.contract.accountNumber, "999888777");
  assert.equal(untouched.contract.loanAmount, 900_000_000);
});

test("buildSkyOneAmortizationChartData chuẩn hóa tỷ lệ Gốc/Lãi, dư nợ giảm dần và 3 mốc tham chiếu", () => {
  const contract = createTestSkyOneLoan("2026-11-14");
  const schedule = generateMortgageSchedule(contract, "2026-11-14");
  const dataset = buildSkyOneAmortizationChartData(contract, schedule);

  const lastIdx = dataset.points.length - 1;
  assert.ok(dataset.points.length >= 20 && dataset.points.length <= 30);
  assert.equal(dataset.points[0].name, "Năm 1");
  assert.equal(dataset.points[0].openingBalance, contract.loanAmount);
  assert.equal(dataset.points[1].openingBalance, dataset.points[0].endingBalance);
  assert.equal(dataset.points[lastIdx].remainingDebtRatioPct, 0);

  for (const pt of dataset.points) {
    assert.ok(Math.abs(pt.principalSharePct + pt.interestSharePct - 100) < 0.05);
    assert.ok(pt.remainingDebtRatioPct >= 0 && pt.remainingDebtRatioPct <= 100);
  }
  assert.ok(dataset.points[lastIdx].principalSharePct > dataset.points[0].principalSharePct);

  // 3 mốc tham chiếu chuẩn: Hết cố định 36T -> Năm 3, Hiện tại kỳ #16 -> Năm 2
  assert.equal(dataset.milestones.fixedEndYearIndex, 3);
  assert.equal(dataset.milestones.fixedEndYearLabel, "Năm 3");
  assert.equal(dataset.milestones.currentYearIndex, 2);
  assert.equal(dataset.milestones.currentYearLabel, "Năm 2");
  assert.ok(dataset.milestones.equity50YearIndex !== null);
  assert.equal(dataset.milestones.alreadyAtEquity50AtStart, false);
});

test("giới hạn trần vay tối đa 30 năm (360 tháng) trong generateMortgageSchedule", () => {
  assert.equal(MAX_MORTGAGE_TERM_YEARS, 30);
  assert.equal(MAX_MORTGAGE_TERM_MONTHS, 360);

  const oversized: MortgageContract = {
    ...createTestSkyOneLoan("2026-11-14"),
    loanAmount: 1_800_000_000,
    termMonths: 420,
    fixedRateMonths: 400,
    monthlyPrincipalOverride: 0,
    paidRecords: [],
  };

  const schedule = generateMortgageSchedule(oversized, "2026-11-14");
  assert.equal(schedule.totalScheduledMonths, 360);
  assert.equal(schedule.rows.length, 360);
  assert.equal(schedule.rows[359].closingBalance, 0);
});

test("periodOverrides điều chỉnh trực tiếp Lãi trả nợ, Gốc, Lãi suất từng kỳ và được reconcile bảo toàn", () => {
  const base = createTestSkyOneLoan("2026-11-14");
  const modified: MortgageContract = {
    ...base,
    cashflowLocked: true,
    periodOverrides: [
      {
        period: 15,
        interest: 2_950_000,
        note: "Điều chỉnh lãi kỳ 15",
      },
      {
        period: 16,
        principal: 5_000_000,
        interest: 3_100_000,
        appliedRate: 5.8,
        note: "Trả thêm gốc kỳ 16",
      },
    ],
  };

  const schedule = generateMortgageSchedule(modified, "2026-11-14");
  const p15 = schedule.rows.find((r) => r.period === 15);
  const p16 = schedule.rows.find((r) => r.period === 16);
  const p17 = schedule.rows.find((r) => r.period === 17);

  assert.equal(p15?.interest, 2_950_000);
  assert.equal(p15?.isCashflowOverridden, true);
  assert.equal(p15?.overrideNote, "Điều chỉnh lãi kỳ 15");

  assert.equal(p16?.principal, 5_000_000);
  assert.equal(p16?.interest, 3_100_000);
  assert.equal(p16?.appliedRate, 5.8);
  assert.equal(p16?.totalPayment, 8_100_000);
  assert.equal(p16?.isCashflowOverridden, true);
  // Kiểm tra dư nợ chuyển tiếp từ kỳ 16 -> 17 khớp chính xác
  assert.equal(p17?.openingBalance, p16?.closingBalance);

  // Bảo toàn khi reconcile chạy
  const recResult = reconcileBidvSkyOneContract(modified, "2026-11-14");
  assert.equal(recResult.didAutoSync, false);
  assert.equal(recResult.contract.periodOverrides?.length, 2);

  // Cũng bảo toàn khi đang mở khóa (cashflowLocked === false)
  const unlockedResult = reconcileBidvSkyOneContract(
    { ...base, cashflowLocked: false, periodOverrides: [] },
    "2026-11-14"
  );
  assert.equal(unlockedResult.didAutoSync, false);
});

test("chỉnh sửa Ngày trả (paidAt) qua periodOverrides tự động tính lại lãi Actual/365 cho kỳ đó và kỳ liền kề", () => {
  const base = createTestSkyOneLoan("2026-11-14");
  const baseSchedule = generateMortgageSchedule(base, "2026-11-14");
  const baseP16 = baseSchedule.rows.find((r) => r.period === 16)!;
  const baseP17 = baseSchedule.rows.find((r) => r.period === 17)!;

  // Dịch Ngày trả kỳ #16 từ 2026-12-10 sang 2026-12-15 (+5 ngày)
  const shiftedUnpaid: MortgageContract = {
    ...base,
    periodOverrides: [{ period: 16, paidAt: "2026-12-15" }],
  };
  const shiftedSchedule = generateMortgageSchedule(shiftedUnpaid, "2026-11-14");
  const newP16 = shiftedSchedule.rows.find((r) => r.period === 16)!;
  const newP17 = shiftedSchedule.rows.find((r) => r.period === 17)!;

  assert.equal(newP16.dueDate, "2026-12-15");
  assert.equal(newP16.dayCountUsed, baseP16.dayCountUsed + 5);
  assert.ok(newP16.interest > baseP16.interest);
  assert.equal(newP17.dayCountUsed, baseP17.dayCountUsed - 5);
  assert.ok(newP17.interest < baseP17.interest);

  // Dịch Ngày trả trên 1 kỳ đã đóng (#15: 2026-11-10 -> 2026-11-13) cũng tự tính lại lãi Actual/365 cho #15 và #16
  const shiftedPaid: MortgageContract = {
    ...base,
    periodOverrides: [{ period: 15, paidAt: "2026-11-13" }],
  };
  const shiftedPaidSched = generateMortgageSchedule(shiftedPaid, "2026-11-14");
  const newP15 = shiftedPaidSched.rows.find((r) => r.period === 15)!;
  const afterP15 = shiftedPaidSched.rows.find((r) => r.period === 16)!;
  assert.equal(newP15.dueDate, "2026-11-13");
  assert.equal(newP15.dayCountUsed, 32); // 2026-10-12 -> 2026-11-13 = 32 ngày
  assert.equal(
    newP15.interest,
    Math.round((newP15.openingBalance * 0.055 * 32) / 365)
  );
  assert.equal(afterP15.dayCountUsed, 27); // 2026-11-13 -> 2026-12-10 = 27 ngày

  // Kiểm tra hàm thuần isValidIsoDate & calculateActual365Interest (gồm năm nhuận và ngày ngược thứ tự)
  assert.equal(isValidIsoDate("2028-02-29"), true);
  assert.equal(isValidIsoDate("2026-02-29"), false);
  assert.equal(isValidIsoDate("2026-02-30"), false);

  const leapFeb = calculateActual365Interest(662_226_194, 5.5, "2028-02-10", "2028-03-10");
  assert.equal(leapFeb.isDateOrderInvalid, false);
  assert.equal(leapFeb.dayCount, 29);
  assert.equal(leapFeb.interest, Math.round((662_226_194 * 0.055 * 29) / 365));

  const reverseDate = calculateActual365Interest(662_226_194, 5.5, "2026-11-10", "2026-11-05");
  assert.equal(reverseDate.isDateOrderInvalid, true);
  assert.equal(reverseDate.dayCount, 0);
  assert.equal(reverseDate.interest, 0);

  // Phát hiện lỗi thứ tự ngày trong schedule khi nhập ngày trả <= ngày kỳ trước
  const invalidOrderSched = generateMortgageSchedule(
    { ...base, periodOverrides: [{ period: 16, paidAt: "2026-11-08" }] },
    "2026-11-14"
  );
  const badP16 = invalidOrderSched.rows.find((r) => r.period === 16)!;
  assert.equal(badP16.isDateOrderInvalid, true);
  assert.equal(badP16.interestStartDate, "2026-11-10");
  assert.equal(badP16.dayCountUsed, 0);
  assert.equal(badP16.interest, 0);

  // applyActualPaymentDateOverrides tự xóa lãi sửa tay cũ ở kỳ #16 & #17 và ép tính Actual/365 ngay cả khi hợp đồng để THIRTY_360
  const withStaleInterest: MortgageContract = {
    ...base,
    interestBasis: "THIRTY_360",
    periodOverrides: [
      { period: 16, interest: 1_111_111, principal: 3_056_000 },
      { period: 17, interest: 2_222_222 },
    ],
  };
  const syncedConfirmContract = applyActualPaymentDateOverrides(
    withStaleInterest,
    [16],
    "2026-12-14"
  );
  const syncedConfirmSched = generateMortgageSchedule(syncedConfirmContract, "2026-11-14");
  const confirmedP16 = syncedConfirmSched.rows.find((r) => r.period === 16)!;
  const confirmedP17 = syncedConfirmSched.rows.find((r) => r.period === 17)!;

  assert.equal(confirmedP16.dueDate, "2026-12-14");
  assert.equal(confirmedP16.dayCountUsed, 34); // 2026-11-10 -> 2026-12-14
  assert.equal(
    confirmedP16.interest,
    Math.round((confirmedP16.openingBalance * 0.055 * 34) / 365)
  );
  assert.equal(confirmedP17.dayCountUsed, 27); // 2026-12-14 -> 2027-01-10
  assert.equal(
    confirmedP17.interest,
    Math.round((confirmedP17.openingBalance * 0.055 * 27) / 365)
  );
});

test("simulateTermReductionStrategy mô phỏng giảm số năm vay từ trần 30 năm và chuyển động Lãi/Gốc trong dải chuyển", () => {
  const contract = createTestSkyOneLoan("2026-11-14");

  const sim20 = simulateTermReductionStrategy(contract, {
    targetYears: 20,
    projectedFloatingRate: 10.0,
    extraDisbursementAmount: 437_933_807,
    extraDisbursementAfterPeriod: 21,
    referenceDate: "2026-11-14",
  });

  const sim10 = simulateTermReductionStrategy(contract, {
    targetYears: 10,
    projectedFloatingRate: 10.0,
    extraDisbursementAmount: 437_933_807,
    extraDisbursementAfterPeriod: 21,
    referenceDate: "2026-11-14",
  });

  assert.equal(sim20.maxTermYears, 30);
  assert.equal(sim20.targetYears, 20);
  assert.equal(sim20.yearsSavedVs30Y, 10);
  assert.ok(sim20.interestSavedVs30Y > 0);
  assert.ok(sim10.interestSavedVs30Y > sim20.interestSavedVs30Y);
  assert.ok(sim10.requiredMonthlyPrincipal > sim20.requiredMonthlyPrincipal);
  assert.ok(sim20.transitionPoints.length === 30);
  assert.ok(sim20.transitionPoints.some((pt) => pt.stage === "TRANSITION"));
  assert.ok(sim20.transitionPoints.some((pt) => pt.stage === "PAID_OFF"));
  assert.ok(sim20.sweepByYears.some((s) => s.years === 30 && s.interestSavedVs30Y === 0));
  assert.ok(
    (sim10.crossoverYearTarget ?? 99) <= (sim20.crossoverYearTarget ?? 99)
  );
  assert.ok(
    sim20.transitionPoints[29].cumulativeBaselineInterest >=
      sim20.transitionPoints[0].cumulativeBaselineInterest
  );
  assert.equal(
    sim20.transitionPoints[29].cumulativeBaselineInterest,
    sim20.baseline30TotalInterest
  );
});

test("analyzeSkyOneStrategy, calculateRealEstateMetrics & calculateRateStressTest trả trạng thái NO_INCOME an toàn khi thu nhập gia đình = 0", () => {
  const contract = createTestSkyOneLoan("2026-11-14");
  const schedule = generateMortgageSchedule(contract, "2026-11-14");

  const zeroIncomeStrategy = analyzeSkyOneStrategy(contract, {
    nextDisbursementAmount: 437_933_807,
    nextDisbursementAfterPeriod: 21,
    projectedFloatingRate: 10.0,
    safeSavingsYieldRate: 6.2,
    monthlyBufferContribution: 8_000_000,
    expectedMonthlyRent: 7_500_000,
    monthlyFamilyIncome: 0,
    referenceDate: "2026-11-14",
  });

  assert.equal(zeroIncomeStrategy.dtiDiagnostics.hasIncomeData, false);
  assert.equal(zeroIncomeStrategy.dtiDiagnostics.monthlyIncome, 0);
  assert.equal(zeroIncomeStrategy.dtiCurrentPct, 0);
  assert.equal(zeroIncomeStrategy.dtiPostDisbursementPct, 0);
  assert.equal(zeroIncomeStrategy.dtiNoStrikePct, 0);
  assert.equal(zeroIncomeStrategy.dtiWithStrikePct, 0);
  assert.equal(zeroIncomeStrategy.dtiDiagnostics.worstDtiPct, 0);
  assert.equal(zeroIncomeStrategy.dtiDiagnostics.currentStatus, "NO_INCOME");
  assert.equal(zeroIncomeStrategy.dtiDiagnostics.noStrikeStatus, "NO_INCOME");
  assert.equal(zeroIncomeStrategy.dtiDiagnostics.hasWarningAtAnyStage, false);
  assert.equal(zeroIncomeStrategy.dtiDiagnostics.recommendedMonthlyContributionForSafeDti, 0);
  assert.equal(zeroIncomeStrategy.dtiDiagnostics.requiredRentForSafeDti, 0);
  // Mốc thu nhập mục tiêu 09/2028 vẫn tính được độc lập dựa trên nghĩa vụ tháng thả nổi
  assert.ok(zeroIncomeStrategy.dtiDiagnostics.requiredIncomeForSafeDti > 20_000_000);

  const zeroMetrics = calculateRealEstateMetrics(
    contract,
    schedule,
    0,
    "Chưa có dữ liệu thu nhập gia đình"
  );
  assert.equal(zeroMetrics.dtiPct, 0);
  assert.equal(zeroMetrics.dtiStatus, "NO_INCOME");

  const zeroStress = calculateRateStressTest(contract, schedule, 0, [0, 1], "2026-11-14");
  assert.equal(zeroStress[0].dtiPct, 0);
  assert.equal(zeroStress[0].status, "NO_INCOME");
});

test("calculateFamilyMonthlyIncome cung cấp chính xác tháng gần nhất và formatters xử lý tiền tệ VND chuẩn xác", () => {
  const info = calculateFamilyMonthlyIncome(
    [
      {
        id: "t1",
        amount: 42_000_000,
        type: "INCOME",
        categoryId: "salary",
        date: "2026-09-05",
        accountId: "a1",
        memberId: "HUSBAND",
        scope: "FAMILY",
        note: "Lương T09",
        createdAt: "2026-09-05T00:00:00.000Z",
        updatedAt: "2026-09-05T00:00:00.000Z",
      },
      {
        id: "t2",
        amount: 48_000_000,
        type: "INCOME",
        categoryId: "salary",
        date: "2026-10-05",
        accountId: "a1",
        memberId: "WIFE",
        scope: "FAMILY",
        note: "Lương T10",
        createdAt: "2026-10-05T00:00:00.000Z",
        updatedAt: "2026-10-05T00:00:00.000Z",
      },
    ],
    "2026-11"
  );

  assert.equal(info.currentMonthIncome, 0);
  assert.equal(info.latestMonthKey, "2026-10");
  assert.equal(info.latestMonthIncome, 48_000_000);
  assert.equal(info.averageMonthlyIncome, 45_000_000);
  assert.equal(info.monthlyIncome, 45_000_000);

  assert.equal(formatVNDInput(1_573_480_430), "1.573.480.430");
  assert.equal(parseVNDInput("1.573.480.430 ₫"), 1_573_480_430);
  assert.equal(parseVNDInput(""), 0);
  assert.ok(formatApproxVND(2_200_000_000).includes("2,20 tỷ"));
  assert.ok(formatApproxVND(323_655_950).includes("323,7 triệu"));
});



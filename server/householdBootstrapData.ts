/**
 * @file server/householdBootstrapData.ts
 * @description Server-only seed repository for initial verified family household data.
 * NEVER import this file from Vite client components, hooks, context, or lib/*.
 * Only served to an authenticated + APPROVED System Admin via GET /api/admin/bootstrap-family-seed.
 */

import type {
  Account,
  AppSettings,
  Category,
  CategoryBudget,
  DebtItem,
  GoldPortfolioState,
  InteriorStudioState,
  InvestmentItem,
  MortgageContract,
  RecurringRule,
  SavingsChallenge,
  SavingsGoal,
  Transaction,
} from '../types/finance';
import { DEFAULT_CATEGORIES } from '../constants/defaultCategories';
import { createDefaultInteriorStudio } from '../lib/interiorFloorplan';
import { MAX_MORTGAGE_TERM_MONTHS, MAX_MORTGAGE_TERM_YEARS } from '../lib/mortgageEngine';
import { createDefaultGoldQuotes } from '../lib/goldEngine';

export interface ServerHouseholdBootstrapSeed {
  settings: Partial<AppSettings>;
  categories: Category[];
  accounts: Account[];
  transactions: Transaction[];
  budgets: CategoryBudget[];
  goals: SavingsGoal[];
  debts: DebtItem[];
  investments: InvestmentItem[];
  recurringRules: RecurringRule[];
  savingsChallenges: SavingsChallenge[];
  skyoneLoan: MortgageContract;
  goldPortfolio: GoldPortfolioState;
  interiorStudio: InteriorStudioState;
}

export function buildServerHouseholdBootstrapSeed(
  nowIso: string = new Date().toISOString()
): ServerHouseholdBootstrapSeed {
  const skyoneLoan: MortgageContract = {
    id: 'skyone_apartment_loan',
    projectName: 'Phú Đông SKYONE',
    unitCode: 'Căn hộ A.12A.07',
    bankName: 'BIDV · PGD Nguyễn Đình Chiểu',
    accountNumber: '8866102943',
    branchName: 'PGD Nguyễn Đình Chiểu · 181 Nguyễn Đình Chiểu, TP.HCM',
    propertyValue: 1_573_480_430,
    currentMarketValue: 1_680_000_000,
    downPayment: 323_655_950,
    creditLimit: 1_101_436_304,
    loanAmount: 708_066_194,
    termMonths: MAX_MORTGAGE_TERM_MONTHS,
    disbursementDate: '2025-08-26',
    paymentDayOfMonth: 10,
    fixedRateMonths: 36,
    fixedInterestRate: 5.5,
    floatingBaseRate: 6.5,
    floatingSpread: 3.5,
    monthlyPrincipalOverride: 3_056_000,
    interestBasis: 'ACTUAL_365',
    prepayStrategyDefault: 'REDUCE_MONTHLY',
    prepaymentPenaltyTiers: [
      { fromYear: 1, toYear: 1, feePercent: 2.0 },
      { fromYear: 2, toYear: 2, feePercent: 1.5 },
      { fromYear: 3, toYear: 3, feePercent: 1.0 },
      { fromYear: 4, toYear: MAX_MORTGAGE_TERM_YEARS, feePercent: 0 },
    ],
    rateAdjustments: [],
    paidRecords: [
      {
        period: 1,
        paidAt: '2025-09-10',
        paidPrincipal: 3_056_000,
        paidInterest: 0,
        appliedRate: 5.5,
        isVerified: false,
        note: 'Kỳ #1 sau giải ngân Đợt 1 (26/08/2025 · Gốc cố định 3.056.000đ/tháng)',
      },
      {
        period: 2,
        paidAt: '2025-10-10',
        paidPrincipal: 3_056_000,
        paidInterest: 0,
        appliedRate: 5.5,
        isVerified: false,
        note: 'Kỳ #2 sau giải ngân Đợt 1 (Gốc cố định 3.056.000đ/tháng)',
      },
      {
        period: 3,
        paidAt: '2025-11-10',
        paidPrincipal: 3_056_000,
        paidInterest: 0,
        appliedRate: 5.5,
        isVerified: false,
        note: 'Kỳ #3 sau giải ngân Đợt 1 · Dư nợ chuyển sang kỳ #4: 698.898.194 đ',
      },
      { period: 4, paidAt: '2025-12-10', paidPrincipal: 3_056_000, paidInterest: 3_159_403, appliedRate: 5.5, isVerified: true, verifiedSource: 'BIDV SmartBanking · TK 8866102943', note: 'Sao kê BIDV TK 8866102943 · Gốc cố định 3.056.000 đ' },
      { period: 5, paidAt: '2026-01-12', paidPrincipal: 3_056_000, paidInterest: 3_460_146, appliedRate: 5.5, isVerified: true, verifiedSource: 'BIDV SmartBanking · TK 8866102943', note: 'Sao kê BIDV TK 8866102943 · Gốc cố định 3.056.000 đ' },
      { period: 6, paidAt: '2026-02-10', paidPrincipal: 3_056_000, paidInterest: 3_027_381, appliedRate: 5.5, isVerified: true, verifiedSource: 'BIDV SmartBanking · TK 8866102943', note: 'Sao kê BIDV TK 8866102943 · Gốc cố định 3.056.000 đ' },
      { period: 7, paidAt: '2026-03-10', paidPrincipal: 3_056_000, paidInterest: 2_910_095, appliedRate: 5.5, isVerified: true, verifiedSource: 'BIDV SmartBanking · TK 8866102943', note: 'Sao kê BIDV TK 8866102943 · Gốc cố định 3.056.000 đ' },
      { period: 8, paidAt: '2026-04-11', paidPrincipal: 3_056_000, paidInterest: 3_194_351, appliedRate: 5.5, isVerified: true, verifiedSource: 'BIDV SmartBanking · TK 8866102943', note: 'Sao kê BIDV TK 8866102943 · Gốc cố định 3.056.000 đ' },
      { period: 9, paidAt: '2026-05-11', paidPrincipal: 3_056_000, paidInterest: 3_193_800, appliedRate: 5.5, isVerified: true, verifiedSource: 'BIDV SmartBanking · TK 8866102943', note: 'Sao kê BIDV TK 8866102943 · Gốc cố định 3.056.000 đ' },
      { period: 10, paidAt: '2026-06-10', paidPrincipal: 3_056_000, paidInterest: 3_076_514, appliedRate: 5.5, isVerified: true, verifiedSource: 'BIDV SmartBanking · TK 8866102943', note: 'Sao kê BIDV TK 8866102943 · Gốc cố định 3.056.000 đ' },
      { period: 11, paidAt: '2026-07-10', paidPrincipal: 3_056_000, paidInterest: 3_062_699, appliedRate: 5.5, isVerified: true, verifiedSource: 'BIDV SmartBanking · TK 8866102943', note: 'Sao kê BIDV TK 8866102943 · Gốc cố định 3.056.000 đ' },
      { period: 12, paidAt: '2026-08-10', paidPrincipal: 3_056_000, paidInterest: 3_150_514, appliedRate: 5.5, isVerified: true, verifiedSource: 'BIDV SmartBanking · TK 8866102943', note: 'Sao kê BIDV TK 8866102943 · Gốc cố định 3.056.000 đ' },
      { period: 13, paidAt: '2026-09-10', paidPrincipal: 3_056_000, paidInterest: 3_136_239, appliedRate: 5.5, isVerified: true, verifiedSource: 'BIDV SmartBanking · TK 8866102943', note: 'Sao kê BIDV TK 8866102943 · Gốc cố định 3.056.000 đ' },
      { period: 14, paidAt: '2026-10-12', paidPrincipal: 3_056_000, paidInterest: 3_222_671, appliedRate: 5.5, isVerified: true, verifiedSource: 'BIDV SmartBanking · TK 8866102943', note: 'Sao kê BIDV TK 8866102943 · Gốc cố định 3.056.000 đ' },
      { period: 15, paidAt: '2026-11-10', paidPrincipal: 3_056_000, paidInterest: 2_907_192, appliedRate: 5.5, isVerified: true, verifiedSource: 'BIDV SmartBanking · TK 8866102943', note: 'Sao kê BIDV TK 8866102943 · Dư nợ sau kỳ: 662.226.194 đ' },
    ],
    prepayments: [],
    plannedDisbursements: [
      {
        id: 'skyone_tranche2_q3_2027',
        afterPeriod: 24,
        date: '2027-08-10',
        amount: 393_370_110,
        note: 'Giải ngân Đợt 2 (Quý III/2027 · Bàn giao căn hộ A.12A.07)',
      },
    ],
    cashflowLocked: true,
    periodOverrides: [],
    updatedAt: nowIso,
  };

  const goldPortfolio: GoldPortfolioState = {
    lots: [
      {
        id: 'gold_lot_nhan_2025_09',
        category: 'NHAN_9999',
        brand: 'PNJ 9999',
        purchaseDate: '2025-09-15',
        quantityChi: 2,
        remainingChi: 2,
        unitBuyPricePerChi: 8_150_000,
        makingFee: 0,
        memberId: 'SHARED',
        storageLocation: 'HOME_SAFE',
        purityLabel: '999.9 (24K)',
        storeName: 'PNJ Next',
        invoiceNote: 'Tích sản đợt 1 sau khi ký HĐMB SKYONE',
        status: 'HOLDING',
        createdAt: '2025-09-15T10:00:00.000Z',
        updatedAt: '2025-09-15T10:00:00.000Z',
      },
      {
        id: 'gold_lot_nhan_2026_02',
        category: 'NHAN_9999',
        brand: 'SJC 9999',
        purchaseDate: '2026-02-10',
        quantityChi: 3,
        remainingChi: 3,
        unitBuyPricePerChi: 8_620_000,
        makingFee: 0,
        memberId: 'WIFE',
        storageLocation: 'HOME_SAFE',
        purityLabel: '999.9 (24K)',
        storeName: 'SJC Nguyễn Thị Minh Khai',
        invoiceNote: 'Thưởng Tết Bính Ngọ — Nhẫn trơn ép vỉ',
        status: 'HOLDING',
        createdAt: '2026-02-10T09:30:00.000Z',
        updatedAt: '2026-02-10T09:30:00.000Z',
      },
      {
        id: 'gold_lot_nhan_2026_08',
        category: 'NHAN_9999',
        brand: 'PNJ 9999',
        purchaseDate: '2026-08-20',
        quantityChi: 2,
        remainingChi: 2,
        unitBuyPricePerChi: 8_940_000,
        makingFee: 0,
        memberId: 'HUSBAND',
        storageLocation: 'HOME_SAFE',
        purityLabel: '999.9 (24K)',
        storeName: 'PNJ Next',
        invoiceNote: 'DCA Quý 3/2026 — Quỹ phòng vệ bàn giao Q3/2027',
        status: 'HOLDING',
        createdAt: '2026-08-20T14:00:00.000Z',
        updatedAt: '2026-08-20T14:00:00.000Z',
      },
    ],
    sales: [],
    quotes: createDefaultGoldQuotes(nowIso),
    macro: {
      worldXauUsdPerOz: 2890,
      usdVndRate: 25_450,
      updatedAt: nowIso,
    },
    dcaPlan: {
      enabled: true,
      targetCategory: 'NHAN_9999',
      monthlyTargetChi: 0.5,
      monthlyBudgetVnd: 4_600_000,
      targetAllocationPercentOfNetWorth: 15,
      targetReserveChiFor2027: 12,
    },
    includeInNetWorth: true,
    priceHistory: [],
    alerts: [
      {
        id: 'alert_nhan_target_bid',
        label: 'Chốt lời Nhẫn 9999 cho quỹ Nội thất Q3/2027',
        category: 'NHAN_9999',
        condition: 'TARGET_BID_ABOVE',
        threshold: 9_600_000,
        enabled: true,
        createdAt: nowIso,
      },
      {
        id: 'alert_nhan_premium_low',
        label: 'Chênh lệch Nhẫn 9999 / Thế giới về vùng hấp dẫn DCA',
        category: 'NHAN_9999',
        condition: 'WORLD_PREMIUM_BELOW_PCT',
        threshold: 6,
        enabled: true,
        createdAt: nowIso,
      },
      {
        id: 'alert_sjc_spread_wide',
        label: 'Cảnh báo Spread Vàng miếng SJC giãn rộng bất thường',
        category: 'SJC_BAR',
        condition: 'SPREAD_ABOVE_PCT',
        threshold: 3.0,
        enabled: true,
        createdAt: nowIso,
      },
    ],
    updatedAt: nowIso,
  };

  const baseInterior = createDefaultInteriorStudio();
  const interiorStudio: InteriorStudioState = {
    ...baseInterior,
    apartmentCode: 'A.12A.07 · Loại A2 (2PN 1WC)',
    updatedAt: nowIso,
  };

  const accounts: Account[] = [
    {
      id: 'acc_husband_vietinbank',
      name: 'Vietinbank (Lương Anh Chuột)',
      owner: 'HUSBAND',
      type: 'BANK',
      isSalaryAccount: true,
      initialBalance: 5_000_000,
      currentBalance: 5_000_000,
      accountNumber: '1088****9988',
      color: '#005CA9',
      icon: 'Building2',
    },
    {
      id: 'acc_husband_bidv',
      name: 'BIDV (Chi tiêu Anh Chuột)',
      owner: 'HUSBAND',
      type: 'BANK',
      initialBalance: 2_000_000,
      currentBalance: 2_000_000,
      accountNumber: '1221****6789',
      color: '#0A6E3F',
      icon: 'Banknote',
    },
    {
      id: 'acc_husband_bidv_credit',
      name: 'BIDV Credit (Anh Chuột)',
      owner: 'HUSBAND',
      type: 'CREDIT_CARD',
      creditLimit: 50_000_000,
      statementDay: 20,
      dueDay: 6,
      initialBalance: 0,
      currentBalance: 0,
      accountNumber: '4111****5050',
      color: '#1E3A8A',
      icon: 'CreditCard',
    },
    {
      id: 'acc_wife_vcb',
      name: 'Vietcombank (Lương Bé Mèo)',
      owner: 'WIFE',
      type: 'BANK',
      isSalaryAccount: true,
      initialBalance: 4_000_000,
      currentBalance: 4_000_000,
      accountNumber: '0071****1234',
      color: '#008542',
      icon: 'Building2',
    },
    {
      id: 'acc_wife_acb',
      name: 'ACB (Chi tiêu Bé Mèo)',
      owner: 'WIFE',
      type: 'BANK',
      initialBalance: 1_500_000,
      currentBalance: 1_500_000,
      accountNumber: '2345****8888',
      color: '#0060AF',
      icon: 'Banknote',
    },
    {
      id: 'acc_wife_bidv_credit',
      name: 'BIDV Credit (Bé Mèo)',
      owner: 'WIFE',
      type: 'CREDIT_CARD',
      creditLimit: 20_000_000,
      statementDay: 20,
      dueDay: 6,
      initialBalance: 0,
      currentBalance: 0,
      accountNumber: '4111****2020',
      color: '#D97706',
      icon: 'CreditCard',
    },
    {
      id: 'acc_family_cash',
      name: 'Tiền mặt Gia đình',
      owner: 'SHARED',
      type: 'CASH',
      initialBalance: 2_000_000,
      currentBalance: 2_000_000,
      color: '#10B981',
      icon: 'Wallet',
    },
  ];

  return {
    settings: {
      husbandName: 'Anh Chuột',
      wifeName: 'Bé Mèo',
      sharedSplitRatioHusband: 50,
    },
    categories: DEFAULT_CATEGORIES,
    accounts,
    transactions: [],
    budgets: [],
    goals: [],
    debts: [],
    investments: [],
    recurringRules: [],
    savingsChallenges: [],
    skyoneLoan,
    goldPortfolio,
    interiorStudio,
  };
}

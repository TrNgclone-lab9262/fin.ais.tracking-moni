/**
 * @file apiSchemas.ts
 * @description Hợp đồng Zod end-to-end (Client & Express Server) cho toàn bộ tuyến /api/*
 * cùng bộ giới hạn tần suất (Rate Limiter) thuần túy và chuẩn hóa mã lỗi HTTP thống nhất.
 */

import { z } from 'zod';

export const MAX_IMAGE_BASE64_CHARS = 14_000_000; // ~10.5 MB nhị phân sau mã hóa Base64
export const MAX_DOCUMENT_BASE64_CHARS = 14_000_000;

export const ALLOWED_IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
] as const;

export const ALLOWED_DOCUMENT_MIME_TYPES = [
  ...ALLOWED_IMAGE_MIME_TYPES,
  'application/pdf',
] as const;

export type ApiErrorCode =
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'SERVICE_ROLE_KEY_MISSING'
  | 'VALIDATION_ERROR'
  | 'RATE_LIMITED'
  | 'AI_NOT_CONFIGURED'
  | 'GEMINI_AUTH_ERROR'
  | 'GEMINI_RATE_LIMIT'
  | 'GEMINI_TIMEOUT'
  | 'GEMINI_INVALID_OUTPUT'
  | 'GEMINI_REQUEST_FAILED'
  | 'NO_TRANSACTIONS'
  | 'NO_FORECAST_DATA'
  | 'PAYLOAD_TOO_LARGE'
  | 'INVALID_JSON'
  | 'NOT_FOUND'
  | 'INTERNAL_ERROR';

export interface UnifiedApiError {
  ok: false;
  code: ApiErrorCode;
  message: string;
  error: string; // Alias tương thích ngược cho các client cũ đang đọc data.error
  fallbackAvailable?: boolean;
  details?: string[];
}

export function buildApiError(
  code: ApiErrorCode,
  message: string,
  options?: { fallbackAvailable?: boolean; details?: string[] }
): UnifiedApiError {
  return {
    ok: false,
    code,
    message,
    error: message,
    ...(options?.fallbackAvailable !== undefined
      ? { fallbackAvailable: options.fallbackAvailable }
      : {}),
    ...(options?.details && options.details.length > 0 ? { details: options.details } : {}),
  };
}

export function formatZodApiError(err: z.ZodError): UnifiedApiError {
  const details = err.issues
    .slice(0, 4)
    .map((issue) => {
      const path = issue.path.length > 0 ? `${issue.path.join('.')}: ` : '';
      return `${path}${issue.message}`;
    });
  return buildApiError(
    'VALIDATION_ERROR',
    details[0] || 'Dữ liệu gửi lên API không hợp lệ.',
    { fallbackAvailable: false, details }
  );
}

const Base64PayloadSchema = z
  .string()
  .trim()
  .min(16, 'Dữ liệu tệp đính kèm quá ngắn hoặc bị rỗng.')
  .max(MAX_IMAGE_BASE64_CHARS, 'Dung lượng tệp vượt quá giới hạn cho phép (~10MB).')
  .refine(
    (val) => /^[A-Za-z0-9+/=\r\n_-]+$/.test(val.slice(0, 1024)),
    'Định dạng chuỗi Base64 không hợp lệ.'
  );

const CategoryHintSchema = z.object({
  id: z.string().trim().min(1).max(80),
  name: z.string().trim().min(1).max(120),
  type: z.enum(['INCOME', 'EXPENSE']),
});

const AccountHintSchema = z.object({
  id: z.string().trim().min(1).max(80),
  name: z.string().trim().min(1).max(120),
  type: z.string().trim().min(1).max(40),
  owner: z.string().trim().min(1).max(30),
});

// 1. POST /api/ai/scan-receipt
export const ScanReceiptRequestSchema = z.object({
  imageBase64: Base64PayloadSchema,
  mimeType: z
    .enum(ALLOWED_IMAGE_MIME_TYPES)
    .optional()
    .default('image/jpeg'),
  categories: z.array(CategoryHintSchema).max(100).optional().default([]),
});
export type ScanReceiptRequest = z.infer<typeof ScanReceiptRequestSchema>;

// 2. POST /api/ai/scan-gold-invoice
export const ScanGoldInvoiceRequestSchema = z.object({
  imageBase64: Base64PayloadSchema,
  mimeType: z
    .enum(ALLOWED_DOCUMENT_MIME_TYPES)
    .optional()
    .default('image/jpeg'),
});
export type ScanGoldInvoiceRequest = z.infer<typeof ScanGoldInvoiceRequestSchema>;

// 3. POST /api/ai/parse-transaction
export const ParseTransactionRequestSchema = z.object({
  text: z.string().trim().min(2, 'Nội dung giao dịch quá ngắn.').max(1500, 'Nội dung vượt quá 1.500 ký tự.'),
  today: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Ngày tham chiếu phải theo chuẩn YYYY-MM-DD.')
    .optional(),
  accounts: z.array(AccountHintSchema).max(60).optional().default([]),
  categories: z.array(CategoryHintSchema).max(100).optional().default([]),
});
export type ParseTransactionRequest = z.infer<typeof ParseTransactionRequestSchema>;

// 4. POST /api/ai/monthly-digest
export const MonthlyDigestRequestSchema = z.object({
  monthLabel: z.string().trim().min(1).max(60).optional().default('Tháng hiện tại'),
  summary: z.object({
    monthlyIncome: z.number().finite().min(0),
    monthlyExpense: z.number().finite().min(0),
    savingsAmount: z.number().finite(),
    savingsRate: z.number().finite(),
    netWorth: z.number().finite(),
  }),
  topCategories: z
    .array(
      z.object({
        name: z.string().trim().max(100),
        amount: z.number().finite().min(0),
        percentage: z.number().finite(),
      })
    )
    .max(30)
    .optional()
    .default([]),
  creditCards: z
    .array(
      z.object({
        name: z.string().trim().max(100),
        usagePercentage: z.number().finite(),
        usedAmount: z.number().finite().min(0),
      })
    )
    .max(15)
    .optional()
    .default([]),
  budgetOverruns: z.array(z.string().trim().max(160)).max(30).optional().default([]),
});
export type MonthlyDigestRequest = z.infer<typeof MonthlyDigestRequestSchema>;

// 5. POST /api/ai/financial-insights
export const FinancialInsightsRequestSchema = z.object({
  monthLabel: z.string().trim().max(80).optional().default('Tháng hiện tại'),
  perspectiveLabel: z.string().trim().max(80).optional().default('Cả nhà'),
  totalIncome: z.number().finite().min(0).optional().default(0),
  totalExpense: z.number().finite().min(0).optional().default(0),
  savingsRate: z.number().finite().optional().default(0),
  previousMonthExpense: z.number().finite().min(0).optional().default(0),
  categoryBreakdown: z
    .array(
      z.object({
        name: z.string().trim().max(100),
        amount: z.number().finite().min(0),
        percentage: z.number().finite(),
        prevAmount: z.number().finite().min(0).optional(),
      })
    )
    .max(40)
    .optional()
    .default([]),
  topMerchants: z
    .array(
      z.object({
        label: z.string().trim().max(120),
        count: z.number().int().min(0),
        totalAmount: z.number().finite().min(0),
      })
    )
    .max(30)
    .optional()
    .default([]),
  recurringTotal: z.number().finite().min(0).optional().default(0),
  discretionaryTotal: z.number().finite().min(0).optional().default(0),
  recentTransactions: z
    .array(
      z.object({
        date: z.string().trim().max(30),
        amount: z.number().finite(),
        category: z.string().trim().max(100),
        note: z.string().trim().max(300),
        scope: z.string().trim().max(40),
      })
    )
    .max(120)
    .optional()
    .default([]),
  budgetOverruns: z.array(z.string().trim().max(160)).max(30).optional().default([]),
  creditCards: z
    .array(
      z.object({
        name: z.string().trim().max(100),
        usagePercentage: z.number().finite(),
        usedAmount: z.number().finite().min(0),
      })
    )
    .max(15)
    .optional()
    .default([]),
});
export type FinancialInsightsRequest = z.infer<typeof FinancialInsightsRequestSchema>;

// 6. POST /api/ai/spending-forecast
export const SpendingForecastRequestSchema = z.object({
  anchorMonthLabel: z.string().trim().max(80).optional().default('Hiện tại'),
  perspectiveLabel: z.string().trim().max(80).optional().default('Cả nhà'),
  monthsAnalyzed: z.number().int().min(0).max(120).optional().default(0),
  historicalAvgIncome: z.number().finite().min(0).optional().default(0),
  historicalAvgExpense: z.number().finite().min(0).optional().default(0),
  recurringExpenseBaseline: z.number().finite().min(0).optional().default(0),
  discretionaryExpenseBaseline: z.number().finite().min(0).optional().default(0),
  monthlyGrowthRatePct: z.number().finite().optional().default(0),
  forecastMonths: z
    .array(
      z.object({
        month: z.string().trim().max(20),
        monthLabel: z.string().trim().max(60),
        predictedIncome: z.number().finite().min(0),
        recurringExpense: z.number().finite().min(0),
        discretionaryExpense: z.number().finite().min(0),
        predictedExpense: z.number().finite().min(0),
        projectedSavings: z.number().finite(),
        savingsRate: z.number().finite(),
        riskLabel: z.string().trim().max(60),
      })
    )
    .min(1, 'Chưa có dữ liệu dự báo 3 tháng để Gemini phân tích.')
    .max(12),
  topDrivers: z
    .array(
      z.object({
        categoryName: z.string().trim().max(100),
        avgMonthlyAmount: z.number().finite().min(0),
        sharePct: z.number().finite(),
        isRecurringDominant: z.boolean(),
      })
    )
    .max(20)
    .optional()
    .default([]),
  budgetWarnings: z.array(z.string().trim().max(160)).max(30).optional().default([]),
  creditCards: z
    .array(
      z.object({
        name: z.string().trim().max(100),
        usagePercentage: z.number().finite(),
        usedAmount: z.number().finite().min(0),
      })
    )
    .max(15)
    .optional()
    .default([]),
});
export type SpendingForecastRequest = z.infer<typeof SpendingForecastRequestSchema>;

// 7. POST /api/ai/scan-loan-statement (Wave 3 — SKYONE)
export const ScanLoanStatementRequestSchema = z.object({
  imageBase64: Base64PayloadSchema,
  mimeType: z
    .enum(ALLOWED_DOCUMENT_MIME_TYPES)
    .optional()
    .default('image/jpeg'),
  currentPeriodHint: z.number().int().min(1).max(480).optional(),
  currentBalanceVnd: z.number().finite().min(0).optional(),
});
export type ScanLoanStatementRequest = z.infer<typeof ScanLoanStatementRequestSchema>;

// 8. POST /api/ai/skyone-strategy (Wave 3 — SKYONE x GOLD x FINANCE)
export const SkyOneStrategyRequestSchema = z.object({
  projectName: z.string().trim().min(1).max(160),
  remainingBalanceVnd: z.number().finite().min(0),
  currentInterestRatePct: z.number().finite().min(0).max(30),
  projectedFloatingRatePct: z.number().finite().min(0).max(30),
  remainingMonths: z.number().int().min(0).max(480),
  monthlyPaymentVnd: z.number().finite().min(0),
  prepaymentPenaltyPct: z.number().finite().min(0).max(10),
  dtiPct: z.number().finite().min(0).max(200),
  equityPct: z.number().finite().min(0).max(100),
  liquidCashVnd: z.number().finite(),
  monthlyNetSurplusVnd: z.number().finite(),
  goldBidValueVnd: z.number().finite().min(0),
  goldUnrealizedPnlVnd: z.number().finite(),
  goldTotalChi: z.number().finite().min(0),
  interiorBudgetRemainingVnd: z.number().finite().min(0),
  targetExtraPrepayVnd: z.number().finite().min(0).optional().default(100_000_000),
});
export type SkyOneStrategyRequest = z.infer<typeof SkyOneStrategyRequestSchema>;

// 9. POST /api/ai/scan-boq-quote (Wave 3 — INTERIOR)
export const ScanBoqQuoteRequestSchema = z.object({
  imageBase64: Base64PayloadSchema,
  mimeType: z
    .enum(ALLOWED_DOCUMENT_MIME_TYPES)
    .optional()
    .default('image/jpeg'),
  scenarioName: z.string().trim().max(120).optional().default('PA-B Dual Growth Studio'),
  existingItems: z
    .array(
      z.object({
        name: z.string().trim().max(160),
        roomId: z.string().trim().max(60),
        estimatedVnd: z.number().finite().min(0),
      })
    )
    .max(120)
    .optional()
    .default([]),
});
export type ScanBoqQuoteRequest = z.infer<typeof ScanBoqQuoteRequestSchema>;

// 10. GET /api/gold/reference-prices query parameters (hiệu chỉnh biên độ nội địa tùy chọn)
export const GoldReferenceQuerySchema = z.object({
  force: z.enum(['0', '1']).optional(),
  nhanPremiumPct: z.coerce.number().finite().min(-10).max(35).optional(),
  sjcPremiumPct: z.coerce.number().finite().min(-10).max(45).optional(),
  nhanSpreadVnd: z.coerce.number().finite().min(20_000).max(1_500_000).optional(),
  sjcSpreadVnd: z.coerce.number().finite().min(20_000).max(1_500_000).optional(),
});
export type GoldReferenceQuery = z.infer<typeof GoldReferenceQuerySchema>;

// 11. POST /api/ai/cfo-chat (AI CFO Q&A grounded in all 4 Sub-Apps + optional What-If simulation)
export const CfoChatRequestSchema = z.object({
  question: z
    .string()
    .trim()
    .min(2, 'Câu hỏi cần ít nhất 2 ký tự.')
    .max(600, 'Câu hỏi không được vượt quá 600 ký tự.'),
  monthLabel: z.string().trim().max(80).optional().default('Tháng hiện tại'),
  perspectiveLabel: z.string().trim().max(80).optional().default('Cả nhà'),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        text: z.string().trim().min(1).max(600),
      })
    )
    .max(6)
    .optional()
    .default([]),
  snapshot: z.object({
    totalHouseholdNetWorthVnd: z.number().finite(),
    liquidCashVnd: z.number().finite(),
    shortTermDebtVnd: z.number().finite().min(0),
    monthlyIncomeVnd: z.number().finite().min(0),
    monthlyExpenseVnd: z.number().finite().min(0),
    savingsRatePct: z.number().finite(),
    topCategories: z
      .array(
        z.object({
          name: z.string().trim().max(100),
          amount: z.number().finite().min(0),
          percentage: z.number().finite(),
        })
      )
      .max(8)
      .optional()
      .default([]),
    goldTotalChi: z.number().finite().min(0),
    goldBidValueVnd: z.number().finite().min(0),
    goldUnrealizedPnlVnd: z.number().finite(),
    skyoneProjectName: z.string().trim().max(120).optional().default('SKYONE'),
    skyoneRemainingDebtVnd: z.number().finite().min(0),
    skyoneCurrentRatePct: z.number().finite().min(0).max(30),
    skyoneFloatingRatePct: z.number().finite().min(0).max(30),
    skyoneRemainingMonths: z.number().int().min(0).max(480),
    skyoneMonthlyPaymentVnd: z.number().finite().min(0),
    skyoneDtiPct: z.number().finite().min(0).max(200),
    interiorScenarioLabel: z.string().trim().max(120).optional().default('Nội thất'),
    interiorRemainingBudgetVnd: z.number().finite().min(0),
  }),
  whatIf: z
    .object({
      expenseDeltaPct: z.number().finite(),
      incomeDeltaVnd: z.number().finite(),
      extraSkyOnePrepayVnd: z.number().finite().min(0),
      sellGoldChi: z.number().finite().min(0),
      floatingRateStressPct: z.number().finite().min(0).max(30),
      projectedMonthlySurplusVnd: z.number().finite(),
      projectedSavingsRatePct: z.number().finite(),
      skyoneAnnualInterestSavedVnd: z.number().finite().min(0),
      skyoneMonthsSavedEst: z.number().int().min(0),
      interiorFundingCoveragePct: z.number().finite().min(0).max(100),
      summaryVerdict: z.string().trim().max(300),
    })
    .optional(),
});
export type CfoChatRequest = z.infer<typeof CfoChatRequestSchema>;

// ---------------------------------------------------------------------------
// Gemini Output Validation Schemas (Server-Side Guard)
// ---------------------------------------------------------------------------
export const ScanReceiptOutputSchema = z.object({
  amount: z.number().finite().positive(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  merchantName: z.string().trim().min(1).max(200),
  suggestedCategoryId: z.string().trim().min(1).max(80),
  items: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(160),
        price: z.number().finite().nonnegative(),
        suggestedCategoryId: z.string().trim().max(80).optional(),
      })
    )
    .default([]),
  notes: z.string().trim().max(500).default(''),
  confidence: z.number().finite().min(0).max(1),
});

export const ScanGoldInvoiceOutputSchema = z.object({
  category: z.enum([
    'NHAN_9999',
    'SJC_BAR',
    'GOLD_24K_JEWELRY',
    'GOLD_18K',
    'DIGITAL_GOLD',
  ]),
  brand: z.string().trim().min(1).max(160),
  purchaseDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  quantityChi: z.number().finite().positive(),
  unitBuyPricePerChi: z.number().finite().positive(),
  makingFee: z.number().finite().nonnegative(),
  serialNumber: z.string().trim().max(80),
  certificateCode: z.string().trim().max(80),
  storeName: z.string().trim().max(160),
  purityLabel: z.string().trim().max(60),
  invoiceNote: z.string().trim().max(500),
  confidence: z.number().finite().min(0).max(1),
});

export const ParsedNaturalTransactionOutputSchema = z.object({
  amount: z.number().finite().positive(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  type: z.enum(['INCOME', 'EXPENSE', 'TRANSFER']),
  categoryId: z.string().trim().min(1).max(80),
  accountId: z.string().trim().max(80).optional(),
  memberId: z.enum(['HUSBAND', 'WIFE', 'SHARED']),
  scope: z.enum(['FAMILY', 'PERSONAL']),
  note: z.string().trim().min(1).max(300),
});

export const MonthlyDigestOutputSchema = z.object({
  headline: z.string().trim().min(1).max(300),
  highlights: z.array(z.string().trim().min(1).max(300)).min(1).max(6),
  actionTip: z.string().trim().min(1).max(400),
});

export const SkyOneStrategyOutputSchema = z.object({
  recommendedAction: z.enum([
    'PREPAY_SKYONE',
    'HOLD_GOLD_AND_CASH',
    'HYBRID_SPLIT',
    'RESERVE_FOR_INTERIOR',
  ]),
  headline: z.string().trim().min(1).max(300),
  rationale: z.string().trim().min(1).max(1200),
  allocationPlan: z
    .array(
      z.object({
        bucket: z.string().trim().min(1).max(160),
        amountVnd: z.number().finite().min(0),
        reason: z.string().trim().min(1).max(400),
      })
    )
    .min(1)
    .max(6),
  riskWarnings: z.array(z.string().trim().min(1).max(350)).min(1).max(6),
  nextStepChecklist: z.array(z.string().trim().min(1).max(350)).min(1).max(6),
});

export const SpendingForecastOutputSchema = z.object({
  headline: z.string().trim().min(1).max(300),
  overallTrend: z.string().trim().min(1).max(1200),
  monthlyNotes: z
    .array(
      z.object({
        month: z.string().trim().min(1).max(20),
        focus: z.string().trim().min(1).max(180),
        advice: z.string().trim().min(1).max(400),
      })
    )
    .min(1)
    .max(3),
  savingActions: z.array(z.string().trim().min(1).max(350)).max(5),
});

export const ScanLoanStatementOutputSchema = z.object({
  documentType: z.enum(['PAYMENT_RECEIPT', 'RATE_ADJUSTMENT', 'DISBURSEMENT']),
  period: z.number().int().min(1).max(600),
  paymentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  principalPaidVnd: z.number().finite().min(0),
  interestPaidVnd: z.number().finite().min(0),
  totalPaidVnd: z.number().finite().min(0),
  newInterestRatePct: z.number().finite().min(0).max(50),
  effectiveFromDate: z.union([z.literal(''), z.string().regex(/^\d{4}-\d{2}-\d{2}$/)]),
  remainingBalanceVnd: z.number().finite().min(0),
  bankNote: z.string().trim().min(1).max(300),
  confidence: z.number().finite().min(0).max(1),
});

export const ScanBoqQuoteOutputSchema = z.object({
  vendorName: z.string().trim().min(1).max(200),
  quoteDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  totalQuotedVnd: z.number().finite().min(0),
  summaryNote: z.string().trim().max(1200),
  confidence: z.number().finite().min(0).max(1),
  items: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(240),
        roomId: z.string().trim().min(1).max(80),
        boqGroup: z.enum(['WOOD_FURNITURE', 'APPLIANCES', 'FINISHING_DECOR']),
        unit: z.string().trim().min(1).max(40),
        quantity: z.number().finite().positive(),
        unitPriceVnd: z.number().finite().min(0),
        totalVnd: z.number().finite().min(0),
        matchedExistingName: z.string().trim().max(240),
        varianceVnd: z.number().finite(),
      })
    )
    .max(30),
});

export const CfoChatOutputSchema = z.object({
  answer: z.string().trim().min(1).max(1800),
  keyMetrics: z
    .array(
      z.object({
        label: z.string().trim().min(1).max(80),
        value: z.string().trim().min(1).max(80),
        tone: z.enum(['positive', 'warning', 'neutral']).optional().default('neutral'),
      })
    )
    .max(4)
    .default([]),
  actionSteps: z.array(z.string().trim().min(1).max(300)).min(1).max(4),
  followUpQuestions: z.array(z.string().trim().min(1).max(160)).max(3).default([]),
});
export type CfoChatOutput = z.infer<typeof CfoChatOutputSchema>;

// ---------------------------------------------------------------------------
// Sliding-Window In-Memory Rate Limiter (Pure, Node-Testable)
// ---------------------------------------------------------------------------
export const DEFAULT_RATE_LIMITER_MAX_KEYS = 2500;

export interface RateLimitConfig {
  windowMs: number;
  maxRequests: number;
  maxKeys?: number;
}

export interface RateLimitDecision {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export class SlidingWindowRateLimiter {
  private readonly buckets = new Map<string, number[]>();
  private readonly windowMs: number;
  private readonly maxRequests: number;
  private readonly maxKeys: number;

  constructor(config: RateLimitConfig) {
    this.windowMs = Math.max(1000, config.windowMs);
    this.maxRequests = Math.max(1, config.maxRequests);
    this.maxKeys = Math.max(10, config.maxKeys ?? DEFAULT_RATE_LIMITER_MAX_KEYS);
  }

  private touchKey(key: string, timestamps: number[]): void {
    // Làm mới vị trí cuối Map để duy trì thứ tự LRU chuẩn O(1)
    if (this.buckets.has(key)) {
      this.buckets.delete(key);
    }
    this.buckets.set(key, timestamps);
  }

  private enforceCapacity(cutoff: number): void {
    if (this.buckets.size <= this.maxKeys) return;

    // 1. Ưu tiên dọn sạch các khóa đã hết cửa sổ thời gian trước
    for (const [k, list] of this.buckets.entries()) {
      if (list.length === 0 || list[list.length - 1] <= cutoff) {
        this.buckets.delete(k);
      }
    }

    // 2. Nếu vẫn vượt trần maxKeys dưới tải đột biến -> đẩy khóa ít dùng gần đây nhất (đầu Map)
    while (this.buckets.size > this.maxKeys) {
      const oldestKey = this.buckets.keys().next().value;
      if (oldestKey === undefined) break;
      this.buckets.delete(oldestKey);
    }
  }

  getKeyCount(): number {
    return this.buckets.size;
  }

  check(key: string, nowMs: number = Date.now()): RateLimitDecision {
    const cutoff = nowMs - this.windowMs;
    const prev = this.buckets.get(key) || [];
    const active = prev.filter((ts) => ts > cutoff);

    if (active.length >= this.maxRequests) {
      this.touchKey(key, active);
      this.enforceCapacity(cutoff);
      const oldest = active[0] ?? nowMs;
      const retryAfterSeconds = Math.max(1, Math.ceil((oldest + this.windowMs - nowMs) / 1000));
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds,
      };
    }

    active.push(nowMs);
    this.touchKey(key, active);
    this.enforceCapacity(cutoff);

    return {
      allowed: true,
      remaining: Math.max(0, this.maxRequests - active.length),
      retryAfterSeconds: 0,
    };
  }
}

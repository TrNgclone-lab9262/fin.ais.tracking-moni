/**
 * @file geminiReceiptService.ts
 * @description Client-side bridge calling server-side /api/ai/* endpoints (Gemini Vision OCR, NL parser, Monthly Digest)
 */

import { Account, Category, ExpenseScope, FamilyMember, TransactionType } from '@/types/finance';
import { resolveCategorySlugToId } from './financeEngine';
import { postAiJson, readAiFileAsBase64 } from './aiFetch';

export interface ParsedReceiptItem {
  name: string;
  price: number;
  suggestedCategoryId?: string;
}

export interface ParsedReceiptResult {
  amount: number;
  date: string; // YYYY-MM-DD
  merchantName: string;
  suggestedCategoryId: string;
  items?: ParsedReceiptItem[];
  notes?: string;
  confidence: number;
  isDemoFallback?: boolean;
}

export interface ParsedNaturalTransaction {
  amount: number;
  date: string;
  type: TransactionType;
  categoryId: string;
  accountId: string;
  memberId: FamilyMember;
  scope: ExpenseScope;
  note: string;
  isOfflineFallback?: boolean;
}

export interface MonthlyAIDigest {
  headline: string;
  highlights: string[];
  actionTip: string;
  source: 'gemini' | 'offline';
}

export interface FinancialInsightTip {
  title: string;
  action: string;
  targetCategory: string;
  estimatedMonthlySavings: number;
}

export interface FinancialInsightsResponse {
  patternSummary: string;
  comparisonNote: string;
  tips: FinancialInsightTip[];
}

export interface FinancialInsightsPayload {
  monthLabel: string;
  perspectiveLabel: string;
  totalIncome: number;
  totalExpense: number;
  savingsRate: number;
  previousMonthExpense: number;
  categoryBreakdown: { name: string; amount: number; percentage: number; prevAmount?: number }[];
  topMerchants: { label: string; count: number; totalAmount: number }[];
  recurringTotal: number;
  discretionaryTotal: number;
  recentTransactions: {
    date: string;
    amount: number;
    category: string;
    note: string;
    scope: string;
  }[];
  budgetOverruns: string[];
  creditCards: { name: string; usagePercentage: number; usedAmount: number }[];
}

/**
 * Bóc tách hóa đơn qua server-side /api/ai/scan-receipt
 */
export async function parseReceiptWithGemini(
  file: File | Blob,
  categories: Category[] = []
): Promise<ParsedReceiptResult> {
  const { base64: base64Image, mimeType } = await readAiFileAsBase64(file, {
    allowPdf: false,
    maxDimensionPx: 1600,
    jpegQuality: 0.85,
  });
  const res = await postAiJson('/api/ai/scan-receipt', {
    imageBase64: base64Image,
    mimeType,
    categories: categories.map((c) => ({ id: c.id, name: c.name, type: c.type })),
  });

  const data = (await res.json().catch(() => ({}))) as {
    source?: string;
    code?: string;
    reason?: string;
    fallbackAvailable?: boolean;
    message?: string;
    error?: string;
    result?: ParsedReceiptResult;
  };

  if (res.ok && data.source === 'gemini' && data.result) {
    const raw = data.result;
    return {
      ...raw,
      suggestedCategoryId: resolveCategorySlugToId(raw.suggestedCategoryId, categories),
      items: (raw.items || []).map((item) => ({
        ...item,
        suggestedCategoryId: item.suggestedCategoryId
          ? resolveCategorySlugToId(item.suggestedCategoryId, categories)
          : undefined,
      })),
      isDemoFallback: false,
    };
  }

  if (data.code === 'AI_NOT_CONFIGURED' || data.reason === 'GEMINI_API_KEY_NOT_CONFIGURED') {
    await new Promise((r) => setTimeout(r, 400));
    const today = new Date().toISOString().slice(0, 10);
    const mockSamples: ParsedReceiptResult[] = [
      {
        amount: 325000,
        date: today,
        merchantName: 'Siêu thị WinMart+',
        suggestedCategoryId: resolveCategorySlugToId('cat_expense_food', categories),
        items: [
          { name: 'Thịt heo & rau củ tươi', price: 215000, suggestedCategoryId: 'cat_expense_food' },
          { name: 'Nước rửa chén & khăn giấy', price: 110000, suggestedCategoryId: 'cat_expense_shopping' },
        ],
        notes: 'Đi chợ tuần & đồ gia dụng (Chế độ mẫu do chưa cấu hình GEMINI_API_KEY)',
        confidence: 0.94,
        isDemoFallback: true,
      },
      {
        amount: 500000,
        date: today,
        merchantName: 'Cửa hàng Xăng dầu Petrolimex',
        suggestedCategoryId: resolveCategorySlugToId('cat_expense_transport', categories),
        items: [{ name: 'Xăng RON 95-V', price: 500000, suggestedCategoryId: 'cat_expense_transport' }],
        notes: 'Đổ xăng xe gia đình (Chế độ mẫu do chưa cấu hình GEMINI_API_KEY)',
        confidence: 0.96,
        isDemoFallback: true,
      },
    ];
    return mockSamples[Math.floor(Math.random() * mockSamples.length)];
  }

  throw new Error(
    data.message || data.error || 'Không thể bóc tách hóa đơn bằng Gemini AI lúc này.'
  );
}

/**
 * Parser nội dung tự nhiên tiếng Việt (Offline heuristic fallback nếu không có AI server)
 */
export function parseNaturalLanguageOffline(
  rawText: string,
  accounts: Account[],
  categories: Category[],
  defaultMember: FamilyMember = 'HUSBAND'
): ParsedNaturalTransaction[] {
  const today = new Date().toISOString().slice(0, 10);
  const segments = rawText
    .split(/\s*(?:,|;|\bvà\b|\b&\b)\s*/i)
    .map((s) => s.trim())
    .filter(Boolean);

  const lowerAll = rawText.toLowerCase();
  let detectedMember: FamilyMember = defaultMember === 'SHARED' ? 'HUSBAND' : defaultMember;
  if (/(mèo|vợ|bx|meo)/i.test(lowerAll)) detectedMember = 'WIFE';
  else if (/(chuột|chồng|ox|chuot)/i.test(lowerAll)) detectedMember = 'HUSBAND';

  let detectedAccountId =
    accounts.find((a) => a.owner === detectedMember)?.id || accounts[0]?.id || 'acc_husband_bidv';
  if (/bidv\s*credit|thẻ\s*tín\s*dụng|quẹt\s*thẻ|credit/i.test(lowerAll)) {
    const credit =
      accounts.find((a) => a.type === 'CREDIT_CARD' && a.owner === detectedMember) ||
      accounts.find((a) => a.type === 'CREDIT_CARD');
    if (credit) detectedAccountId = credit.id;
  } else if (/tiền\s*mặt|cash/i.test(lowerAll)) {
    const cash = accounts.find((a) => a.type === 'CASH');
    if (cash) detectedAccountId = cash.id;
  } else if (/vcb|vietcombank/i.test(lowerAll)) {
    const vcb = accounts.find((a) => a.name.toLowerCase().includes('vcb') || a.name.toLowerCase().includes('vietcombank'));
    if (vcb) detectedAccountId = vcb.id;
  } else if (/acb/i.test(lowerAll)) {
    const acb = accounts.find((a) => a.name.toLowerCase().includes('acb'));
    if (acb) detectedAccountId = acb.id;
  } else if (/vietin/i.test(lowerAll)) {
    const vtb = accounts.find((a) => a.name.toLowerCase().includes('vietin'));
    if (vtb) detectedAccountId = vtb.id;
  }

  const scope: ExpenseScope = /(riêng|cá nhân)/i.test(lowerAll) ? 'PERSONAL' : 'FAMILY';

  const results: ParsedNaturalTransaction[] = [];

  for (const seg of segments.length > 0 ? segments : [rawText]) {
    const amountMatch = seg.match(/(\d+(?:[.,]\d+)?)\s*(tr|triệu|m|k|nghìn|ngàn|đ|d|vnđ)?/i);
    if (!amountMatch) continue;

    let num = parseFloat(amountMatch[1].replace(',', '.'));
    const unit = (amountMatch[2] || '').toLowerCase();
    if (unit === 'tr' || unit === 'triệu' || unit === 'm') {
      num = Math.round(num * 1_000_000);
    } else if (unit === 'k' || unit === 'nghìn' || unit === 'ngàn') {
      num = Math.round(num * 1_000);
    } else if (num < 1000) {
      num = Math.round(num * 1_000);
    } else {
      num = Math.round(num);
    }

    if (num <= 0) continue;

    const lowerSeg = seg.toLowerCase();
    let txType: TransactionType = 'EXPENSE';
    let categoryId = 'cat_expense_food';

    if (/(lương|thưởng|thu\s*nhập|nhận\s*tiền|hoàn\s*tiền|freelance)/i.test(lowerSeg)) {
      txType = 'INCOME';
      categoryId = /thưởng/i.test(lowerSeg)
        ? 'cat_income_bonus'
        : /freelance/i.test(lowerSeg)
        ? 'cat_income_freelance'
        : 'cat_income_salary';
    } else if (/(xăng|grab|taxi|gửi\s*xe|bảo\s*dưỡng|ô\s*tô)/i.test(lowerSeg)) {
      categoryId = 'cat_expense_transport';
    } else if (/(điện|nước|internet|cáp\s*quang|hóa\s*đơn|wifi)/i.test(lowerSeg)) {
      categoryId = 'cat_expense_bills';
    } else if (/(thuê\s*nhà|chung\s*cư|tiền\s*nhà|phí\s*dịch\s*vụ)/i.test(lowerSeg)) {
      categoryId = 'cat_expense_rent';
    } else if (/(thuốc|khám|bệnh|sức\s*khỏe|nha\s*khoa)/i.test(lowerSeg)) {
      categoryId = 'cat_expense_health';
    } else if (/(phim|cà\s*phê|cafe|du\s*lịch|giải\s*trí|trà\s*sữa)/i.test(lowerSeg)) {
      categoryId = 'cat_expense_entertainment';
    } else if (/(mua\s*sắm|shopee|quần\s*áo|mỹ\s*phẩm|bột\s*giặt|đồ\s*dùng)/i.test(lowerSeg)) {
      categoryId = 'cat_expense_shopping';
    }

    const validCat = categories.find((c) => c.id === categoryId) ? categoryId : 'cat_expense_other';

    results.push({
      amount: num,
      date: today,
      type: txType,
      categoryId: validCat,
      accountId: detectedAccountId,
      memberId: detectedMember,
      scope,
      note: seg.trim(),
      isOfflineFallback: true,
    });
  }

  return results;
}

export async function parseNaturalLanguageTransactions(
  text: string,
  accounts: Account[],
  categories: Category[],
  defaultMember: FamilyMember = 'HUSBAND'
): Promise<ParsedNaturalTransaction[]> {
  const res = await postAiJson('/api/ai/parse-transaction', {
    text,
    today: new Date().toISOString().slice(0, 10),
    accounts: accounts.map((a) => ({ id: a.id, name: a.name, type: a.type, owner: a.owner })),
    categories: categories.map((c) => ({ id: c.id, name: c.name, type: c.type })),
  });

  const data = (await res.json().catch(() => ({}))) as {
    source?: string;
    code?: string;
    reason?: string;
    message?: string;
    error?: string;
    transactions?: Array<Partial<ParsedNaturalTransaction>>;
  };

  if (res.ok && data.source === 'gemini' && Array.isArray(data.transactions) && data.transactions.length > 0) {
    return data.transactions.map((t) => ({
      amount: Math.abs(Number(t.amount) || 0),
      date: t.date || new Date().toISOString().slice(0, 10),
      type: t.type || 'EXPENSE',
      categoryId: resolveCategorySlugToId(t.categoryId, categories),
      accountId: accounts.some((a) => a.id === t.accountId)
        ? (t.accountId as string)
        : accounts[0]?.id || 'acc_husband_bidv',
      memberId: t.memberId || defaultMember,
      scope: t.scope || 'FAMILY',
      note: t.note || text.trim(),
      isOfflineFallback: false,
    }));
  }

  if (data.code === 'AI_NOT_CONFIGURED' || data.reason === 'GEMINI_API_KEY_NOT_CONFIGURED') {
    return parseNaturalLanguageOffline(text, accounts, categories, defaultMember);
  }

  throw new Error(
    data.message || data.error || 'Không thể phân tích câu giao dịch bằng Gemini AI lúc này.'
  );
}

export async function generateMonthlyDigest(payload: {
  monthLabel: string;
  summary: {
    monthlyIncome: number;
    monthlyExpense: number;
    savingsAmount: number;
    savingsRate: number;
    netWorth: number;
  };
  topCategories: { name: string; amount: number; percentage: number }[];
  creditCards: { name: string; usagePercentage: number; usedAmount: number }[];
  budgetOverruns: string[];
}): Promise<MonthlyAIDigest> {
  const res = await postAiJson('/api/ai/monthly-digest', payload);

  const data = (await res.json().catch(() => ({}))) as {
    source?: string;
    code?: string;
    reason?: string;
    message?: string;
    error?: string;
    digest?: {
      headline?: string;
      highlights?: string[];
      actionTip?: string;
    };
  };

  if (res.ok && data.source === 'gemini' && data.digest) {
    return {
      headline: data.digest.headline || 'Tổng kết tài chính kỳ hiện tại',
      highlights: Array.isArray(data.digest.highlights) ? data.digest.highlights : [],
      actionTip: data.digest.actionTip || '',
      source: 'gemini',
    };
  }

  if (data.code === 'AI_NOT_CONFIGURED' || data.reason === 'GEMINI_API_KEY_NOT_CONFIGURED') {
    const topCat = payload.topCategories[0];
    const highCards = payload.creditCards.filter((c) => c.usagePercentage > 30);

    return {
      headline:
        payload.summary.savingsRate >= 30
          ? `Tuyệt vời! Gia đình đang duy trì tỷ lệ tiết kiệm ${payload.summary.savingsRate}% trong ${payload.monthLabel}.`
          : `Tỷ lệ tích lũy ${payload.monthLabel} hiện đạt ${payload.summary.savingsRate}%, cần kiểm soát thêm nhóm chi lớn.`,
      highlights: [
        topCat
          ? `Nhóm chi lớn nhất: ${topCat.name} chiếm ${topCat.percentage}% tổng chi tiêu.`
          : 'Chưa có nhiều khoản chi tiêu được ghi nhận trong kỳ này.',
        highCards.length > 0
          ? `Lưu ý thẻ tín dụng: ${highCards.map((c) => `${c.name} (${c.usagePercentage}%)`).join(', ')} đã vượt mốc an toàn 30%.`
          : 'Cả 2 thẻ tín dụng BIDV đang nằm trong vùng an toàn ≤ 30% hạn mức.',
        payload.budgetOverruns.length > 0
          ? `Ngân sách cần chú ý: ${payload.budgetOverruns.join(', ')}.`
          : 'Toàn bộ hũ ngân sách tháng đang đi đúng quỹ đạo kiểm soát.',
      ],
      actionTip:
        highCards.length > 0
          ? 'Ưu tiên tất toán bớt dư nợ thẻ vượt 30% trước ngày chốt sao kê 20 để tối ưu điểm tín dụng.'
          : 'Duy trì nhịp chi tiêu hiện tại và trích phần thặng dư vào Quỹ Mua Nhà Tổ Ấm 2028.',
      source: 'offline',
    };
  }

  throw new Error(
    data.message || data.error || 'Không thể tạo tổng kết tài chính bằng Gemini AI lúc này.'
  );
}

/**
 * Phân tích mô hình chi tiêu tháng & gợi ý 3 mẹo tiết kiệm từ lịch sử giao dịch qua /api/ai/financial-insights
 */
export async function analyzeFinancialInsights(
  payload: FinancialInsightsPayload
): Promise<FinancialInsightsResponse> {
  const res = await postAiJson('/api/ai/financial-insights', payload);

  const data = (await res.json().catch(() => ({}))) as {
    insights?: FinancialInsightsResponse;
    message?: string;
    error?: string;
  };

  if (!res.ok) {
    throw new Error(
      data.message || data.error || 'Không thể phân tích dữ liệu chi tiêu với Gemini AI lúc này.'
    );
  }

  if (!data.insights || !Array.isArray(data.insights.tips) || data.insights.tips.length === 0) {
    throw new Error('Dữ liệu phân tích trả về chưa hợp lệ. Vui lòng thử lại.');
  }

  return data.insights;
}

export interface SpendingForecastAIPayload {
  anchorMonthLabel: string;
  perspectiveLabel: string;
  monthsAnalyzed: number;
  historicalAvgIncome: number;
  historicalAvgExpense: number;
  recurringExpenseBaseline: number;
  discretionaryExpenseBaseline: number;
  monthlyGrowthRatePct: number;
  forecastMonths: {
    month: string;
    monthLabel: string;
    predictedIncome: number;
    recurringExpense: number;
    discretionaryExpense: number;
    predictedExpense: number;
    projectedSavings: number;
    savingsRate: number;
    riskLabel: string;
  }[];
  topDrivers: {
    categoryName: string;
    avgMonthlyAmount: number;
    sharePct: number;
    isRecurringDominant: boolean;
  }[];
  budgetWarnings: string[];
  creditCards: { name: string; usagePercentage: number; usedAmount: number }[];
}

export interface SpendingForecastAIResponse {
  headline: string;
  overallTrend: string;
  monthlyNotes: {
    month: string;
    focus: string;
    advice: string;
  }[];
  savingActions: string[];
}

/**
 * Gọi Gemini AI nhận xét xu hướng dự báo chi tiêu 3 tháng tới từ dữ liệu Financial Insights
 */
export async function generateSpendingForecastInsights(
  payload: SpendingForecastAIPayload
): Promise<SpendingForecastAIResponse> {
  const res = await postAiJson('/api/ai/spending-forecast', payload);

  const data = (await res.json().catch(() => ({}))) as {
    forecastInsights?: SpendingForecastAIResponse;
    message?: string;
    error?: string;
  };

  if (!res.ok) {
    throw new Error(
      data.message || data.error || 'Không thể lấy nhận xét dự báo 3 tháng từ Gemini AI lúc này.'
    );
  }

  if (!data.forecastInsights || !data.forecastInsights.headline) {
    throw new Error('Dữ liệu nhận xét dự báo trả về chưa hợp lệ. Vui lòng thử lại.');
  }

  return data.forecastInsights;
}

export interface CfoChatKeyMetric {
  label: string;
  value: string;
  tone: 'positive' | 'warning' | 'neutral';
}

export interface CfoChatReply {
  answer: string;
  keyMetrics: CfoChatKeyMetric[];
  actionSteps: string[];
  followUpQuestions: string[];
  source: 'gemini' | 'offline';
}

export interface CfoChatPayload {
  question: string;
  monthLabel: string;
  perspectiveLabel: string;
  history?: { role: 'user' | 'assistant'; text: string }[];
  snapshot: {
    totalHouseholdNetWorthVnd: number;
    liquidCashVnd: number;
    shortTermDebtVnd: number;
    monthlyIncomeVnd: number;
    monthlyExpenseVnd: number;
    savingsRatePct: number;
    topCategories: { name: string; amount: number; percentage: number }[];
    goldTotalChi: number;
    goldBidValueVnd: number;
    goldUnrealizedPnlVnd: number;
    skyoneProjectName: string;
    skyoneRemainingDebtVnd: number;
    skyoneCurrentRatePct: number;
    skyoneFloatingRatePct: number;
    skyoneRemainingMonths: number;
    skyoneMonthlyPaymentVnd: number;
    skyoneDtiPct: number;
    interiorScenarioLabel: string;
    interiorRemainingBudgetVnd: number;
  };
  whatIf?: {
    expenseDeltaPct: number;
    incomeDeltaVnd: number;
    extraSkyOnePrepayVnd: number;
    sellGoldChi: number;
    floatingRateStressPct: number;
    projectedMonthlySurplusVnd: number;
    projectedSavingsRatePct: number;
    skyoneAnnualInterestSavedVnd: number;
    skyoneMonthsSavedEst: number;
    interiorFundingCoveragePct: number;
    summaryVerdict: string;
  };
}

function fmtCompactVnd(vnd: number): string {
  const abs = Math.abs(Math.round(vnd));
  const sign = vnd < 0 ? '-' : '';
  if (abs >= 1_000_000_000) {
    return `${sign}${(abs / 1_000_000_000).toFixed(2).replace(/\.?0+$/, '')} tỷ`;
  }
  if (abs >= 1_000_000) {
    return `${sign}${Math.round(abs / 1_000_000)} tr`;
  }
  return `${sign}${abs.toLocaleString('vi-VN')} đ`;
}

export function buildOfflineCfoReply(payload: CfoChatPayload): CfoChatReply {
  const { question, snapshot, whatIf } = payload;
  const qLower = question.toLowerCase();
  const surplus = snapshot.monthlyIncomeVnd - snapshot.monthlyExpenseVnd;

  if (whatIf && /(kịch bản|what-if|mô phỏng|trả trước|stress|cắt giảm)/i.test(qLower)) {
    return {
      answer: `${whatIf.summaryVerdict} Thặng dư dự kiến sau điều chỉnh đạt ${fmtCompactVnd(whatIf.projectedMonthlySurplusVnd)}/tháng (${whatIf.projectedSavingsRatePct}%), giúp giữ tỷ lệ phủ vốn Nội thất ở mức ${whatIf.interiorFundingCoveragePct}%.`,
      keyMetrics: [
        {
          label: 'Thặng dư/tháng',
          value: fmtCompactVnd(whatIf.projectedMonthlySurplusVnd),
          tone: whatIf.projectedMonthlySurplusVnd >= 0 ? 'positive' : 'warning',
        },
        {
          label: 'Tiết kiệm lãi/năm',
          value: fmtCompactVnd(whatIf.skyoneAnnualInterestSavedVnd),
          tone: whatIf.skyoneAnnualInterestSavedVnd > 0 ? 'positive' : 'neutral',
        },
        {
          label: 'Phủ vốn Nội thất',
          value: `${whatIf.interiorFundingCoveragePct}%`,
          tone: whatIf.interiorFundingCoveragePct >= 90 ? 'positive' : 'warning',
        },
      ],
      actionSteps: [
        whatIf.extraSkyOnePrepayVnd > 0
          ? `Giữ lại tối thiểu 60-80tr tiền mặt dự phòng trước khi giải ngân trả gốc ${fmtCompactVnd(whatIf.extraSkyOnePrepayVnd)}.`
          : 'Duy trì nhịp trích quỹ hàng tháng cho mục tiêu gần nhất (Nội thất Q3/2027).',
        'Theo dõi sát kỳ thả nổi SKYONE để điều chỉnh phần chi linh hoạt kịp thời.',
      ],
      followUpQuestions: [
        'Có nên bán bớt vàng trả gốc SKYONE lúc này?',
        'Quỹ dự phòng + Nội thất Q3/2027 đã đủ an toàn chưa?',
      ],
      source: 'offline',
    };
  }

  if (/(vàng|gold|chỉ|chốt lời)/i.test(qLower)) {
    const compareSpread = snapshot.skyoneFloatingRatePct - snapshot.skyoneCurrentRatePct;
    return {
      answer: `Kho vàng hiện có ${snapshot.goldTotalChi.toFixed(1)} chỉ (giá trị bán ngay ${fmtCompactVnd(snapshot.goldBidValueVnd)}, P&L ${snapshot.goldUnrealizedPnlVnd >= 0 ? '+' : ''}${fmtCompactVnd(snapshot.goldUnrealizedPnlVnd)}). Khi lãi vay ${snapshot.skyoneProjectName} hiện ở mức ${snapshot.skyoneCurrentRatePct}% (thấp hơn thả nổi ${compareSpread > 0 ? `+${compareSpread.toFixed(1)}%` : ''}), bạn nên ưu tiên giữ vàng làm phòng hộ hoặc chỉ chốt từng phần phục vụ bàn giao nội thất thay vì bán tháo trả nợ sớm đang lãi thấp.`,
      keyMetrics: [
        { label: 'Kho vàng Bid', value: fmtCompactVnd(snapshot.goldBidValueVnd), tone: 'positive' },
        {
          label: 'Lãi/lỗ tạm tính',
          value: `${snapshot.goldUnrealizedPnlVnd >= 0 ? '+' : ''}${fmtCompactVnd(snapshot.goldUnrealizedPnlVnd)}`,
          tone: snapshot.goldUnrealizedPnlVnd >= 0 ? 'positive' : 'warning',
        },
        {
          label: 'Lãi vay hiện tại',
          value: `${snapshot.skyoneCurrentRatePct}%/năm`,
          tone: 'neutral',
        },
      ],
      actionSteps: [
        'Chỉ chốt lời vàng từng lô khi gần mốc thanh toán BOQ nội thất Q3/2027 hoặc khi lãi thả nổi vượt 10%/năm.',
        'Cập nhật giá Bid/Ask định kỳ để kiểm soát biên spread dưới 2%.',
      ],
      followUpQuestions: [
        'Quỹ dự phòng + Nội thất Q3/2027 đã đủ an toàn chưa?',
        'Nếu lãi suất SKYONE lên 11.5% thì dòng tiền ra sao?',
      ],
      source: 'offline',
    };
  }

  if (/(nội thất|interior|2027|bàn giao|dự phòng)/i.test(qLower)) {
    const liquidBuffer = snapshot.liquidCashVnd + snapshot.goldBidValueVnd;
    const gap = Math.max(0, snapshot.interiorRemainingBudgetVnd - liquidBuffer);
    return {
      answer: `Dự toán Nội thất (${snapshot.interiorScenarioLabel}) còn cần ${fmtCompactVnd(snapshot.interiorRemainingBudgetVnd)}, trong khi tổng tiền mặt + vàng Bid hiện đạt ${fmtCompactVnd(liquidBuffer)}. ${gap === 0 ? 'Thanh khoản hiện tại đã đủ bao phủ dự toán, nhưng cần khóa riêng phần dự phòng sinh hoạt 3 tháng.' : `Cần tích lũy thêm tối thiểu ${fmtCompactVnd(gap)} từ thặng dư hàng tháng từ nay tới Q3/2027.`}`,
      keyMetrics: [
        { label: 'Cần cho Nội thất', value: fmtCompactVnd(snapshot.interiorRemainingBudgetVnd), tone: 'neutral' },
        { label: 'Tiền + Vàng hiện có', value: fmtCompactVnd(liquidBuffer), tone: 'positive' },
        { label: gap === 0 ? 'Trạng thái' : 'Cần tích thêm', value: gap === 0 ? 'Đủ phủ' : fmtCompactVnd(gap), tone: gap === 0 ? 'positive' : 'warning' },
      ],
      actionSteps: [
        'Tách riêng tài khoản hoặc hũ mục tiêu cho các đợt cọc 40% - giao hàng 40% - nghiệm thu 20%.',
        'Rà soát nhóm nội thất ưu tiên thiết yếu trước để kiểm soát trượt giá BOQ.',
      ],
      followUpQuestions: [
        'Tháng này chi tiêu & tiết kiệm có đạt chuẩn không?',
        'Có nên bán bớt vàng trả gốc SKYONE lúc này?',
      ],
      source: 'offline',
    };
  }

  if (/(skyone|lãi suất|thả nổi|trả nợ|dti|vay)/i.test(qLower)) {
    return {
      answer: `Khoản vay ${snapshot.skyoneProjectName} còn ${fmtCompactVnd(snapshot.skyoneRemainingDebtVnd)} (${snapshot.skyoneRemainingMonths} tháng), kỳ trả hiện tại ~${fmtCompactVnd(snapshot.skyoneMonthlyPaymentVnd)}/tháng với DTI ${snapshot.skyoneDtiPct.toFixed(1)}%. Chuyển sang Mô phỏng What-if để kéo thanh lãi thả nổi lên 11.5% và kiểm tra ngay mức tiền mặt dự phòng cần giữ.`,
      keyMetrics: [
        { label: 'Dư nợ SKYONE', value: fmtCompactVnd(snapshot.skyoneRemainingDebtVnd), tone: 'neutral' },
        { label: 'Áp lực DTI', value: `${snapshot.skyoneDtiPct.toFixed(1)}%`, tone: snapshot.skyoneDtiPct > 40 ? 'warning' : 'positive' },
        { label: 'Tiền mặt ròng', value: fmtCompactVnd(snapshot.liquidCashVnd), tone: 'positive' },
      ],
      actionSteps: [
        'Duy trì quỹ đệm lãi suất SKYONE bằng 3-6 tháng trả góp trước thời điểm hết ưu đãi.',
        'Ưu tiên thanh toán dư nợ thẻ tín dụng ngắn hạn nếu vượt 30% hạn mức.',
      ],
      followUpQuestions: [
        'Có nên bán bớt vàng trả gốc SKYONE lúc này?',
        'Quỹ dự phòng + Nội thất Q3/2027 đã đủ an toàn chưa?',
      ],
      source: 'offline',
    };
  }

  const topCat = snapshot.topCategories[0];
  return {
    answer: `Tổng gia sản ròng hợp nhất hiện đạt ${fmtCompactVnd(snapshot.totalHouseholdNetWorthVnd)}. Trong ${payload.monthLabel}, 2 vợ chồng thu ${fmtCompactVnd(snapshot.monthlyIncomeVnd)}, chi ${fmtCompactVnd(snapshot.monthlyExpenseVnd)} và ${surplus >= 0 ? `dư ${fmtCompactVnd(surplus)}` : `thâm hụt ${fmtCompactVnd(Math.abs(surplus))}`} (tỷ lệ tiết kiệm ${snapshot.savingsRatePct}%).${topCat ? ` Nhóm chi lớn nhất là ${topCat.name} (${topCat.percentage}%).` : ''}`,
    keyMetrics: [
      { label: 'Tiết kiệm kỳ này', value: `${snapshot.savingsRatePct}%`, tone: snapshot.savingsRatePct >= 25 ? 'positive' : 'warning' },
      { label: 'Tiền mặt & Ví', value: fmtCompactVnd(snapshot.liquidCashVnd), tone: 'positive' },
      { label: 'Dư nợ thẻ', value: fmtCompactVnd(snapshot.shortTermDebtVnd), tone: snapshot.shortTermDebtVnd > 15_000_000 ? 'warning' : 'neutral' },
    ],
    actionSteps: [
      snapshot.shortTermDebtVnd > 0
        ? 'Kiểm tra và thanh toán phần dư nợ thẻ tín dụng trước ngày sao kê.'
        : 'Chuyển phần thặng dư tháng vào Quỹ Nội thất hoặc Kho Tích sản.',
      'Mở tab Mô phỏng What-if để thử cắt 10-15% nhóm chi linh hoạt xem tốc độ tăng tài sản cả năm.',
    ],
    followUpQuestions: [
      'Có nên bán bớt vàng trả gốc SKYONE lúc này?',
      'Quỹ dự phòng + Nội thất Q3/2027 đã đủ an toàn chưa?',
    ],
    source: 'offline',
  };
}

export async function askAiCfoQuestion(payload: CfoChatPayload): Promise<CfoChatReply> {
  const res = await postAiJson('/api/ai/cfo-chat', payload);

  const data = (await res.json().catch(() => ({}))) as {
    source?: string;
    code?: string;
    reason?: string;
    message?: string;
    error?: string;
    reply?: Omit<CfoChatReply, 'source'>;
  };

  if (res.ok && data.source === 'gemini' && data.reply) {
    return {
      answer: data.reply.answer,
      keyMetrics: Array.isArray(data.reply.keyMetrics) ? data.reply.keyMetrics : [],
      actionSteps: Array.isArray(data.reply.actionSteps) ? data.reply.actionSteps : [],
      followUpQuestions: Array.isArray(data.reply.followUpQuestions)
        ? data.reply.followUpQuestions
        : [],
      source: 'gemini',
    };
  }

  if (data.code === 'AI_NOT_CONFIGURED' || data.reason === 'GEMINI_API_KEY_NOT_CONFIGURED') {
    return buildOfflineCfoReply(payload);
  }

  throw new Error(
    data.message || data.error || 'Không thể kết nối AI CFO lúc này. Vui lòng thử lại sau.'
  );
}


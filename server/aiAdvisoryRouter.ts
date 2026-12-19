import { Type } from '@google/genai';
import { Router } from 'express';
import {
  CfoChatOutputSchema,
  CfoChatRequestSchema,
  FinancialInsightsRequestSchema,
  MonthlyDigestOutputSchema,
  MonthlyDigestRequestSchema,
  ParseTransactionRequestSchema,
  ParsedNaturalTransactionOutputSchema,
  SkyOneStrategyOutputSchema,
  SkyOneStrategyRequestSchema,
  SpendingForecastOutputSchema,
  SpendingForecastRequestSchema,
  buildApiError,
  formatZodApiError,
} from '../lib/apiSchemas';
import type { AiRouterContext } from './aiVisionRouter';
import {
  GEMINI_TEXT_TIMEOUT_MS,
  GeminiInvalidJsonError,
  mapGeminiUpstreamError,
  safeParseGeminiJson,
  withAbortableTimeout,
} from './geminiService';

export function createAiAdvisoryRouter({ getGeminiClient, geminiModel }: AiRouterContext): Router {
  const router = Router();

  // 1. POST /parse-transaction — Natural Language Quick Entry Parser
  router.post('/parse-transaction', async (req, res) => {
    const parsedReq = ParseTransactionRequestSchema.safeParse(req.body);
    if (!parsedReq.success) {
      return res.status(400).json(formatZodApiError(parsedReq.error));
    }

    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        ...buildApiError(
          'AI_NOT_CONFIGURED',
          'Chưa cấu hình GEMINI_API_KEY, dùng bộ phân tích ngoại tuyến.',
          { fallbackAvailable: true }
        ),
        source: 'fallback',
        reason: 'GEMINI_API_KEY_NOT_CONFIGURED',
      });
    }

    try {
      const { text, accounts, categories, today } = parsedReq.data;

      const accLines = accounts
        .map((a) => `- "${a.id}": ${a.name} (owner=${a.owner}, type=${a.type})`)
        .join('\n');
      const catLines = categories
        .map((c) => `- "${c.id}": ${c.name} (${c.type})`)
        .join('\n');

      const prompt = `Phân tích câu mô tả giao dịch tiếng Việt của gia đình (Thành viên 1: HUSBAND & Thành viên 2: WIFE).
Hôm nay là ${today || new Date().toISOString().slice(0, 10)}.
Câu nhập: "${text}"

Danh sách tài khoản:
${accLines}

Danh sách danh mục:
${catLines}

Trả về mảng các giao dịch bóc tách được (hỗ trợ nhiều giao dịch trong 1 câu nếu có, ví dụ "ăn phở 100k và đổ xăng 50k"). Quy đổi k = 1.000, tr/m = 1.000.000.`;

      const response = await withAbortableTimeout(GEMINI_TEXT_TIMEOUT_MS, (abortSignal) =>
        ai.models.generateContent({
          model: geminiModel,
          contents: prompt,
          config: {
            abortSignal,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                transactions: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      amount: { type: Type.NUMBER },
                      date: { type: Type.STRING },
                      type: { type: Type.STRING, enum: ['INCOME', 'EXPENSE', 'TRANSFER'] },
                      categoryId: { type: Type.STRING },
                      accountId: { type: Type.STRING },
                      memberId: { type: Type.STRING, enum: ['HUSBAND', 'WIFE', 'SHARED'] },
                      scope: { type: Type.STRING, enum: ['FAMILY', 'PERSONAL'] },
                      note: { type: Type.STRING },
                    },
                    required: ['amount', 'type', 'categoryId', 'memberId', 'scope', 'note'],
                  },
                },
              },
              required: ['transactions'],
            },
          },
        })
      );

      const parsed = safeParseGeminiJson<{ transactions?: unknown[] }>(response.text);
      const fallbackDate = today || new Date().toISOString().slice(0, 10);
      const rawTxs = Array.isArray(parsed.transactions) ? parsed.transactions : [];
      const validatedTxs = rawTxs
        .map((item) => {
          if (!item || typeof item !== 'object') return null;
          const obj = item as Record<string, unknown>;
          const normalized = ParsedNaturalTransactionOutputSchema.safeParse({
            amount: Math.round(Math.abs(Number(obj.amount) || 0)),
            date:
              typeof obj.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(obj.date.trim())
                ? obj.date.trim()
                : fallbackDate,
            type: obj.type === 'INCOME' || obj.type === 'TRANSFER' ? obj.type : 'EXPENSE',
            categoryId:
              typeof obj.categoryId === 'string' && obj.categoryId.trim()
                ? obj.categoryId.trim()
                : 'cat_expense_other',
            accountId: typeof obj.accountId === 'string' ? obj.accountId.trim() : undefined,
            memberId:
              obj.memberId === 'WIFE' || obj.memberId === 'SHARED' ? obj.memberId : 'HUSBAND',
            scope: obj.scope === 'PERSONAL' ? 'PERSONAL' : 'FAMILY',
            note: typeof obj.note === 'string' && obj.note.trim() ? obj.note.trim() : text.trim(),
          });
          return normalized.success ? normalized.data : null;
        })
        .filter((tx): tx is NonNullable<typeof tx> => tx !== null);

      if (validatedTxs.length === 0) {
        throw new GeminiInvalidJsonError(
          'Gemini AI không trích xuất được giao dịch hợp lệ từ câu nhập.'
        );
      }

      return res.json({
        ok: true,
        source: 'gemini',
        transactions: validatedTxs,
      });
    } catch (err) {
      console.error('[AI Parse Transaction Error]', err);
      const mapped = mapGeminiUpstreamError(err, 'Không thể phân tích câu giao dịch bằng AI.');
      return res.status(mapped.status).json(mapped.body);
    }
  });

  // 2. POST /monthly-digest — Couple Monthly Financial Advisor Digest
  router.post('/monthly-digest', async (req, res) => {
    const parsedReq = MonthlyDigestRequestSchema.safeParse(req.body);
    if (!parsedReq.success) {
      return res.status(400).json(formatZodApiError(parsedReq.error));
    }

    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        ...buildApiError(
          'AI_NOT_CONFIGURED',
          'Chưa cấu hình GEMINI_API_KEY, sử dụng tóm tắt ngoại tuyến.',
          { fallbackAvailable: true }
        ),
        source: 'fallback',
        reason: 'GEMINI_API_KEY_NOT_CONFIGURED',
      });
    }

    try {
      const { monthLabel, summary, topCategories, creditCards, budgetOverruns } = parsedReq.data;

      const prompt = `Bạn là cố vấn tài chính thân thiện của một gia đình trẻ.
Dữ liệu kỳ ${monthLabel}:
- Thu nhập: ${summary.monthlyIncome.toLocaleString('vi-VN')} đ
- Chi tiêu: ${summary.monthlyExpense.toLocaleString('vi-VN')} đ
- Tiết kiệm: ${summary.savingsAmount.toLocaleString('vi-VN')} đ (${summary.savingsRate}%)
- Tài sản ròng: ${summary.netWorth.toLocaleString('vi-VN')} đ
- Top danh mục chi: ${topCategories.map((c) => `${c.name} (${c.percentage}%)`).join(', ') || 'Chưa có'}
- Thẻ tín dụng BIDV: ${creditCards.map((c) => `${c.name}: ${c.usagePercentage}%`).join(', ')}
- Danh mục vượt/gần trần: ${budgetOverruns.join(', ') || 'Không có'}

Hãy viết nhận xét ngắn gọn, thực tế, mang tính động viên bằng tiếng Việt gồm: headline (1 câu), highlights (2-3 gạch đầu dòng ngắn), actionTip (1 lời khuyên hành động cụ thể cho 2 vợ chồng).`;

      const response = await withAbortableTimeout(GEMINI_TEXT_TIMEOUT_MS, (abortSignal) =>
        ai.models.generateContent({
          model: geminiModel,
          contents: prompt,
          config: {
            abortSignal,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                headline: { type: Type.STRING },
                highlights: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                actionTip: { type: Type.STRING },
              },
              required: ['headline', 'highlights', 'actionTip'],
            },
          },
        })
      );

      const parsed = safeParseGeminiJson<Record<string, unknown>>(response.text);
      const validated = MonthlyDigestOutputSchema.safeParse({
        headline: typeof parsed.headline === 'string' ? parsed.headline.trim() : '',
        highlights: Array.isArray(parsed.highlights)
          ? parsed.highlights.map((h) => String(h || '').trim()).filter(Boolean)
          : [],
        actionTip: typeof parsed.actionTip === 'string' ? parsed.actionTip.trim() : '',
      });
      if (!validated.success) {
        throw new GeminiInvalidJsonError('Phản hồi tổng kết tháng từ Gemini AI chưa đầy đủ.');
      }
      return res.json({
        ok: true,
        source: 'gemini',
        digest: validated.data,
      });
    } catch (err) {
      console.error('[AI Monthly Digest Error]', err);
      const mapped = mapGeminiUpstreamError(err, 'Không thể tạo tổng kết tháng bằng AI.');
      return res.status(mapped.status).json(mapped.body);
    }
  });

  // 3. POST /financial-insights — Monthly Spending Pattern Analysis & 3 Actionable Saving Tips
  router.post('/financial-insights', async (req, res) => {
    const parsedReq = FinancialInsightsRequestSchema.safeParse(req.body);
    if (!parsedReq.success) {
      return res.status(400).json(formatZodApiError(parsedReq.error));
    }

    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json(
        buildApiError(
          'AI_NOT_CONFIGURED',
          'Chưa cấu hình GEMINI_API_KEY trên máy chủ. Vui lòng thiết lập khóa API trong Settings > Secrets.'
        )
      );
    }

    try {
      const {
        monthLabel,
        perspectiveLabel,
        totalIncome,
        totalExpense,
        savingsRate,
        previousMonthExpense,
        categoryBreakdown,
        topMerchants,
        recurringTotal,
        discretionaryTotal,
        recentTransactions,
        budgetOverruns,
        creditCards,
      } = parsedReq.data;

      if (totalExpense <= 0) {
        return res
          .status(400)
          .json(
            buildApiError(
              'NO_TRANSACTIONS',
              'Chưa có giao dịch chi tiêu trong kỳ này để Gemini phân tích.'
            )
          );
      }

      const categoryLines = categoryBreakdown
        .slice(0, 8)
        .map((c) => {
          const prevInfo =
            typeof c.prevAmount === 'number' && c.prevAmount > 0
              ? ` (tháng trước: ${c.prevAmount.toLocaleString('vi-VN')} đ)`
              : '';
          return `- ${c.name}: ${c.amount.toLocaleString('vi-VN')} đ (${c.percentage}%)${prevInfo}`;
        })
        .join('\n');

      const merchantLines = topMerchants
        .slice(0, 8)
        .map((m) => `- "${m.label}": ${m.count} lần, tổng ${m.totalAmount.toLocaleString('vi-VN')} đ`)
        .join('\n');

      const txLines = recentTransactions
        .slice(0, 25)
        .map(
          (t) =>
            `- ${t.date} | ${t.category} | ${t.amount.toLocaleString('vi-VN')} đ | ${t.scope} | ${t.note}`
        )
        .join('\n');

      const momDeltaPct =
        previousMonthExpense > 0
          ? Math.round(((totalExpense - previousMonthExpense) / previousMonthExpense) * 100)
          : null;

      const prompt = `Phân tích xu hướng chi tiêu tháng và đề xuất đúng 3 mẹo tiết kiệm cụ thể, khả thi bằng tiếng Việt cho gia đình HOME MONI.

Thông tin kỳ phân tích:
- Kỳ: ${monthLabel} (${perspectiveLabel})
- Tổng thu nhập: ${totalIncome.toLocaleString('vi-VN')} đ
- Tổng chi tiêu: ${totalExpense.toLocaleString('vi-VN')} đ${momDeltaPct !== null ? ` (thay đổi ${momDeltaPct >= 0 ? '+' : ''}${momDeltaPct}% so với tháng trước ${previousMonthExpense.toLocaleString('vi-VN')} đ)` : ''}
- Tỷ lệ tiết kiệm: ${savingsRate}%
- Chi cố định/định kỳ: ${recurringTotal.toLocaleString('vi-VN')} đ | Chi linh hoạt: ${discretionaryTotal.toLocaleString('vi-VN')} đ
- Thẻ tín dụng: ${creditCards.map((c) => `${c.name} (${c.usagePercentage}%)`).join(', ') || 'Không có'}
- Danh mục vượt/gần ngân sách: ${budgetOverruns.join(', ') || 'Không có'}

Cơ cấu chi theo danh mục:
${categoryLines || 'Chưa phân loại'}

Các khoản chi lặp lại / nổi bật:
${merchantLines || 'Không có dữ liệu'}

Mẫu giao dịch gần đây:
${txLines || 'Không có'}

Yêu cầu đầu ra JSON:
1. patternSummary: 1-2 câu súc tích chỉ ra thói quen/mô hình chi tiêu nổi bật nhất trong lịch sử giao dịch trên.
2. comparisonNote: 1 câu nhận xét ngắn về biến động chi tiêu so với tháng trước hoặc cơ cấu cố định vs linh hoạt.
3. tips: ĐÚNG 3 mẹo tiết kiệm thực tế bám sát trực tiếp các danh mục/khoản chi cụ thể ở trên. Mỗi mẹo gồm:
   - title: Tiêu đề hành động ngắn gọn (tối đa 10 từ).
   - action: Hướng dẫn cụ thể phải làm gì và cắt giảm ở khoản nào (1-2 câu).
   - targetCategory: Tên danh mục chi tiêu liên quan.
   - estimatedMonthlySavings: Số tiền ước tính tiết kiệm được mỗi tháng (VNĐ, số nguyên dương hợp lý với dữ liệu).`;

      const response = await withAbortableTimeout(GEMINI_TEXT_TIMEOUT_MS, (abortSignal) =>
        ai.models.generateContent({
          model: geminiModel,
          contents: prompt,
          config: {
            abortSignal,
            systemInstruction:
              'Bạn là chuyên gia phân tích tài chính cá nhân cho gia đình Việt Nam. Luôn trả về JSON đúng schema với đúng 3 mẹo tiết kiệm thực tế dựa trên dữ liệu giao dịch được cung cấp, không bịa đặt số liệu ngoài ngữ cảnh.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                patternSummary: { type: Type.STRING },
                comparisonNote: { type: Type.STRING },
                tips: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      title: { type: Type.STRING },
                      action: { type: Type.STRING },
                      targetCategory: { type: Type.STRING },
                      estimatedMonthlySavings: { type: Type.NUMBER },
                    },
                    required: ['title', 'action', 'targetCategory', 'estimatedMonthlySavings'],
                  },
                },
              },
              required: ['patternSummary', 'comparisonNote', 'tips'],
            },
          },
        })
      );

      const parsed = safeParseGeminiJson<{
        patternSummary?: string;
        comparisonNote?: string;
        tips?: {
          title?: string;
          action?: string;
          targetCategory?: string;
          estimatedMonthlySavings?: number;
        }[];
      }>(response.text);

      const rawTips = Array.isArray(parsed.tips) ? parsed.tips.slice(0, 3) : [];
      if (rawTips.length === 0 || !parsed.patternSummary) {
        return res
          .status(502)
          .json(
            buildApiError(
              'GEMINI_INVALID_OUTPUT',
              'Phản hồi từ Gemini AI chưa đầy đủ cấu trúc. Vui lòng thử phân tích lại.'
            )
          );
      }

      return res.json({
        ok: true,
        insights: {
          patternSummary: parsed.patternSummary,
          comparisonNote: parsed.comparisonNote || '',
          tips: rawTips.map((t) => ({
            title: String(t.title || 'Tối ưu chi tiêu'),
            action: String(t.action || ''),
            targetCategory: String(t.targetCategory || 'Chi tiêu chung'),
            estimatedMonthlySavings: Math.max(
              0,
              Math.round(Number(t.estimatedMonthlySavings) || 0)
            ),
          })),
        },
      });
    } catch (err) {
      console.error('[AI Financial Insights Error]', err);
      const mapped = mapGeminiUpstreamError(
        err,
        'Không thể kết nối Gemini AI để phân tích dữ liệu chi tiêu. Vui lòng thử lại sau.'
      );
      return res.status(mapped.status).json(mapped.body);
    }
  });

  // 4. POST /spending-forecast — 3-Month Spending Forecast Narrative & Recommendations
  router.post('/spending-forecast', async (req, res) => {
    const parsedReq = SpendingForecastRequestSchema.safeParse(req.body);
    if (!parsedReq.success) {
      return res.status(400).json(formatZodApiError(parsedReq.error));
    }

    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json(
        buildApiError(
          'AI_NOT_CONFIGURED',
          'Chưa cấu hình GEMINI_API_KEY trên máy chủ. Vui lòng thiết lập khóa API trong Settings > Secrets.'
        )
      );
    }

    try {
      const {
        anchorMonthLabel,
        perspectiveLabel,
        monthsAnalyzed,
        historicalAvgIncome,
        historicalAvgExpense,
        recurringExpenseBaseline,
        discretionaryExpenseBaseline,
        monthlyGrowthRatePct,
        forecastMonths,
        topDrivers,
        budgetWarnings,
        creditCards,
      } = parsedReq.data;

      const forecastLines = forecastMonths
        .slice(0, 3)
        .map(
          (m) =>
            `- ${m.monthLabel} (${m.month}): Thu dự kiến ${m.predictedIncome.toLocaleString('vi-VN')} đ | Chi dự kiến ${m.predictedExpense.toLocaleString('vi-VN')} đ (Cố định: ${m.recurringExpense.toLocaleString('vi-VN')} đ, Linh hoạt: ${m.discretionaryExpense.toLocaleString('vi-VN')} đ) | Tiết kiệm dự kiến: ${m.projectedSavings.toLocaleString('vi-VN')} đ (${m.savingsRate}%) [${m.riskLabel}]`
        )
        .join('\n');

      const driverLines = topDrivers
        .slice(0, 5)
        .map(
          (d) =>
            `- ${d.categoryName}: TB ${d.avgMonthlyAmount.toLocaleString('vi-VN')} đ/tháng (${d.sharePct}%${d.isRecurringDominant ? ', có khoản định kỳ' : ''})`
        )
        .join('\n');

      const prompt = `Hãy đóng vai chuyên gia cố vấn tài chính gia đình Việt Nam, nhận xét dự báo xu hướng chi tiêu 3 tháng tiếp theo bằng tiếng Việt cho gia đình HOME MONI.

Ngữ cảnh lịch sử (từ Financial Insights):
- Kỳ neo hiện tại: ${anchorMonthLabel} (${perspectiveLabel})
- Số tháng dữ liệu lịch sử đã phân tích: ${monthsAnalyzed} tháng
- Trung bình lịch sử: Thu ${historicalAvgIncome.toLocaleString('vi-VN')} đ/tháng | Chi ${historicalAvgExpense.toLocaleString('vi-VN')} đ/tháng
- Định kỳ cố định hàng tháng: ${recurringExpenseBaseline.toLocaleString('vi-VN')} đ | Nền chi linh hoạt: ${discretionaryExpenseBaseline.toLocaleString('vi-VN')} đ (biến động ${monthlyGrowthRatePct}%/tháng)
- Thẻ tín dụng BIDV: ${creditCards.map((c) => `${c.name} (${c.usagePercentage}%)`).join(', ') || 'Không có'}
- Danh mục ngân sách gần/vượt ngưỡng: ${budgetWarnings.join(', ') || 'Không có'}

Các nhóm chi dẫn dắt từ lịch sử:
${driverLines || 'Chưa có phân bổ chi tiết'}

Số liệu dự báo 3 tháng tới:
${forecastLines}

Yêu cầu đầu ra JSON:
1. headline: 1 câu tiêu đề súc tích tóm tắt triển vọng dòng tiền 3 tháng tới.
2. overallTrend: 2 câu nhận xét ngắn gọn về xu hướng chi cố định vs linh hoạt, rủi ro bội chi hoặc cơ hội tích lũy dựa trên số liệu trên.
3. monthlyNotes: Mảng đúng 3 phần tử tương ứng từng tháng dự báo (+1, +2, +3), mỗi phần tử gồm:
   - month: mã YYYY-MM đúng như đầu vào
   - focus: 1 cụm từ ngắn (tối đa 8 từ) về trọng tâm tháng đó (VD: "Kiểm soát ăn uống cuối năm")
   - advice: 1 câu gợi ý cụ thể cho tháng đó.
4. savingActions: Mảng 2-3 gạch đầu dòng hành động cụ thể giúp tối ưu phần chi linh hoạt hoặc gia tăng tiết kiệm trong 3 tháng tới.`;

      const response = await withAbortableTimeout(GEMINI_TEXT_TIMEOUT_MS, (abortSignal) =>
        ai.models.generateContent({
          model: geminiModel,
          contents: prompt,
          config: {
            abortSignal,
            systemInstruction:
              'Bạn là cố vấn tài chính gia đình tại Việt Nam. Luôn trả về JSON đúng schema dựa trên số liệu dự báo đã tính, không bịa đặt con số ngoài dữ liệu được cung cấp.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                headline: { type: Type.STRING },
                overallTrend: { type: Type.STRING },
                monthlyNotes: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      month: { type: Type.STRING },
                      focus: { type: Type.STRING },
                      advice: { type: Type.STRING },
                    },
                    required: ['month', 'focus', 'advice'],
                  },
                },
                savingActions: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
              },
              required: ['headline', 'overallTrend', 'monthlyNotes', 'savingActions'],
            },
          },
        })
      );

      const parsed = safeParseGeminiJson<{
        headline?: string;
        overallTrend?: string;
        monthlyNotes?: { month?: string; focus?: string; advice?: string }[];
        savingActions?: string[];
      }>(response.text);

      const validatedForecast = SpendingForecastOutputSchema.safeParse({
        headline: String(parsed.headline || '').trim(),
        overallTrend: String(parsed.overallTrend || '').trim(),
        monthlyNotes: Array.isArray(parsed.monthlyNotes)
          ? parsed.monthlyNotes.slice(0, 3).map((n, idx) => ({
              month: String(n.month || forecastMonths[idx]?.month || '').trim(),
              focus: String(n.focus || 'Theo dõi dòng tiền').trim(),
              advice: String(n.advice || '').trim(),
            }))
          : [],
        savingActions: Array.isArray(parsed.savingActions)
          ? parsed.savingActions
              .slice(0, 3)
              .map((a) => String(a || '').trim())
              .filter(Boolean)
          : [],
      });

      if (!validatedForecast.success) {
        return res
          .status(502)
          .json(
            buildApiError(
              'GEMINI_INVALID_OUTPUT',
              'Phản hồi dự báo từ Gemini AI chưa đầy đủ cấu trúc. Vui lòng thử lại.'
            )
          );
      }

      return res.json({
        ok: true,
        forecastInsights: validatedForecast.data,
      });
    } catch (err) {
      console.error('[AI Spending Forecast Error]', err);
      const mapped = mapGeminiUpstreamError(
        err,
        'Không thể kết nối Gemini AI để nhận xét dự báo 3 tháng. Vui lòng thử lại sau.'
      );
      return res.status(mapped.status).json(mapped.body);
    }
  });

  // 5. POST /skyone-strategy — Cross-App Strategy (SKYONE Prepayment vs GOLD vs FINANCE Cash)
  router.post('/skyone-strategy', async (req, res) => {
    const parsedReq = SkyOneStrategyRequestSchema.safeParse(req.body);
    if (!parsedReq.success) {
      return res.status(400).json(formatZodApiError(parsedReq.error));
    }

    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json(
        buildApiError(
          'AI_NOT_CONFIGURED',
          'Chưa cấu hình GEMINI_API_KEY trên máy chủ. Vui lòng thiết lập khóa API trong Settings > Secrets.'
        )
      );
    }

    try {
      const d = parsedReq.data;
      const prompt = `Bạn là Giám đốc Hoạch định Gia sản (Private Wealth Strategist) tư vấn cho gia đình về bài toán phân bổ vốn liên thông 4 Sub-App HOME MONI.

Số liệu thực tế hiện tại:
- Khoản vay BĐS (${d.projectName}): Dư nợ còn lại ${d.remainingBalanceVnd.toLocaleString('vi-VN')} đ | Lãi suất hiện tại ${d.currentInterestRatePct}%/năm | Lãi thả nổi dự kiến ${d.projectedFloatingRatePct}%/năm | Còn ${d.remainingMonths} tháng | Đóng hàng tháng ~${d.monthlyPaymentVnd.toLocaleString('vi-VN')} đ | Phí phạt trả gốc trước hạn hiện hành ${d.prepaymentPenaltyPct}%.
- Sức khỏe tín dụng: DTI ${d.dtiPct.toFixed(1)}% | Vốn chủ sở hữu Equity ${d.equityPct.toFixed(1)}%.
- Thanh khoản tiền mặt (FINANCE): Số dư ví/ngân hàng ròng ${d.liquidCashVnd.toLocaleString('vi-VN')} đ | Thặng dư dòng tiền tháng ~${d.monthlyNetSurplusVnd.toLocaleString('vi-VN')} đ.
- Kho Tích Sản Vàng (GOLD): Tổng ${d.goldTotalChi.toFixed(2)} chỉ | Định giá bán ngay (Bid) ${d.goldBidValueVnd.toLocaleString('vi-VN')} đ | Lãi/lỗ chưa chốt ${d.goldUnrealizedPnlVnd.toLocaleString('vi-VN')} đ.
- Dự toán Nội thất bàn giao Q3/2027 (INTERIOR): Còn cần chuẩn bị ${d.interiorBudgetRemainingVnd.toLocaleString('vi-VN')} đ.
- Số vốn dự kiến cân nhắc hành động: ${d.targetExtraPrepayVnd.toLocaleString('vi-VN')} đ.

Hãy phân tích rõ ràng, sắc bén bằng tiếng Việt và trả về JSON:
- recommendedAction: Chọn 1 trong 4: "PREPAY_SKYONE", "HOLD_GOLD_AND_CASH", "HYBRID_SPLIT", "RESERVE_FOR_INTERIOR".
- headline: 1 câu kết luận chiến lược rõ ràng.
- rationale: 2-3 câu giải thích lý do dựa trực tiếp trên chênh lệch lãi vay + phí phạt vs thanh khoản vàng & nhu cầu nội thất Q3/2027.
- allocationPlan: Mảng 3 phương án phân bổ cụ thể (bucket, amountVnd, reason).
- riskWarnings: Mảng 2-3 lưu ý rủi ro (DTI, lãi thả nổi, trượt giá nội thất hoặc chênh lệch mua-bán vàng).
- nextStepChecklist: Mảng 3 bước hành động cụ thể trong 30-90 ngày tới.`;

      const response = await withAbortableTimeout(GEMINI_TEXT_TIMEOUT_MS, (abortSignal) =>
        ai.models.generateContent({
          model: geminiModel,
          contents: prompt,
          config: {
            abortSignal,
            systemInstruction:
              'Bạn là cố vấn tài chính gia đình chuyên nghiệp tại Việt Nam. Luôn trả JSON đúng schema, bám chặt con số được cung cấp, tuyệt đối không bịa thêm tài sản không có.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                recommendedAction: {
                  type: Type.STRING,
                  enum: [
                    'PREPAY_SKYONE',
                    'HOLD_GOLD_AND_CASH',
                    'HYBRID_SPLIT',
                    'RESERVE_FOR_INTERIOR',
                  ],
                },
                headline: { type: Type.STRING },
                rationale: { type: Type.STRING },
                allocationPlan: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      bucket: { type: Type.STRING },
                      amountVnd: { type: Type.NUMBER },
                      reason: { type: Type.STRING },
                    },
                    required: ['bucket', 'amountVnd', 'reason'],
                  },
                },
                riskWarnings: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                nextStepChecklist: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
              },
              required: [
                'recommendedAction',
                'headline',
                'rationale',
                'allocationPlan',
                'riskWarnings',
                'nextStepChecklist',
              ],
            },
          },
        })
      );

      const parsed = safeParseGeminiJson<Record<string, unknown>>(response.text);
      const validated = SkyOneStrategyOutputSchema.safeParse({
        recommendedAction: parsed.recommendedAction,
        headline: typeof parsed.headline === 'string' ? parsed.headline.trim() : '',
        rationale: typeof parsed.rationale === 'string' ? parsed.rationale.trim() : '',
        allocationPlan: Array.isArray(parsed.allocationPlan)
          ? parsed.allocationPlan
              .filter((p): p is Record<string, unknown> => Boolean(p && typeof p === 'object'))
              .map((p) => ({
                bucket: String(p.bucket || '').trim(),
                amountVnd: Math.max(0, Math.round(Number(p.amountVnd) || 0)),
                reason: String(p.reason || '').trim(),
              }))
          : [],
        riskWarnings: Array.isArray(parsed.riskWarnings)
          ? parsed.riskWarnings.map((w) => String(w || '').trim()).filter(Boolean)
          : [],
        nextStepChecklist: Array.isArray(parsed.nextStepChecklist)
          ? parsed.nextStepChecklist.map((s) => String(s || '').trim()).filter(Boolean)
          : [],
      });
      if (!validated.success) {
        return res
          .status(502)
          .json(
            buildApiError(
              'GEMINI_INVALID_OUTPUT',
              'Phản hồi chiến lược SKYONE từ Gemini AI chưa hợp lệ.'
            )
          );
      }

      return res.json({
        ok: true,
        source: 'gemini',
        strategy: validated.data,
      });
    } catch (err) {
      console.error('[AI SkyOne Strategy Error]', err);
      const mapped = mapGeminiUpstreamError(
        err,
        'Không thể tạo phân tích chiến lược SKYONE bằng Gemini AI lúc này.'
      );
      return res.status(mapped.status).json(mapped.body);
    }
  });

  // 6. POST /cfo-chat — Grounded Household AI CFO Q&A (Interactions API)
  router.post('/cfo-chat', async (req, res) => {
    const parsedReq = CfoChatRequestSchema.safeParse(req.body);
    if (!parsedReq.success) {
      return res.status(400).json(formatZodApiError(parsedReq.error));
    }

    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        ...buildApiError(
          'AI_NOT_CONFIGURED',
          'Chưa cấu hình GEMINI_API_KEY, dùng bộ phân tích tài chính nội bộ.',
          { fallbackAvailable: true }
        ),
        source: 'fallback',
        reason: 'GEMINI_API_KEY_NOT_CONFIGURED',
      });
    }

    try {
      const { question, monthLabel, perspectiveLabel, history, snapshot, whatIf } =
        parsedReq.data;

      const historyLines =
        history.length > 0
          ? history
              .map((h) => `${h.role === 'user' ? 'Gia đình' : 'AI CFO'}: ${h.text}`)
              .join('\n')
          : 'Chưa có lượt hỏi trước.';

      const whatIfBlock = whatIf
        ? `\nKịch bản What-if đang bật mô phỏng:
- Điều chỉnh chi tiêu tháng: ${whatIf.expenseDeltaPct >= 0 ? '+' : ''}${whatIf.expenseDeltaPct}%
- Thu nhập cộng/trừ thêm: ${whatIf.incomeDeltaVnd.toLocaleString('vi-VN')} đ/tháng
- Trả trước gốc ${snapshot.skyoneProjectName}: ${whatIf.extraSkyOnePrepayVnd.toLocaleString('vi-VN')} đ
- Chốt lời Vàng 9999: ${whatIf.sellGoldChi} chỉ
- Stress lãi suất thả nổi: ${whatIf.floatingRateStressPct}%/năm
- Thặng dư dự kiến sau mô phỏng: ${whatIf.projectedMonthlySurplusVnd.toLocaleString('vi-VN')} đ/tháng (${whatIf.projectedSavingsRatePct}%)
- Lãi vay tiết kiệm ước tính/năm: ${whatIf.skyoneAnnualInterestSavedVnd.toLocaleString('vi-VN')} đ (rút ngắn ~${whatIf.skyoneMonthsSavedEst} tháng)
- Độ phủ vốn Nội thất Q3/2027: ${whatIf.interiorFundingCoveragePct}%
- Đánh giá hệ thống: ${whatIf.summaryVerdict}`
        : '';

      const prompt = `Ngữ cảnh tài chính thực tế của gia đình (${monthLabel} · Góc nhìn: ${perspectiveLabel}):
1. TỔNG QUAN TÀI SẢN (4 Sub-App):
- Tổng gia sản ròng hợp nhất: ${snapshot.totalHouseholdNetWorthVnd.toLocaleString('vi-VN')} đ
- Tiền mặt & ví ròng (FINANCE): ${snapshot.liquidCashVnd.toLocaleString('vi-VN')} đ | Nợ thẻ/ngắn hạn: ${snapshot.shortTermDebtVnd.toLocaleString('vi-VN')} đ
- Dòng tiền kỳ này: Thu ${snapshot.monthlyIncomeVnd.toLocaleString('vi-VN')} đ | Chi ${snapshot.monthlyExpenseVnd.toLocaleString('vi-VN')} đ | Tỷ lệ tiết kiệm ${snapshot.savingsRatePct}%
- Top danh mục chi: ${snapshot.topCategories.map((c) => `${c.name} (${c.percentage}%, ${c.amount.toLocaleString('vi-VN')} đ)`).join(', ') || 'Chưa có'}

2. KHO VÀNG 9999 (GOLD):
- Tổng nắm giữ: ${snapshot.goldTotalChi.toFixed(2)} chỉ | Giá trị bán ngay (Bid): ${snapshot.goldBidValueVnd.toLocaleString('vi-VN')} đ | Lãi/lỗ chưa chốt: ${snapshot.goldUnrealizedPnlVnd.toLocaleString('vi-VN')} đ

3. KHOẢN VAY BĐS (${snapshot.skyoneProjectName} - SKYONE):
- Dư nợ còn lại: ${snapshot.skyoneRemainingDebtVnd.toLocaleString('vi-VN')} đ | Lãi hiện hành: ${snapshot.skyoneCurrentRatePct}% | Lãi thả nổi dự kiến: ${snapshot.skyoneFloatingRatePct}%
- Còn ${snapshot.skyoneRemainingMonths} tháng | Kỳ đóng hàng tháng ~${snapshot.skyoneMonthlyPaymentVnd.toLocaleString('vi-VN')} đ | DTI: ${snapshot.skyoneDtiPct.toFixed(1)}%

4. NỘI THẤT Q3/2027 (${snapshot.interiorScenarioLabel} - INTERIOR):
- Dự toán còn cần chuẩn bị: ${snapshot.interiorRemainingBudgetVnd.toLocaleString('vi-VN')} đ${whatIfBlock}

Lịch sử trao đổi gần đây:
${historyLines}

Câu hỏi mới của 2 vợ chồng:
"${question}"`;

      const interaction = await withAbortableTimeout(GEMINI_TEXT_TIMEOUT_MS, (abortSignal) =>
        ai.interactions.create(
          {
            model: geminiModel,
            input: prompt,
            system_instruction:
              'Bạn là AI CFO riêng của một cặp vợ chồng trẻ tại Việt Nam. Hãy trả lời súc tích, thân thiện, thực tế bằng tiếng Việt dựa chính xác trên số liệu 4 phân hệ được cung cấp. Tuyệt đối không bịa thêm tài sản hay số tiền không có trong ngữ cảnh. Trả về JSON đúng schema gồm: answer (2-4 câu súc tích đi thẳng trọng tâm), keyMetrics (2-3 thẻ số nổi bật ngắn gọn), actionSteps (1-3 bước hành động cụ thể trong 30 ngày tới), followUpQuestions (2 câu hỏi gợi ý tiếp theo).',
            store: false,
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: {
                type: 'object',
                properties: {
                  answer: { type: 'string' },
                  keyMetrics: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        label: { type: 'string' },
                        value: { type: 'string' },
                        tone: { type: 'string', enum: ['positive', 'warning', 'neutral'] },
                      },
                      required: ['label', 'value'],
                    },
                  },
                  actionSteps: {
                    type: 'array',
                    items: { type: 'string' },
                  },
                  followUpQuestions: {
                    type: 'array',
                    items: { type: 'string' },
                  },
                },
                required: ['answer', 'keyMetrics', 'actionSteps', 'followUpQuestions'],
              },
            },
          },
          { signal: abortSignal }
        )
      );

      const rawOutputText = interaction.output_text;
      const parsed = safeParseGeminiJson<Record<string, unknown>>(rawOutputText);
      const validated = CfoChatOutputSchema.safeParse({
        answer: typeof parsed.answer === 'string' ? parsed.answer.trim() : '',
        keyMetrics: Array.isArray(parsed.keyMetrics)
          ? parsed.keyMetrics
              .filter((m): m is Record<string, unknown> => Boolean(m && typeof m === 'object'))
              .slice(0, 4)
              .map((m) => ({
                label: String(m.label || '').trim(),
                value: String(m.value || '').trim(),
                tone:
                  m.tone === 'positive' || m.tone === 'warning' ? m.tone : ('neutral' as const),
              }))
              .filter((m) => m.label && m.value)
          : [],
        actionSteps: Array.isArray(parsed.actionSteps)
          ? parsed.actionSteps
              .map((s) => String(s || '').trim())
              .filter(Boolean)
              .slice(0, 4)
          : [],
        followUpQuestions: Array.isArray(parsed.followUpQuestions)
          ? parsed.followUpQuestions
              .map((q) => String(q || '').trim())
              .filter(Boolean)
              .slice(0, 3)
          : [],
      });

      if (!validated.success) {
        throw new GeminiInvalidJsonError('Phản hồi từ AI CFO chưa đầy đủ cấu trúc.');
      }

      return res.json({
        ok: true,
        source: 'gemini',
        reply: validated.data,
      });
    } catch (err) {
      console.error('[AI CFO Chat Error]', err);
      const mapped = mapGeminiUpstreamError(
        err,
        'Không thể kết nối AI CFO lúc này. Vui lòng thử lại sau.'
      );
      return res.status(mapped.status).json(mapped.body);
    }
  });

  return router;
}

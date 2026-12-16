import { Type, type GoogleGenAI } from '@google/genai';
import { Router } from 'express';
import {
  ScanBoqQuoteOutputSchema,
  ScanBoqQuoteRequestSchema,
  ScanGoldInvoiceOutputSchema,
  ScanGoldInvoiceRequestSchema,
  ScanLoanStatementOutputSchema,
  ScanLoanStatementRequestSchema,
  ScanReceiptOutputSchema,
  ScanReceiptRequestSchema,
  buildApiError,
  formatZodApiError,
} from '../lib/apiSchemas';
import {
  GEMINI_VISION_TIMEOUT_MS,
  GeminiInvalidJsonError,
  mapGeminiUpstreamError,
  safeParseGeminiJson,
  withAbortableTimeout,
} from './geminiService';

export interface AiRouterContext {
  getGeminiClient: () => GoogleGenAI | null;
  geminiModel: string;
}

export function createAiVisionRouter({ getGeminiClient, geminiModel }: AiRouterContext): Router {
  const router = Router();

  // 1. POST /scan-receipt — Multimodal Receipt OCR + Itemized Split Suggestions
  router.post('/scan-receipt', async (req, res) => {
    const parsedReq = ScanReceiptRequestSchema.safeParse(req.body);
    if (!parsedReq.success) {
      return res.status(400).json(formatZodApiError(parsedReq.error));
    }

    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        ...buildApiError(
          'AI_NOT_CONFIGURED',
          'Chưa cấu hình GEMINI_API_KEY trên máy chủ, chuyển sang chế độ mẫu.',
          { fallbackAvailable: true }
        ),
        source: 'fallback',
        reason: 'GEMINI_API_KEY_NOT_CONFIGURED',
      });
    }

    try {
      const { imageBase64, mimeType, categories } = parsedReq.data;

      const categoryList = categories
        .filter((c) => c.type === 'EXPENSE')
        .map((c) => `- "${c.id}": ${c.name}`)
        .join('\n');

      const prompt = `Bạn là chuyên gia kế toán gia đình Việt Nam cho HOME MONI.
Hãy đọc ảnh hóa đơn/biên lai đính kèm và trích xuất thông tin tài chính chuẩn xác:
- amount: Tổng số tiền thanh toán cuối cùng (số nguyên dương VNĐ).
- date: Ngày thanh toán YYYY-MM-DD (nếu thiếu năm thì dùng năm hiện tại).
- merchantName: Tên cửa hàng/nhà hàng/siêu thị.
- suggestedCategoryId: Chọn mã ID phù hợp nhất từ danh sách danh mục sau:
${categoryList || '- "cat_expense_food": Ăn uống\n- "cat_expense_shopping": Mua sắm\n- "cat_expense_transport": Đi lại\n- "cat_expense_bills": Hóa đơn\n- "cat_expense_health": Sức khỏe\n- "cat_expense_rent": Tiền nhà\n- "cat_expense_entertainment": Giải trí\n- "cat_expense_other": Chi phí khác'}
- items: Danh sách các mặt hàng chính nếu đọc được (tên món, giá tiền VNĐ, và gợi ý suggestedCategoryId cho từng món để người dùng có thể tách hóa đơn).
- notes: Tóm tắt ngắn gọn bằng tiếng Việt.
- confidence: Độ tin cậy từ 0.0 đến 1.0.`;

      const response = await withAbortableTimeout(GEMINI_VISION_TIMEOUT_MS, (abortSignal) =>
        ai.models.generateContent({
          model: geminiModel,
          contents: [
            {
              role: 'user',
              parts: [
                {
                  inlineData: {
                    mimeType,
                    data: imageBase64,
                  },
                },
                { text: prompt },
              ],
            },
          ],
          config: {
            abortSignal,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                amount: { type: Type.NUMBER },
                date: { type: Type.STRING },
                merchantName: { type: Type.STRING },
                suggestedCategoryId: { type: Type.STRING },
                notes: { type: Type.STRING },
                confidence: { type: Type.NUMBER },
                items: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      name: { type: Type.STRING },
                      price: { type: Type.NUMBER },
                      suggestedCategoryId: { type: Type.STRING },
                    },
                    required: ['name', 'price'],
                  },
                },
              },
              required: ['amount', 'date', 'merchantName', 'suggestedCategoryId', 'confidence'],
            },
          },
        })
      );

      const parsed = safeParseGeminiJson<Record<string, unknown>>(response.text);
      const normalizedDate =
        typeof parsed.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(parsed.date.trim())
          ? parsed.date.trim()
          : new Date().toISOString().slice(0, 10);
      const rawItems = Array.isArray(parsed.items)
        ? parsed.items
            .filter((item): item is Record<string, unknown> =>
              Boolean(item && typeof item === 'object')
            )
            .map((item) => ({
              name: String(item.name || 'Mặt hàng').trim() || 'Mặt hàng',
              price: Math.max(0, Math.round(Number(item.price) || 0)),
              ...(typeof item.suggestedCategoryId === 'string' && item.suggestedCategoryId.trim()
                ? { suggestedCategoryId: item.suggestedCategoryId.trim() }
                : {}),
            }))
        : [];
      const validated = ScanReceiptOutputSchema.safeParse({
        amount: Math.round(Math.abs(Number(parsed.amount) || 0)),
        date: normalizedDate,
        merchantName:
          typeof parsed.merchantName === 'string' && parsed.merchantName.trim()
            ? parsed.merchantName.trim()
            : 'Hóa đơn tiêu dùng',
        suggestedCategoryId:
          typeof parsed.suggestedCategoryId === 'string' && parsed.suggestedCategoryId.trim()
            ? parsed.suggestedCategoryId.trim()
            : 'cat_expense_food',
        items: rawItems,
        notes: typeof parsed.notes === 'string' ? parsed.notes.trim() : '',
        confidence: Math.min(1, Math.max(0, Number(parsed.confidence) || 0.9)),
      });
      if (!validated.success) {
        throw new GeminiInvalidJsonError(
          'Kết quả OCR hóa đơn thiếu số tiền hoặc thông tin hợp lệ.'
        );
      }
      return res.json({
        ok: true,
        source: 'gemini',
        result: validated.data,
      });
    } catch (err) {
      console.error('[AI Scan Receipt Error]', err);
      const mapped = mapGeminiUpstreamError(err, 'Không thể bóc tách hóa đơn bằng Gemini AI.');
      return res.status(mapped.status).json(mapped.body);
    }
  });

  // 2. POST /scan-gold-invoice — Multimodal Vietnamese Gold Invoice / Certificate OCR
  router.post('/scan-gold-invoice', async (req, res) => {
    const parsedReq = ScanGoldInvoiceRequestSchema.safeParse(req.body);
    if (!parsedReq.success) {
      return res.status(400).json(formatZodApiError(parsedReq.error));
    }

    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        ...buildApiError('AI_NOT_CONFIGURED', 'Chưa cấu hình GEMINI_API_KEY trên máy chủ.', {
          fallbackAvailable: true,
        }),
        source: 'fallback',
        reason: 'GEMINI_API_KEY_NOT_CONFIGURED',
      });
    }

    try {
      const { imageBase64, mimeType } = parsedReq.data;

      const prompt = `Bạn là chuyên gia kiểm định và kế toán vàng vật chất Việt Nam cho HOME MONI.
Hãy đọc ảnh hóa đơn mua vàng / giấy đảm bảo vàng đính kèm (PNJ, SJC, DOJI, Bảo Tín Minh Châu, Phú Quý, Mi Hồng...) và trích xuất thông tin chuẩn xác:
- category: Chọn 1 trong 5 mã: "NHAN_9999" (nhẫn tròn trơn 9999/24K/ép vỉ), "SJC_BAR" (vàng miếng SJC), "GOLD_24K_JEWELRY" (trang sức 24K/9999), "GOLD_18K" (vàng 18K/750/610), "DIGITAL_GOLD" (vàng tích lũy eGold).
- brand: Thương hiệu / quy cách ngắn gọn (VD: "PNJ Nhẫn trơn 9999", "SJC Miếng 1 lượng", "DOJI Hưng Thịnh Vượng").
- purchaseDate: Ngày mua định dạng YYYY-MM-DD (nếu thiếu dùng ngày hôm nay ${new Date().toISOString().slice(0, 10)}).
- quantityChi: Tổng khối lượng quy đổi ra ĐƠN VỊ CHỈ (số dương, 1 lượng = 10 chỉ, 1 phân = 0.1 chỉ, 3.75 gram = 1 chỉ).
- unitBuyPricePerChi: Đơn giá mua thực tế cho 1 CHỈ (VNĐ, số nguyên dương; nếu hóa đơn ghi giá 1 lượng thì chia 10; nếu chỉ có thành tiền chưa công thì chia cho quantityChi).
- makingFee: Tổng tiền công / phí gia công / phí ép vỉ (VNĐ, số nguyên >= 0, mặc định 0 nếu không tách riêng).
- serialNumber: Số seri vỉ / miếng vàng nếu có in trên giấy (chuỗi rỗng nếu không có).
- certificateCode: Mã hóa đơn / số phiếu / số giấy đảm bảo (chuỗi rỗng nếu không có).
- storeName: Tên cửa hàng / chi nhánh tiệm vàng (chuỗi rỗng nếu không rõ).
- purityLabel: Tuổi vàng / hàm lượng (VD: "999.9 (24K)", "99.99%", "750 (18K)").
- invoiceNote: Ghi chú ngắn gọn tiếng Việt tóm tắt quy cách/tình trạng vỉ.
- confidence: Độ tin cậy từ 0.0 đến 1.0.`;

      const response = await withAbortableTimeout(GEMINI_VISION_TIMEOUT_MS, (abortSignal) =>
        ai.models.generateContent({
          model: geminiModel,
          contents: [
            {
              role: 'user',
              parts: [
                {
                  inlineData: {
                    mimeType,
                    data: imageBase64,
                  },
                },
                { text: prompt },
              ],
            },
          ],
          config: {
            abortSignal,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                category: { type: Type.STRING },
                brand: { type: Type.STRING },
                purchaseDate: { type: Type.STRING },
                quantityChi: { type: Type.NUMBER },
                unitBuyPricePerChi: { type: Type.NUMBER },
                makingFee: { type: Type.NUMBER },
                serialNumber: { type: Type.STRING },
                certificateCode: { type: Type.STRING },
                storeName: { type: Type.STRING },
                purityLabel: { type: Type.STRING },
                invoiceNote: { type: Type.STRING },
                confidence: { type: Type.NUMBER },
              },
              required: [
                'category',
                'brand',
                'purchaseDate',
                'quantityChi',
                'unitBuyPricePerChi',
                'confidence',
              ],
            },
          },
        })
      );

      const parsed = safeParseGeminiJson<Record<string, unknown>>(response.text);
      const allowedCategories = new Set([
        'NHAN_9999',
        'SJC_BAR',
        'GOLD_24K_JEWELRY',
        'GOLD_18K',
        'DIGITAL_GOLD',
      ]);
      const category =
        typeof parsed.category === 'string' && allowedCategories.has(parsed.category)
          ? parsed.category
          : 'NHAN_9999';
      const rawQty = Number(parsed.quantityChi);
      const rawUnitPrice = Number(parsed.unitBuyPricePerChi);
      const rawMakingFee = Number(parsed.makingFee);

      const validated = ScanGoldInvoiceOutputSchema.safeParse({
        category,
        brand: String(parsed.brand || 'Nhẫn trơn 9999').trim(),
        purchaseDate:
          typeof parsed.purchaseDate === 'string' &&
          /^\d{4}-\d{2}-\d{2}$/.test(parsed.purchaseDate)
            ? parsed.purchaseDate
            : new Date().toISOString().slice(0, 10),
        quantityChi: Number.isFinite(rawQty) && rawQty > 0 ? Math.round(rawQty * 1000) / 1000 : 0,
        unitBuyPricePerChi:
          Number.isFinite(rawUnitPrice) && rawUnitPrice > 0 ? Math.round(rawUnitPrice) : 0,
        makingFee: Number.isFinite(rawMakingFee) && rawMakingFee > 0 ? Math.round(rawMakingFee) : 0,
        serialNumber: typeof parsed.serialNumber === 'string' ? parsed.serialNumber.trim() : '',
        certificateCode:
          typeof parsed.certificateCode === 'string' ? parsed.certificateCode.trim() : '',
        storeName: typeof parsed.storeName === 'string' ? parsed.storeName.trim() : '',
        purityLabel: typeof parsed.purityLabel === 'string' ? parsed.purityLabel.trim() : '',
        invoiceNote: typeof parsed.invoiceNote === 'string' ? parsed.invoiceNote.trim() : '',
        confidence: Math.min(1, Math.max(0, Number(parsed.confidence) || 0.85)),
      });

      if (!validated.success) {
        throw new GeminiInvalidJsonError(
          'Hóa đơn vàng không trích xuất được khối lượng hoặc đơn giá hợp lệ.'
        );
      }

      return res.json({
        ok: true,
        source: 'gemini',
        result: validated.data,
      });
    } catch (err) {
      console.error('[AI Scan Gold Invoice Error]', err);
      const mapped = mapGeminiUpstreamError(err, 'Không thể đọc hóa đơn vàng lúc này.');
      return res.status(mapped.status).json(mapped.body);
    }
  });

  // 3. POST /scan-loan-statement — SKYONE BIDV Loan Statement / Interest Rate Notice OCR
  router.post('/scan-loan-statement', async (req, res) => {
    const parsedReq = ScanLoanStatementRequestSchema.safeParse(req.body);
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
      const { imageBase64, mimeType, currentPeriodHint, currentBalanceVnd } = parsedReq.data;

      const prompt = `Bạn là chuyên gia tín dụng bất động sản ngân hàng BIDV Việt Nam cho hệ thống HOME MONI (căn hộ Phú Đông SKYONE).
Hãy đọc ảnh/PDF thông báo thu nợ gốc lãi, sao kê vay hoặc thông báo điều chỉnh lãi suất đính kèm và trích xuất chính xác JSON:
- documentType: Chọn 1 trong 3: "PAYMENT_RECEIPT" (biên lai/thông báo thu nợ kỳ), "RATE_ADJUSTMENT" (thông báo đổi lãi suất thả nổi/ưu đãi), "DISBURSEMENT" (giải ngân mới).
- period: Số thứ tự kỳ trả nợ nếu đọc được (số nguyên dương; nếu không rõ dùng gợi ý kỳ hiện tại ${currentPeriodHint ?? 1}).
- paymentDate: Ngày thu nợ / ngày chứng từ dạng YYYY-MM-DD (mặc định ${new Date().toISOString().slice(0, 10)}).
- principalPaidVnd: Tiền gốc đã thu/phải thu trong kỳ (VNĐ, số nguyên >= 0).
- interestPaidVnd: Tiền lãi đã thu/phải thu trong kỳ (VNĐ, số nguyên >= 0).
- totalPaidVnd: Tổng tiền gốc + lãi thu trong kỳ (VNĐ, số nguyên >= 0).
- newInterestRatePct: Lãi suất áp dụng (%/năm, VD: 8.5 hoặc 10.2; đặt 0 nếu không đề cập).
- effectiveFromDate: Ngày hiệu lực lãi suất mới dạng YYYY-MM-DD (chuỗi rỗng nếu không đề cập).
- remainingBalanceVnd: Dư nợ gốc còn lại sau kỳ (VNĐ, số nguyên >= 0; gợi ý hiện tại ${currentBalanceVnd ?? 0}).
- bankNote: Tóm tắt ngắn gọn nội dung chứng từ bằng tiếng Việt (tối đa 160 ký tự).
- confidence: Độ tin cậy từ 0.0 đến 1.0.`;

      const response = await withAbortableTimeout(GEMINI_VISION_TIMEOUT_MS, (abortSignal) =>
        ai.models.generateContent({
          model: geminiModel,
          contents: [
            {
              role: 'user',
              parts: [
                {
                  inlineData: {
                    mimeType,
                    data: imageBase64,
                  },
                },
                { text: prompt },
              ],
            },
          ],
          config: {
            abortSignal,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                documentType: {
                  type: Type.STRING,
                  enum: ['PAYMENT_RECEIPT', 'RATE_ADJUSTMENT', 'DISBURSEMENT'],
                },
                period: { type: Type.INTEGER },
                paymentDate: { type: Type.STRING },
                principalPaidVnd: { type: Type.NUMBER },
                interestPaidVnd: { type: Type.NUMBER },
                totalPaidVnd: { type: Type.NUMBER },
                newInterestRatePct: { type: Type.NUMBER },
                effectiveFromDate: { type: Type.STRING },
                remainingBalanceVnd: { type: Type.NUMBER },
                bankNote: { type: Type.STRING },
                confidence: { type: Type.NUMBER },
              },
              required: ['documentType', 'paymentDate', 'bankNote', 'confidence'],
            },
          },
        })
      );

      const parsed = safeParseGeminiJson<Record<string, unknown>>(response.text);
      const principalPaidVnd = Math.max(0, Math.round(Number(parsed.principalPaidVnd) || 0));
      const interestPaidVnd = Math.max(0, Math.round(Number(parsed.interestPaidVnd) || 0));
      const totalPaidVnd =
        Math.max(0, Math.round(Number(parsed.totalPaidVnd) || 0)) ||
        principalPaidVnd + interestPaidVnd;

      const validatedLoan = ScanLoanStatementOutputSchema.safeParse({
        documentType:
          parsed.documentType === 'RATE_ADJUSTMENT' || parsed.documentType === 'DISBURSEMENT'
            ? parsed.documentType
            : 'PAYMENT_RECEIPT',
        period: Math.max(1, Math.round(Number(parsed.period) || currentPeriodHint || 1)),
        paymentDate:
          typeof parsed.paymentDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(parsed.paymentDate)
            ? parsed.paymentDate
            : new Date().toISOString().slice(0, 10),
        principalPaidVnd,
        interestPaidVnd,
        totalPaidVnd,
        newInterestRatePct: Math.max(
          0,
          Math.round((Number(parsed.newInterestRatePct) || 0) * 100) / 100
        ),
        effectiveFromDate:
          typeof parsed.effectiveFromDate === 'string' &&
          /^\d{4}-\d{2}-\d{2}$/.test(parsed.effectiveFromDate)
            ? parsed.effectiveFromDate
            : '',
        remainingBalanceVnd: Math.max(0, Math.round(Number(parsed.remainingBalanceVnd) || 0)),
        bankNote: String(parsed.bankNote || 'Chứng từ khoản vay BIDV SKYONE').trim(),
        confidence: Math.min(1, Math.max(0, Number(parsed.confidence) || 0.85)),
      });

      if (!validatedLoan.success) {
        return res
          .status(502)
          .json(
            buildApiError(
              'GEMINI_INVALID_OUTPUT',
              'Dữ liệu chứng từ khoản vay từ Gemini AI chưa hợp lệ.'
            )
          );
      }

      return res.json({
        ok: true,
        source: 'gemini',
        result: validatedLoan.data,
      });
    } catch (err) {
      console.error('[AI Scan Loan Statement Error]', err);
      const mapped = mapGeminiUpstreamError(
        err,
        'Không thể đọc thông báo khoản vay BIDV bằng Gemini AI lúc này.'
      );
      return res.status(mapped.status).json(mapped.body);
    }
  });

  // 4. POST /scan-boq-quote — INTERIOR Contractor BOQ Quotation OCR & Variance Comparison
  router.post('/scan-boq-quote', async (req, res) => {
    const parsedReq = ScanBoqQuoteRequestSchema.safeParse(req.body);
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
      const { imageBase64, mimeType, scenarioName, existingItems } = parsedReq.data;
      const refLines = existingItems
        .slice(0, 40)
        .map(
          (item) =>
            `- ${item.name} [phòng=${item.roomId}]: dự toán ${item.estimatedVnd.toLocaleString('vi-VN')} đ`
        )
        .join('\n');

      const prompt = `Bạn là Kỹ sư QS Dự toán Nội thất căn hộ chung cư Việt Nam (phương án "${scenarioName}").
Hãy đọc ảnh/PDF báo giá thi công nội thất đính kèm và bóc tách từng hạng mục chuẩn xác để đối chiếu với dự toán hiện tại:

Danh mục dự toán hiện tại của gia đình:
${refLines || 'Chưa có danh mục tham chiếu'}

Yêu cầu trích xuất JSON:
- vendorName: Tên đơn vị/xưởng thi công (nếu thấy trên báo giá).
- quoteDate: Ngày báo giá dạng YYYY-MM-DD (mặc định ${new Date().toISOString().slice(0, 10)}).
- totalQuotedVnd: Tổng giá trị báo giá (VNĐ, số nguyên >= 0).
- summaryNote: 1-2 câu nhận xét ngắn về mặt bằng giá, vật liệu (MDF An Cường/Picomat/phụ kiện...) và chênh lệch so với dự toán.
- confidence: Độ tin cậy từ 0.0 đến 1.0.
- items: Mảng tối đa 30 hạng mục chính gồm:
  - name: Tên hạng mục rõ ràng bằng tiếng Việt.
  - roomId: Chọn 1 trong các mã phòng chuẩn của mặt bằng căn hộ: "room_living_dining", "room_kitchen", "room_master", "room_05", "room_wc", "room_balcony", "room_corridor", "room_loggia".
  - boqGroup: Chọn 1 trong 3: "WOOD_FURNITURE", "APPLIANCES", "FINISHING_DECOR".
  - unit: Đơn vị tính ("bộ", "md", "m2", "cái", "gói").
  - quantity: Số lượng dương (VD: 1, 2.4, 3.5).
  - unitPriceVnd: Đơn giá VNĐ/đơn vị (số nguyên >= 0).
  - totalVnd: Thành tiền VNĐ (số nguyên >= 0).
  - matchedExistingName: Tên hạng mục dự toán tương ứng nếu khớp (chuỗi rỗng nếu hạng mục mới).
  - varianceVnd: Chênh lệch (báo giá - dự toán; 0 nếu không khớp).`;

      const response = await withAbortableTimeout(GEMINI_VISION_TIMEOUT_MS, (abortSignal) =>
        ai.models.generateContent({
          model: geminiModel,
          contents: [
            {
              role: 'user',
              parts: [
                {
                  inlineData: {
                    mimeType,
                    data: imageBase64,
                  },
                },
                { text: prompt },
              ],
            },
          ],
          config: {
            abortSignal,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                vendorName: { type: Type.STRING },
                quoteDate: { type: Type.STRING },
                totalQuotedVnd: { type: Type.NUMBER },
                summaryNote: { type: Type.STRING },
                confidence: { type: Type.NUMBER },
                items: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      name: { type: Type.STRING },
                      roomId: { type: Type.STRING },
                      boqGroup: {
                        type: Type.STRING,
                        enum: ['WOOD_FURNITURE', 'APPLIANCES', 'FINISHING_DECOR'],
                      },
                      unit: { type: Type.STRING },
                      quantity: { type: Type.NUMBER },
                      unitPriceVnd: { type: Type.NUMBER },
                      totalVnd: { type: Type.NUMBER },
                      matchedExistingName: { type: Type.STRING },
                      varianceVnd: { type: Type.NUMBER },
                    },
                    required: [
                      'name',
                      'roomId',
                      'boqGroup',
                      'unit',
                      'quantity',
                      'unitPriceVnd',
                      'totalVnd',
                    ],
                  },
                },
              },
              required: ['vendorName', 'totalQuotedVnd', 'summaryNote', 'confidence', 'items'],
            },
          },
        })
      );

      const parsed = safeParseGeminiJson<{
        vendorName?: string;
        quoteDate?: string;
        totalQuotedVnd?: number;
        summaryNote?: string;
        confidence?: number;
        items?: Array<Record<string, unknown>>;
      }>(response.text);

      const validGroups = new Set(['WOOD_FURNITURE', 'APPLIANCES', 'FINISHING_DECOR']);
      const roomAliasMap: Record<string, string> = {
        living: 'room_living_dining',
        room_living_dining: 'room_living_dining',
        kitchen: 'room_kitchen',
        room_kitchen: 'room_kitchen',
        master: 'room_master',
        room_master: 'room_master',
        room_master_bedroom: 'room_master',
        room05: 'room_05',
        room_05: 'room_05',
        room_studio_05: 'room_05',
        wc: 'room_wc',
        room_wc: 'room_wc',
        balcony: 'room_balcony',
        room_balcony: 'room_balcony',
        corridor: 'room_corridor',
        room_corridor: 'room_corridor',
        loggia: 'room_loggia',
        room_loggia: 'room_loggia',
        general: 'room_living_dining',
      };
      const normalizedItems = (Array.isArray(parsed.items) ? parsed.items : [])
        .slice(0, 30)
        .map((item) => {
          const qty = Math.max(0.1, Number(item.quantity) || 1);
          const unitPrice = Math.max(0, Math.round(Number(item.unitPriceVnd) || 0));
          const total =
            Math.max(0, Math.round(Number(item.totalVnd) || 0)) || Math.round(qty * unitPrice);
          const group =
            typeof item.boqGroup === 'string' && validGroups.has(item.boqGroup)
              ? item.boqGroup
              : 'WOOD_FURNITURE';
          const rawRoom = String(item.roomId || 'room_living_dining').trim().toLowerCase();
          const mappedRoomId = roomAliasMap[rawRoom] || 'room_living_dining';
          return {
            name: String(item.name || 'Hạng mục báo giá').trim(),
            roomId: mappedRoomId,
            boqGroup: group as 'WOOD_FURNITURE' | 'APPLIANCES' | 'FINISHING_DECOR',
            unit: String(item.unit || 'bộ').trim(),
            quantity: Math.round(qty * 100) / 100,
            unitPriceVnd: unitPrice,
            totalVnd: total,
            matchedExistingName:
              typeof item.matchedExistingName === 'string' ? item.matchedExistingName.trim() : '',
            varianceVnd: Math.round(Number(item.varianceVnd) || 0),
          };
        });

      const computedTotal = normalizedItems.reduce((acc, i) => acc + i.totalVnd, 0);

      const validatedBoq = ScanBoqQuoteOutputSchema.safeParse({
        vendorName: String(parsed.vendorName || 'Nhà thầu nội thất').trim(),
        quoteDate:
          typeof parsed.quoteDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(parsed.quoteDate)
            ? parsed.quoteDate
            : new Date().toISOString().slice(0, 10),
        totalQuotedVnd:
          Math.max(0, Math.round(Number(parsed.totalQuotedVnd) || 0)) || computedTotal,
        summaryNote: String(parsed.summaryNote || '').trim(),
        confidence: Math.min(1, Math.max(0, Number(parsed.confidence) || 0.85)),
        items: normalizedItems,
      });

      if (!validatedBoq.success) {
        return res
          .status(502)
          .json(
            buildApiError(
              'GEMINI_INVALID_OUTPUT',
              'Dữ liệu bóc tách bảng báo giá từ Gemini AI chưa hợp lệ.'
            )
          );
      }

      return res.json({
        ok: true,
        source: 'gemini',
        result: validatedBoq.data,
      });
    } catch (err) {
      console.error('[AI Scan BOQ Quote Error]', err);
      const mapped = mapGeminiUpstreamError(
        err,
        'Không thể bóc tách bảng báo giá nội thất bằng Gemini AI lúc này.'
      );
      return res.status(mapped.status).json(mapped.body);
    }
  });

  return router;
}

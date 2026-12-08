/**
 * @file interiorAiService.ts
 * @description Client bridge cho tuyến Full-Stack AI của Sub-App INTERIOR:
 * - POST /api/ai/scan-boq-quote (OCR báo giá nhà thầu nội thất & đối chiếu lệch giá BOQ)
 */

import { InteriorBoqGroup } from '@/types/finance';
import { postAiJson, readAiFileAsBase64 } from './aiFetch';

export interface ScannedBoqQuoteItem {
  name: string;
  roomId: string;
  boqGroup: Exclude<InteriorBoqGroup, 'DEVELOPER_INCLUDED'>;
  unit: string;
  quantity: number;
  unitPriceVnd: number;
  totalVnd: number;
  matchedExistingName: string;
  varianceVnd: number;
}

export interface ScannedBoqQuoteResult {
  vendorName: string;
  quoteDate: string;
  totalQuotedVnd: number;
  summaryNote: string;
  confidence: number;
  items: ScannedBoqQuoteItem[];
}

export async function scanBoqQuoteWithGemini(
  file: File,
  context: {
    scenarioName: string;
    existingItems: { name: string; roomId: string; estimatedVnd: number }[];
  }
): Promise<ScannedBoqQuoteResult> {
  const { base64: imageBase64, mimeType } = await readAiFileAsBase64(file, {
    allowPdf: true,
    maxDimensionPx: 1800,
    jpegQuality: 0.86,
  });
  const res = await postAiJson('/api/ai/scan-boq-quote', {
    imageBase64,
    mimeType,
    scenarioName: context.scenarioName,
    existingItems: context.existingItems.slice(0, 100),
  });

  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    result?: ScannedBoqQuoteResult;
    message?: string;
    error?: string;
  };

  if (!res.ok || !data.result) {
    throw new Error(
      data.message || data.error || 'Không thể bóc tách bảng báo giá nhà thầu lúc này.'
    );
  }

  return data.result;
}

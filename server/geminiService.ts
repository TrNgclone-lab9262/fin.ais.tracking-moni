import { GoogleGenAI } from '@google/genai';
import { buildApiError } from '../lib/apiSchemas';

export const DEFAULT_GEMINI_MODEL = process.env.GEMINI_MODEL?.trim() || 'gemini-4-hydrogen';
export const GEMINI_TEXT_TIMEOUT_MS = 18_000;
export const GEMINI_VISION_TIMEOUT_MS = 28_000;

let cachedGeminiClient: GoogleGenAI | null = null;
let cachedGeminiApiKey: string | null = null;

export function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    cachedGeminiClient = null;
    cachedGeminiApiKey = null;
    return null;
  }
  if (cachedGeminiClient && cachedGeminiApiKey === apiKey) {
    return cachedGeminiClient;
  }
  cachedGeminiApiKey = apiKey;
  cachedGeminiClient = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
  return cachedGeminiClient;
}

export class GeminiTimeoutError extends Error {
  constructor(timeoutMs: number) {
    super(`GEMINI_TIMEOUT_AFTER_${timeoutMs}MS`);
    this.name = 'GeminiTimeoutError';
  }
}

export class GeminiInvalidJsonError extends Error {
  constructor(detail?: string) {
    super(detail || 'GEMINI_INVALID_JSON_OUTPUT');
    this.name = 'GeminiInvalidJsonError';
  }
}

export function isAbortLikeError(err: unknown): boolean {
  if (!err) return false;
  if (err instanceof GeminiTimeoutError) return true;
  if (err instanceof Error) {
    if (err.name === 'AbortError' || err.name === 'TimeoutError') return true;
    if (/aborted|abortError|timed out|timeout/i.test(err.message)) return true;
  }
  if (typeof err === 'object' && 'name' in err) {
    const name = String((err as { name?: unknown }).name || '');
    if (name === 'AbortError' || name === 'TimeoutError') return true;
  }
  return false;
}

export async function withAbortableTimeout<T>(
  timeoutMs: number,
  task: (abortSignal: AbortSignal) => Promise<T>
): Promise<T> {
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort(new GeminiTimeoutError(timeoutMs));
  }, timeoutMs);

  try {
    return await task(controller.signal);
  } catch (err) {
    if (timedOut || controller.signal.aborted || isAbortLikeError(err)) {
      throw new GeminiTimeoutError(timeoutMs);
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export function safeParseGeminiJson<T = Record<string, unknown>>(
  rawText: string | undefined
): T {
  const trimmed = (rawText || '').trim();
  if (!trimmed) {
    return {} as T;
  }
  try {
    return JSON.parse(trimmed) as T;
  } catch (err) {
    throw new GeminiInvalidJsonError(
      err instanceof Error
        ? `Invalid JSON from Gemini: ${err.message}`
        : 'Invalid JSON from Gemini'
    );
  }
}

export function mapGeminiUpstreamError(
  err: unknown,
  defaultMessage: string
): { status: number; body: ReturnType<typeof buildApiError> } {
  if (err instanceof GeminiTimeoutError || isAbortLikeError(err)) {
    return {
      status: 504,
      body: buildApiError(
        'GEMINI_TIMEOUT',
        'Máy chủ Gemini AI phản hồi quá thời gian cho phép. Vui lòng thử lại sau giây lát.',
        { fallbackAvailable: false }
      ),
    };
  }
  if (err instanceof GeminiInvalidJsonError) {
    return {
      status: 502,
      body: buildApiError(
        'GEMINI_INVALID_OUTPUT',
        'Phản hồi JSON từ Gemini AI chưa hoàn chỉnh. Vui lòng thử lại.',
        { fallbackAvailable: false }
      ),
    };
  }
  const rawMsg = err instanceof Error ? err.message : String(err);
  if (
    rawMsg.includes('403') ||
    rawMsg.includes('PERMISSION_DENIED') ||
    rawMsg.includes('API_KEY_INVALID')
  ) {
    return {
      status: 403,
      body: buildApiError(
        'GEMINI_AUTH_ERROR',
        'Khóa GEMINI_API_KEY không hợp lệ hoặc chưa được cấp quyền. Vui lòng kiểm tra trong Settings > Secrets.',
        { fallbackAvailable: false }
      ),
    };
  }
  if (rawMsg.includes('429') || rawMsg.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      body: buildApiError(
        'GEMINI_RATE_LIMIT',
        'Đã chạm giới hạn lượt gọi Gemini API. Vui lòng thử lại sau ít phút.',
        { fallbackAvailable: false }
      ),
    };
  }
  return {
    status: 502,
    body: buildApiError('GEMINI_REQUEST_FAILED', defaultMessage, {
      fallbackAvailable: false,
    }),
  };
}

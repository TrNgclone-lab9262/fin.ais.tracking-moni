/**
 * @file aiFetch.ts
 * @description Cầu nối gọi API AI thống nhất phía Client:
 * - Tự động đính kèm header `X-Requested-With: HomeMoni-Client` (bảo vệ Same-Origin khi Offline).
 * - Tự động đính kèm `Authorization: Bearer <access_token>` khi Supabase Cloud đang đăng nhập.
 * - Tự động làm mới phiên (`refreshSession`) và thử lại 1 lần nếu nhận HTTP 401 do JWT vừa hết hạn.
 */

import { isSupabaseConfigured, supabase } from './supabaseClient';

export async function readCloudAccessToken(): Promise<string | null> {
  if (!isSupabaseConfigured || !supabase) return null;
  try {
    const { data, error } = await supabase.auth.getSession();
    if (error || !data.session?.access_token) return null;
    return data.session.access_token;
  } catch {
    return null;
  }
}

export async function refreshCloudAccessToken(): Promise<string | null> {
  if (!isSupabaseConfigured || !supabase) return null;
  try {
    const { data, error } = await supabase.auth.refreshSession();
    if (error || !data.session?.access_token) return null;
    return data.session.access_token;
  } catch {
    return null;
  }
}

function buildAuthHeaders(
  token: string | null,
  extraHeaders?: HeadersInit
): Headers {
  const headers = new Headers(extraHeaders);
  if (!headers.has('X-Requested-With')) {
    headers.set('X-Requested-With', 'HomeMoni-Client');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  return headers;
}

export async function fetchWithCloudAuth(
  endpoint: string,
  init: RequestInit = {}
): Promise<Response> {
  const token = await readCloudAccessToken();
  const baseCredentials = init.credentials ?? 'same-origin';
  let res = await fetch(endpoint, {
    ...init,
    credentials: baseCredentials,
    headers: buildAuthHeaders(token, init.headers),
  });

  if (res.status === 401 && isSupabaseConfigured && supabase) {
    const refreshed = await refreshCloudAccessToken();
    if (refreshed && refreshed !== token) {
      res = await fetch(endpoint, {
        ...init,
        credentials: baseCredentials,
        headers: buildAuthHeaders(refreshed, init.headers),
      });
    }
  } else if (
    res.status === 401 &&
    !isSupabaseConfigured &&
    endpoint !== '/api/ai/session' &&
    typeof window !== 'undefined'
  ) {
    try {
      const sessionRes = await fetch('/api/ai/session', {
        method: 'POST',
        credentials: 'same-origin',
        headers: buildAuthHeaders(null),
      });
      if (sessionRes.ok) {
        res = await fetch(endpoint, {
          ...init,
          credentials: baseCredentials,
          headers: buildAuthHeaders(null, init.headers),
        });
      }
    } catch {
      // ignore Dev session refresh network errors
    }
  }

  return res;
}

export async function postAiJson(endpoint: string, payload: unknown): Promise<Response> {
  return fetchWithCloudAuth(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });
}

export const MAX_AI_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

const EXT_TO_MIME: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  heic: 'image/heic',
  heif: 'image/heif',
  pdf: 'application/pdf',
};

export function resolveSupportedAiMimeType(
  file: File | Blob,
  allowPdf: boolean = true
): string {
  const rawType = (file.type || '').trim().toLowerCase();
  const allowed = new Set<string>([
    'image/jpeg',
    'image/jpg',
    'image/png',
    'image/webp',
    'image/heic',
    'image/heif',
    ...(allowPdf ? ['application/pdf'] : []),
  ]);

  if (rawType && allowed.has(rawType)) {
    return rawType === 'image/jpg' ? 'image/jpeg' : rawType;
  }

  if ('name' in file && typeof file.name === 'string') {
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    const inferred = EXT_TO_MIME[ext];
    if (inferred && allowed.has(inferred)) {
      return inferred;
    }
  }

  if (rawType) {
    throw new Error(
      allowPdf
        ? `Định dạng tệp "${rawType}" chưa được hỗ trợ. Vui lòng dùng ảnh JPG/PNG/WEBP/HEIC hoặc PDF.`
        : `Định dạng ảnh "${rawType}" chưa được hỗ trợ. Vui lòng dùng ảnh JPG, PNG, WEBP hoặc HEIC.`
    );
  }

  throw new Error(
    allowPdf
      ? 'Không nhận diện được định dạng tệp. Vui lòng chọn ảnh JPG, PNG, WEBP, HEIC hoặc PDF.'
      : 'Không nhận diện được định dạng ảnh. Vui lòng chọn ảnh JPG, PNG, WEBP hoặc HEIC.'
  );
}

export function assertAiUploadFileSize(file: File | Blob): void {
  if (file.size > MAX_AI_UPLOAD_BYTES) {
    throw new Error('Dung lượng tệp vượt quá giới hạn 10MB. Vui lòng nén hoặc chọn tệp nhỏ hơn.');
  }
}

function readBlobAsDataUrl(file: File | Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      resolve(typeof reader.result === 'string' ? reader.result : '');
    };
    reader.onerror = () => reject(new Error('Không thể đọc dữ liệu tệp đính kèm.'));
    reader.readAsDataURL(file);
  });
}

export async function readAiFileAsBase64(
  file: File | Blob,
  options?: {
    allowPdf?: boolean;
    maxDimensionPx?: number;
    jpegQuality?: number;
  }
): Promise<{ base64: string; mimeType: string }> {
  const allowPdf = options?.allowPdf ?? true;
  const maxDimensionPx = options?.maxDimensionPx ?? 1600;
  const jpegQuality = options?.jpegQuality ?? 0.85;

  assertAiUploadFileSize(file);
  const mimeType = resolveSupportedAiMimeType(file, allowPdf);
  const dataUrl = await readBlobAsDataUrl(file);
  const rawBase64 = dataUrl.includes(',') ? dataUrl.split(',')[1] || '' : '';

  if (
    !rawBase64 ||
    mimeType === 'application/pdf' ||
    mimeType === 'image/heic' ||
    mimeType === 'image/heif' ||
    typeof document === 'undefined' ||
    typeof Image === 'undefined'
  ) {
    return { base64: rawBase64, mimeType };
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        if (!w || !h) {
          resolve({ base64: rawBase64, mimeType });
          return;
        }
        const scale = Math.min(1, maxDimensionPx / Math.max(w, h));
        const targetW = Math.max(1, Math.round(w * scale));
        const targetH = Math.max(1, Math.round(h * scale));
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve({ base64: rawBase64, mimeType });
          return;
        }
        // Nền trắng để tránh đen viền khi nén PNG có kênh trong suốt sang JPEG
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, targetW, targetH);
        ctx.drawImage(img, 0, 0, targetW, targetH);

        const compressedUrl = canvas.toDataURL('image/jpeg', jpegQuality);
        const compressedBase64 = compressedUrl.includes(',')
          ? compressedUrl.split(',')[1] || ''
          : '';
        if (compressedBase64 && (scale < 1 || compressedBase64.length < rawBase64.length)) {
          resolve({ base64: compressedBase64, mimeType: 'image/jpeg' });
          return;
        }
      } catch {
        // Fallback giữ nguyên ảnh gốc nếu canvas bị lỗi
      }
      resolve({ base64: rawBase64, mimeType });
    };
    img.onerror = () => resolve({ base64: rawBase64, mimeType });
    img.src = dataUrl;
  });
}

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
  let res = await fetch(endpoint, {
    ...init,
    headers: buildAuthHeaders(token, init.headers),
  });

  if (res.status === 401 && isSupabaseConfigured && supabase) {
    const refreshed = await refreshCloudAccessToken();
    if (refreshed && refreshed !== token) {
      res = await fetch(endpoint, {
        ...init,
        headers: buildAuthHeaders(refreshed, init.headers),
      });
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

  return 'image/jpeg';
}

export function assertAiUploadFileSize(file: File | Blob): void {
  if (file.size > MAX_AI_UPLOAD_BYTES) {
    throw new Error('Dung lượng tệp vượt quá giới hạn 10MB. Vui lòng nén hoặc chọn tệp nhỏ hơn.');
  }
}

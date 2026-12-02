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

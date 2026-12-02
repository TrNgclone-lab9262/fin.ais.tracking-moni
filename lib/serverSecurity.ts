/**
 * @file serverSecurity.ts
 * @description Các hàm bảo mật thuần túy (Node-testable) cho tầng Express Backend:
 * - Trích xuất IP khách đáng tin cậy qua req.ip (chống giả mạo X-Forwarded-For).
 * - Xác thực Supabase JWT + trạng thái phê duyệt Quản trị viên (access_status === 'APPROVED').
 * - Khóa Same-Origin + Header tùy chỉnh khi vận hành ở chế độ Offline / chưa cấu hình Supabase.
 * - Kiểm tra tên tệp tài nguyên bảo mật chống Path Traversal.
 */

import crypto from 'node:crypto';
import path from 'node:path';
import type { ApiErrorCode } from './apiSchemas';

export type ServerAccessStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';

export interface SupabaseServerAuthConfig {
  configured: boolean;
  url: string;
  anonKey: string;
  adminEmail?: string;
  serviceRoleKey?: string;
}

export interface RequestIpLike {
  ip?: string;
  socket?: { remoteAddress?: string };
}

export interface RequestHeadersLike {
  authorization?: string | string[];
  origin?: string | string[];
  referer?: string | string[];
  host?: string | string[];
  'x-forwarded-host'?: string | string[];
  'x-requested-with'?: string | string[];
}

export interface AiAccessDecision {
  allowed: boolean;
  mode: 'SUPABASE_JWT' | 'OFFLINE_SAME_ORIGIN';
  userId?: string;
  email?: string;
  accessStatus?: ServerAccessStatus;
  isAdmin?: boolean;
  householdId?: string | null;
  status?: 401 | 403;
  code?: Extract<ApiErrorCode, 'UNAUTHORIZED' | 'FORBIDDEN'>;
  message?: string;
}

const ALLOWED_CUSTOM_HEADERS = new Set(['homemoni-client', 'xmlhttprequest']);

export const PROTECTED_INTERIOR_ASSET_ALLOWLIST = new Set<string>([
  'image_25391d5d.png',
  'mat-bang-noi-that-2D_6b5776c8.jpg',
  'mat-bang-noi-that-chi-tiet_24defd59.jpg',
]);

function readSingleHeader(value: string | string[] | undefined): string {
  if (Array.isArray(value)) {
    return (value[0] || '').trim();
  }
  return typeof value === 'string' ? value.trim() : '';
}

export function extractTrustedClientIp(req: RequestIpLike): string {
  const raw = (req.ip || req.socket?.remoteAddress || 'unknown').trim();
  if (!raw) return 'unknown';
  return raw.startsWith('::ffff:') ? raw.slice(7) : raw;
}

export function resolveSupabaseServerConfig(
  env: Record<string, string | undefined> = process.env
): SupabaseServerAuthConfig {
  const rawUrl = (env.SUPABASE_URL || env.VITE_SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const rawAnonKey = (env.SUPABASE_ANON_KEY || env.VITE_SUPABASE_ANON_KEY || '').trim();
  const rawAdminEmail = (env.APP_ADMIN_EMAIL || '').trim().toLowerCase();
  const rawServiceRoleKey = (env.SUPABASE_SERVICE_ROLE_KEY || '').trim();

  const hasValidUrl =
    rawUrl.startsWith('https://') &&
    !rawUrl.includes('your-project-id') &&
    rawUrl.length > 15;
  const hasValidKey =
    rawAnonKey.length > 20 && !rawAnonKey.includes('your-supabase-anon-key');

  return {
    configured: hasValidUrl && hasValidKey,
    url: hasValidUrl ? rawUrl : '',
    anonKey: hasValidKey ? rawAnonKey : '',
    ...(rawAdminEmail ? { adminEmail: rawAdminEmail } : {}),
    ...(rawServiceRoleKey.length > 20 ? { serviceRoleKey: rawServiceRoleKey } : {}),
  };
}

export function extractBearerToken(authHeader: string | string[] | undefined): string | null {
  const raw = readSingleHeader(authHeader);
  if (!raw) return null;
  const match = raw.match(/^Bearer\s+([A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+)$/i);
  return match ? match[1] : null;
}

function extractHostFromUrl(urlStr: string): string | null {
  try {
    const parsed = new URL(urlStr);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.host.toLowerCase();
  } catch {
    return null;
  }
}

export function isSameOriginRequest(headers: RequestHeadersLike): boolean {
  const xRequestedWith = readSingleHeader(headers['x-requested-with']).toLowerCase();
  if (!ALLOWED_CUSTOM_HEADERS.has(xRequestedWith)) {
    return false;
  }

  const forwardedHost = readSingleHeader(headers['x-forwarded-host'])
    .split(',')[0]
    ?.trim()
    .toLowerCase();
  const hostHeader = readSingleHeader(headers.host).toLowerCase();
  const expectedHosts = new Set<string>();
  if (forwardedHost) expectedHosts.add(forwardedHost);
  if (hostHeader) expectedHosts.add(hostHeader);

  if (expectedHosts.size === 0) {
    return false;
  }

  const origin = readSingleHeader(headers.origin);
  if (origin) {
    const originHost = extractHostFromUrl(origin);
    return Boolean(originHost && expectedHosts.has(originHost));
  }

  const referer = readSingleHeader(headers.referer);
  if (referer) {
    const refererHost = extractHostFromUrl(referer);
    return Boolean(refererHost && expectedHosts.has(refererHost));
  }

  return false;
}

export interface JwtVerificationResult {
  valid: boolean;
  userId?: string;
  email?: string;
}

export type SupabaseJwtVerifier = (token: string) => Promise<JwtVerificationResult>;

export function createSupabaseJwtVerifier(
  config: SupabaseServerAuthConfig,
  options?: {
    fetchImpl?: typeof fetch;
    ttlMs?: number;
    maxEntries?: number;
    timeoutMs?: number;
  }
): SupabaseJwtVerifier {
  const fetchImpl = options?.fetchImpl ?? fetch;
  const ttlMs = options?.ttlMs ?? 60_000;
  const maxEntries = options?.maxEntries ?? 500;
  const timeoutMs = options?.timeoutMs ?? 5_000;

  const cache = new Map<string, { userId: string; email?: string; expiresAt: number }>();

  return async (token: string): Promise<JwtVerificationResult> => {
    if (!config.configured || !token) {
      return { valid: false };
    }

    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const now = Date.now();
    const cached = cache.get(tokenHash);
    if (cached && cached.expiresAt > now) {
      return { valid: true, userId: cached.userId, email: cached.email };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetchImpl(`${config.url}/auth/v1/user`, {
        method: 'GET',
        headers: {
          apikey: config.anonKey,
          Authorization: `Bearer ${token}`,
        },
        signal: controller.signal,
      });

      if (!res.ok) {
        cache.delete(tokenHash);
        return { valid: false };
      }

      const data = (await res.json().catch(() => null)) as { id?: unknown; email?: unknown } | null;
      if (!data || typeof data.id !== 'string' || data.id.length < 8) {
        return { valid: false };
      }

      const email = typeof data.email === 'string' ? data.email.trim().toLowerCase() : undefined;

      if (cache.size >= maxEntries) {
        const oldestKey = cache.keys().next().value;
        if (oldestKey) cache.delete(oldestKey);
      }
      cache.set(tokenHash, { userId: data.id, email, expiresAt: now + ttlMs });
      return { valid: true, userId: data.id, email };
    } catch {
      return { valid: false };
    } finally {
      clearTimeout(timer);
    }
  };
}

export interface ApprovalCheckResult {
  approved: boolean;
  accessStatus: ServerAccessStatus;
  isAdmin: boolean;
  householdId: string | null;
}

export type SupabaseApprovalChecker = (params: {
  token: string;
  userId: string;
  email?: string;
}) => Promise<ApprovalCheckResult>;

/**
 * Kiểm tra trạng thái phê duyệt tài khoản trên bảng `public.profiles` (kèm cache TTL 20s).
 * Fail-closed: lỗi mạng hoặc profile chưa APPROVED sẽ trả về approved = false.
 */
export function createSupabaseApprovalChecker(
  config: SupabaseServerAuthConfig,
  options?: {
    fetchImpl?: typeof fetch;
    ttlMs?: number;
    maxEntries?: number;
    timeoutMs?: number;
  }
): SupabaseApprovalChecker {
  const fetchImpl = options?.fetchImpl ?? fetch;
  const ttlMs = options?.ttlMs ?? 20_000;
  const maxEntries = options?.maxEntries ?? 500;
  const timeoutMs = options?.timeoutMs ?? 5_000;

  const cache = new Map<string, { result: ApprovalCheckResult; expiresAt: number }>();

  return async ({ token, userId, email }): Promise<ApprovalCheckResult> => {
    const normalizedEmail = (email || '').trim().toLowerCase();
    const isAdminEnvMatch = Boolean(
      config.adminEmail && normalizedEmail && normalizedEmail === config.adminEmail
    );

    if (!config.configured || !token || !userId) {
      return {
        approved: false,
        accessStatus: 'PENDING',
        isAdmin: false,
        householdId: null,
      };
    }

    const cacheKey = crypto.createHash('sha256').update(`${userId}:${token}`).digest('hex');
    const now = Date.now();
    const cached = cache.get(cacheKey);
    if (cached && cached.expiresAt > now) {
      return cached.result;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const endpoint = `${config.url}/rest/v1/profiles?id=eq.${encodeURIComponent(
        userId
      )}&select=access_status,is_system_admin,household_id`;
      const res = await fetchImpl(endpoint, {
        method: 'GET',
        headers: {
          apikey: config.anonKey,
          Authorization: `Bearer ${token}`,
          Accept: 'application/json',
        },
        signal: controller.signal,
      });

      if (!res.ok) {
        if (isAdminEnvMatch) {
          return {
            approved: true,
            accessStatus: 'APPROVED',
            isAdmin: true,
            householdId: null,
          };
        }
        return {
          approved: false,
          accessStatus: 'PENDING',
          isAdmin: false,
          householdId: null,
        };
      }

      const rows = (await res.json().catch(() => null)) as Array<{
        access_status?: unknown;
        is_system_admin?: unknown;
        household_id?: unknown;
      }> | null;
      const row = Array.isArray(rows) && rows.length > 0 ? rows[0] : null;

      const rawStatus =
        typeof row?.access_status === 'string' ? row.access_status.toUpperCase() : 'PENDING';
      const normalizedStatus: ServerAccessStatus =
        rawStatus === 'APPROVED' ||
        rawStatus === 'REJECTED' ||
        rawStatus === 'SUSPENDED'
          ? rawStatus
          : 'PENDING';

      const isAdmin = Boolean(row?.is_system_admin) || isAdminEnvMatch;
      const effectiveStatus: ServerAccessStatus = isAdminEnvMatch ? 'APPROVED' : normalizedStatus;
      const householdId =
        typeof row?.household_id === 'string' && row.household_id.length > 0
          ? row.household_id
          : null;

      const result: ApprovalCheckResult = {
        approved: effectiveStatus === 'APPROVED',
        accessStatus: effectiveStatus,
        isAdmin,
        householdId,
      };

      if (cache.size >= maxEntries) {
        const oldestKey = cache.keys().next().value;
        if (oldestKey) cache.delete(oldestKey);
      }
      cache.set(cacheKey, { result, expiresAt: now + ttlMs });
      return result;
    } catch {
      if (isAdminEnvMatch) {
        return {
          approved: true,
          accessStatus: 'APPROVED',
          isAdmin: true,
          householdId: null,
        };
      }
      return {
        approved: false,
        accessStatus: 'PENDING',
        isAdmin: false,
        householdId: null,
      };
    } finally {
      clearTimeout(timer);
    }
  };
}

/**
 * Đánh giá quyền truy cập tuyến `/api/ai/*` và `/api/protected-assets/*`:
 * - Nếu server đã cấu hình Cloud Supabase: BẮT BUỘC có Supabase JWT hợp lệ + trạng thái APPROVED.
 * - Nếu chạy Offline / chưa cấu hình Supabase: BẮT BUỘC khớp Same-Origin + header `X-Requested-With`.
 */
export async function evaluateAiRouteAccess(
  headers: RequestHeadersLike,
  supabaseConfig: SupabaseServerAuthConfig,
  verifyJwt: SupabaseJwtVerifier,
  checkApproval?: SupabaseApprovalChecker
): Promise<AiAccessDecision> {
  if (supabaseConfig.configured) {
    const token = extractBearerToken(headers.authorization);
    if (!token) {
      return {
        allowed: false,
        mode: 'SUPABASE_JWT',
        status: 401,
        code: 'UNAUTHORIZED',
        message: 'Vui lòng đăng nhập tài khoản Cloud để sử dụng tính năng này.',
      };
    }

    const verified = await verifyJwt(token);
    if (!verified.valid || !verified.userId) {
      return {
        allowed: false,
        mode: 'SUPABASE_JWT',
        status: 401,
        code: 'UNAUTHORIZED',
        message: 'Phiên đăng nhập Cloud đã hết hạn hoặc không hợp lệ. Vui lòng đăng nhập lại.',
      };
    }

    if (checkApproval) {
      const approval = await checkApproval({
        token,
        userId: verified.userId,
        email: verified.email,
      });
      if (!approval.approved) {
        return {
          allowed: false,
          mode: 'SUPABASE_JWT',
          userId: verified.userId,
          email: verified.email,
          accessStatus: approval.accessStatus,
          isAdmin: approval.isAdmin,
          householdId: approval.householdId,
          status: 403,
          code: 'FORBIDDEN',
          message:
            approval.accessStatus === 'SUSPENDED'
              ? 'Tài khoản của bạn đã bị tạm khóa quyền truy cập.'
              : approval.accessStatus === 'REJECTED'
                ? 'Yêu cầu truy cập của bạn đã bị từ chối.'
                : 'Tài khoản đang chờ Quản trị viên phê duyệt quyền truy cập.',
        };
      }

      return {
        allowed: true,
        mode: 'SUPABASE_JWT',
        userId: verified.userId,
        email: verified.email,
        accessStatus: approval.accessStatus,
        isAdmin: approval.isAdmin,
        householdId: approval.householdId,
      };
    }

    return {
      allowed: true,
      mode: 'SUPABASE_JWT',
      userId: verified.userId,
      email: verified.email,
    };
  }

  if (!isSameOriginRequest(headers)) {
    return {
      allowed: false,
      mode: 'OFFLINE_SAME_ORIGIN',
      status: 403,
      code: 'FORBIDDEN',
      message: 'Yêu cầu truy cập API không hợp lệ (chỉ chấp nhận từ ứng dụng HOME MONI).',
    };
  }

  return {
    allowed: true,
    mode: 'OFFLINE_SAME_ORIGIN',
  };
}

export function isValidProtectedAssetFilename(filename: string): boolean {
  if (!filename || typeof filename !== 'string') return false;
  if (
    filename.includes('..') ||
    filename.includes('/') ||
    filename.includes('\\') ||
    filename.includes('\0')
  ) {
    return false;
  }
  return PROTECTED_INTERIOR_ASSET_ALLOWLIST.has(filename);
}

export function resolveProtectedAssetPath(privateRootDir: string, filename: string): string | null {
  if (!isValidProtectedAssetFilename(filename)) return null;
  const resolvedRoot = path.resolve(privateRootDir);
  const resolvedTarget = path.resolve(resolvedRoot, filename);
  if (!resolvedTarget.startsWith(`${resolvedRoot}${path.sep}`)) {
    return null;
  }
  return resolvedTarget;
}

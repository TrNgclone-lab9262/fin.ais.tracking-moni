/**
 * @file authSecurity.ts
 * @description Tầng bảo mật & cá nhân hóa cho trang /login và màn hình khóa HOME MONI:
 * - Băm mã Code 4-6 chữ số bằng SHA-256 + muối ngẫu nhiên (Web Crypto API).
 * - Tích hợp WebAuthn (Face ID / Touch ID / Sinh trắc học Android & iOS PWA) kèm fallback an toàn.
 * - Quản lý & nén ảnh nền cá nhân tải trực tiếp từ thư viện thiết bị cho thành viên gia đình.
 */

import { AppSettings, AuthMemberId, MemberAuthConfig, QuickAuthViewId } from '@/types/finance';
import { getScopedStorageKey } from './storage';

export const WALLPAPER_STORAGE_KEY = 'HOME_MONI_WALLPAPERS_V1';
export const AUTH_LOCKOUT_STORAGE_KEY = 'HOME_MONI_AUTH_LOCKOUT_V1';
export const MAX_AUTH_FAILED_ATTEMPTS = 5;
const PBKDF2_PREFIX = 'pbkdf2_v1$';
const PBKDF2_ITERATIONS = 120_000;

export interface MemberWallpaperMap {
  HUSBAND?: string;
  WIFE?: string;
}

export interface BiometricAvailability {
  supported: boolean;
  platformAuthenticatorAvailable: boolean;
  reason?: string;
}

export interface BiometricResult {
  success: boolean;
  credentialId?: string;
  deviceLabel?: string;
  error?: string;
}

export interface AuthLockoutStatus {
  failedCount: number;
  lockedUntilMs: number;
  remainingSeconds: number;
  isLocked: boolean;
}

const memoryLockoutStore = new Map<string, { failedCount: number; lockedUntilMs: number }>();

export function resetMemoryLockoutStore(): void {
  memoryLockoutStore.clear();
}

function readLockoutMap(): Record<string, { failedCount: number; lockedUntilMs: number }> {
  const scopedKey = getScopedStorageKey(AUTH_LOCKOUT_STORAGE_KEY);
  if (typeof window !== 'undefined' && typeof window.localStorage !== 'undefined' && scopedKey) {
    try {
      const raw = window.localStorage.getItem(scopedKey);
      if (raw) {
        const parsed: unknown = JSON.parse(raw);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          return parsed as Record<string, { failedCount: number; lockedUntilMs: number }>;
        }
      }
    } catch {
      // ignore storage errors
    }
  }
  return Object.fromEntries(memoryLockoutStore.entries());
}

function writeLockoutMap(map: Record<string, { failedCount: number; lockedUntilMs: number }>): void {
  memoryLockoutStore.clear();
  for (const [k, v] of Object.entries(map)) {
    memoryLockoutStore.set(k, v);
  }
  const scopedKey = getScopedStorageKey(AUTH_LOCKOUT_STORAGE_KEY);
  if (typeof window !== 'undefined' && typeof window.localStorage !== 'undefined' && scopedKey) {
    try {
      if (Object.keys(map).length === 0) {
        window.localStorage.removeItem(scopedKey);
      } else {
        window.localStorage.setItem(scopedKey, JSON.stringify(map));
      }
    } catch {
      // ignore storage errors
    }
  }
}

export function getAuthLockoutState(scope = 'global', nowMs = Date.now()): AuthLockoutStatus {
  const map = readLockoutMap();
  const entry = map[scope];
  if (!entry || typeof entry.failedCount !== 'number' || typeof entry.lockedUntilMs !== 'number') {
    return { failedCount: 0, lockedUntilMs: 0, remainingSeconds: 0, isLocked: false };
  }
  if (entry.lockedUntilMs > nowMs) {
    const remainingSeconds = Math.max(1, Math.ceil((entry.lockedUntilMs - nowMs) / 1000));
    return {
      failedCount: entry.failedCount,
      lockedUntilMs: entry.lockedUntilMs,
      remainingSeconds,
      isLocked: true,
    };
  }
  return {
    failedCount: entry.failedCount,
    lockedUntilMs: 0,
    remainingSeconds: 0,
    isLocked: false,
  };
}

export function recordFailedAuthAttempt(scope = 'global', nowMs = Date.now()): AuthLockoutStatus {
  const map = readLockoutMap();
  const prev = map[scope];
  const nextCount = (prev && typeof prev.failedCount === 'number' ? prev.failedCount : 0) + 1;
  let cooldownSeconds = 0;
  if (nextCount >= MAX_AUTH_FAILED_ATTEMPTS && nextCount % MAX_AUTH_FAILED_ATTEMPTS === 0) {
    const tier = Math.floor(nextCount / MAX_AUTH_FAILED_ATTEMPTS);
    cooldownSeconds = tier === 1 ? 30 : tier === 2 ? 120 : 300;
  }
  const lockedUntilMs = cooldownSeconds > 0 ? nowMs + cooldownSeconds * 1000 : 0;
  map[scope] = { failedCount: nextCount, lockedUntilMs };
  writeLockoutMap(map);
  return {
    failedCount: nextCount,
    lockedUntilMs,
    remainingSeconds: cooldownSeconds,
    isLocked: cooldownSeconds > 0,
  };
}

export function clearAuthLockout(scope = 'global'): void {
  const map = readLockoutMap();
  if (scope in map) {
    delete map[scope];
    writeLockoutMap(map);
  }
}

export function isValidPasscodeFormat(code: string): boolean {
  return /^\d{4,6}$/.test(code.trim());
}

export function generateSaltHex(byteLength = 16): string {
  if (typeof globalThis === 'undefined' || !globalThis.crypto?.getRandomValues) {
    throw new Error('Trình duyệt không hỗ trợ bộ sinh số ngẫu nhiên bảo mật Web Crypto.');
  }
  const bytes = new Uint8Array(byteLength);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function bytesToHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer), (b) => b.toString(16).padStart(2, '0')).join('');
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function legacySha256Hex(input: string): Promise<string> {
  if (typeof globalThis === 'undefined' || !globalThis.crypto?.subtle) {
    throw new Error('Trình duyệt yêu cầu kết nối HTTPS bảo mật (Web Crypto API).');
  }
  const encoded = new TextEncoder().encode(input);
  const buffer = await globalThis.crypto.subtle.digest('SHA-256', encoded);
  return bytesToHex(buffer);
}

async function pbkdf2Sha256Hex(code: string, salt: string): Promise<string> {
  if (typeof globalThis === 'undefined' || !globalThis.crypto?.subtle) {
    throw new Error('Trình duyệt yêu cầu kết nối HTTPS bảo mật (Web Crypto API).');
  }
  const enc = new TextEncoder();
  const keyMaterial = await globalThis.crypto.subtle.importKey(
    'raw',
    enc.encode(code),
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  );
  const derivedBits = await globalThis.crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: enc.encode(`HOMEMONI::PBKDF2::${salt}`),
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );
  return `${PBKDF2_PREFIX}${bytesToHex(derivedBits)}`;
}

export function isLegacyPasscodeHash(storedHash?: string): boolean {
  return Boolean(storedHash && !storedHash.startsWith(PBKDF2_PREFIX));
}

/**
 * Băm mã Code đăng nhập bằng PBKDF2-HMAC-SHA256 (120.000 vòng) + muối ngẫu nhiên 128-bit.
 */
export async function hashPasscode(
  code: string,
  existingSalt?: string
): Promise<{ hash: string; salt: string }> {
  const cleaned = code.trim();
  const salt = existingSalt || generateSaltHex(16);
  const hash = await pbkdf2Sha256Hex(cleaned, salt);
  return { hash, salt };
}

/**
 * Kiểm tra mã Code người dùng nhập so với bản băm đã lưu (hỗ trợ cả PBKDF2 mới và SHA-256 cũ).
 */
export async function verifyPasscode(
  inputCode: string,
  storedHash?: string,
  storedSalt?: string
): Promise<boolean> {
  if (!storedHash || !storedSalt) return false;
  const cleaned = inputCode.trim();
  if (!cleaned) return false;
  try {
    if (storedHash.startsWith(PBKDF2_PREFIX)) {
      const candidate = await pbkdf2Sha256Hex(cleaned, storedSalt);
      return constantTimeEqual(candidate, storedHash);
    }
    // Tương thích ngược với mã băm SHA-256 đơn vòng trước đây trên thiết bị cũ
    const legacyCandidate = await legacySha256Hex(`HOMEMONI::${storedSalt}::${cleaned}`);
    return constantTimeEqual(legacyCandidate, storedHash);
  } catch {
    return false;
  }
}

export function getMemberAuthConfig(
  settings: AppSettings,
  member: AuthMemberId
): MemberAuthConfig {
  return (member === 'HUSBAND' ? settings.husbandAuth : settings.wifeAuth) || {};
}

export function hasMemberPasscode(settings: AppSettings, member: AuthMemberId): boolean {
  const cfg = getMemberAuthConfig(settings, member);
  if (cfg.passcodeHash && cfg.passcodeSalt) return true;
  return Boolean(settings.pinCode && /^\d{4,6}$/.test(settings.pinCode));
}

export function hasAnyAppPasscode(settings: AppSettings): boolean {
  return (
    hasMemberPasscode(settings, 'HUSBAND') ||
    hasMemberPasscode(settings, 'WIFE') ||
    Boolean(settings.pinCode && /^\d{4,6}$/.test(settings.pinCode))
  );
}

export function hasMemberBiometric(settings: AppSettings, member: AuthMemberId): boolean {
  const cfg = getMemberAuthConfig(settings, member);
  return Boolean(cfg.webauthnCredentialId);
}

export function hasAnyAppBiometric(settings: AppSettings): boolean {
  return hasMemberBiometric(settings, 'HUSBAND') || hasMemberBiometric(settings, 'WIFE');
}

export function hasAnyAuthCredential(settings: AppSettings): boolean {
  return hasAnyAppPasscode(settings) || hasAnyAppBiometric(settings);
}

export function isQuickAuthViewProtected(
  settings: AppSettings,
  view: QuickAuthViewId
): boolean {
  const qa = settings.quickAuth;
  if (!qa || !qa.enabled) return false;
  return qa.protectedViews.includes(view);
}

// --- WebAuthn Face ID / Touch ID / Sinh trắc học thiết bị ---

function bufferToBase64Url(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToUint8Array(base64Url: string): Uint8Array {
  const padding = '='.repeat((4 - (base64Url.length % 4)) % 4);
  const base64 = (base64Url + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(base64);
  const output = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) {
    output[i] = raw.charCodeAt(i);
  }
  return output;
}

export async function checkBiometricAvailability(): Promise<BiometricAvailability> {
  if (typeof window === 'undefined') {
    return { supported: false, platformAuthenticatorAvailable: false, reason: 'SSR' };
  }
  if (!window.isSecureContext) {
    return {
      supported: false,
      platformAuthenticatorAvailable: false,
      reason: 'Yêu cầu kết nối HTTPS bảo mật để dùng Face ID / Sinh trắc học.',
    };
  }
  if (!('PublicKeyCredential' in window) || !navigator.credentials) {
    return {
      supported: false,
      platformAuthenticatorAvailable: false,
      reason: 'Trình duyệt hiện tại chưa hỗ trợ WebAuthn Face ID.',
    };
  }

  try {
    const available = await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
    return {
      supported: true,
      platformAuthenticatorAvailable: available,
      reason: available
        ? undefined
        : 'Thiết bị chưa bật Face ID / Vân tay hệ thống. Bạn vẫn dùng mã Code dự phòng bình thường.',
    };
  } catch {
    return {
      supported: true,
      platformAuthenticatorAvailable: false,
      reason: 'Không kiểm tra được cảm biến sinh trắc học trên thiết bị này.',
    };
  }
}

function getDeviceBiometricLabel(): string {
  if (typeof navigator === 'undefined') return 'Sinh trắc học thiết bị';
  const ua = navigator.userAgent || '';
  if (/iphone|ipad/i.test(ua)) return 'Face ID / Touch ID (iOS)';
  if (/android/i.test(ua)) return 'Khuôn mặt / Vân tay (Android)';
  if (/macintosh/i.test(ua)) return 'Touch ID (macOS)';
  if (/windows/i.test(ua)) return 'Windows Hello';
  return 'Sinh trắc học WebAuthn';
}

export async function registerMemberBiometric(
  member: AuthMemberId,
  memberDisplayName: string
): Promise<BiometricResult> {
  const availability = await checkBiometricAvailability();
  if (!availability.supported) {
    return { success: false, error: availability.reason };
  }

  try {
    const challenge = new Uint8Array(32);
    crypto.getRandomValues(challenge);
    const userId = new TextEncoder().encode(`homemoni-${member.toLowerCase()}-v1`);

    const credential = (await navigator.credentials.create({
      publicKey: {
        challenge,
        rp: {
          name: 'HOME MONI - Tài Chính Gia Đình',
          id: window.location.hostname,
        },
        user: {
          id: userId,
          name: `${member.toLowerCase()}@homemoni.local`,
          displayName: memberDisplayName,
        },
        pubKeyCredParams: [
          { alg: -7, type: 'public-key' },
          { alg: -257, type: 'public-key' },
        ],
        authenticatorSelection: {
          authenticatorAttachment: 'platform',
          userVerification: 'required',
          residentKey: 'preferred',
        },
        timeout: 60000,
        attestation: 'none',
      },
    })) as PublicKeyCredential | null;

    if (!credential) {
      return { success: false, error: 'Chưa hoàn tất đăng ký sinh trắc học.' };
    }

    return {
      success: true,
      credentialId: bufferToBase64Url(credential.rawId),
      deviceLabel: getDeviceBiometricLabel(),
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : '';
    if (message.toLowerCase().includes('notallowed') || message.toLowerCase().includes('cancel')) {
      return {
        success: false,
        error: 'Bạn đã hủy xác nhận Face ID hoặc trình duyệt nhúng chưa cho phép WebAuthn.',
      };
    }
    return {
      success: false,
      error: 'Không thể đăng ký Face ID trên trình duyệt này. Vui lòng mở trực tiếp hoặc dùng mã Code.',
    };
  }
}

export async function verifyMemberBiometric(credentialId: string): Promise<BiometricResult> {
  const availability = await checkBiometricAvailability();
  if (!availability.supported) {
    return { success: false, error: availability.reason };
  }

  try {
    const challenge = new Uint8Array(32);
    crypto.getRandomValues(challenge);
    const rawIdBytes = base64UrlToUint8Array(credentialId);

    const assertion = await navigator.credentials.get({
      publicKey: {
        challenge,
        allowCredentials: [
          {
            id: rawIdBytes.buffer as ArrayBuffer,
            type: 'public-key',
            transports: ['internal'],
          },
        ],
        userVerification: 'required',
        timeout: 60000,
      },
    });

    if (!assertion) {
      return { success: false, error: 'Xác thực khuôn mặt chưa thành công.' };
    }

    return { success: true };
  } catch {
    return {
      success: false,
      error: 'Face ID không khớp hoặc đã hủy. Vui lòng nhập mã Code dự phòng.',
    };
  }
}

// --- Tùy chỉnh Hình Nền Màn Hình Khóa từ Thư Viện Thiết Bị ---

export function loadMemberWallpapers(): MemberWallpaperMap {
  const scopedKey = getScopedStorageKey(WALLPAPER_STORAGE_KEY);
  if (typeof window === 'undefined' || !scopedKey) return {};
  try {
    const raw = window.localStorage.getItem(scopedKey);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as MemberWallpaperMap;
    return {
      HUSBAND: typeof parsed.HUSBAND === 'string' ? parsed.HUSBAND : undefined,
      WIFE: typeof parsed.WIFE === 'string' ? parsed.WIFE : undefined,
    };
  } catch {
    return {};
  }
}

export function saveMemberWallpaper(member: AuthMemberId, dataUrl: string): boolean {
  const scopedKey = getScopedStorageKey(WALLPAPER_STORAGE_KEY);
  if (typeof window === 'undefined' || !scopedKey) return false;
  try {
    const current = loadMemberWallpapers();
    const next: MemberWallpaperMap = {
      ...current,
      [member]: dataUrl,
    };
    window.localStorage.setItem(scopedKey, JSON.stringify(next));
    return true;
  } catch {
    return false;
  }
}

export function removeMemberWallpaper(member: AuthMemberId): void {
  const scopedKey = getScopedStorageKey(WALLPAPER_STORAGE_KEY);
  if (typeof window === 'undefined' || !scopedKey) return;
  try {
    const current = loadMemberWallpapers();
    delete current[member];
    window.localStorage.setItem(scopedKey, JSON.stringify(current));
  } catch {
    // ignore
  }
}

/**
 * Nén ảnh cá nhân từ thư viện thiết bị bằng Canvas (cạnh dài tối đa 1280px)
 * để đảm bảo hiển thị sắc nét và lưu trữ an toàn 0ms trong LocalStorage.
 */
export async function compressDeviceWallpaper(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Vui lòng chọn tệp hình ảnh hợp lệ từ thư viện.');
  }

  const imageUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Không thể đọc dữ liệu ảnh này.'));
      el.src = imageUrl;
    });

    const maxEdge = 1280;
    const scale = Math.min(1, maxEdge / Math.max(img.width, img.height));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Trình duyệt không hỗ trợ xử lý ảnh.');
    }

    ctx.drawImage(img, 0, 0, width, height);

    // Ưu tiên WebP nhẹ hơn JPEG, fallback JPEG
    const webp = canvas.toDataURL('image/webp', 0.8);
    if (webp.startsWith('data:image/webp') && webp.length < 750_000) {
      return webp;
    }
    return canvas.toDataURL('image/jpeg', 0.78);
  } finally {
    URL.revokeObjectURL(imageUrl);
  }
}

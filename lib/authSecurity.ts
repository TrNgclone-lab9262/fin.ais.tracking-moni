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
  publicKeySpki?: string;
  algorithm?: number;
  deviceLabel?: string;
  requiresReEnroll?: boolean;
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

export function stripPlaintextPin(settings: AppSettings): AppSettings {
  if (!('pinCode' in settings)) return settings;
  const { pinCode: _legacyPin, ...rest } = settings;
  return rest;
}

/**
 * Di cư pinCode thuần văn bản cũ (nếu có và chưa có passcodeHash) sang PBKDF2-HMAC-SHA256,
 * đồng thời xóa bỏ hoàn toàn thuộc tính pinCode khỏi đối tượng cài đặt.
 */
export async function migrateLegacyPlaintextPin(
  settings: AppSettings
): Promise<{ settings: AppSettings; migrated: boolean }> {
  const rawPin = typeof settings.pinCode === 'string' ? settings.pinCode.trim() : '';
  const hasExistingHash = Boolean(
    (settings.husbandAuth?.passcodeHash && settings.husbandAuth?.passcodeSalt) ||
      (settings.wifeAuth?.passcodeHash && settings.wifeAuth?.passcodeSalt)
  );

  if (!rawPin || !/^\d{4,6}$/.test(rawPin) || hasExistingHash) {
    const cleaned = stripPlaintextPin(settings);
    return {
      settings: cleaned,
      migrated: 'pinCode' in settings,
    };
  }

  const targetMember: AuthMemberId = settings.authActiveProfile || 'HUSBAND';
  const targetKey = targetMember === 'HUSBAND' ? 'husbandAuth' : 'wifeAuth';
  const { hash, salt } = await hashPasscode(rawPin);
  const cleanedBase = stripPlaintextPin(settings);
  return {
    settings: {
      ...cleanedBase,
      [targetKey]: {
        ...(cleanedBase[targetKey] || {}),
        passcodeHash: hash,
        passcodeSalt: salt,
        updatedAt: new Date().toISOString(),
      },
    },
    migrated: true,
  };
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

const P256_SPKI_HEADER = new Uint8Array([
  0x30, 0x59, 0x30, 0x13, 0x06, 0x07, 0x2a, 0x86, 0x48, 0xce, 0x3d, 0x02, 0x01,
  0x06, 0x08, 0x2a, 0x86, 0x48, 0xce, 0x3d, 0x03, 0x01, 0x07, 0x03, 0x42, 0x00,
]);

function toUint8Array(input: ArrayBuffer | Uint8Array): Uint8Array {
  return input instanceof Uint8Array ? input : new Uint8Array(input);
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

export function bufferToBase64Url(buffer: ArrayBuffer | Uint8Array): string {
  const bytes = toUint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function base64UrlToUint8Array(base64Url: string): Uint8Array {
  const padding = '='.repeat((4 - (base64Url.length % 4)) % 4);
  const base64 = (base64Url + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(base64);
  const output = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) {
    output[i] = raw.charCodeAt(i);
  }
  return output;
}

function decodeCborValue(
  bytes: Uint8Array,
  offset: number
): { value: unknown; nextOffset: number } {
  if (offset >= bytes.length) {
    throw new Error('Dữ liệu CBOR không đầy đủ.');
  }
  const initial = bytes[offset];
  const majorType = initial >> 5;
  const additional = initial & 0x1f;
  let pos = offset + 1;

  const readUint = (info: number): number => {
    if (info < 24) return info;
    if (info === 24) {
      if (pos + 1 > bytes.length) throw new Error('CBOR truncated');
      return bytes[pos++];
    }
    if (info === 25) {
      if (pos + 2 > bytes.length) throw new Error('CBOR truncated');
      const val = (bytes[pos] << 8) | bytes[pos + 1];
      pos += 2;
      return val;
    }
    if (info === 26) {
      if (pos + 4 > bytes.length) throw new Error('CBOR truncated');
      const val =
        ((bytes[pos] << 24) >>> 0) +
        (bytes[pos + 1] << 16) +
        (bytes[pos + 2] << 8) +
        bytes[pos + 3];
      pos += 4;
      return val;
    }
    throw new Error(`CBOR additional info ${info} không được hỗ trợ.`);
  };

  if (majorType === 0) {
    return { value: readUint(additional), nextOffset: pos };
  }
  if (majorType === 1) {
    return { value: -1 - readUint(additional), nextOffset: pos };
  }
  if (majorType === 2) {
    const len = readUint(additional);
    if (pos + len > bytes.length) throw new Error('CBOR byte string truncated');
    const slice = bytes.slice(pos, pos + len);
    return { value: slice, nextOffset: pos + len };
  }
  if (majorType === 3) {
    const len = readUint(additional);
    if (pos + len > bytes.length) throw new Error('CBOR text string truncated');
    const text = new TextDecoder().decode(bytes.slice(pos, pos + len));
    return { value: text, nextOffset: pos + len };
  }
  if (majorType === 4) {
    const count = readUint(additional);
    const arr: unknown[] = [];
    let cur = pos;
    for (let i = 0; i < count; i++) {
      const item = decodeCborValue(bytes, cur);
      arr.push(item.value);
      cur = item.nextOffset;
    }
    return { value: arr, nextOffset: cur };
  }
  if (majorType === 5) {
    const count = readUint(additional);
    const entries = new Map<unknown, unknown>();
    let cur = pos;
    for (let i = 0; i < count; i++) {
      const key = decodeCborValue(bytes, cur);
      const val = decodeCborValue(bytes, key.nextOffset);
      entries.set(key.value, val.value);
      cur = val.nextOffset;
    }
    return { value: entries, nextOffset: cur };
  }
  if (majorType === 7) {
    if (additional === 20) return { value: false, nextOffset: pos };
    if (additional === 21) return { value: true, nextOffset: pos };
    if (additional === 22) return { value: null, nextOffset: pos };
    if (additional === 23) return { value: undefined, nextOffset: pos };
  }
  throw new Error(`CBOR major type ${majorType} không được hỗ trợ.`);
}

/**
 * Fallback phân tích attestationObject CBOR khi trình duyệt không cung cấp response.getPublicKey()
 * để trích xuất khóa công khai ECDSA P-256 (alg -7, crv 1) dưới dạng X.509 SPKI Base64URL.
 */
export function extractP256SpkiFromAttestationObject(
  attestationObject: ArrayBuffer | Uint8Array
): string | null {
  try {
    const raw = toUint8Array(attestationObject);
    const decoded = decodeCborValue(raw, 0);
    if (!(decoded.value instanceof Map)) return null;
    const authData = decoded.value.get('authData');
    if (!(authData instanceof Uint8Array) || authData.length < 55) return null;

    const flags = authData[32];
    const hasAttestedCredentialData = (flags & 0x40) !== 0;
    if (!hasAttestedCredentialData) return null;

    const credIdLen = (authData[53] << 8) | authData[54];
    const coseOffset = 55 + credIdLen;
    if (coseOffset >= authData.length) return null;

    const coseDecoded = decodeCborValue(authData, coseOffset);
    if (!(coseDecoded.value instanceof Map)) return null;

    const kty = coseDecoded.value.get(1);
    const alg = coseDecoded.value.get(3);
    const crv = coseDecoded.value.get(-1);
    const x = coseDecoded.value.get(-2);
    const y = coseDecoded.value.get(-3);

    if (
      kty !== 2 ||
      alg !== -7 ||
      crv !== 1 ||
      !(x instanceof Uint8Array) ||
      !(y instanceof Uint8Array) ||
      x.length !== 32 ||
      y.length !== 32
    ) {
      return null;
    }

    const spki = new Uint8Array(P256_SPKI_HEADER.length + 1 + 32 + 32);
    spki.set(P256_SPKI_HEADER, 0);
    spki[P256_SPKI_HEADER.length] = 0x04;
    spki.set(x, P256_SPKI_HEADER.length + 1);
    spki.set(y, P256_SPKI_HEADER.length + 1 + 32);
    return bufferToBase64Url(spki);
  } catch {
    return null;
  }
}

/**
 * Chuyển chữ ký ASN.1 DER ECDSA của WebAuthn sang định dạng IEEE P1363 raw (r || s) 64 byte cho Web Crypto.
 */
export function derToRawEcdsaSignature(derSig: Uint8Array, coordinateBytes = 32): Uint8Array {
  let offset = 0;
  const readLength = (): number => {
    if (offset >= derSig.length) throw new Error('DER signature truncated');
    const first = derSig[offset++];
    if ((first & 0x80) === 0) return first;
    const numOctets = first & 0x7f;
    if (numOctets === 0 || numOctets > 2 || offset + numOctets > derSig.length) {
      throw new Error('Invalid DER length encoding');
    }
    let len = 0;
    for (let i = 0; i < numOctets; i++) {
      len = (len << 8) | derSig[offset++];
    }
    return len;
  };

  if (derSig.length < 8 || derSig[offset++] !== 0x30) {
    throw new Error('Chữ ký DER không bắt đầu bằng ASN.1 SEQUENCE (0x30).');
  }
  const seqLen = readLength();
  if (offset + seqLen !== derSig.length) {
    throw new Error('Độ dài SEQUENCE chữ ký DER không khớp.');
  }

  const readInteger = (): Uint8Array => {
    if (offset >= derSig.length || derSig[offset++] !== 0x02) {
      throw new Error('Thiếu thành phần ASN.1 INTEGER (0x02) trong chữ ký DER.');
    }
    const len = readLength();
    if (len <= 0 || offset + len > derSig.length) {
      throw new Error('Độ dài INTEGER chữ ký DER không hợp lệ.');
    }
    const bytes = derSig.slice(offset, offset + len);
    offset += len;
    return bytes;
  };

  const r = readInteger();
  const s = readInteger();
  if (offset !== derSig.length) {
    throw new Error('Chữ ký DER dư byte ở cuối.');
  }

  const raw = new Uint8Array(coordinateBytes * 2);
  const copyCoord = (src: Uint8Array, destOffset: number) => {
    let start = 0;
    while (start < src.length - 1 && src[start] === 0x00) {
      start++;
    }
    const trimmed = src.slice(start);
    if (trimmed.length > coordinateBytes) {
      throw new Error('Tọa độ chữ ký ECDSA vượt quá kích thước P-256.');
    }
    raw.set(trimmed, destOffset + (coordinateBytes - trimmed.length));
  };

  copyCoord(r, 0);
  copyCoord(s, coordinateBytes);
  return raw;
}

export interface WebAuthnAssertionVerificationInput {
  expectedChallengeB64: string;
  expectedOrigin: string;
  expectedRpId?: string;
  spkiBase64Url: string;
  clientDataJSON: ArrayBuffer | Uint8Array;
  authenticatorData: ArrayBuffer | Uint8Array;
  signatureDer: ArrayBuffer | Uint8Array;
}

/**
 * Xác thực mật mã học đối với WebAuthn Assertion theo chuẩn ECDSA P-256 (ES256 / SHA-256).
 */
export async function verifyWebAuthnAssertionP256(
  input: WebAuthnAssertionVerificationInput
): Promise<{ ok: boolean; reason?: string }> {
  if (typeof globalThis === 'undefined' || !globalThis.crypto?.subtle) {
    return {
      ok: false,
      reason: 'Trình duyệt không hỗ trợ Web Crypto API để xác minh chữ ký sinh trắc học.',
    };
  }

  try {
    const clientDataBytes = toUint8Array(input.clientDataJSON);
    const clientDataText = new TextDecoder().decode(clientDataBytes);
    const clientData = JSON.parse(clientDataText) as {
      type?: unknown;
      challenge?: unknown;
      origin?: unknown;
    };

    if (clientData.type !== 'webauthn.get') {
      return { ok: false, reason: 'Loại clientDataJSON không phải webauthn.get.' };
    }
    if (
      typeof clientData.challenge !== 'string' ||
      !constantTimeEqual(clientData.challenge, input.expectedChallengeB64)
    ) {
      return { ok: false, reason: 'Challenge WebAuthn không khớp phiên xác thực.' };
    }
    if (clientData.origin !== input.expectedOrigin) {
      return { ok: false, reason: 'Origin của assertion WebAuthn không khớp tên miền hiện tại.' };
    }

    const authDataBytes = toUint8Array(input.authenticatorData);
    if (authDataBytes.length < 37) {
      return { ok: false, reason: 'authenticatorData WebAuthn không hợp lệ.' };
    }

    if (input.expectedRpId) {
      const rpIdDigest = new Uint8Array(
        await globalThis.crypto.subtle.digest(
          'SHA-256',
          new TextEncoder().encode(input.expectedRpId)
        )
      );
      const rpHashHex = bytesToHex(toArrayBuffer(authDataBytes.slice(0, 32)));
      const expectedRpHashHex = bytesToHex(toArrayBuffer(rpIdDigest));
      if (!constantTimeEqual(rpHashHex, expectedRpHashHex)) {
        return { ok: false, reason: 'rpIdHash của WebAuthn không khớp tên miền hiện tại.' };
      }
    }

    const flags = authDataBytes[32];
    const userPresent = (flags & 0x01) !== 0;
    if (!userPresent) {
      return { ok: false, reason: 'Thiếu cờ User Present (UP) từ cảm biến sinh trắc học.' };
    }

    const clientDataHash = new Uint8Array(
      await globalThis.crypto.subtle.digest('SHA-256', toArrayBuffer(clientDataBytes))
    );
    const signedData = new Uint8Array(authDataBytes.length + clientDataHash.length);
    signedData.set(authDataBytes, 0);
    signedData.set(clientDataHash, authDataBytes.length);

    const sigBytes = toUint8Array(input.signatureDer);
    const rawSignature = derToRawEcdsaSignature(sigBytes, 32);

    const spkiBytes = base64UrlToUint8Array(input.spkiBase64Url);
    const publicKey = await globalThis.crypto.subtle.importKey(
      'spki',
      toArrayBuffer(spkiBytes),
      { name: 'ECDSA', namedCurve: 'P-256' },
      false,
      ['verify']
    );

    const isSignatureValid = await globalThis.crypto.subtle.verify(
      { name: 'ECDSA', hash: 'SHA-256' },
      publicKey,
      toArrayBuffer(rawSignature),
      toArrayBuffer(signedData)
    );

    return isSignatureValid
      ? { ok: true }
      : { ok: false, reason: 'Chữ ký số WebAuthn P-256 không hợp lệ.' };
  } catch (err) {
    return {
      ok: false,
      reason:
        err instanceof Error
          ? err.message
          : 'Không thể xác minh chữ ký mật mã WebAuthn P-256.',
    };
  }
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
        pubKeyCredParams: [{ alg: -7, type: 'public-key' }],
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

    const attResponse = credential.response as AuthenticatorAttestationResponse & {
      getPublicKey?: () => ArrayBuffer | null;
      getPublicKeyAlgorithm?: () => number;
    };

    let publicKeySpki: string | null = null;
    const alg =
      typeof attResponse.getPublicKeyAlgorithm === 'function'
        ? attResponse.getPublicKeyAlgorithm()
        : -7;
    if (alg === -7 && typeof attResponse.getPublicKey === 'function') {
      const spkiBuffer = attResponse.getPublicKey();
      if (spkiBuffer) {
        publicKeySpki = bufferToBase64Url(spkiBuffer);
      }
    }
    if (!publicKeySpki && attResponse.attestationObject) {
      publicKeySpki = extractP256SpkiFromAttestationObject(attResponse.attestationObject);
    }

    if (!publicKeySpki) {
      return {
        success: false,
        error:
          'Thiết bị không trả về khóa công khai chuẩn ECDSA P-256 (ES256). Vui lòng dùng mã Code hoặc trình duyệt hỗ trợ P-256.',
      };
    }

    return {
      success: true,
      credentialId: bufferToBase64Url(credential.rawId),
      publicKeySpki,
      algorithm: -7,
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

export async function verifyMemberBiometric(
  credentialId: string,
  publicKeySpki?: string
): Promise<BiometricResult> {
  if (!publicKeySpki || !publicKeySpki.trim()) {
    return {
      success: false,
      requiresReEnroll: true,
      error:
        'Thông tin Face ID cũ chưa có khóa công khai P-256 để xác minh chữ ký. Vui lòng nhập mã Code và đăng ký lại sinh trắc học.',
    };
  }

  const availability = await checkBiometricAvailability();
  if (!availability.supported) {
    return { success: false, error: availability.reason };
  }

  try {
    const challenge = new Uint8Array(32);
    crypto.getRandomValues(challenge);
    const expectedChallengeB64 = bufferToBase64Url(challenge);
    const rawIdBytes = base64UrlToUint8Array(credentialId);

    const assertion = (await navigator.credentials.get({
      publicKey: {
        challenge,
        rpId: window.location.hostname,
        allowCredentials: [
          {
            id: toArrayBuffer(rawIdBytes),
            type: 'public-key',
            transports: ['internal'],
          },
        ],
        userVerification: 'required',
        timeout: 60000,
      },
    })) as PublicKeyCredential | null;

    if (!assertion) {
      return { success: false, error: 'Xác thực khuôn mặt chưa thành công.' };
    }

    const assertionCredId = bufferToBase64Url(assertion.rawId);
    if (assertionCredId !== credentialId && assertion.id !== credentialId) {
      return {
        success: false,
        error: 'Thông tin định danh sinh trắc học trả về không khớp thành viên đã đăng ký.',
      };
    }

    const response = assertion.response as AuthenticatorAssertionResponse;
    const verification = await verifyWebAuthnAssertionP256({
      expectedChallengeB64,
      expectedOrigin: window.location.origin,
      expectedRpId: window.location.hostname,
      spkiBase64Url: publicKeySpki,
      clientDataJSON: response.clientDataJSON,
      authenticatorData: response.authenticatorData,
      signatureDer: response.signature,
    });

    if (!verification.ok) {
      return {
        success: false,
        error: verification.reason || 'Xác minh chữ ký sinh trắc học WebAuthn thất bại.',
      };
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

import { z } from "zod";

export const ENCRYPTED_BACKUP_FORMAT = "HOME_MONI_ENCRYPTED_BACKUP_V1" as const;
export const DEFAULT_PBKDF2_ITERATIONS = 210_000;
export const MIN_BACKUP_PASSPHRASE_LENGTH = 6;

export const EncryptedBackupEnvelopeSchema = z.object({
  format: z.literal(ENCRYPTED_BACKUP_FORMAT),
  version: z.literal(1),
  kdf: z.literal("PBKDF2-SHA256"),
  iterations: z.number().int().min(100_000).max(2_000_000),
  cipher: z.literal("AES-256-GCM"),
  saltBase64: z.string().min(16),
  ivBase64: z.string().min(12),
  ciphertextBase64: z.string().min(16),
  createdAt: z.string().min(1),
});

export type EncryptedBackupEnvelope = z.infer<typeof EncryptedBackupEnvelopeSchema>;

export type EncryptBackupResult =
  | {
      ok: true;
      envelope: EncryptedBackupEnvelope;
      jsonText: string;
    }
  | {
      ok: false;
      error: string;
    };

export type DecryptBackupResult =
  | {
      ok: true;
      plainJson: string;
      envelope: EncryptedBackupEnvelope;
    }
  | {
      ok: false;
      error: string;
    };

function getWebCrypto(): Crypto {
  const cryptoObj = globalThis.crypto;
  if (!cryptoObj || !cryptoObj.subtle || typeof cryptoObj.getRandomValues !== "function") {
    throw new Error(
      "Trình duyệt hoặc môi trường hiện tại không hỗ trợ Web Crypto API (yêu cầu HTTPS hoặc localhost)."
    );
  }
  return cryptoObj;
}

function uint8ToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== "undefined") {
    return Buffer.from(bytes).toString("base64");
  }
  const chunkSize = 0x8000;
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
    parts.push(String.fromCharCode(...slice));
  }
  return btoa(parts.join(""));
}

function base64ToUint8(base64: string): Uint8Array {
  const normalized = base64.trim();
  if (!normalized || normalized.length % 4 === 1 || !/^[A-Za-z0-9+/]*={0,2}$/.test(normalized)) {
    throw new Error("Chuỗi mã hóa Base64 không hợp lệ.");
  }
  if (typeof Buffer !== "undefined") {
    return new Uint8Array(Buffer.from(normalized, "base64"));
  }
  const binary = atob(normalized);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function toArrayBuffer(view: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(view.byteLength);
  copy.set(view);
  return copy.buffer;
}

async function deriveBackupAesKey(
  cryptoObj: Crypto,
  passphrase: string,
  salt: Uint8Array,
  iterations: number,
  usage: "encrypt" | "decrypt"
): Promise<CryptoKey> {
  const encoder = new TextEncoder();
  const keyMaterial = await cryptoObj.subtle.importKey(
    "raw",
    encoder.encode(passphrase),
    { name: "PBKDF2" },
    false,
    ["deriveKey"]
  );

  return cryptoObj.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: toArrayBuffer(salt),
      iterations,
      hash: "SHA-256",
    },
    keyMaterial,
    { name: "AES-GCM", length: 256 },
    false,
    [usage]
  );
}

export function isEncryptedBackupEnvelope(input: unknown): input is EncryptedBackupEnvelope {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return false;
  }
  const record = input as Record<string, unknown>;
  if (record.format !== ENCRYPTED_BACKUP_FORMAT) {
    return false;
  }
  return EncryptedBackupEnvelopeSchema.safeParse(input).success;
}

export function tryDetectEncryptedBackupText(rawText: string): {
  isEncrypted: boolean;
  envelope?: EncryptedBackupEnvelope;
  parseError?: string;
} {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return { isEncrypted: false };
  }
  try {
    const parsed: unknown = JSON.parse(trimmed, (key, value) => {
      if (key === "__proto__" || key === "constructor" || key === "prototype") {
        return undefined;
      }
      return value;
    });
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { isEncrypted: false };
    }
    const obj = parsed as Record<string, unknown>;
    if (obj.format !== ENCRYPTED_BACKUP_FORMAT) {
      return { isEncrypted: false };
    }
    const validated = EncryptedBackupEnvelopeSchema.safeParse(parsed);
    if (!validated.success) {
      return {
        isEncrypted: true,
        parseError: "Cấu trúc gói sao lưu mã hóa không đầy đủ hoặc đã bị hỏng.",
      };
    }
    return {
      isEncrypted: true,
      envelope: validated.data,
    };
  } catch {
    return { isEncrypted: false };
  }
}

export async function encryptBackupJson(
  plainJsonString: string,
  passphrase: string,
  options?: { iterations?: number; createdAt?: string }
): Promise<EncryptBackupResult> {
  if (!plainJsonString.trim()) {
    return { ok: false, error: "Nội dung dữ liệu sao lưu đang rỗng." };
  }
  if (!passphrase || passphrase.length < MIN_BACKUP_PASSPHRASE_LENGTH) {
    return {
      ok: false,
      error: `Mật khẩu mã hóa cần ít nhất ${MIN_BACKUP_PASSPHRASE_LENGTH} ký tự.`,
    };
  }

  const iterations = Math.min(
    2_000_000,
    Math.max(100_000, Math.floor(options?.iterations ?? DEFAULT_PBKDF2_ITERATIONS))
  );

  try {
    const cryptoObj = getWebCrypto();
    const salt = new Uint8Array(16);
    const iv = new Uint8Array(12);
    cryptoObj.getRandomValues(salt);
    cryptoObj.getRandomValues(iv);

    const aesKey = await deriveBackupAesKey(cryptoObj, passphrase, salt, iterations, "encrypt");
    const encoder = new TextEncoder();
    const plainBytes = encoder.encode(plainJsonString);
    const cipherBuffer = await cryptoObj.subtle.encrypt(
      { name: "AES-GCM", iv: toArrayBuffer(iv) },
      aesKey,
      toArrayBuffer(plainBytes)
    );

    const envelope: EncryptedBackupEnvelope = {
      format: ENCRYPTED_BACKUP_FORMAT,
      version: 1,
      kdf: "PBKDF2-SHA256",
      iterations,
      cipher: "AES-256-GCM",
      saltBase64: uint8ToBase64(salt),
      ivBase64: uint8ToBase64(iv),
      ciphertextBase64: uint8ToBase64(new Uint8Array(cipherBuffer)),
      createdAt: options?.createdAt ?? new Date().toISOString(),
    };

    return {
      ok: true,
      envelope,
      jsonText: JSON.stringify(envelope, null, 2),
    };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "Không thể mã hóa dữ liệu sao lưu trên trình duyệt hiện tại.",
    };
  }
}

export async function decryptBackupJson(
  rawTextOrEnvelope: string | EncryptedBackupEnvelope,
  passphrase: string
): Promise<DecryptBackupResult> {
  if (!passphrase) {
    return { ok: false, error: "Vui lòng nhập mật khẩu để giải mã tệp sao lưu." };
  }

  let envelope: EncryptedBackupEnvelope;
  if (typeof rawTextOrEnvelope === "string") {
    const detected = tryDetectEncryptedBackupText(rawTextOrEnvelope);
    if (!detected.isEncrypted) {
      return { ok: false, error: "Tệp không phải định dạng sao lưu mã hóa của HOME MONI." };
    }
    if (!detected.envelope) {
      return {
        ok: false,
        error: detected.parseError || "Cấu trúc gói sao lưu mã hóa không hợp lệ.",
      };
    }
    envelope = detected.envelope;
  } else {
    const parsed = EncryptedBackupEnvelopeSchema.safeParse(rawTextOrEnvelope);
    if (!parsed.success) {
      return { ok: false, error: "Cấu trúc gói sao lưu mã hóa không hợp lệ." };
    }
    envelope = parsed.data;
  }

  try {
    const cryptoObj = getWebCrypto();
    const salt = base64ToUint8(envelope.saltBase64);
    const iv = base64ToUint8(envelope.ivBase64);
    const ciphertext = base64ToUint8(envelope.ciphertextBase64);

    if (salt.byteLength < 8 || iv.byteLength !== 12 || ciphertext.byteLength < 16) {
      return { ok: false, error: "Dữ liệu mã hóa không đủ kích thước chuẩn AES-256-GCM." };
    }

    const aesKey = await deriveBackupAesKey(
      cryptoObj,
      passphrase,
      salt,
      envelope.iterations,
      "decrypt"
    );

    const decryptedBuffer = await cryptoObj.subtle.decrypt(
      { name: "AES-GCM", iv: toArrayBuffer(iv) },
      aesKey,
      toArrayBuffer(ciphertext)
    );

    const decoder = new TextDecoder("utf-8", { fatal: true });
    const plainJson = decoder.decode(decryptedBuffer);
    return {
      ok: true,
      plainJson,
      envelope,
    };
  } catch {
    return {
      ok: false,
      error: "Mật khẩu không đúng hoặc tệp sao lưu đã bị chỉnh sửa.",
    };
  }
}

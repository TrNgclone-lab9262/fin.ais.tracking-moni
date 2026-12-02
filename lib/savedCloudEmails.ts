/**
 * @file savedCloudEmails.ts
 * @description Quản lý danh sách Email Cloud đã nhớ trên thiết bị (Multi-Email Quick Chooser).
 * Quy ước an toàn: CHỈ lưu metadata hiển thị không nhạy cảm (email, displayName, householdName, lastSignedInAt).
 * TUYỆT ĐỐI KHÔNG lưu mật khẩu, PIN, access_token hay refresh_token vào danh sách này.
 */

export const SAVED_CLOUD_EMAILS_STORAGE_KEY = "HOME_MONI_SAVED_CLOUD_EMAILS_V1";
export const REMEMBER_CLOUD_EMAIL_PREF_KEY = "HOME_MONI_REMEMBER_EMAIL_PREF_V1";
export const MAX_SAVED_CLOUD_EMAILS = 8;

export interface SavedCloudEmailEntry {
  email: string;
  displayName?: string;
  householdName?: string;
  lastSignedInAt: string;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function getDefaultStorage(): StorageLike | null {
  if (typeof window === "undefined" || typeof window.localStorage === "undefined") {
    return null;
  }
  return window.localStorage;
}

export function normalizeCloudEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isValidCloudEmailFormat(email: string): boolean {
  const cleaned = normalizeCloudEmail(email);
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned);
}

function sanitizeSavedEntry(raw: unknown): SavedCloudEmailEntry | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const rawEmail = typeof obj.email === "string" ? normalizeCloudEmail(obj.email) : "";
  if (!isValidCloudEmailFormat(rawEmail)) return null;

  const displayName =
    typeof obj.displayName === "string" && obj.displayName.trim()
      ? obj.displayName.trim().slice(0, 60)
      : undefined;
  const householdName =
    typeof obj.householdName === "string" && obj.householdName.trim()
      ? obj.householdName.trim().slice(0, 80)
      : undefined;
  const lastSignedInAt =
    typeof obj.lastSignedInAt === "string" && obj.lastSignedInAt.trim()
      ? obj.lastSignedInAt.trim()
      : new Date(0).toISOString();

  return {
    email: rawEmail,
    ...(displayName ? { displayName } : {}),
    ...(householdName ? { householdName } : {}),
    lastSignedInAt,
  };
}

export function parseSavedCloudEmailsJson(raw: string | null): SavedCloudEmailEntry[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const byEmail = new Map<string, SavedCloudEmailEntry>();
    for (const item of parsed) {
      const clean = sanitizeSavedEntry(item);
      if (!clean) continue;
      const prev = byEmail.get(clean.email);
      if (!prev || clean.lastSignedInAt.localeCompare(prev.lastSignedInAt) > 0) {
        byEmail.set(clean.email, clean);
      }
    }
    return Array.from(byEmail.values())
      .sort((a, b) => b.lastSignedInAt.localeCompare(a.lastSignedInAt))
      .slice(0, MAX_SAVED_CLOUD_EMAILS);
  } catch {
    return [];
  }
}

export function loadSavedCloudEmails(
  storage: StorageLike | null = getDefaultStorage()
): SavedCloudEmailEntry[] {
  if (!storage) return [];
  try {
    return parseSavedCloudEmailsJson(storage.getItem(SAVED_CLOUD_EMAILS_STORAGE_KEY));
  } catch {
    return [];
  }
}

export function saveRememberedCloudEmail(
  entry: {
    email: string;
    displayName?: string;
    householdName?: string;
    lastSignedInAt?: string;
  },
  storage: StorageLike | null = getDefaultStorage()
): SavedCloudEmailEntry[] {
  const normalizedEmail = normalizeCloudEmail(entry.email);
  if (!isValidCloudEmailFormat(normalizedEmail)) {
    return loadSavedCloudEmails(storage);
  }

  const current = loadSavedCloudEmails(storage);
  const existing = current.find((item) => item.email === normalizedEmail);
  const cleanEntry: SavedCloudEmailEntry = {
    email: normalizedEmail,
    ...(entry.displayName?.trim()
      ? { displayName: entry.displayName.trim().slice(0, 60) }
      : existing?.displayName
        ? { displayName: existing.displayName }
        : {}),
    ...(entry.householdName?.trim()
      ? { householdName: entry.householdName.trim().slice(0, 80) }
      : existing?.householdName
        ? { householdName: existing.householdName }
        : {}),
    lastSignedInAt: entry.lastSignedInAt || new Date().toISOString(),
  };

  const next = [
    cleanEntry,
    ...current.filter((item) => item.email !== normalizedEmail),
  ].slice(0, MAX_SAVED_CLOUD_EMAILS);

  if (storage) {
    try {
      storage.setItem(SAVED_CLOUD_EMAILS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota / private mode errors
    }
  }
  return next;
}

export function removeSavedCloudEmail(
  email: string,
  storage: StorageLike | null = getDefaultStorage()
): SavedCloudEmailEntry[] {
  const normalizedEmail = normalizeCloudEmail(email);
  const current = loadSavedCloudEmails(storage);
  const next = current.filter((item) => item.email !== normalizedEmail);

  if (storage) {
    try {
      if (next.length === 0) {
        storage.removeItem(SAVED_CLOUD_EMAILS_STORAGE_KEY);
      } else {
        storage.setItem(SAVED_CLOUD_EMAILS_STORAGE_KEY, JSON.stringify(next));
      }
    } catch {
      // ignore storage errors
    }
  }
  return next;
}

export function clearAllSavedCloudEmails(
  storage: StorageLike | null = getDefaultStorage()
): void {
  if (!storage) return;
  try {
    storage.removeItem(SAVED_CLOUD_EMAILS_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

export function getRememberCloudEmailPreference(
  storage: StorageLike | null = getDefaultStorage()
): boolean {
  if (!storage) return true;
  try {
    const raw = storage.getItem(REMEMBER_CLOUD_EMAIL_PREF_KEY);
    if (raw === "false") return false;
    return true;
  } catch {
    return true;
  }
}

export function setRememberCloudEmailPreference(
  remember: boolean,
  storage: StorageLike | null = getDefaultStorage()
): void {
  if (!storage) return;
  try {
    storage.setItem(REMEMBER_CLOUD_EMAIL_PREF_KEY, remember ? "true" : "false");
  } catch {
    // ignore
  }
}

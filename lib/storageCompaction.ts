import { InteriorStudioState } from "@/types/finance";
import { getLocalDateKey } from "./toastSnooze";
import {
  SnagPhotoEntry,
  deleteSnagPhoto,
  listSnagPhotoEntries,
} from "./snagPhotoVault";
import {
  CustomGlbEntry,
  deleteCustomGlbBuffer,
  listCustomGlbEntries,
} from "./interiorGlbVault";

export type CompactionCategory =
  | "ORPHAN_SNAG_PHOTO"
  | "ORPHAN_CUSTOM_GLB"
  | "LEGACY_LOCAL_KEY"
  | "EXPIRED_SESSION_SNOOZE";

export interface CompactionCandidateItem {
  id: string;
  category: CompactionCategory;
  label: string;
  estimatedBytes: number;
  storageLocation: "indexeddb" | "localstorage" | "sessionstorage";
}

export interface CompactionReport {
  totalCandidates: number;
  totalReclaimableBytes: number;
  orphanPhotoCount: number;
  orphanGlbCount: number;
  legacyKeyCount: number;
  expiredSnoozeCount: number;
  activePhotoCount: number;
  activeGlbCount: number;
  candidates: CompactionCandidateItem[];
}

export interface CompactionExecutionOptions {
  categories?: CompactionCategory[];
}

export interface CompactionExecutionResult {
  removedCount: number;
  reclaimedBytes: number;
  removedByCategory: Record<CompactionCategory, number>;
  remainingReport: CompactionReport;
}

export type StorageLike = Pick<Storage, "length" | "key" | "getItem" | "removeItem">;

export interface StorageCompactionEnvironment {
  todayDateKey?: string;
  localStorage?: StorageLike | null;
  sessionStorage?: StorageLike | null;
  listSnagPhotos?: () => Promise<SnagPhotoEntry[]>;
  deleteSnagPhoto?: (key: string) => Promise<void>;
  listCustomGlbs?: () => Promise<CustomGlbEntry[]>;
  deleteCustomGlb?: (id: string) => Promise<void>;
}

const LEGACY_EXACT_LOCAL_KEYS = new Set([
  "HOME_MONI_DATA_V1",
  "HOME_MONI_DATA_V2",
  "HOME_MONI_DATA_V3",
  "HOME_MONI_DATA_V4",
  "HOME_MONI_OUTBOX_V1",
  "HOME_MONI_TABLE_COLS_V1",
]);

const LEGACY_PREFIXES = ["HOME_MONI_TABLE_COLS_V1::"];
const SNOOZE_PREFIX = "HOME_MONI_TOAST_SNOOZE_V1::";

export function isProtectedActiveStorageKey(key: string): boolean {
  if (!key) return false;
  if (key.startsWith("HOME_MONI_DATA_V4::")) return true;
  if (key.startsWith("HOME_MONI_OUTBOX_V1::")) return true;
  if (key.startsWith("HOME_MONI_WALLPAPERS_V1")) return true;
  if (key.startsWith("HOME_MONI_AUTH_LOCKOUT_V1")) return true;
  if (key.startsWith("HOME_MONI_TABLE_COLS_V2::")) return true;
  if (key.startsWith("HOME_MONI_TABLE_DENSITY_V1::")) return true;
  if (key.startsWith("HOME_MONI_TABLE_PAGE_SIZE_V1::")) return true;
  return false;
}

export function isLegacyObsoleteLocalKey(key: string): boolean {
  if (!key || isProtectedActiveStorageKey(key)) return false;
  if (LEGACY_EXACT_LOCAL_KEYS.has(key)) return true;
  return LEGACY_PREFIXES.some((prefix) => key.startsWith(prefix));
}

export function collectActiveInteriorMediaRefs(studio: InteriorStudioState): {
  photoKeys: Set<string>;
  glbIds: Set<string>;
} {
  const photoKeys = new Set<string>();
  const glbIds = new Set<string>();

  for (const item of studio.handoverChecklist || []) {
    if (typeof item.localPhotoKey === "string" && item.localPhotoKey.trim()) {
      photoKeys.add(item.localPhotoKey.trim());
    }
  }

  for (const scenario of studio.scenarios || []) {
    for (const item of scenario.items || []) {
      if (typeof item.customGlbId === "string" && item.customGlbId.trim()) {
        glbIds.add(item.customGlbId.trim());
      }
    }
  }

  return { photoKeys, glbIds };
}

function estimateUtf16Bytes(value: string | null): number {
  if (!value) return 0;
  return value.length * 2;
}

function resolveEnv(env?: StorageCompactionEnvironment): Required<StorageCompactionEnvironment> {
  const browserLs =
    typeof window !== "undefined" && typeof window.localStorage !== "undefined"
      ? window.localStorage
      : null;
  const browserSs =
    typeof window !== "undefined" && typeof window.sessionStorage !== "undefined"
      ? window.sessionStorage
      : null;

  return {
    todayDateKey: env?.todayDateKey ?? getLocalDateKey(),
    localStorage: env?.localStorage !== undefined ? env.localStorage : browserLs,
    sessionStorage: env?.sessionStorage !== undefined ? env.sessionStorage : browserSs,
    listSnagPhotos: env?.listSnagPhotos ?? listSnagPhotoEntries,
    deleteSnagPhoto: env?.deleteSnagPhoto ?? deleteSnagPhoto,
    listCustomGlbs: env?.listCustomGlbs ?? listCustomGlbEntries,
    deleteCustomGlb: env?.deleteCustomGlb ?? deleteCustomGlbBuffer,
  };
}

export async function inspectStorageCompaction(
  studio: InteriorStudioState,
  env?: StorageCompactionEnvironment
): Promise<CompactionReport> {
  const resolved = resolveEnv(env);
  const { photoKeys: activePhotoKeys, glbIds: activeGlbIds } =
    collectActiveInteriorMediaRefs(studio);

  const candidates: CompactionCandidateItem[] = [];

  // 1. Orphaned snag photos in IndexedDB / LocalStorage fallback
  let storedPhotos: SnagPhotoEntry[] = [];
  try {
    storedPhotos = await resolved.listSnagPhotos();
  } catch {
    storedPhotos = [];
  }
  let orphanPhotoCount = 0;
  for (const photo of storedPhotos) {
    if (!photo.key || activePhotoKeys.has(photo.key)) continue;
    orphanPhotoCount += 1;
    candidates.push({
      id: photo.key,
      category: "ORPHAN_SNAG_PHOTO",
      label: `Ảnh nghiệm thu cũ (${photo.key})`,
      estimatedBytes: Math.max(0, photo.sizeBytes || 0),
      storageLocation: photo.storage,
    });
  }

  // 2. Orphaned custom .glb/.gltf 3D models in IndexedDB
  let storedGlbs: CustomGlbEntry[] = [];
  try {
    storedGlbs = await resolved.listCustomGlbs();
  } catch {
    storedGlbs = [];
  }
  let orphanGlbCount = 0;
  for (const glb of storedGlbs) {
    if (!glb.id || activeGlbIds.has(glb.id)) continue;
    orphanGlbCount += 1;
    candidates.push({
      id: glb.id,
      category: "ORPHAN_CUSTOM_GLB",
      label: `Mô hình 3D không còn dùng (${glb.fileName})`,
      estimatedBytes: Math.max(0, glb.sizeBytes || 0),
      storageLocation: "indexeddb",
    });
  }

  // 3. Legacy obsolete keys in localStorage (never touches active scoped V4 / Outbox)
  let legacyKeyCount = 0;
  if (resolved.localStorage) {
    try {
      for (let i = 0; i < resolved.localStorage.length; i += 1) {
        const key = resolved.localStorage.key(i);
        if (!key || !isLegacyObsoleteLocalKey(key)) continue;
        legacyKeyCount += 1;
        const raw = resolved.localStorage.getItem(key);
        candidates.push({
          id: key,
          category: "LEGACY_LOCAL_KEY",
          label: `Khóa bộ nhớ cũ (${key})`,
          estimatedBytes: estimateUtf16Bytes(raw),
          storageLocation: "localstorage",
        });
      }
    } catch {
      // ignore localStorage enumeration errors
    }
  }

  // 4. Expired sessionStorage snooze ledgers from previous days
  let expiredSnoozeCount = 0;
  if (resolved.sessionStorage) {
    try {
      for (let i = 0; i < resolved.sessionStorage.length; i += 1) {
        const key = resolved.sessionStorage.key(i);
        if (!key || !key.startsWith(SNOOZE_PREFIX)) continue;
        const raw = resolved.sessionStorage.getItem(key);
        let isExpired = false;
        if (!raw) {
          isExpired = true;
        } else {
          try {
            const parsed = JSON.parse(raw) as { dateKey?: string };
            if (!parsed || typeof parsed.dateKey !== "string" || parsed.dateKey !== resolved.todayDateKey) {
              isExpired = true;
            }
          } catch {
            isExpired = true;
          }
        }
        if (isExpired) {
          expiredSnoozeCount += 1;
          candidates.push({
            id: key,
            category: "EXPIRED_SESSION_SNOOZE",
            label: "Nhật ký tạm ẩn nhắc hạn ngày cũ",
            estimatedBytes: estimateUtf16Bytes(raw),
            storageLocation: "sessionstorage",
          });
        }
      }
    } catch {
      // ignore sessionStorage enumeration errors
    }
  }

  const totalReclaimableBytes = candidates.reduce((sum, item) => sum + item.estimatedBytes, 0);

  return {
    totalCandidates: candidates.length,
    totalReclaimableBytes,
    orphanPhotoCount,
    orphanGlbCount,
    legacyKeyCount,
    expiredSnoozeCount,
    activePhotoCount: activePhotoKeys.size,
    activeGlbCount: activeGlbIds.size,
    candidates,
  };
}

export async function runSafeStorageCompaction(
  studio: InteriorStudioState,
  options?: CompactionExecutionOptions,
  env?: StorageCompactionEnvironment
): Promise<CompactionExecutionResult> {
  const resolved = resolveEnv(env);
  const before = await inspectStorageCompaction(studio, resolved);
  const allowedCategories = options?.categories ? new Set(options.categories) : null;

  const removedByCategory: Record<CompactionCategory, number> = {
    ORPHAN_SNAG_PHOTO: 0,
    ORPHAN_CUSTOM_GLB: 0,
    LEGACY_LOCAL_KEY: 0,
    EXPIRED_SESSION_SNOOZE: 0,
  };

  let removedCount = 0;
  let reclaimedBytes = 0;

  for (const item of before.candidates) {
    if (allowedCategories && !allowedCategories.has(item.category)) {
      continue;
    }

    if (item.category === "ORPHAN_SNAG_PHOTO") {
      await resolved.deleteSnagPhoto(item.id);
    } else if (item.category === "ORPHAN_CUSTOM_GLB") {
      await resolved.deleteCustomGlb(item.id);
    } else if (item.category === "LEGACY_LOCAL_KEY") {
      if (resolved.localStorage && isLegacyObsoleteLocalKey(item.id)) {
        resolved.localStorage.removeItem(item.id);
      } else {
        continue;
      }
    } else if (item.category === "EXPIRED_SESSION_SNOOZE") {
      if (resolved.sessionStorage && item.id.startsWith(SNOOZE_PREFIX)) {
        resolved.sessionStorage.removeItem(item.id);
      } else {
        continue;
      }
    }

    removedCount += 1;
    reclaimedBytes += item.estimatedBytes;
    removedByCategory[item.category] += 1;
  }

  const remainingReport = await inspectStorageCompaction(studio, resolved);

  return {
    removedCount,
    reclaimedBytes,
    removedByCategory,
    remainingReport,
  };
}

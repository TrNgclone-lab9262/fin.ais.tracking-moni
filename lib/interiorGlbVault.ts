/**
 * Kho lưu trữ Hybrid Local-First + Supabase Storage Cloud Sync cho mô hình 3D tùy chỉnh (.glb / .gltf)
 * do người dùng tải lên SKYONE 3D Studio.
 * - Lưu cục bộ IndexedDB để nạp tức thì 0ms và không làm tràn localStorage (~5MB).
 * - Đồng bộ nền lên Supabase Storage bucket `household-media` tại `{householdId}/glb/{id}.glb`
 *   để 2 vợ chồng xem chung mô hình 3D trên mọi thiết bị.
 */

import { isSupabaseConfigured, supabase, withSupabaseAuthRetry } from "./supabaseClient";

const DB_NAME = "skyone_studio_glb_vault_v1";
const STORE_NAME = "glb_models";
const MEDIA_BUCKET = "household-media";
const MAX_GLB_BYTES = 15 * 1024 * 1024; // 15 MB
const SAFE_GLB_ID_REGEX = /^[a-zA-Z0-9_-]{4,120}$/;

export interface StoredGlbRecord {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  buffer: ArrayBuffer;
  createdAt: string;
}

const MAX_MEMORY_GLB_ENTRIES = 8;
const memoryCache = new Map<string, ArrayBuffer>();
let activeCloudHouseholdId: string | null = null;

function setMemoryGlbCache(id: string, buffer: ArrayBuffer): void {
  if (memoryCache.has(id)) {
    memoryCache.delete(id);
  }
  memoryCache.set(id, buffer);
  while (memoryCache.size > MAX_MEMORY_GLB_ENTRIES) {
    const oldest = memoryCache.keys().next().value;
    if (oldest === undefined) break;
    memoryCache.delete(oldest);
  }
}

export function configureGlbCloudHousehold(householdId: string | null): void {
  activeCloudHouseholdId = householdId && /^[0-9a-fA-F-]{36}$/.test(householdId) ? householdId : null;
}

function resolveModelExtension(fileName?: string, mimeType?: string): ".glb" | ".gltf" {
  if (fileName && fileName.toLowerCase().endsWith(".gltf")) {
    return ".gltf";
  }
  if (mimeType && mimeType.toLowerCase().includes("gltf+json")) {
    return ".gltf";
  }
  return ".glb";
}

function resolveModelMimeType(ext: ".glb" | ".gltf", providedMimeType?: string): string {
  if (ext === ".gltf") {
    return providedMimeType && providedMimeType.trim() ? providedMimeType : "model/gltf+json";
  }
  return providedMimeType && providedMimeType.trim() ? providedMimeType : "model/gltf-binary";
}

function buildCloudGlbPath(
  householdId: string,
  id: string,
  ext: ".glb" | ".gltf" = ".glb"
): string | null {
  if (!SAFE_GLB_ID_REGEX.test(id)) return null;
  return `${householdId}/glb/${id}${ext}`;
}

function openVaultDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: "id" });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function persistGlbLocally(record: StoredGlbRecord): Promise<void> {
  setMemoryGlbCache(record.id, record.buffer.slice(0));
  const db = await openVaultDb();
  if (!db) return;

  try {
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, "readwrite");
        tx.objectStore(STORE_NAME).put(record);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
        tx.onabort = () => resolve();
      } catch {
        resolve();
      }
    });
  } finally {
    try {
      db.close();
    } catch {
      // ignore close errors
    }
  }
}

async function uploadGlbToCloud(
  id: string,
  buffer: ArrayBuffer,
  mimeType: string,
  fileName?: string
): Promise<{ synced: boolean; error?: string }> {
  if (!isSupabaseConfigured || !supabase || !activeCloudHouseholdId) {
    return { synced: false };
  }
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    return { synced: false, error: "Thiết bị đang ngoại tuyến." };
  }
  const ext = resolveModelExtension(fileName, mimeType);
  const resolvedMime = resolveModelMimeType(ext, mimeType);
  const path = buildCloudGlbPath(activeCloudHouseholdId, id, ext);
  if (!path) {
    return { synced: false, error: "Mã mô hình 3D không hợp lệ." };
  }

  const client = supabase;
  try {
    const blob = new Blob([buffer], { type: resolvedMime });
    const { error } = await withSupabaseAuthRetry(
      () =>
        client.storage.from(MEDIA_BUCKET).upload(path, blob, {
          contentType: resolvedMime,
          upsert: true,
        }),
      { extractError: (r) => r.error }
    );
    if (error) {
      return {
        synced: false,
        error: error.message || "Không thể tải mô hình 3D lên Supabase Storage.",
      };
    }
    return { synced: true };
  } catch (err) {
    return {
      synced: false,
      error: err instanceof Error ? err.message : "Lỗi kết nối khi đồng bộ mô hình 3D.",
    };
  }
}

async function downloadGlbFromCloud(id: string): Promise<ArrayBuffer | null> {
  if (!isSupabaseConfigured || !supabase || !activeCloudHouseholdId) return null;
  if (typeof navigator !== "undefined" && !navigator.onLine) return null;

  const client = supabase;
  const candidateExts: Array<".glb" | ".gltf"> = [".glb", ".gltf"];

  for (const ext of candidateExts) {
    const path = buildCloudGlbPath(activeCloudHouseholdId, id, ext);
    if (!path) continue;

    try {
      const { data, error } = await withSupabaseAuthRetry(
        () => client.storage.from(MEDIA_BUCKET).download(path),
        { extractError: (r) => r.error }
      );
      if (error || !data) continue;
      const buffer = await data.arrayBuffer();
      if (buffer.byteLength <= 0 || buffer.byteLength > MAX_GLB_BYTES) continue;

      await persistGlbLocally({
        id,
        fileName: `${id}${ext}`,
        mimeType: resolveModelMimeType(ext, data.type),
        sizeBytes: buffer.byteLength,
        buffer: buffer.slice(0),
        createdAt: new Date().toISOString(),
      });
      return buffer;
    } catch {
      // try next extension candidate
    }
  }

  return null;
}

export async function saveCustomGlbFile(file: File): Promise<{
  ok: boolean;
  id?: string;
  fileName?: string;
  cloudSynced?: boolean;
  cloudError?: string;
  error?: string;
}> {
  const lower = file.name.toLowerCase();
  if (!lower.endsWith(".glb") && !lower.endsWith(".gltf")) {
    return {
      ok: false,
      error: "Chỉ hỗ trợ định dạng mô hình 3D chuẩn .glb hoặc .gltf.",
    };
  }
  if (file.size <= 0) {
    return { ok: false, error: "File mô hình 3D rỗng." };
  }
  if (file.size > MAX_GLB_BYTES) {
    return {
      ok: false,
      error: "Dung lượng file vượt quá giới hạn 15 MB. Hãy nén Draco/Meshopt trước khi nạp.",
    };
  }

  try {
    const buffer = await file.arrayBuffer();
    const id = `glb_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const ext = resolveModelExtension(file.name, file.type);
    const mimeType = resolveModelMimeType(ext, file.type);

    await persistGlbLocally({
      id,
      fileName: file.name,
      mimeType,
      sizeBytes: file.size,
      buffer: buffer.slice(0),
      createdAt: new Date().toISOString(),
    });

    const cloudRes = await uploadGlbToCloud(id, buffer, mimeType, file.name);
    return {
      ok: true,
      id,
      fileName: file.name,
      cloudSynced: cloudRes.synced,
      cloudError: cloudRes.error,
    };
  } catch {
    return {
      ok: false,
      error: "Không thể đọc dữ liệu file 3D. Vui lòng thử lại với file .glb/.gltf hợp lệ.",
    };
  }
}

export async function loadCustomGlbBuffer(id: string): Promise<ArrayBuffer | null> {
  if (!id) return null;
  const cached = memoryCache.get(id);
  if (cached && cached.byteLength > 0) {
    setMemoryGlbCache(id, cached);
    return cached;
  }

  const db = await openVaultDb();
  if (db) {
    let found: ArrayBuffer | null = null;
    try {
      found = await new Promise<ArrayBuffer | null>((resolve) => {
        try {
          const tx = db.transaction(STORE_NAME, "readonly");
          const req = tx.objectStore(STORE_NAME).get(id);
          req.onsuccess = () => {
            const rec = req.result as StoredGlbRecord | undefined;
            if (rec?.buffer) {
              setMemoryGlbCache(id, rec.buffer);
              resolve(rec.buffer);
            } else {
              resolve(null);
            }
          };
          req.onerror = () => resolve(null);
        } catch {
          resolve(null);
        }
      });
    } finally {
      try {
        db.close();
      } catch {
        // ignore close errors
      }
    }
    if (found) return found;
  }

  // Fallback kéo từ Supabase Storage nếu mô hình được tải từ máy còn lại
  return downloadGlbFromCloud(id);
}

export async function hasCustomGlbBuffer(id: string): Promise<boolean> {
  if (!id) return false;
  if (memoryCache.has(id)) return true;
  const buf = await loadCustomGlbBuffer(id);
  return buf !== null;
}

export async function deleteCustomGlbBuffer(id: string): Promise<void> {
  if (!id) return;
  memoryCache.delete(id);
  const db = await openVaultDb();
  if (db) {
    try {
      await new Promise<void>((resolve) => {
        try {
          const tx = db.transaction(STORE_NAME, "readwrite");
          tx.objectStore(STORE_NAME).delete(id);
          tx.oncomplete = () => resolve();
          tx.onerror = () => resolve();
          tx.onabort = () => resolve();
        } catch {
          resolve();
        }
      });
    } finally {
      try {
        db.close();
      } catch {
        // ignore close errors
      }
    }
  }

  if (isSupabaseConfigured && supabase && activeCloudHouseholdId) {
    const glbPath = buildCloudGlbPath(activeCloudHouseholdId, id, ".glb");
    const gltfPath = buildCloudGlbPath(activeCloudHouseholdId, id, ".gltf");
    const paths = [glbPath, gltfPath].filter((p): p is string => Boolean(p));
    if (paths.length > 0) {
      const client = supabase;
      void withSupabaseAuthRetry(
        () => client.storage.from(MEDIA_BUCKET).remove(paths),
        { extractError: (r) => r.error }
      ).catch(() => undefined);
    }
  }
}

export async function clearAllCustomGlbBuffers(): Promise<void> {
  memoryCache.clear();
  const db = await openVaultDb();
  if (!db) return;
  try {
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, "readwrite");
        tx.objectStore(STORE_NAME).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
        tx.onabort = () => resolve();
      } catch {
        resolve();
      }
    });
  } finally {
    try {
      db.close();
    } catch {
      // ignore close errors
    }
  }
}

export interface CustomGlbEntry {
  id: string;
  fileName: string;
  sizeBytes: number;
  createdAt?: string;
}

export async function listCustomGlbEntries(): Promise<CustomGlbEntry[]> {
  const db = await openVaultDb();
  if (!db) return [];
  try {
    const records = await new Promise<StoredGlbRecord[]>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, "readonly");
        const req = tx.objectStore(STORE_NAME).getAll();
        req.onsuccess = () =>
          resolve(Array.isArray(req.result) ? (req.result as StoredGlbRecord[]) : []);
        req.onerror = () => resolve([]);
      } catch {
        resolve([]);
      }
    });
    return records
      .filter((rec): rec is StoredGlbRecord => Boolean(rec && typeof rec.id === "string"))
      .map((rec) => ({
        id: rec.id,
        fileName: rec.fileName || `${rec.id}.glb`,
        sizeBytes:
          typeof rec.sizeBytes === "number" && Number.isFinite(rec.sizeBytes)
            ? rec.sizeBytes
            : rec.buffer?.byteLength || 0,
        createdAt: rec.createdAt,
      }));
  } finally {
    try {
      db.close();
    } catch {
      // ignore close errors
    }
  }
}


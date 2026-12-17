import {
  OutboxCapacityInfo,
  OutboxEntry,
  getOutboxCapacityInfo,
} from "./offlineOutbox";

export type StorageQuotaLevel = "OK" | "WARNING" | "CRITICAL";

export interface StorageQuotaDiagnostics {
  supported: boolean;
  usageBytes: number;
  quotaBytes: number;
  usagePercent: number;
  level: StorageQuotaLevel;
}

export interface OfflineHealthSummary {
  isOnline: boolean;
  quota: StorageQuotaDiagnostics;
  outbox: OutboxCapacityInfo;
  hasWarning: boolean;
  warnings: string[];
}

export const STORAGE_WARNING_PERCENT = 80;
export const STORAGE_CRITICAL_PERCENT = 95;

export function classifyStorageQuotaLevel(usagePercent: number): StorageQuotaLevel {
  if (usagePercent >= STORAGE_CRITICAL_PERCENT) return "CRITICAL";
  if (usagePercent >= STORAGE_WARNING_PERCENT) return "WARNING";
  return "OK";
}

export function formatBytesHuman(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"] as const;
  let value = bytes;
  let unitIdx = 0;
  while (value >= 1024 && unitIdx < units.length - 1) {
    value /= 1024;
    unitIdx += 1;
  }
  const formatted = unitIdx === 0 ? String(Math.round(value)) : value.toFixed(1);
  return `${formatted} ${units[unitIdx]}`;
}

export async function inspectBrowserStorageQuota(
  storageManager?: Pick<StorageManager, "estimate">
): Promise<StorageQuotaDiagnostics> {
  const manager =
    storageManager ??
    (typeof navigator !== "undefined" && "storage" in navigator
      ? navigator.storage
      : undefined);

  if (!manager || typeof manager.estimate !== "function") {
    return {
      supported: false,
      usageBytes: 0,
      quotaBytes: 0,
      usagePercent: 0,
      level: "OK",
    };
  }

  try {
    const estimate = await manager.estimate();
    const usageBytes =
      typeof estimate.usage === "number" && Number.isFinite(estimate.usage)
        ? Math.max(0, estimate.usage)
        : 0;
    const quotaBytes =
      typeof estimate.quota === "number" && Number.isFinite(estimate.quota)
        ? Math.max(0, estimate.quota)
        : 0;
    const usagePercent =
      quotaBytes > 0 ? Math.min(100, Math.round((usageBytes / quotaBytes) * 1000) / 10) : 0;

    return {
      supported: true,
      usageBytes,
      quotaBytes,
      usagePercent,
      level: classifyStorageQuotaLevel(usagePercent),
    };
  } catch {
    return {
      supported: false,
      usageBytes: 0,
      quotaBytes: 0,
      usagePercent: 0,
      level: "OK",
    };
  }
}

export function buildOfflineHealthSummary(input: {
  isOnline: boolean;
  quota: StorageQuotaDiagnostics;
  outboxEntries: OutboxEntry[];
}): OfflineHealthSummary {
  const outbox = getOutboxCapacityInfo(input.outboxEntries);
  const warnings: string[] = [];

  if (!input.isOnline) {
    warnings.push(
      outbox.pending > 0
        ? `Thiết bị đang ngoại tuyến — có ${outbox.pending} thay đổi được giữ an toàn chờ có mạng.`
        : "Thiết bị đang ngoại tuyến — mọi thay đổi mới sẽ tự động xếp vào hàng đợi đồng bộ."
    );
  }

  if (outbox.failed > 0) {
    warnings.push(
      `${outbox.failed} mục đồng bộ tạm lỗi (DLQ) cần thử đẩy lại lên Cloud.`
    );
  }

  if (outbox.pausedSchemaMismatch > 0) {
    warnings.push(
      `${outbox.pausedSchemaMismatch} mục đang tạm dừng do lệch phiên bản schema Cloud.`
    );
  }

  if (input.quota.supported && input.quota.level !== "OK") {
    warnings.push(
      `Dung lượng lưu trữ trình duyệt đã dùng ${input.quota.usagePercent}% (${formatBytesHuman(
        input.quota.usageBytes
      )} / ${formatBytesHuman(input.quota.quotaBytes)}). Nên sao lưu JSON và dọn bớt dữ liệu cũ.`
    );
  }

  if (outbox.warningMessage) {
    warnings.push(outbox.warningMessage);
  }

  return {
    isOnline: input.isOnline,
    quota: input.quota,
    outbox,
    hasWarning: warnings.length > 0,
    warnings,
  };
}

"use client";

import React, { useEffect, useMemo, useState } from "react";
import { AlertTriangle, HardDrive, RefreshCw, WifiOff, X } from "lucide-react";
import { useFinanceCloud, useFinanceShell } from "@/context/FinanceContext";
import { useOnlineStatus } from "@/src/hooks/useOnlineStatus";
import {
  StorageQuotaDiagnostics,
  buildOfflineHealthSummary,
  formatBytesHuman,
  inspectBrowserStorageQuota,
} from "@/lib/storageDiagnostics";

interface OfflineStatusIndicatorProps {
  onOpenBackupModal?: () => void;
}

export function OfflineStatusIndicator({
  onOpenBackupModal,
}: OfflineStatusIndicatorProps) {
  const isOnline = useOnlineStatus();
  const {
    outboxEntries,
    isCloudConnected,
    isSyncing,
    syncWithCloud,
  } = useFinanceCloud();
  const { openSystemHub } = useFinanceShell();

  const [quota, setQuota] = useState<StorageQuotaDiagnostics>({
    supported: false,
    usageBytes: 0,
    quotaBytes: 0,
    usagePercent: 0,
    level: "OK",
  });
  const [dismissedSessionKey, setDismissedSessionKey] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void inspectBrowserStorageQuota().then((result) => {
      if (active) setQuota(result);
    });
    return () => {
      active = false;
    };
  }, [outboxEntries.length]);

  const summary = useMemo(
    () =>
      buildOfflineHealthSummary({
        isOnline,
        quota,
        outboxEntries,
      }),
    [isOnline, quota, outboxEntries]
  );

  if (!summary.hasWarning) {
    return null;
  }

  const warningSignature = `${isOnline ? "online" : "offline"}:${summary.outbox.failed}:${summary.outbox.pausedSchemaMismatch}:${summary.quota.level}`;
  if (isOnline && dismissedSessionKey === warningSignature) {
    return null;
  }

  const isCritical =
    summary.quota.level === "CRITICAL" || summary.outbox.failed > 0 || summary.outbox.pausedSchemaMismatch > 0;

  let primaryHeadline = summary.warnings[0] || "";
  if (!isOnline) {
    primaryHeadline =
      summary.outbox.pending > 0
        ? `Đang ngoại tuyến · ${summary.outbox.pending} thay đổi được giữ an toàn chờ có mạng`
        : "Thiết bị đang ngoại tuyến · Sổ sách vẫn ghi bình thường trên máy";
  } else if (summary.outbox.failed > 0 || summary.outbox.pausedSchemaMismatch > 0) {
    primaryHeadline = `Có ${
      summary.outbox.failed + summary.outbox.pausedSchemaMismatch
    } mục đồng bộ cần xử lý trong hàng đợi Outbox`;
  } else if (summary.quota.level !== "OK") {
    primaryHeadline = `Bộ nhớ trình duyệt đạt ${summary.quota.usagePercent}% (${formatBytesHuman(
      summary.quota.usageBytes
    )} / ${formatBytesHuman(summary.quota.quotaBytes)})`;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="offline-status-indicator"
      className={`border-b px-3.5 sm:px-6 lg:px-8 py-2 text-xs ${
        isCritical
          ? "bg-rose-50/95 dark:bg-rose-950/60 border-rose-200 dark:border-rose-800/70 text-rose-900 dark:text-rose-100"
          : "bg-amber-50/95 dark:bg-amber-950/60 border-amber-200 dark:border-amber-800/70 text-amber-950 dark:text-amber-100"
      }`}
    >
      <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          {!isOnline ? (
            <WifiOff className="w-4 h-4 text-amber-700 dark:text-amber-300 shrink-0" />
          ) : summary.quota.level !== "OK" ? (
            <HardDrive className="w-4 h-4 text-rose-600 dark:text-rose-300 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-300 shrink-0" />
          )}
          <p className="font-semibold truncate">{primaryHeadline}</p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {isOnline && isCloudConnected && (summary.outbox.failed > 0 || summary.outbox.pending > 0) && (
            <button
              type="button"
              disabled={isSyncing}
              onClick={() => void syncWithCloud()}
              className="min-h-[30px] px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3 h-3 ${isSyncing ? "animate-spin" : ""}`} />
              <span>Thử đồng bộ lại</span>
            </button>
          )}

          {(summary.outbox.failed > 0 || summary.outbox.pausedSchemaMismatch > 0 || summary.outbox.overflowed) && (
            <button
              type="button"
              onClick={() => openSystemHub("data_admin")}
              className="min-h-[30px] px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold whitespace-nowrap cursor-pointer"
            >
              Mở hàng đợi Outbox
            </button>
          )}

          {summary.quota.level !== "OK" && onOpenBackupModal && (
            <button
              type="button"
              onClick={onOpenBackupModal}
              className="min-h-[30px] px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-bold whitespace-nowrap cursor-pointer"
            >
              Sao lưu JSON
            </button>
          )}

          {isOnline && (
            <button
              type="button"
              onClick={() => setDismissedSessionKey(warningSignature)}
              aria-label="Ẩn thông báo trạng thái tạm thời"
              className="min-h-[30px] w-7 inline-flex items-center justify-center rounded-lg hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

"use client";

import React, { useState } from "react";
import { CloudOff, Download, Settings2, X } from "lucide-react";

interface LocalOnlyNoticeBannerProps {
  onOpenBackupModal: () => void;
  onOpenFamilyHub: () => void;
}

export function LocalOnlyNoticeBanner({
  onOpenBackupModal,
  onOpenFamilyHub,
}: LocalOnlyNoticeBannerProps) {
  const [dismissed, setDismissed] = useState(false);

  if (dismissed) return null;

  return (
    <div
      role="status"
      data-testid="local-only-notice-banner"
      className="border-b border-amber-200 dark:border-amber-800/70 bg-amber-50/95 dark:bg-amber-950/60 px-3.5 sm:px-6 lg:px-8 py-2"
    >
      <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-start sm:items-center gap-2 min-w-0 flex-1">
          <CloudOff className="w-4 h-4 text-amber-700 dark:text-amber-300 shrink-0 mt-0.5 sm:mt-0" />
          <p className="text-amber-950 dark:text-amber-100 font-medium leading-snug">
            <span className="font-bold">Chế độ cục bộ (Local-Only):</span> Chưa kết nối Supabase
            Cloud — dữ liệu hiện chỉ lưu trên trình duyệt thiết bị này.
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onOpenBackupModal}
            className="min-h-[32px] px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 hover:bg-amber-100/70 dark:hover:bg-slate-800 border border-amber-300/80 dark:border-amber-700/80 text-amber-900 dark:text-amber-200 font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            <Download className="w-3.5 h-3.5 shrink-0" />
            <span>Sao lưu JSON</span>
          </button>

          <button
            type="button"
            onClick={onOpenFamilyHub}
            className="hidden sm:inline-flex min-h-[32px] px-2.5 py-1 rounded-lg bg-amber-700 hover:bg-amber-800 text-white font-semibold items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            <Settings2 className="w-3.5 h-3.5 shrink-0" />
            <span>Cấu hình Cloud</span>
          </button>

          <button
            type="button"
            onClick={() => setDismissed(true)}
            aria-label="Ẩn cảnh báo chế độ cục bộ trong phiên này"
            title="Ẩn trong phiên này"
            className="min-h-[32px] w-8 inline-flex items-center justify-center rounded-lg text-amber-800 dark:text-amber-300 hover:bg-amber-200/60 dark:hover:bg-amber-900/60 cursor-pointer transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}

"use client";

import React, { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { useFinance } from "@/context/FinanceContext";
import { FamilyHub } from "@/components/views/FamilyHub";
import { SyncOutboxInspector } from "@/components/common/SyncOutboxInspector";

export function SystemFamilyHubTab() {
  const { isCloudConnected, lastSyncedAt } = useFinance();
  const [savedToast, setSavedToast] = useState<string | null>(null);
  const [aiServerReady, setAiServerReady] = useState<boolean | null>(null);

  useEffect(() => {
    fetch("/api/health")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) {
          const ready =
            typeof d.aiConfigured === "boolean"
              ? d.aiConfigured
              : typeof d.geminiConfigured === "boolean"
              ? d.geminiConfigured
              : false;
          setAiServerReady(ready);
        }
      })
      .catch(() => setAiServerReady(false));
  }, []);

  const flashSaved = (msg: string) => {
    setSavedToast(msg);
    setTimeout(() => setSavedToast(null), 2800);
  };

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      {savedToast && (
        <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center gap-2">
          <Check className="w-4 h-4 shrink-0" />
          <span>{savedToast}</span>
        </div>
      )}

      <div className="bg-white dark:bg-slate-900 rounded-xl p-5 sm:p-6 border border-[#DCE4EE] dark:border-slate-800 shadow-xs space-y-5">
        <FamilyHub onStatusToast={flashSaved} />

        <SyncOutboxInspector compact />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="p-3 bg-slate-50 dark:bg-slate-800/70 border border-[#E9EEF5] dark:border-slate-700 rounded-lg flex items-center justify-between gap-2">
            <span className="font-semibold text-slate-600 dark:text-slate-300">
              Dịch vụ AI Server (/api/ai)
            </span>
            <span
              className={`font-bold whitespace-nowrap ${
                aiServerReady === null
                  ? "text-slate-500 dark:text-slate-400"
                  : aiServerReady
                  ? "text-emerald-600 dark:text-emerald-400"
                  : "text-amber-600 dark:text-amber-400"
              }`}
            >
              {aiServerReady === null
                ? "Đang kiểm tra..."
                : aiServerReady
                ? "Gemini AI Sẵn sàng"
                : "Chế độ Heuristic Offline"}
            </span>
          </div>

          <div className="p-3 bg-slate-50 dark:bg-slate-800/70 border border-[#E9EEF5] dark:border-slate-700 rounded-lg flex items-center justify-between gap-2">
            <span className="font-semibold text-slate-600 dark:text-slate-300">
              Trạng thái đồng bộ gần nhất
            </span>
            <span className="font-semibold text-slate-700 dark:text-slate-200 tabular-nums whitespace-nowrap">
              {isCloudConnected
                ? lastSyncedAt
                  ? lastSyncedAt.toLocaleTimeString("vi-VN")
                  : "Realtime đang bật"
                : "Lưu cục bộ an toàn"}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

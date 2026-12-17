"use client";

import React from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Check, Loader2 } from "lucide-react";
import { ActiveTaskTone, useActiveTasks } from "@/context/ActiveTaskContext";
import { useFinanceCloud, useFinanceShell } from "@/context/FinanceContext";
import { usePWAUpdate } from "@/context/PWAUpdateContext";

const TONE_DOT_CLASS: Record<ActiveTaskTone, string> = {
  finance: "text-blue-600 dark:text-blue-400",
  skyone: "text-indigo-600 dark:text-indigo-400",
  gold: "text-amber-600 dark:text-amber-400",
  interior: "text-teal-600 dark:text-teal-400",
  neutral: "text-slate-600 dark:text-slate-300",
};

export function ActiveTaskCompactPill() {
  const { isLoaded, isAppLocked } = useFinanceShell();
  const { authGateStage, isSyncing, pendingOutboxCount } = useFinanceCloud();
  const { status: pwaStatus } = usePWAUpdate();
  const { tasks, completionFlash } = useActiveTasks();
  const prefersReducedMotion = useReducedMotion();

  if (
    !isLoaded ||
    (authGateStage !== "READY" && authGateStage !== "LOCAL_ONLY_MODE") ||
    isAppLocked
  ) {
    return null;
  }

  // Tổng hợp danh sách tác vụ đang chạy thực tế
  const combinedTasks = [...tasks];

  if (pwaStatus === "UPDATING" && !combinedTasks.some((t) => t.id === "pwa-updating")) {
    combinedTasks.unshift({
      id: "pwa-updating",
      label: "Đang cập nhật ứng dụng…",
      tone: "finance",
      startedAt: 0,
    });
  }

  if (isSyncing && !combinedTasks.some((t) => t.id === "cloud-sync")) {
    combinedTasks.push({
      id: "cloud-sync",
      label:
        pendingOutboxCount > 0
          ? `Đang đồng bộ Cloud (${pendingOutboxCount})…`
          : "Đang đồng bộ Cloud…",
      tone: "finance",
      startedAt: 0,
    });
  }

  const primaryTask = combinedTasks[0] ?? null;
  const extraTaskCount = Math.max(0, combinedTasks.length - 1);
  const showFlash = !primaryTask && Boolean(completionFlash);

  return (
    <div
      aria-live="polite"
      data-testid="active-task-compact-pill-host"
      className="fixed top-[calc(4rem+env(safe-area-inset-top,0px))] md:top-[5.35rem] left-1/2 -translate-x-1/2 z-40 pointer-events-none max-w-[92vw]"
    >
      <AnimatePresence mode="wait">
        {primaryTask ? (
          <motion.div
            key={`task-${primaryTask.id}`}
            role="status"
            data-testid="active-task-compact-pill"
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -10, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.95 }}
            transition={{ type: "spring", stiffness: 440, damping: 32 }}
            className="pointer-events-auto h-8 px-3.5 rounded-full bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-[var(--border-subtle)] shadow-lg flex items-center gap-2 text-xs font-bold text-[var(--heading)] whitespace-nowrap"
          >
            <Loader2 className={`w-3.5 h-3.5 animate-spin shrink-0 ${TONE_DOT_CLASS[primaryTask.tone]}`} />
            <span className="truncate max-w-[240px] sm:max-w-[300px]">{primaryTask.label}</span>
            {extraTaskCount > 0 && (
              <span className="text-[11px] font-extrabold text-slate-500 dark:text-slate-400 tabular-nums">
                +{extraTaskCount}
              </span>
            )}
          </motion.div>
        ) : showFlash && completionFlash ? (
          <motion.div
            key={`flash-${completionFlash.label}`}
            role="status"
            data-testid="active-task-compact-pill-done"
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.95 }}
            transition={{ duration: 0.18 }}
            className="pointer-events-auto h-8 px-3.5 rounded-full bg-emerald-600 text-white shadow-lg flex items-center gap-1.5 text-xs font-bold whitespace-nowrap"
          >
            <Check className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate max-w-[260px]">{completionFlash.label}</span>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

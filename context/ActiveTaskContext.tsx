"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

export type ActiveTaskTone = "finance" | "skyone" | "gold" | "interior" | "neutral";

export interface LiveTaskEntry {
  id: string;
  label: string;
  tone: ActiveTaskTone;
  startedAt: number;
}

export interface CompletionFlash {
  label: string;
  tone: ActiveTaskTone;
}

interface ActiveTaskContextValue {
  tasks: LiveTaskEntry[];
  completionFlash: CompletionFlash | null;
  startTask: (id: string, label: string, tone?: ActiveTaskTone) => void;
  finishTask: (id: string, completionLabel?: string) => void;
}

const noop = () => {};

const FALLBACK_VALUE: ActiveTaskContextValue = {
  tasks: [],
  completionFlash: null,
  startTask: noop,
  finishTask: noop,
};

const ActiveTaskContext = createContext<ActiveTaskContextValue>(FALLBACK_VALUE);

export function ActiveTaskProvider({ children }: { children: React.ReactNode }) {
  const [tasks, setTasks] = useState<LiveTaskEntry[]>([]);
  const tasksRef = useRef<LiveTaskEntry[]>([]);
  const [completionFlash, setCompletionFlash] = useState<CompletionFlash | null>(null);
  const flashTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (flashTimerRef.current !== null && typeof window !== "undefined") {
        window.clearTimeout(flashTimerRef.current);
      }
    };
  }, []);

  const startTask = useCallback((id: string, label: string, tone: ActiveTaskTone = "neutral") => {
    if (flashTimerRef.current !== null && typeof window !== "undefined") {
      window.clearTimeout(flashTimerRef.current);
      flashTimerRef.current = null;
    }
    setCompletionFlash(null);
    const nextTasks = [
      ...tasksRef.current.filter((t) => t.id !== id),
      { id, label, tone, startedAt: Date.now() },
    ];
    tasksRef.current = nextTasks;
    setTasks(nextTasks);
  }, []);

  const finishTask = useCallback((id: string, completionLabel?: string) => {
    const found = tasksRef.current.find((t) => t.id === id);
    const resolvedTone: ActiveTaskTone = found ? found.tone : "neutral";
    const nextTasks = tasksRef.current.filter((t) => t.id !== id);
    tasksRef.current = nextTasks;
    setTasks(nextTasks);

    if (completionLabel && typeof window !== "undefined") {
      if (flashTimerRef.current !== null) {
        window.clearTimeout(flashTimerRef.current);
      }
      setCompletionFlash({ label: completionLabel, tone: resolvedTone });
      flashTimerRef.current = window.setTimeout(() => {
        setCompletionFlash(null);
        flashTimerRef.current = null;
      }, 1800);
    }
  }, []);

  const value = useMemo<ActiveTaskContextValue>(
    () => ({
      tasks,
      completionFlash,
      startTask,
      finishTask,
    }),
    [tasks, completionFlash, startTask, finishTask]
  );

  return <ActiveTaskContext.Provider value={value}>{children}</ActiveTaskContext.Provider>;
}

export function useActiveTasks(): ActiveTaskContextValue {
  return useContext(ActiveTaskContext);
}

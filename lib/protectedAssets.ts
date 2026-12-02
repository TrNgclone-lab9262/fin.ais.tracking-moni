"use client";

import { useEffect, useState } from "react";
import { fetchWithCloudAuth } from "./aiFetch";

const protectedAssetUrlCache = new Map<string, string>();
const inFlightRequests = new Map<string, Promise<string | null>>();

export async function fetchProtectedAssetUrl(filename: string): Promise<string | null> {
  const cleanName = filename.trim();
  if (!cleanName || typeof window === "undefined") return null;

  const existing = protectedAssetUrlCache.get(cleanName);
  if (existing) return existing;

  const pending = inFlightRequests.get(cleanName);
  if (pending) return pending;

  const request = (async () => {
    try {
      const res = await fetchWithCloudAuth(
        `/api/protected-assets/${encodeURIComponent(cleanName)}`,
        { method: "GET" }
      );
      if (!res.ok) return null;
      const blob = await res.blob();
      const objectUrl = URL.createObjectURL(blob);
      protectedAssetUrlCache.set(cleanName, objectUrl);
      return objectUrl;
    } catch {
      return null;
    } finally {
      inFlightRequests.delete(cleanName);
    }
  })();

  inFlightRequests.set(cleanName, request);
  return request;
}

export function revokeProtectedAssetCache(): void {
  for (const objectUrl of protectedAssetUrlCache.values()) {
    try {
      URL.revokeObjectURL(objectUrl);
    } catch {
      // ignore
    }
  }
  protectedAssetUrlCache.clear();
  inFlightRequests.clear();
}

export function useProtectedAssetUrl(
  filename: string | null | undefined,
  enabled = true
): {
  url: string | null;
  loading: boolean;
  error: boolean;
} {
  const cleanName = filename?.trim() || "";
  const [url, setUrl] = useState<string | null>(() =>
    cleanName ? protectedAssetUrlCache.get(cleanName) ?? null : null
  );
  const [loading, setLoading] = useState<boolean>(
    Boolean(enabled && cleanName && !protectedAssetUrlCache.has(cleanName))
  );
  const [error, setError] = useState<boolean>(false);

  useEffect(() => {
    let cancelled = false;

    if (!enabled || !cleanName) {
      setUrl(null);
      setLoading(false);
      setError(false);
      return;
    }

    const cached = protectedAssetUrlCache.get(cleanName);
    if (cached) {
      setUrl(cached);
      setLoading(false);
      setError(false);
      return;
    }

    setLoading(true);
    setError(false);

    void fetchProtectedAssetUrl(cleanName).then((resolvedUrl) => {
      if (cancelled) return;
      if (resolvedUrl) {
        setUrl(resolvedUrl);
        setError(false);
      } else {
        setUrl(null);
        setError(true);
      }
      setLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [cleanName, enabled]);

  return { url, loading, error };
}

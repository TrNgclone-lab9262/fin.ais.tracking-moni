/**
 * @file goldFeedCache.ts
 * @description Bộ điều phối cache giá vàng tham chiếu:
 * - Gộp request đồng thời (Single-Flight Coalescing) để chống cache stampede.
 * - Giãn cách cooldown 20 giây cho force=1 (CHỈ khóa cooldown khi lần fetch LIVE thành công).
 * - Ghi cache đĩa nguyên tử (atomic unique temp file + rename) và dọn timer trong finally.
 */

import fs from 'node:fs/promises';
import crypto from 'node:crypto';

export const GOLD_CACHE_TTL_MS = 15 * 60 * 1000;
export const GOLD_FORCE_COOLDOWN_MS = 20 * 1000;
export const GOLD_UPSTREAM_TIMEOUT_MS = 3500;

export interface GoldFeedCacheFile {
  expiresAt: number;
  fetchedAtMs: number;
  worldXauUsdPerOz: number;
  usdVndRate: number;
  mode: 'LIVE_FEED' | 'BENCHMARK_FALLBACK';
}

export interface GoldUpstreamResult {
  worldXauUsdPerOz: number;
  usdVndRate: number;
  mode: 'LIVE_FEED' | 'BENCHMARK_FALLBACK';
}

export interface GoldFeedResolution {
  data: GoldFeedCacheFile;
  cooldownActive: boolean;
  cooldownRemainingSeconds: number;
}

export interface GoldFeedCoordinatorOptions {
  initialCache?: GoldFeedCacheFile | null;
  ttlMs?: number;
  forceCooldownMs?: number;
  now?: () => number;
  fetchUpstream: (fallbackBase: {
    worldXauUsdPerOz: number;
    usdVndRate: number;
  }) => Promise<GoldUpstreamResult>;
  persistCache?: (data: GoldFeedCacheFile) => Promise<void> | void;
}

export async function readDiskGoldCache(filePath: string): Promise<GoldFeedCacheFile | null> {
  try {
    const raw = await fs.readFile(filePath, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<GoldFeedCacheFile>;
    if (
      typeof parsed.expiresAt === 'number' &&
      typeof parsed.fetchedAtMs === 'number' &&
      typeof parsed.worldXauUsdPerOz === 'number' &&
      typeof parsed.usdVndRate === 'number' &&
      (parsed.mode === 'LIVE_FEED' || parsed.mode === 'BENCHMARK_FALLBACK')
    ) {
      return parsed as GoldFeedCacheFile;
    }
  } catch {
    // Bỏ qua nếu chưa có file cache hoặc file cũ bị hỏng
  }
  return null;
}

export async function writeDiskGoldCacheAtomic(
  filePath: string,
  data: GoldFeedCacheFile
): Promise<void> {
  const uniqueSuffix = `${process.pid}.${Date.now()}.${crypto.randomBytes(4).toString('hex')}`;
  const tempPath = `${filePath}.${uniqueSuffix}.tmp`;
  try {
    await fs.writeFile(tempPath, JSON.stringify(data), 'utf-8');
    await fs.rename(tempPath, filePath);
  } catch {
    try {
      await fs.unlink(tempPath);
    } catch {
      // Bỏ qua lỗi dọn tệp tạm nếu tệp chưa kịp tạo
    }
  }
}

export async function fetchLiveGoldAndFx(
  fallbackBase: { worldXauUsdPerOz: number; usdVndRate: number },
  timeoutMs: number = GOLD_UPSTREAM_TIMEOUT_MS,
  fetchImpl: typeof fetch = fetch
): Promise<GoldUpstreamResult> {
  let worldXauUsdPerOz = fallbackBase.worldXauUsdPerOz;
  let usdVndRate = fallbackBase.usdVndRate;
  let mode: 'LIVE_FEED' | 'BENCHMARK_FALLBACK' = 'BENCHMARK_FALLBACK';

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const [xauRes, fxRes] = await Promise.allSettled([
      fetchImpl('https://api.gold-api.com/price/XAU', { signal: controller.signal }),
      fetchImpl('https://open.er-api.com/v6/latest/USD', { signal: controller.signal }),
    ]);

    let gotLive = false;
    if (xauRes.status === 'fulfilled' && xauRes.value.ok) {
      const xauJson = (await xauRes.value.json()) as { price?: number };
      if (typeof xauJson.price === 'number' && xauJson.price > 1500 && xauJson.price < 15000) {
        worldXauUsdPerOz = Math.round(xauJson.price * 10) / 10;
        gotLive = true;
      }
    }
    if (fxRes.status === 'fulfilled' && fxRes.value.ok) {
      const fxJson = (await fxRes.value.json()) as { rates?: { VND?: number } };
      const vnd = fxJson.rates?.VND;
      if (typeof vnd === 'number' && vnd > 20000 && vnd < 38000) {
        usdVndRate = Math.round(vnd);
        gotLive = true;
      }
    }
    if (gotLive) {
      mode = 'LIVE_FEED';
    }
  } catch {
    // Giữ nguyên giá gần nhất / benchmark an toàn khi mất mạng hoặc timeout
  } finally {
    clearTimeout(timer);
  }

  return {
    worldXauUsdPerOz,
    usdVndRate,
    mode,
  };
}

export function createGoldFeedCoordinator(options: GoldFeedCoordinatorOptions) {
  const ttlMs = options.ttlMs ?? GOLD_CACHE_TTL_MS;
  const forceCooldownMs = options.forceCooldownMs ?? GOLD_FORCE_COOLDOWN_MS;
  const nowFn = options.now ?? (() => Date.now());

  let cachedFeed: GoldFeedCacheFile | null = options.initialCache ?? null;
  let lastLiveSuccessAtMs: number | null =
    cachedFeed && cachedFeed.mode === 'LIVE_FEED' ? cachedFeed.fetchedAtMs : null;
  let inFlightPromise: Promise<GoldFeedCacheFile> | null = null;

  async function resolveFeed(forceRefresh: boolean): Promise<GoldFeedResolution> {
    const nowMs = nowFn();

    // 1. Phản hồi ngay từ cache nếu chưa hết hạn và không yêu cầu forceRefresh
    if (!forceRefresh && cachedFeed && cachedFeed.expiresAt > nowMs) {
      return {
        data: cachedFeed,
        cooldownActive: false,
        cooldownRemainingSeconds: 0,
      };
    }

    // 2. Nếu đang force=1 nhưng vừa có lần fetch LIVE thành công trong vòng 20s và có cache hợp lệ
    //    -> trả HTTP 200 kèm cache gần nhất + cờ cooldown để giao diện không báo lỗi đỏ
    if (
      forceRefresh &&
      cachedFeed &&
      lastLiveSuccessAtMs !== null &&
      nowMs - lastLiveSuccessAtMs < forceCooldownMs
    ) {
      const remainingMs = lastLiveSuccessAtMs + forceCooldownMs - nowMs;
      return {
        data: cachedFeed,
        cooldownActive: true,
        cooldownRemainingSeconds: Math.max(1, Math.ceil(remainingMs / 1000)),
      };
    }

    // 3. Single-Flight Coalescing: các request đồng thời dùng chung 1 lượt fetch duy nhất
    if (!inFlightPromise) {
      const fallbackBase = {
        worldXauUsdPerOz: cachedFeed?.worldXauUsdPerOz ?? 2780,
        usdVndRate: cachedFeed?.usdVndRate ?? 25450,
      };

      inFlightPromise = (async () => {
        try {
          const upstream = await options.fetchUpstream(fallbackBase);
          const completedAtMs = nowFn();
          const nextCache: GoldFeedCacheFile = {
            expiresAt: completedAtMs + ttlMs,
            fetchedAtMs: completedAtMs,
            worldXauUsdPerOz: upstream.worldXauUsdPerOz,
            usdVndRate: upstream.usdVndRate,
            mode: upstream.mode,
          };

          cachedFeed = nextCache;

          // ĐIỂM BIÊN #1: Chỉ cập nhật mốc cooldown 20s khi fetch LIVE thành công!
          if (upstream.mode === 'LIVE_FEED') {
            lastLiveSuccessAtMs = completedAtMs;
          }

          if (options.persistCache) {
            void Promise.resolve(options.persistCache(nextCache)).catch(() => {
              // Ghi đĩa là best-effort, không làm lỗi request chính
            });
          }

          return nextCache;
        } finally {
          inFlightPromise = null;
        }
      })();
    }

    const data = await inFlightPromise;
    return {
      data,
      cooldownActive: false,
      cooldownRemainingSeconds: 0,
    };
  }

  return {
    resolveFeed,
    getSnapshot: () => cachedFeed,
    isInFlight: () => Boolean(inFlightPromise),
  };
}

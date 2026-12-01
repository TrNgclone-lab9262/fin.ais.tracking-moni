import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {
  createGoldFeedCoordinator,
  readDiskGoldCache,
  writeDiskGoldCacheAtomic,
} from "./goldFeedCache";

test("createGoldFeedCoordinator coalesces concurrent requests into a single upstream call (Single-Flight)", async () => {
  let upstreamCalls = 0;
  let now = 1_000_000;

  const coordinator = createGoldFeedCoordinator({
    now: () => now,
    ttlMs: 15 * 60 * 1000,
    forceCooldownMs: 20_000,
    fetchUpstream: async () => {
      upstreamCalls += 1;
      await new Promise((r) => setTimeout(r, 25));
      return {
        worldXauUsdPerOz: 2810.5,
        usdVndRate: 25500,
        mode: "LIVE_FEED",
      };
    },
  });

  const results = await Promise.all([
    coordinator.resolveFeed(false),
    coordinator.resolveFeed(false),
    coordinator.resolveFeed(false),
    coordinator.resolveFeed(false),
    coordinator.resolveFeed(false),
  ]);

  assert.equal(upstreamCalls, 1);
  assert.equal(coordinator.isInFlight(), false);
  for (const r of results) {
    assert.equal(r.data.worldXauUsdPerOz, 2810.5);
    assert.equal(r.data.mode, "LIVE_FEED");
    assert.equal(r.cooldownActive, false);
  }
});

test("createGoldFeedCoordinator enforces 20s cooldown on force=1 after LIVE success and returns cached data with cooldown flag", async () => {
  let upstreamCalls = 0;
  let now = 2_000_000;

  const coordinator = createGoldFeedCoordinator({
    now: () => now,
    ttlMs: 15 * 60 * 1000,
    forceCooldownMs: 20_000,
    fetchUpstream: async () => {
      upstreamCalls += 1;
      return {
        worldXauUsdPerOz: 2800 + upstreamCalls,
        usdVndRate: 25480,
        mode: "LIVE_FEED",
      };
    },
  });

  // Lần 1: fetch LIVE thành công -> khóa cooldown 20s
  const r1 = await coordinator.resolveFeed(true);
  assert.equal(upstreamCalls, 1);
  assert.equal(r1.cooldownActive, false);
  assert.equal(r1.data.worldXauUsdPerOz, 2801);

  // Sau 5 giây gọi force=1 -> trả cache gần nhất + cooldownActive = true (không gọi upstream)
  now += 5_000;
  const r2 = await coordinator.resolveFeed(true);
  assert.equal(upstreamCalls, 1);
  assert.equal(r2.cooldownActive, true);
  assert.equal(r2.cooldownRemainingSeconds, 15);
  assert.equal(r2.data.worldXauUsdPerOz, 2801);

  // Sau tổng cộng 21 giây -> hết cooldown, cho phép gọi upstream mới
  now += 16_000;
  const r3 = await coordinator.resolveFeed(true);
  assert.equal(upstreamCalls, 2);
  assert.equal(r3.cooldownActive, false);
  assert.equal(r3.data.worldXauUsdPerOz, 2802);
});

test("createGoldFeedCoordinator does NOT lock 20s cooldown when upstream fetch fails/falls back (Edge Case #1)", async () => {
  let upstreamCalls = 0;
  let now = 3_000_000;

  const coordinator = createGoldFeedCoordinator({
    now: () => now,
    ttlMs: 15 * 60 * 1000,
    forceCooldownMs: 20_000,
    fetchUpstream: async (fallbackBase) => {
      upstreamCalls += 1;
      if (upstreamCalls === 1) {
        return {
          worldXauUsdPerOz: fallbackBase.worldXauUsdPerOz,
          usdVndRate: fallbackBase.usdVndRate,
          mode: "BENCHMARK_FALLBACK",
        };
      }
      return {
        worldXauUsdPerOz: 2835,
        usdVndRate: 25510,
        mode: "LIVE_FEED",
      };
    },
  });

  // Lần 1 lỗi mạng -> BENCHMARK_FALLBACK (không khóa cooldown!)
  const r1 = await coordinator.resolveFeed(true);
  assert.equal(r1.data.mode, "BENCHMARK_FALLBACK");
  assert.equal(r1.cooldownActive, false);

  // Ngay 2 giây sau bấm force=1 -> vẫn được phép thử lại ngay và nhận LIVE_FEED
  now += 2_000;
  const r2 = await coordinator.resolveFeed(true);
  assert.equal(upstreamCalls, 2);
  assert.equal(r2.data.mode, "LIVE_FEED");
  assert.equal(r2.data.worldXauUsdPerOz, 2835);
  assert.equal(r2.cooldownActive, false);
});

test("writeDiskGoldCacheAtomic writes valid JSON atomically without leaving temp files", async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "home-moni-gold-test-"));
  const cacheFile = path.join(tmpDir, "gold-cache.json");

  try {
    await writeDiskGoldCacheAtomic(cacheFile, {
      expiresAt: 9_999_999,
      fetchedAtMs: 9_000_000,
      worldXauUsdPerOz: 2822.4,
      usdVndRate: 25490,
      mode: "LIVE_FEED",
    });

    const loaded = await readDiskGoldCache(cacheFile);
    assert.ok(loaded);
    assert.equal(loaded.worldXauUsdPerOz, 2822.4);
    assert.equal(loaded.usdVndRate, 25490);
    assert.equal(loaded.mode, "LIVE_FEED");

    const files = await fs.readdir(tmpDir);
    assert.deepEqual(files, ["gold-cache.json"]);
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});

import assert from "node:assert/strict";
import test from "node:test";
import { createDefaultInteriorStudio } from "./interiorFloorplan";
import {
  StorageLike,
  collectActiveInteriorMediaRefs,
  inspectStorageCompaction,
  isProtectedActiveStorageKey,
  runSafeStorageCompaction,
} from "./storageCompaction";

function createMockStorage(initial: Record<string, string>): StorageLike & { snapshot(): Record<string, string> } {
  const map = new Map<string, string>(Object.entries(initial));
  return {
    get length() {
      return map.size;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    getItem(key: string) {
      return map.has(key) ? (map.get(key) ?? null) : null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    snapshot() {
      return Object.fromEntries(map.entries());
    },
  };
}

test("storageCompaction preserves active photos, active GLBs, active scoped state & outbox while reclaiming orphans", async () => {
  const studio = createDefaultInteriorStudio();
  studio.handoverChecklist.push({
    id: "chk_active_1",
    zoneCode: "01",
    zoneName: "Phòng khách",
    title: "Kiểm tra tường",
    specDetail: "Phẳng",
    checked: true,
    localPhotoKey: "photo_active_1",
  });
  studio.scenarios[0]!.items.push({
    id: "furn_custom_active",
    catalogKey: "custom_glb_model",
    name: "Đèn trần Custom",
    roomId: "living",
    source: "NEW_PURCHASE",
    position: { x: 0, z: 0 },
    rotationDeg: 0,
    dimensionsCm: { width: 80, depth: 80, height: 40 },
    materialFinish: "WARM_OAK",
    customGlbId: "glb_active_1",
    customGlbName: "chandelier.glb",
    pricingRule: "FIXED_UNIT",
    unitPriceVnd: 2_500_000,
    boqGroup: "FINISHING_DECOR",
    procurementStatus: "PLANNED",
  });

  const refs = collectActiveInteriorMediaRefs(studio);
  assert.equal(refs.photoKeys.has("photo_active_1"), true);
  assert.equal(refs.glbIds.has("glb_active_1"), true);

  const ls = createMockStorage({
    "HOME_MONI_DATA_V4::user_a::hh_1": '{"transactions":[]}',
    "HOME_MONI_OUTBOX_V1::user_a::hh_1": '[{"key":"tx:1"}]',
    HOME_MONI_DATA_V3: '{"legacy":true}',
    "HOME_MONI_TABLE_COLS_V1::transactions": '["date"]',
  });
  const ss = createMockStorage({
    "HOME_MONI_TOAST_SNOOZE_V1::user_a::s1": JSON.stringify({
      dateKey: "2026-12-10",
      ids: ["old_toast"],
    }),
    "HOME_MONI_TOAST_SNOOZE_V1::user_a::s2": JSON.stringify({
      dateKey: "2026-12-16",
      ids: ["today_toast"],
    }),
  });

  const deletedPhotos: string[] = [];
  const deletedGlbs: string[] = [];
  let photos = [
    { key: "photo_active_1", sizeBytes: 42_000, storage: "indexeddb" as const },
    { key: "photo_orphan_1", sizeBytes: 85_000, storage: "indexeddb" as const },
  ];
  let glbs = [
    { id: "glb_active_1", fileName: "chandelier.glb", sizeBytes: 512_000 },
    { id: "glb_orphan_9", fileName: "unused_sofa.glb", sizeBytes: 1_200_000 },
  ];

  const env = {
    todayDateKey: "2026-12-16",
    localStorage: ls,
    sessionStorage: ss,
    listSnagPhotos: async () => photos,
    deleteSnagPhoto: async (k: string) => {
      deletedPhotos.push(k);
      photos = photos.filter((p) => p.key !== k);
    },
    listCustomGlbs: async () => glbs,
    deleteCustomGlb: async (id: string) => {
      deletedGlbs.push(id);
      glbs = glbs.filter((g) => g.id !== id);
    },
  };

  const preview = await inspectStorageCompaction(studio, env);
  assert.equal(preview.orphanPhotoCount, 1);
  assert.equal(preview.orphanGlbCount, 1);
  assert.equal(preview.legacyKeyCount, 2);
  assert.equal(preview.expiredSnoozeCount, 1);
  assert.equal(preview.totalCandidates, 5);
  assert.ok(preview.totalReclaimableBytes > 1_285_000);

  const result = await runSafeStorageCompaction(studio, undefined, env);
  assert.equal(result.removedCount, 5);
  assert.deepEqual(deletedPhotos, ["photo_orphan_1"]);
  assert.deepEqual(deletedGlbs, ["glb_orphan_9"]);
  assert.equal(photos.length, 1);
  assert.equal(glbs.length, 1);
  assert.equal(result.remainingReport.totalCandidates, 0);

  // Active scoped state & outbox & today snooze MUST remain untouched
  const lsSnap = ls.snapshot();
  assert.ok("HOME_MONI_DATA_V4::user_a::hh_1" in lsSnap);
  assert.ok("HOME_MONI_OUTBOX_V1::user_a::hh_1" in lsSnap);
  assert.equal("HOME_MONI_DATA_V3" in lsSnap, false);
  assert.equal("HOME_MONI_TABLE_COLS_V1::transactions" in lsSnap, false);

  const ssSnap = ss.snapshot();
  assert.equal("HOME_MONI_TOAST_SNOOZE_V1::user_a::s1" in ssSnap, false);
  assert.ok("HOME_MONI_TOAST_SNOOZE_V1::user_a::s2" in ssSnap);
});

test("isProtectedActiveStorageKey always shields scoped V4 state and outbox", () => {
  assert.equal(isProtectedActiveStorageKey("HOME_MONI_DATA_V4::u1::h1"), true);
  assert.equal(isProtectedActiveStorageKey("HOME_MONI_OUTBOX_V1::u1::h1"), true);
  assert.equal(isProtectedActiveStorageKey("HOME_MONI_TABLE_COLS_V2::transactions"), true);
  assert.equal(isProtectedActiveStorageKey("HOME_MONI_DATA_V4"), false);
  assert.equal(isProtectedActiveStorageKey("HOME_MONI_DATA_V3"), false);
});

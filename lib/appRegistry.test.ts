import test from "node:test";
import assert from "node:assert/strict";
import {
  APP_ECOSYSTEM_REGISTRY,
  computeShortestCarouselDelta,
  getUrgentSkyOneAlert,
  wrapCarouselIndex,
} from "./appRegistry";
import { createTestSkyOneLoan } from "@/constants/testFixtures";

test("APP_ECOSYSTEM_REGISTRY exposes FINANCE, GOLD, SKYONE, and INTERIOR definitions", () => {
  assert.equal(APP_ECOSYSTEM_REGISTRY.length, 4);
  assert.deepEqual(
    APP_ECOSYSTEM_REGISTRY.map((item) => item.id),
    ["FINANCE", "GOLD", "SKYONE", "INTERIOR"]
  );
  const seenSidebarTitles = new Set<string>();
  for (const app of APP_ECOSYSTEM_REGISTRY) {
    assert.ok(app.title.length > 0);
    assert.ok(app.sidebarTitle.length > 0);
    assert.ok(
      app.sidebarTitle.length <= 18,
      `sidebarTitle "${app.sidebarTitle}" exceeds 18 chars and risks truncation in w-64 sidebar`
    );
    assert.equal(seenSidebarTitles.has(app.sidebarTitle), false);
    seenSidebarTitles.add(app.sidebarTitle);
    assert.ok(app.launcherDescription.length > 0);
    assert.ok(app.ctaLabel.length > 0);
  }
});

test("getUrgentSkyOneAlert activates only when overdue or <= 10 days before due date", () => {
  const loan = createTestSkyOneLoan();
  // Next unpaid period #16 is due 2026-12-10
  assert.equal(getUrgentSkyOneAlert(loan, "2026-11-29"), null); // 11 days left

  const warningAt10 = getUrgentSkyOneAlert(loan, "2026-11-30"); // 10 days left (DUE_SOON)
  assert.ok(warningAt10);
  assert.equal(warningAt10.kind, "warning");
  assert.match(warningAt10.detailLabel, /Còn 10 ngày/);

  const warningAlert = getUrgentSkyOneAlert(loan, "2026-12-03"); // 7 days left
  assert.ok(warningAlert);
  assert.equal(warningAlert.kind, "warning");
  assert.match(warningAlert.detailLabel, /Còn 7 ngày/);

  const overdueAlert = getUrgentSkyOneAlert(loan, "2026-12-12"); // past due
  assert.ok(overdueAlert);
  assert.equal(overdueAlert.kind, "danger");
  assert.match(overdueAlert.detailLabel, /quá hạn/);
});

test("continuous launcher carousel wraps seamlessly across INTERIOR → FINANCE → GOLD → SKYONE → INTERIOR → FINANCE", () => {
  const ids = APP_ECOSYSTEM_REGISTRY.map((item) => item.id);
  // Window [-1, 0, +1, +2, +3, +4] around FINANCE (0)
  const sequence = [-1, 0, 1, 2, 3, 4].map((slot) => ids[wrapCarouselIndex(slot, ids.length)]);
  assert.deepEqual(sequence, [
    "INTERIOR",
    "FINANCE",
    "GOLD",
    "SKYONE",
    "INTERIOR",
    "FINANCE",
  ]);

  // Đường đi ngắn nhất từ FINANCE (0) sang INTERIOR (3) là -1 bước sang trái
  assert.equal(computeShortestCarouselDelta(0, 3, 4), -1);
  // Đường đi ngắn nhất từ INTERIOR (3) sang FINANCE (0) là +1 bước sang phải
  assert.equal(computeShortestCarouselDelta(3, 0, 4), 1);
  // Từ FINANCE (0) sang GOLD (1) là +1
  assert.equal(computeShortestCarouselDelta(0, 1, 4), 1);
});

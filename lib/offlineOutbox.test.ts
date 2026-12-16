import test from "node:test";
import assert from "node:assert/strict";
import {
  CURRENT_OUTBOX_SCHEMA_VERSION,
  CloudMutation,
  MAX_OUTBOX_RETRIES,
  coalesceOutboxEntries,
  describeOutboxMutation,
  flushOutboxEntriesPure,
  removeOutboxEntryByKey,
  resetAllFailedOutboxEntries,
  resetAllSchemaPausedOutboxEntries,
  resetOutboxEntryForRetry,
} from "./offlineOutbox";
import { Transaction } from "@/types/finance";

function makeTx(id: string, amount: number): Transaction {
  return {
    id,
    amount,
    date: "2026-11-22",
    type: "EXPENSE",
    categoryId: "cat_expense_food",
    accountId: "acc_husband_bidv",
    memberId: "HUSBAND",
    scope: "FAMILY",
    note: `Giao dịch ${id}`,
    createdAt: "2026-11-22T00:00:00Z",
    updatedAt: "2026-11-22T00:00:00Z",
  };
}

test("coalesceOutboxEntries deduplicates updates for the same entity and resets retry status", () => {
  const m1: CloudMutation = { type: "UPSERT_TRANSACTION", payload: makeTx("tx-1", 100_000) };
  const m2: CloudMutation = { type: "UPSERT_TRANSACTION", payload: makeTx("tx-2", 200_000) };
  const m1Updated: CloudMutation = {
    type: "UPSERT_TRANSACTION",
    payload: makeTx("tx-1", 150_000),
  };

  let queue = coalesceOutboxEntries([], m1, "2026-11-22T01:00:00Z");
  queue = coalesceOutboxEntries(queue, m2, "2026-11-22T01:01:00Z");
  queue = coalesceOutboxEntries(queue, m1Updated, "2026-11-22T01:02:00Z");

  assert.equal(queue.length, 2);
  const tx1 = queue.find((e) => e.key === "tx:tx-1");
  assert.ok(tx1);
  assert.equal(tx1.status, "PENDING");
  assert.equal(tx1.retryCount, 0);
  assert.equal(tx1.mutation.type, "UPSERT_TRANSACTION");
  if (tx1.mutation.type === "UPSERT_TRANSACTION") {
    assert.equal(tx1.mutation.payload.amount, 150_000);
  }
  assert.ok(describeOutboxMutation(tx1.mutation).includes("150"));
});

test("flushOutboxEntriesPure never blocks valid entries behind a failing mutation and dead-letters after MAX_OUTBOX_RETRIES", async () => {
  const badMutation: CloudMutation = {
    type: "UPSERT_TRANSACTION",
    payload: makeTx("tx-bad", 50_000),
  };
  const goodMutation: CloudMutation = {
    type: "UPSERT_TRANSACTION",
    payload: makeTx("tx-good", 90_000),
  };

  let entries = coalesceOutboxEntries([], badMutation, "2026-11-22T01:00:00Z");
  entries = coalesceOutboxEntries(entries, goodMutation, "2026-11-22T01:01:00Z");

  const executedIds: string[] = [];
  const executor = async (mutation: CloudMutation) => {
    if (mutation.type === "UPSERT_TRANSACTION") {
      executedIds.push(mutation.payload.id);
      if (mutation.payload.id === "tx-bad") {
        throw new Error("RLS policy violation");
      }
    }
  };

  // Attempt 1: tx-bad fails (retry 1, still PENDING), tx-good SUCCEEDS without being blocked!
  const r1 = await flushOutboxEntriesPure(entries, executor, {
    maxRetries: MAX_OUTBOX_RETRIES,
    nowIso: "2026-11-22T01:05:00Z",
  });
  assert.equal(r1.succeeded, 1);
  assert.equal(r1.retried, 1);
  assert.equal(r1.deadLettered, 0);
  assert.equal(r1.remainingEntries.length, 1);
  assert.equal(r1.remainingEntries[0].status, "PENDING");
  assert.equal(r1.remainingEntries[0].retryCount, 1);
  assert.deepEqual(executedIds, ["tx-bad", "tx-good"]);

  // Attempt 2: retryCount -> 2 (PENDING)
  const r2 = await flushOutboxEntriesPure(r1.remainingEntries, executor, {
    maxRetries: MAX_OUTBOX_RETRIES,
  });
  assert.equal(r2.remainingEntries[0].retryCount, 2);
  assert.equal(r2.remainingEntries[0].status, "PENDING");

  // Attempt 3: retryCount -> 3 -> transitions to FAILED (Dead-Letter)
  const r3 = await flushOutboxEntriesPure(r2.remainingEntries, executor, {
    maxRetries: MAX_OUTBOX_RETRIES,
  });
  assert.equal(r3.deadLettered, 1);
  assert.equal(r3.remainingEntries[0].status, "FAILED");
  assert.equal(r3.remainingEntries[0].retryCount, MAX_OUTBOX_RETRIES);
  assert.equal(r3.remainingEntries[0].lastError, "RLS policy violation");

  // Attempt 4: FAILED entry is skipped automatically so it doesn't spam server
  const callsBefore = executedIds.length;
  const r4 = await flushOutboxEntriesPure(r3.remainingEntries, executor);
  assert.equal(executedIds.length, callsBefore);
  assert.equal(r4.remainingEntries.length, 1);
  assert.equal(r4.remainingEntries[0].status, "FAILED");
});

test("Manual recovery helpers reset single/all FAILED entries and discard by key", () => {
  const m1: CloudMutation = { type: "DELETE_TRANSACTION", id: "tx-a" };
  const m2: CloudMutation = { type: "DELETE_TRANSACTION", id: "tx-b" };
  let entries = coalesceOutboxEntries([], m1);
  entries = coalesceOutboxEntries(entries, m2);
  const failedEntries = entries.map((e) => ({
    ...e,
    status: "FAILED" as const,
    retryCount: 3,
    lastError: "Timeout",
  }));

  const resetOne = resetOutboxEntryForRetry(failedEntries, "tx:tx-a");
  assert.equal(resetOne.find((e) => e.key === "tx:tx-a")?.status, "PENDING");
  assert.equal(resetOne.find((e) => e.key === "tx:tx-a")?.retryCount, 0);
  assert.equal(resetOne.find((e) => e.key === "tx:tx-b")?.status, "FAILED");

  const resetAll = resetAllFailedOutboxEntries(failedEntries);
  assert.equal(resetAll.every((e) => e.status === "PENDING" && e.retryCount === 0), true);

  const afterRemove = removeOutboxEntryByKey(failedEntries, "tx:tx-a");
  assert.equal(afterRemove.length, 1);
  assert.equal(afterRemove[0].key, "tx:tx-b");
});

test("coalesceOutboxEntries evicts oldest FAILED entries first, coalesces JSONB singletons, and warns instead of silently dropping PENDING overflow (Edge Case #4)", async () => {
  const { getOutboxCapacityInfo, MAX_OUTBOX_ENTRIES } = await import("./offlineOutbox");
  assert.equal(MAX_OUTBOX_ENTRIES, 500);

  // 1. Tạo hàng đợi nhỏ với maxEntries = 3 gồm 1 mục FAILED cũ + 1 JSONB gold PENDING + 1 tx PENDING
  let entries = coalesceOutboxEntries(
    [],
    { type: "UPSERT_TRANSACTION", payload: makeTx("tx-failed-old", 10_000) },
    "2026-11-22T01:00:00Z",
    { maxEntries: 3 }
  );
  entries = entries.map((e) => ({ ...e, status: "FAILED" as const, retryCount: 3 }));
  entries = coalesceOutboxEntries(
    entries,
    { type: "UPSERT_GOLD_PORTFOLIO", payload: { lots: [], referencePrices: {} } as never },
    "2026-11-22T01:01:00Z",
    { maxEntries: 3 }
  );
  entries = coalesceOutboxEntries(
    entries,
    { type: "UPSERT_TRANSACTION", payload: makeTx("tx-p1", 20_000) },
    "2026-11-22T01:02:00Z",
    { maxEntries: 3 }
  );

  // Thêm tx-p2 -> vượt trần 3 -> tự động dọn mục FAILED cũ nhất, giữ nguyên gold + tx-p1 + tx-p2
  let overflowWarnings = 0;
  entries = coalesceOutboxEntries(
    entries,
    { type: "UPSERT_TRANSACTION", payload: makeTx("tx-p2", 30_000) },
    "2026-11-22T01:03:00Z",
    {
      maxEntries: 3,
      onOverflow: () => {
        overflowWarnings += 1;
      },
    }
  );
  assert.equal(entries.length, 3);
  assert.equal(overflowWarnings, 0);
  assert.equal(entries.some((e) => e.key === "tx:tx-failed-old"), false);
  assert.equal(entries.some((e) => e.key === "gold:default"), true);

  // Gộp đè thêm 1 lần cập nhật gold:default -> vẫn đúng 3 mục, không overflow!
  entries = coalesceOutboxEntries(
    entries,
    { type: "UPSERT_GOLD_PORTFOLIO", payload: { lots: [{ id: "lot-1" }], referencePrices: {} } as never },
    "2026-11-22T01:04:00Z",
    {
      maxEntries: 3,
      onOverflow: () => {
        overflowWarnings += 1;
      },
    }
  );
  assert.equal(entries.length, 3);
  assert.equal(overflowWarnings, 0);

  // Thêm tx-p3 khi CẢ 3 mục đều đang PENDING -> KHÔNG xóa ngầm dữ liệu mới hay JSONB, phát cảnh báo overflow!
  let capturedOverflow: ReturnType<typeof getOutboxCapacityInfo> | null = null;
  entries = coalesceOutboxEntries(
    entries,
    { type: "UPSERT_TRANSACTION", payload: makeTx("tx-p3", 40_000) },
    "2026-11-22T01:05:00Z",
    {
      maxEntries: 3,
      onOverflow: (info) => {
        overflowWarnings += 1;
        capturedOverflow = info;
      },
    }
  );
  assert.equal(entries.length, 4);
  assert.equal(overflowWarnings, 1);
  assert.equal(entries.some((e) => e.key === "gold:default"), true);
  assert.equal(entries.some((e) => e.key === "tx:tx-p3"), true);
  assert.ok(capturedOverflow);
  assert.equal((capturedOverflow as ReturnType<typeof getOutboxCapacityInfo>).overflowed, true);
  assert.equal((capturedOverflow as ReturnType<typeof getOutboxCapacityInfo>).overflowCount, 1);
});

test("coalesceOutboxEntries tags CURRENT_OUTBOX_SCHEMA_VERSION and flushOutboxEntriesPure dead-letters mismatched schemaVersion", async () => {
  const validEntries = coalesceOutboxEntries(
    [],
    { type: "UPSERT_TRANSACTION", payload: makeTx("tx-v1", 75_000) },
    "2026-12-01T00:00:00Z"
  );
  assert.equal(validEntries[0]?.schemaVersion, CURRENT_OUTBOX_SCHEMA_VERSION);

  const staleEntry = {
    ...coalesceOutboxEntries(
      [],
      { type: "UPSERT_TRANSACTION", payload: makeTx("tx-stale-v0", 50_000) },
      "2026-12-01T00:00:00Z"
    )[0],
    schemaVersion: CURRENT_OUTBOX_SCHEMA_VERSION + 99,
  };

  const executedIds: string[] = [];
  const report = await flushOutboxEntriesPure(
    [staleEntry, validEntries[0]],
    async (mutation) => {
      if (mutation.type === "UPSERT_TRANSACTION") {
        executedIds.push(mutation.payload.id);
      }
    }
  );

  assert.deepEqual(executedIds, ["tx-v1"]);
  assert.equal(report.succeeded, 1);
  assert.equal(report.deadLettered, 1);
  assert.equal(report.remainingEntries.length, 1);
  assert.equal(report.remainingEntries[0]?.key, "tx:tx-stale-v0");
  assert.equal(report.remainingEntries[0]?.status, "FAILED");
  assert.ok(report.remainingEntries[0]?.lastError?.includes("không tương thích"));
});

test("flushOutboxEntriesPure pauses SCHEMA_MISMATCH mutations in PAUSED_SCHEMA_MISMATCH without blocking healthy items and supports recovery", async () => {
  const challengeMutation: CloudMutation = {
    type: "UPSERT_SAVINGS_CHALLENGE",
    payload: {
      id: "chg_1",
      name: "Quỹ dự phòng",
      month: "2026-12",
      targetAmount: 10_000_000,
      manualSavedAmount: 0,
      trackingMode: "MANUAL",
      color: "#10B981",
      createdAt: "2026-12-01T00:00:00Z",
    },
  };
  const txMutation: CloudMutation = {
    type: "UPSERT_TRANSACTION",
    payload: makeTx("tx-healthy", 120_000),
  };

  let entries = coalesceOutboxEntries([], challengeMutation, "2026-12-01T01:00:00Z");
  entries = coalesceOutboxEntries(entries, txMutation, "2026-12-01T01:01:00Z");

  let calls = 0;
  const report = await flushOutboxEntriesPure(
    entries,
    async (mutation) => {
      calls += 1;
      if (mutation.type === "UPSERT_SAVINGS_CHALLENGE") {
        throw new Error('relation "public.savings_challenges" does not exist');
      }
    },
    {
      classifyError: (err) =>
        err instanceof Error && err.message.includes("does not exist")
          ? "SCHEMA_MISMATCH"
          : "RETRYABLE",
    }
  );

  assert.equal(calls, 2);
  assert.equal(report.succeeded, 1);
  assert.equal(report.pausedSchemaMismatch, 1);
  assert.equal(report.deadLettered, 0);
  assert.equal(report.remainingEntries.length, 1);
  assert.equal(report.remainingEntries[0]?.status, "PAUSED_SCHEMA_MISMATCH");

  // Lần flush tiếp theo tự động bỏ qua PAUSED_SCHEMA_MISMATCH để không spam server
  let secondCalls = 0;
  const secondReport = await flushOutboxEntriesPure(report.remainingEntries, async () => {
    secondCalls += 1;
  });
  assert.equal(secondCalls, 0);
  assert.equal(secondReport.remainingEntries[0]?.status, "PAUSED_SCHEMA_MISMATCH");

  // Sau khi người dùng chạy migration SQL và bấm khôi phục -> reset về PENDING và đẩy thành công
  const recovered = resetAllSchemaPausedOutboxEntries(secondReport.remainingEntries);
  assert.equal(recovered[0]?.status, "PENDING");
  const finalReport = await flushOutboxEntriesPure(recovered, async () => undefined);
  assert.equal(finalReport.succeeded, 1);
  assert.equal(finalReport.remainingEntries.length, 0);

  // Kiểm tra overflow giữ lại PAUSED_SCHEMA_MISMATCH trước FAILED
  let overflowQueue = coalesceOutboxEntries([], challengeMutation, "2026-12-01T02:00:00Z", {
    initialStatus: "PAUSED_SCHEMA_MISMATCH",
    lastError: "Thiếu bảng",
    maxEntries: 2,
  });
  overflowQueue = coalesceOutboxEntries(
    overflowQueue,
    { type: "UPSERT_TRANSACTION", payload: makeTx("tx-old-fail", 10_000) },
    "2026-12-01T01:00:00Z",
    { initialStatus: "FAILED", maxEntries: 2 }
  );
  overflowQueue = coalesceOutboxEntries(
    overflowQueue,
    { type: "UPSERT_TRANSACTION", payload: makeTx("tx-new", 20_000) },
    "2026-12-01T03:00:00Z",
    { maxEntries: 2 }
  );
  assert.equal(overflowQueue.some((e) => e.key === "challenge:chg_1"), true);
  assert.equal(overflowQueue.some((e) => e.key === "tx:tx-old-fail"), false);
});


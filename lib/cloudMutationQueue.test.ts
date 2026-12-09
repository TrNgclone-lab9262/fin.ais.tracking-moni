import test from "node:test";
import assert from "node:assert/strict";
import { createKeyedAsyncQueue, getCloudMutationLaneKey } from "./cloudMutationQueue";
import { Transaction } from "@/types/finance";

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

test("createKeyedAsyncQueue strictly serializes tasks on the same lane even if an earlier task fails", async () => {
  const queue = createKeyedAsyncQueue();
  const events: string[] = [];

  const p1 = queue.enqueue("lane:transactions", async () => {
    events.push("start:1");
    await delay(25);
    events.push("end:1");
    return 1;
  });

  const p2 = queue
    .enqueue("lane:transactions", async () => {
      events.push("start:2");
      await delay(10);
      events.push("fail:2");
      throw new Error("Simulated network drop");
    })
    .catch((err: Error) => err.message);

  const p3 = queue.enqueue("lane:transactions", async () => {
    events.push("start:3");
    await delay(5);
    events.push("end:3");
    return 3;
  });

  const [r1, r2, r3] = await Promise.all([p1, p2, p3]);
  assert.equal(r1, 1);
  assert.equal(r2, "Simulated network drop");
  assert.equal(r3, 3);
  assert.deepEqual(events, [
    "start:1",
    "end:1",
    "start:2",
    "fail:2",
    "start:3",
    "end:3",
  ]);
  assert.equal(queue.getPendingLaneCount(), 0);
});

test("createKeyedAsyncQueue allows distinct lanes to run concurrently", async () => {
  const queue = createKeyedAsyncQueue();
  let maxConcurrent = 0;
  let currentConcurrent = 0;

  const runOnLane = (lane: string) =>
    queue.enqueue(lane, async () => {
      currentConcurrent += 1;
      maxConcurrent = Math.max(maxConcurrent, currentConcurrent);
      await delay(15);
      currentConcurrent -= 1;
    });

  await Promise.all([
    runOnLane("lane:transactions"),
    runOnLane("lane:gold_portfolios"),
    runOnLane("lane:accounts"),
  ]);

  assert.ok(maxConcurrent >= 2);
  assert.equal(queue.getPendingLaneCount(), 0);
});

test("getCloudMutationLaneKey maps single and batch mutations of the same table to the same causal lane", () => {
  const sampleTx: Transaction = {
    id: "tx-1",
    amount: 50_000,
    date: "2026-12-01",
    type: "EXPENSE",
    categoryId: "cat_food",
    accountId: "acc_1",
    memberId: "HUSBAND",
    scope: "FAMILY",
    createdAt: "2026-12-01T00:00:00Z",
    updatedAt: "2026-12-01T00:00:00Z",
  };

  const singleUpsertLane = getCloudMutationLaneKey({
    type: "UPSERT_TRANSACTION",
    payload: sampleTx,
  });
  const batchUpsertLane = getCloudMutationLaneKey({
    type: "UPSERT_TRANSACTIONS_BATCH",
    payload: [sampleTx],
  });
  const singleDeleteLane = getCloudMutationLaneKey({
    type: "DELETE_TRANSACTION",
    id: "tx-1",
  });
  const goldLane = getCloudMutationLaneKey({
    type: "UPSERT_GOLD_PORTFOLIO",
    payload: { lots: [] } as never,
  });

  assert.equal(singleUpsertLane, batchUpsertLane);
  assert.equal(singleUpsertLane, singleDeleteLane);
  assert.notEqual(singleUpsertLane, goldLane);
});

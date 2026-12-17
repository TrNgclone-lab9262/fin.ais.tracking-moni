import assert from "node:assert/strict";
import test from "node:test";
import {
  JsonbCasConflictError,
  executeJsonbCasWrite,
} from "./jsonbCasSync";
import { createDefaultSkyOneLoan } from "./mortgageEngine";
import { createDefaultGoldPortfolio } from "./goldEngine";
import { createDefaultInteriorStudio } from "./interiorFloorplan";
import {
  mergeGoldPortfolios,
  mergeInteriorStudios,
  mergeSkyOneContracts,
} from "./storage";

interface MockDoc {
  items: string[];
  tag: string;
}

function mergeMockDocs(remote: MockDoc, local: MockDoc): MockDoc {
  const merged = Array.from(new Set([...remote.items, ...local.items]));
  return {
    items: merged,
    tag: `${remote.tag}+${local.tag}`,
  };
}

test("executeJsonbCasWrite resolves CAS conflict cleanly via read -> Smart Merge -> retry update", async () => {
  let remoteDoc: MockDoc = { items: ["deviceA"], tag: "remote_v2" };
  let remoteRevision = 2;
  let updateAttempts = 0;

  const res = await executeJsonbCasWrite<MockDoc>({
    table: "interior_studios",
    localDoc: { items: ["deviceB"], tag: "local_v1" },
    knownRevision: 1, // stale revision!
    isMissingRelationError: () => false,
    isMissingColumnError: () => false,
    readRemote: async () => ({
      row: { doc: remoteDoc, revision: remoteRevision },
      error: null,
    }),
    insertRow: async () => ({ revision: 1, error: null }),
    updateRowWithRevision: async (doc, expectedRevision) => {
      updateAttempts += 1;
      if (expectedRevision !== remoteRevision) {
        return { updated: false, revision: null, error: null };
      }
      remoteDoc = doc;
      remoteRevision += 1;
      return { updated: true, revision: remoteRevision, error: null };
    },
    upsertLegacy: async () => ({ revision: null, error: null }),
    mergeDocs: mergeMockDocs,
  });

  assert.equal(updateAttempts, 2); // 1 stale CAS fail + 1 merged CAS success
  assert.equal(res.conflictResolved, true);
  assert.equal(res.newRevision, 3);
  assert.deepEqual(res.finalDoc.items, ["deviceA", "deviceB"]);
  assert.deepEqual(remoteDoc.items, ["deviceA", "deviceB"]);
});

test("executeJsonbCasWrite throws JsonbCasConflictError with mergedPayload when conflicts persist beyond maxConflictRounds", async () => {
  let remoteRevision = 5;

  await assert.rejects(
    async () => {
      await executeJsonbCasWrite<MockDoc>({
        table: "gold_portfolios",
        localDoc: { items: ["lot_local"], tag: "local" },
        knownRevision: 1,
        maxConflictRounds: 2,
        isMissingRelationError: () => false,
        isMissingColumnError: () => false,
        readRemote: async () => {
          remoteRevision += 1; // Another device keeps advancing revision between read and write
          return {
            row: {
              doc: { items: [`lot_remote_${remoteRevision}`], tag: `r${remoteRevision}` },
              revision: remoteRevision - 1,
            },
            error: null,
          };
        },
        insertRow: async () => ({ revision: 1, error: null }),
        updateRowWithRevision: async () => ({
          updated: false,
          revision: null,
          error: null,
        }),
        upsertLegacy: async () => ({ revision: null, error: null }),
        mergeDocs: mergeMockDocs,
      });
    },
    (err: unknown) => {
      assert.ok(err instanceof JsonbCasConflictError);
      assert.equal(err.code, "CAS_CONFLICT_RETRY_OUTBOX");
      assert.equal(err.table, "gold_portfolios");
      assert.equal(err.roundsAttempted, 2);
      const merged = err.mergedPayload as MockDoc;
      assert.ok(merged.items.includes("lot_local"));
      assert.ok(merged.items.some((x) => x.startsWith("lot_remote_")));
      return true;
    }
  );
});

test("executeJsonbCasWrite falls back to legacy upsert when revision column is missing", async () => {
  let legacyCalled = false;
  const res = await executeJsonbCasWrite<MockDoc>({
    table: "skyone_contracts",
    localDoc: { items: ["pay_16"], tag: "local" },
    knownRevision: undefined,
    isMissingRelationError: () => false,
    isMissingColumnError: (err) => err?.code === "42703",
    readRemote: async () => ({
      row: { doc: { items: ["pay_15"], tag: "remote" }, revision: null },
      error: null,
    }),
    insertRow: async () => ({ revision: null, error: null }),
    updateRowWithRevision: async () => ({ updated: false, revision: null, error: null }),
    upsertLegacy: async (doc) => {
      legacyCalled = true;
      return { revision: null, error: null };
    },
    mergeDocs: mergeMockDocs,
  });

  assert.equal(legacyCalled, true);
  assert.equal(res.conflictResolved, true);
  assert.deepEqual(res.finalDoc.items, ["pay_15", "pay_16"]);
});

test("mergeSkyOneContracts, mergeGoldPortfolios, and mergeInteriorStudios preserve concurrent 2-device edits", () => {
  // 1. SKYONE concurrent paid periods & prepayments
  const loanA = createDefaultSkyOneLoan();
  loanA.updatedAt = "2026-12-16T08:00:00Z";
  loanA.paidRecords = [
    {
      period: 1,
      paidAt: "2025-07-10",
      paidPrincipal: 4_000_000,
      paidInterest: 2_500_000,
      appliedRate: 5.5,
      isVerified: true,
    },
  ];
  const loanB = createDefaultSkyOneLoan();
  loanB.updatedAt = "2026-12-16T08:05:00Z";
  loanB.paidRecords = [
    {
      period: 2,
      paidAt: "2025-08-10",
      paidPrincipal: 4_020_000,
      paidInterest: 2_480_000,
      appliedRate: 5.5,
      isVerified: true,
    },
  ];
  const mergedLoan = mergeSkyOneContracts(loanA, loanB);
  assert.deepEqual(
    mergedLoan.paidRecords.map((r) => r.period),
    [1, 2]
  );

  // 2. GOLD concurrent lots + sales + price snapshots
  const goldA = createDefaultGoldPortfolio();
  goldA.updatedAt = "2026-12-16T08:00:00Z";
  goldA.lots = [
    {
      id: "lot_husband",
      category: "SJC_BAR",
      brand: "SJC",
      purchaseDate: "2026-12-01",
      quantityChi: 2,
      remainingChi: 2,
      unitBuyPricePerChi: 8_500_000,
      makingFee: 0,
      memberId: "HUSBAND",
      storageLocation: "HOME_SAFE",
      status: "HOLDING",
      createdAt: "2026-12-16T08:00:00Z",
      updatedAt: "2026-12-16T08:00:00Z",
    },
  ];
  const goldB = createDefaultGoldPortfolio();
  goldB.updatedAt = "2026-12-16T08:05:00Z";
  goldB.lots = [
    {
      id: "lot_wife",
      category: "NHAN_9999",
      brand: "PNJ",
      purchaseDate: "2026-12-02",
      quantityChi: 1,
      remainingChi: 1,
      unitBuyPricePerChi: 8_400_000,
      makingFee: 0,
      memberId: "WIFE",
      storageLocation: "BANK_VAULT",
      status: "HOLDING",
      createdAt: "2026-12-16T08:05:00Z",
      updatedAt: "2026-12-16T08:05:00Z",
    },
  ];
  const mergedGold = mergeGoldPortfolios(goldA, goldB);
  assert.equal(mergedGold.lots.length, 2);
  assert.ok(mergedGold.lots.some((l) => l.id === "lot_husband"));
  assert.ok(mergedGold.lots.some((l) => l.id === "lot_wife"));

  // 3. INTERIOR concurrent checklist updates & BOQ payments on same item
  const studioA = createDefaultInteriorStudio();
  studioA.updatedAt = "2026-12-16T08:00:00Z";
  const firstItemA = studioA.scenarios[0]!.items[0]!;
  firstItemA.payments = [
    {
      id: "pay_deposit",
      stage: "DEPOSIT",
      amountVnd: 5_000_000,
      date: "2026-12-15",
      accountId: "acc_1",
      memberId: "HUSBAND",
    },
  ];

  const studioB = createDefaultInteriorStudio();
  studioB.updatedAt = "2026-12-16T08:05:00Z";
  const firstItemB = studioB.scenarios[0]!.items[0]!;
  firstItemB.payments = [
    {
      id: "pay_delivery",
      stage: "DELIVERY",
      amountVnd: 10_000_000,
      date: "2026-12-16",
      accountId: "acc_1",
      memberId: "WIFE",
    },
  ];

  const mergedStudio = mergeInteriorStudios(studioA, studioB);
  const mergedItem = mergedStudio.scenarios[0]!.items.find((i) => i.id === firstItemA.id);
  assert.ok(mergedItem);
  assert.equal(mergedItem.payments?.length, 2);
});

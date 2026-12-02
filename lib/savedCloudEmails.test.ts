import test from "node:test";
import assert from "node:assert/strict";
import {
  MAX_SAVED_CLOUD_EMAILS,
  SAVED_CLOUD_EMAILS_STORAGE_KEY,
  clearAllSavedCloudEmails,
  getRememberCloudEmailPreference,
  loadSavedCloudEmails,
  removeSavedCloudEmail,
  saveRememberedCloudEmail,
  setRememberCloudEmailPreference,
  type StorageLike,
} from "./savedCloudEmails";

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

test("savedCloudEmails normalizes, deduplicates case-insensitively, and orders newest first", () => {
  const storage = createMemoryStorage();

  saveRememberedCloudEmail(
    {
      email: "  UserOne@Example.COM ",
      displayName: "Thành viên 1",
      householdName: "Tổ ấm 1",
      lastSignedInAt: "2026-11-20T08:00:00.000Z",
    },
    storage
  );
  saveRememberedCloudEmail(
    {
      email: "usertwo@example.com",
      displayName: "Thành viên 2",
      householdName: "Tổ ấm 2",
      lastSignedInAt: "2026-11-21T08:00:00.000Z",
    },
    storage
  );
  saveRememberedCloudEmail(
    {
      email: "userone@example.com",
      lastSignedInAt: "2026-11-22T09:00:00.000Z",
    },
    storage
  );

  const list = loadSavedCloudEmails(storage);
  assert.equal(list.length, 2);
  assert.equal(list[0].email, "userone@example.com");
  assert.equal(list[0].displayName, "Thành viên 1");
  assert.equal(list[0].householdName, "Tổ ấm 1");
  assert.equal(list[1].email, "usertwo@example.com");

  // Never stores passwords, tokens, or PINs
  const raw = storage.getItem(SAVED_CLOUD_EMAILS_STORAGE_KEY) ?? "";
  assert.equal(/password|token|pin|secret/i.test(raw), false);
});

test("savedCloudEmails enforces MAX_SAVED_CLOUD_EMAILS cap and supports remove/clear + preference", () => {
  const storage = createMemoryStorage();

  assert.equal(getRememberCloudEmailPreference(storage), true);
  setRememberCloudEmailPreference(false, storage);
  assert.equal(getRememberCloudEmailPreference(storage), false);

  for (let i = 0; i < MAX_SAVED_CLOUD_EMAILS + 4; i += 1) {
    saveRememberedCloudEmail(
      {
        email: `member${i}@example.com`,
        lastSignedInAt: new Date(2026, 10, 1 + i).toISOString(),
      },
      storage
    );
  }

  const capped = loadSavedCloudEmails(storage);
  assert.equal(capped.length, MAX_SAVED_CLOUD_EMAILS);
  assert.equal(capped[0].email, `member${MAX_SAVED_CLOUD_EMAILS + 3}@example.com`);

  const afterRemove = removeSavedCloudEmail(`MEMBER${MAX_SAVED_CLOUD_EMAILS + 3}@EXAMPLE.COM`, storage);
  assert.equal(afterRemove.length, MAX_SAVED_CLOUD_EMAILS - 1);

  clearAllSavedCloudEmails(storage);
  assert.equal(loadSavedCloudEmails(storage).length, 0);
});

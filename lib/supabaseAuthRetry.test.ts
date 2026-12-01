import test from "node:test";
import assert from "node:assert/strict";
import { createSingleFlightAuthRetry, isSupabaseAuthError } from "./supabaseAuthRetry";

test("isSupabaseAuthError detects both SDK error objects and thrown Error instances", () => {
  assert.equal(isSupabaseAuthError({ code: "PGRST301", message: "JWT expired" }), true);
  assert.equal(isSupabaseAuthError({ status: 401, message: "Unauthorized" }), true);
  assert.equal(isSupabaseAuthError(new Error("Invalid JWT token")), true);
  const customErr = Object.assign(new Error("Auth fail"), { status: 401 });
  assert.equal(isSupabaseAuthError(customErr), true);

  assert.equal(isSupabaseAuthError({ code: "42501", message: "RLS violation" }), false);
  assert.equal(isSupabaseAuthError(new Error("Network offline")), false);
  assert.equal(isSupabaseAuthError(null), false);
});

test("withAuthRetry refreshes once and retries on returned Supabase { error } JWT expiry", async () => {
  let refreshCalls = 0;
  let attempts = 0;

  const { withAuthRetry, isRefreshing } = createSingleFlightAuthRetry(async () => {
    refreshCalls += 1;
    return true;
  });

  const result = await withAuthRetry(async () => {
    attempts += 1;
    if (attempts === 1) {
      return { data: null, error: { code: "PGRST301", message: "JWT expired" } };
    }
    return { data: { id: "row-1" }, error: null };
  });

  assert.equal(refreshCalls, 1);
  assert.equal(attempts, 2);
  assert.equal(result.error, null);
  assert.deepEqual(result.data, { id: "row-1" });
  assert.equal(isRefreshing(), false);
});

test("withAuthRetry refreshes once and retries on thrown 401/JWT errors", async () => {
  let refreshCalls = 0;
  let attempts = 0;

  const { withAuthRetry } = createSingleFlightAuthRetry(async () => {
    refreshCalls += 1;
    return true;
  });

  const value = await withAuthRetry(async () => {
    attempts += 1;
    if (attempts === 1) {
      const err = Object.assign(new Error("JWT expired"), { code: "PGRST301", status: 401 });
      throw err;
    }
    return { ok: true };
  });

  assert.equal(refreshCalls, 1);
  assert.equal(attempts, 2);
  assert.deepEqual(value, { ok: true });
});

test("withAuthRetry coalesces parallel expired-JWT refreshes into 1 single-flight call and cleans up in finally", async () => {
  let refreshCalls = 0;
  const attemptsByOp = [0, 0, 0, 0];

  const { withAuthRetry, isRefreshing } = createSingleFlightAuthRetry(async () => {
    refreshCalls += 1;
    await new Promise((r) => setTimeout(r, 25));
    return true;
  });

  const results = await Promise.all(
    attemptsByOp.map((_, idx) =>
      withAuthRetry(async () => {
        attemptsByOp[idx] += 1;
        if (attemptsByOp[idx] === 1) {
          return { data: null, error: { code: "PGRST301", message: "JWT expired" } };
        }
        return { data: idx, error: null };
      })
    )
  );

  assert.equal(refreshCalls, 1);
  assert.equal(isRefreshing(), false);
  assert.deepEqual(
    results.map((r) => r.data),
    [0, 1, 2, 3]
  );
});

test("withAuthRetry stops immediately when refreshSession fails and never retries non-auth errors", async () => {
  let refreshCalls = 0;
  let authAttempts = 0;

  const { withAuthRetry, isRefreshing } = createSingleFlightAuthRetry(async () => {
    refreshCalls += 1;
    throw new Error("Refresh token revoked");
  });

  const failedRes = await withAuthRetry(async () => {
    authAttempts += 1;
    return { data: null, error: { code: "PGRST301", message: "JWT expired" } };
  });

  assert.equal(refreshCalls, 1);
  assert.equal(authAttempts, 1);
  assert.equal(failedRes.error?.code, "PGRST301");
  assert.equal(isRefreshing(), false);

  let nonAuthAttempts = 0;
  const nonAuthRes = await withAuthRetry(async () => {
    nonAuthAttempts += 1;
    return { data: null, error: { code: "42501", message: "permission denied" } };
  });
  assert.equal(nonAuthAttempts, 1);
  assert.equal(refreshCalls, 1); // không gọi refresh cho lỗi không phải JWT
  assert.equal(nonAuthRes.error?.code, "42501");
});

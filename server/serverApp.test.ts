import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import { createServerApp } from './app';
import { buildGoldReferencePayload } from './goldRouter';

async function startTestServer(options: { isProduction: boolean; env?: NodeJS.ProcessEnv }) {
  const { app } = await createServerApp({
    projectRoot: path.resolve(process.cwd()),
    enableFrontendMiddleware: false,
    isProduction: options.isProduction,
    env: options.env ?? {},
  });

  const server = http.createServer(app);
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve());
  });
  const addr = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  return {
    baseUrl,
    port: addr.port,
    close: () =>
      new Promise<void>((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      }),
  };
}

test('buildGoldReferencePayload computes domestic bid/ask quotes calibrated from XAU/USD and USD/VND', () => {
  const now = Date.now();
  const payload = buildGoldReferencePayload(
    {
      worldXauUsdPerOz: 2700,
      usdVndRate: 25400,
      mode: 'LIVE_FEED',
      fetchedAtMs: now - 30_000,
    },
    {
      nhanPremiumPct: 3.5,
      sjcPremiumPct: 6.0,
      nhanSpreadVnd: 180_000,
      sjcSpreadVnd: 220_000,
    },
    now
  );

  assert.equal(payload.source, 'SERVER_REFERENCE');
  assert.equal(payload.mode, 'LIVE_FEED');
  assert.equal(payload.tier, 'WORLD_XAU_CALIBRATED');
  assert.equal(payload.cacheAgeSeconds, 30);
  assert.ok(payload.quotes.SJC_BAR.sellPricePerChi > payload.quotes.NHAN_9999.sellPricePerChi);
  assert.equal(
    payload.quotes.NHAN_9999.sellPricePerChi - payload.quotes.NHAN_9999.buyPricePerChi,
    180_000
  );
  assert.equal(
    payload.quotes.SJC_BAR.sellPricePerChi - payload.quotes.SJC_BAR.buyPricePerChi,
    220_000
  );
});

test('Dev Express server app handles /api/health, /api/app-version, /api/gold/reference-prices, /api/ai/session, and JSON 404', async () => {
  const srv = await startTestServer({
    isProduction: false,
    env: {
      NODE_ENV: 'development',
      GEMINI_API_KEY: '',
    },
  });

  try {
    // 1. /api/health reports DEV_SESSION_COOKIE mode when Supabase is not configured in dev
    const healthRes = await fetch(`${srv.baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    const healthJson = (await healthRes.json()) as {
      ok: boolean;
      aiAuthMode: string;
      aiAuthRequired: boolean;
      appVersion: string;
    };
    assert.equal(healthJson.ok, true);
    assert.equal(healthJson.aiAuthMode, 'DEV_SESSION_COOKIE');
    assert.equal(healthJson.aiAuthRequired, true);
    assert.ok(healthJson.appVersion.length > 0);

    // 2. /api/app-version returns structured release metadata
    const versionRes = await fetch(`${srv.baseUrl}/api/app-version`);
    assert.equal(versionRes.status, 200);
    const versionJson = (await versionRes.json()) as { version: string; buildId: string };
    assert.ok(versionJson.version.length > 0);
    assert.ok(versionJson.buildId.length > 0);

    // 3. /api/gold/reference-prices rejects invalid query params via Zod and accepts valid query
    const badGoldRes = await fetch(`${srv.baseUrl}/api/gold/reference-prices?nhanPremiumPct=999`);
    assert.equal(badGoldRes.status, 400);
    const badGoldJson = (await badGoldRes.json()) as { code: string };
    assert.equal(badGoldJson.code, 'VALIDATION_ERROR');

    const goldRes = await fetch(`${srv.baseUrl}/api/gold/reference-prices`);
    assert.equal(goldRes.status, 200);
    const goldJson = (await goldRes.json()) as { source: string; quotes: { NHAN_9999: unknown } };
    assert.equal(goldJson.source, 'SERVER_REFERENCE');
    assert.ok(goldJson.quotes.NHAN_9999);

    const originHeader = `http://127.0.0.1:${srv.port}`;

    // 4. /api/ai/* rejects Same-Origin requests without session cookie in Dev (401)
    const unauthAiRes = await fetch(`${srv.baseUrl}/api/ai/parse-transaction`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: originHeader,
        'X-Requested-With': 'HomeMoni-Client',
      },
      body: JSON.stringify({ prompt: 'Ăn trưa 50k' }),
    });
    assert.equal(unauthAiRes.status, 401);

    // 5. POST /api/ai/session rejects missing Same-Origin headers (403)
    const crossOriginSessionRes = await fetch(`${srv.baseUrl}/api/ai/session`, {
      method: 'POST',
    });
    assert.equal(crossOriginSessionRes.status, 403);

    // 6. POST /api/ai/session issues HMAC cookie on Same-Origin, then Zod validation triggers 400 on /api/ai/parse-transaction
    const validSessionRes = await fetch(`${srv.baseUrl}/api/ai/session`, {
      method: 'POST',
      headers: {
        Origin: originHeader,
        'X-Requested-With': 'HomeMoni-Client',
      },
    });
    assert.equal(validSessionRes.status, 200);
    const setCookieHeader = validSessionRes.headers.get('set-cookie');
    assert.ok(setCookieHeader && setCookieHeader.includes('hm_ai_session='));
    const cookiePair = setCookieHeader.split(';')[0];

    const invalidBodyAiRes = await fetch(`${srv.baseUrl}/api/ai/parse-transaction`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: originHeader,
        'X-Requested-With': 'HomeMoni-Client',
        Cookie: cookiePair,
      },
      body: JSON.stringify({ prompt: '' }),
    });
    assert.equal(invalidBodyAiRes.status, 400);
    const invalidBodyJson = (await invalidBodyAiRes.json()) as { code: string };
    assert.equal(invalidBodyJson.code, 'VALIDATION_ERROR');

    // 7. Unknown /api/* route returns structured JSON 404
    const notFoundRes = await fetch(`${srv.baseUrl}/api/non-existent-endpoint`);
    assert.equal(notFoundRes.status, 404);
    const notFoundJson = (await notFoundRes.json()) as { code: string };
    assert.equal(notFoundJson.code, 'NOT_FOUND');
  } finally {
    await srv.close();
  }
});

test('Production Express server app hard-locks /api/ai/session and /api/ai/* when Supabase is not configured', async () => {
  const srv = await startTestServer({
    isProduction: true,
    env: {
      NODE_ENV: 'production',
    },
  });

  try {
    const healthRes = await fetch(`${srv.baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    const healthJson = (await healthRes.json()) as { aiAuthMode: string };
    assert.equal(healthJson.aiAuthMode, 'PRODUCTION_AUTH_REQUIRED');

    const sessionRes = await fetch(`${srv.baseUrl}/api/ai/session`, {
      method: 'POST',
      headers: {
        Origin: `http://127.0.0.1:${srv.port}`,
        'X-Requested-With': 'HomeMoni-Client',
      },
    });
    assert.equal(sessionRes.status, 403);

    const aiRes = await fetch(`${srv.baseUrl}/api/ai/parse-transaction`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: 'Cà phê 35k' }),
    });
    assert.equal(aiRes.status, 403);
    const aiJson = (await aiRes.json()) as { code: string };
    assert.equal(aiJson.code, 'FORBIDDEN');
  } finally {
    await srv.close();
  }
});

test('Express server emits and safely echoes X-Request-Id correlation header', async () => {
  const srv = await startTestServer({
    isProduction: false,
    env: { NODE_ENV: 'development' },
  });

  try {
    const autoRes = await fetch(`${srv.baseUrl}/api/health`);
    const autoReqId = autoRes.headers.get('x-request-id');
    assert.ok(autoReqId && autoReqId.length >= 8);

    const customId = 'e2e-trace-01_ABC';
    const echoRes = await fetch(`${srv.baseUrl}/api/health`, {
      headers: { 'X-Request-Id': customId },
    });
    assert.equal(echoRes.headers.get('x-request-id'), customId);

    const invalidId = 'bad id with spaces; DROP TABLE';
    const sanitizedRes = await fetch(`${srv.baseUrl}/api/health`, {
      headers: { 'X-Request-Id': invalidId },
    });
    const returnedId = sanitizedRes.headers.get('x-request-id');
    assert.ok(returnedId && returnedId !== invalidId);
    assert.match(returnedId, /^[a-zA-Z0-9._-]{8,64}$/);
  } finally {
    await srv.close();
  }
});

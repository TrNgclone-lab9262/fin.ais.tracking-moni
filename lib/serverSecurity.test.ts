import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createSupabaseApprovalChecker,
  createSupabaseJwtVerifier,
  evaluateAiRouteAccess,
  extractBearerToken,
  extractTrustedClientIp,
  isSameOriginRequest,
  isValidProtectedAssetFilename,
  resolveProtectedAssetPath,
  resolveSupabaseServerConfig,
} from './serverSecurity';

test('extractTrustedClientIp trusts Express req.ip and normalizes IPv4-mapped IPv6', () => {
  assert.equal(extractTrustedClientIp({ ip: '::ffff:203.0.113.10' }), '203.0.113.10');
  assert.equal(extractTrustedClientIp({ ip: '198.51.100.7' }), '198.51.100.7');
  assert.equal(
    extractTrustedClientIp({ socket: { remoteAddress: '::ffff:127.0.0.1' } }),
    '127.0.0.1'
  );
  assert.equal(extractTrustedClientIp({}), 'unknown');
});

test('resolveSupabaseServerConfig reads SUPABASE_* and VITE_SUPABASE_* and rejects placeholders', () => {
  const unconfigured = resolveSupabaseServerConfig({
    VITE_SUPABASE_URL: 'https://your-project-id.supabase.co',
    VITE_SUPABASE_ANON_KEY: 'your-supabase-anon-key',
  });
  assert.equal(unconfigured.configured, false);

  const configured = resolveSupabaseServerConfig({
    VITE_SUPABASE_URL: 'https://demoabc123456.supabase.co/',
    VITE_SUPABASE_ANON_KEY: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.valid_placeholder_key',
  });
  assert.equal(configured.configured, true);
  assert.equal(configured.url, 'https://demoabc123456.supabase.co');
});

test('extractBearerToken validates JWT format and rejects malformed headers', () => {
  assert.equal(extractBearerToken(undefined), null);
  assert.equal(extractBearerToken('Basic abc'), null);
  assert.equal(extractBearerToken('Bearer not-a-jwt'), null);
  assert.equal(extractBearerToken('Bearer aaa.bbb.ccc'), 'aaa.bbb.ccc');
});

test('isSameOriginRequest requires matching origin/host and HomeMoni custom header', () => {
  assert.equal(
    isSameOriginRequest({
      host: 'localhost:3000',
      origin: 'http://localhost:3000',
      'x-requested-with': 'HomeMoni-Client',
    }),
    true
  );

  // Thiếu X-Requested-With -> chặn
  assert.equal(
    isSameOriginRequest({
      host: 'localhost:3000',
      origin: 'http://localhost:3000',
    }),
    false
  );

  // Khác Origin -> chặn
  assert.equal(
    isSameOriginRequest({
      host: 'home-moni.example.com',
      origin: 'https://evil-site.example.com',
      'x-requested-with': 'HomeMoni-Client',
    }),
    false
  );

  // Hỗ trợ proxy X-Forwarded-Host
  assert.equal(
    isSameOriginRequest({
      host: '127.0.0.1:3000',
      'x-forwarded-host': 'ais-dev-demo.asia-southeast1.run.app',
      origin: 'https://ais-dev-demo.asia-southeast1.run.app',
      'x-requested-with': 'HomeMoni-Client',
    }),
    true
  );
});

test('evaluateAiRouteAccess enforces Supabase JWT when Cloud is configured and caches verified tokens', async () => {
  let fetchCount = 0;
  const cfg = {
    configured: true,
    url: 'https://demoabc123456.supabase.co',
    anonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.valid_placeholder_key',
  };

  const verifier = createSupabaseJwtVerifier(cfg, {
    fetchImpl: (async (_url, init) => {
      fetchCount += 1;
      const auth = (init?.headers as Record<string, string>)?.Authorization || '';
      if (auth === 'Bearer aaa.bbb.valid') {
        return new Response(JSON.stringify({ id: '11111111-2222-3333-4444-555555555555' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(JSON.stringify({ msg: 'Invalid token' }), { status: 401 });
    }) as typeof fetch,
  });

  // 1. Thiếu Authorization -> 401 UNAUTHORIZED
  const missing = await evaluateAiRouteAccess({}, cfg, verifier);
  assert.equal(missing.allowed, false);
  assert.equal(missing.status, 401);
  assert.equal(missing.code, 'UNAUTHORIZED');

  // 2. Token sai -> 401 UNAUTHORIZED
  const invalid = await evaluateAiRouteAccess(
    { authorization: 'Bearer aaa.bbb.invalid' },
    cfg,
    verifier
  );
  assert.equal(invalid.allowed, false);
  assert.equal(invalid.status, 401);

  // 3. Token đúng -> cho phép và cache kết quả ở lần gọi thứ 2
  const ok1 = await evaluateAiRouteAccess({ authorization: 'Bearer aaa.bbb.valid' }, cfg, verifier);
  assert.equal(ok1.allowed, true);
  assert.equal(ok1.userId, '11111111-2222-3333-4444-555555555555');

  const countBeforeCacheHit = fetchCount;
  const ok2 = await evaluateAiRouteAccess({ authorization: 'Bearer aaa.bbb.valid' }, cfg, verifier);
  assert.equal(ok2.allowed, true);
  assert.equal(fetchCount, countBeforeCacheHit);
});

test('evaluateAiRouteAccess falls back to Same-Origin + X-Requested-With when offline/unconfigured', async () => {
  const offlineCfg = { configured: false, url: '', anonKey: '' };
  const dummyVerifier = async () => ({ valid: false });

  const blocked = await evaluateAiRouteAccess(
    { host: 'localhost:3000', origin: 'https://attacker.test' },
    offlineCfg,
    dummyVerifier
  );
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.status, 403);
  assert.equal(blocked.code, 'FORBIDDEN');

  const allowed = await evaluateAiRouteAccess(
    {
      host: 'localhost:3000',
      origin: 'http://localhost:3000',
      'x-requested-with': 'HomeMoni-Client',
    },
    offlineCfg,
    dummyVerifier
  );
  assert.equal(allowed.allowed, true);
  assert.equal(allowed.mode, 'OFFLINE_SAME_ORIGIN');
});

test('createSupabaseApprovalChecker + evaluateAiRouteAccess fail closed for PENDING/REJECTED/SUSPENDED and allow APPROVED/admin', async () => {
  const cfg = {
    configured: true,
    url: 'https://demoabc123456.supabase.co',
    anonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.valid_placeholder_key',
    adminEmail: 'owner@example.com',
  };

  const verifier = async (token: string) => {
    if (token === 'aaa.bbb.pending') {
      return { valid: true, userId: 'uid-pending-1234', email: 'pending@example.com' };
    }
    if (token === 'aaa.bbb.rejected') {
      return { valid: true, userId: 'uid-rejected-1234', email: 'rejected@example.com' };
    }
    if (token === 'aaa.bbb.suspended') {
      return { valid: true, userId: 'uid-suspended-1234', email: 'suspended@example.com' };
    }
    if (token === 'aaa.bbb.approved') {
      return { valid: true, userId: 'uid-approved-1234', email: 'member@example.com' };
    }
    if (token === 'aaa.bbb.admin') {
      return { valid: true, userId: 'uid-admin-1234', email: 'OWNER@example.com' };
    }
    return { valid: false };
  };

  const statusByUser: Record<string, { access_status: string; is_system_admin: boolean; household_id: string | null }> = {
    'uid-pending-1234': { access_status: 'PENDING', is_system_admin: false, household_id: null },
    'uid-rejected-1234': { access_status: 'REJECTED', is_system_admin: false, household_id: null },
    'uid-suspended-1234': { access_status: 'SUSPENDED', is_system_admin: false, household_id: 'hh_1' },
    'uid-approved-1234': { access_status: 'APPROVED', is_system_admin: false, household_id: 'hh_1' },
    'uid-admin-1234': { access_status: 'PENDING', is_system_admin: false, household_id: null },
  };

  let failAdminDb = false;
  const approvalChecker = createSupabaseApprovalChecker(cfg, {
    ttlMs: 0,
    fetchImpl: (async (url) => {
      const urlStr = String(url);
      if (failAdminDb && urlStr.includes('uid-admin-1234')) {
        return new Response('server error', { status: 500 });
      }
      const matchedId = Object.keys(statusByUser).find((id) => urlStr.includes(id));
      if (!matchedId) {
        return new Response('server error', { status: 500 });
      }
      return new Response(JSON.stringify([statusByUser[matchedId]]), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }) as typeof fetch,
  });

  const pendingRes = await evaluateAiRouteAccess(
    { authorization: 'Bearer aaa.bbb.pending' },
    cfg,
    verifier,
    approvalChecker
  );
  assert.equal(pendingRes.allowed, false);
  assert.equal(pendingRes.status, 403);
  assert.equal(pendingRes.accessStatus, 'PENDING');

  const rejectedRes = await evaluateAiRouteAccess(
    { authorization: 'Bearer aaa.bbb.rejected' },
    cfg,
    verifier,
    approvalChecker
  );
  assert.equal(rejectedRes.allowed, false);
  assert.equal(rejectedRes.status, 403);
  assert.equal(rejectedRes.accessStatus, 'REJECTED');

  const suspendedRes = await evaluateAiRouteAccess(
    { authorization: 'Bearer aaa.bbb.suspended' },
    cfg,
    verifier,
    approvalChecker
  );
  assert.equal(suspendedRes.allowed, false);
  assert.equal(suspendedRes.status, 403);
  assert.equal(suspendedRes.accessStatus, 'SUSPENDED');

  const approvedRes = await evaluateAiRouteAccess(
    { authorization: 'Bearer aaa.bbb.approved' },
    cfg,
    verifier,
    approvalChecker
  );
  assert.equal(approvedRes.allowed, true);
  assert.equal(approvedRes.householdId, 'hh_1');

  // APP_ADMIN_EMAIL override succeeds when DB returns a non-blocked profile row
  const adminRes = await evaluateAiRouteAccess(
    { authorization: 'Bearer aaa.bbb.admin' },
    cfg,
    verifier,
    approvalChecker
  );
  assert.equal(adminRes.allowed, true);
  assert.equal(adminRes.isAdmin, true);
  assert.equal(adminRes.accessStatus, 'APPROVED');

  // Fail-Closed: even APP_ADMIN_EMAIL is denied when DB profile verification errors out
  failAdminDb = true;
  const adminDbErrorRes = await evaluateAiRouteAccess(
    { authorization: 'Bearer aaa.bbb.admin' },
    cfg,
    verifier,
    approvalChecker
  );
  assert.equal(adminDbErrorRes.allowed, false);
  assert.equal(adminDbErrorRes.isAdmin, false);
  assert.equal(adminDbErrorRes.status, 403);
});

test('isValidProtectedAssetFilename & resolveProtectedAssetPath allow only allowlisted files and block traversal', () => {
  const validFiles = [
    'image_25391d5d.png',
    'mat-bang-noi-that-2D_6b5776c8.jpg',
    'mat-bang-noi-that-chi-tiet_24defd59.jpg',
  ];

  for (const name of validFiles) {
    assert.equal(isValidProtectedAssetFilename(name), true);
    const resolved = resolveProtectedAssetPath('/app/applet/private_assets/aistudio', name);
    assert.ok(resolved);
    assert.ok(resolved.endsWith(name));
  }

  const badNames = [
    '',
    '../package.json',
    '..\\package.json',
    'sub/image_25391d5d.png',
    'image_25391d5d.png\0.jpg',
    'unlisted-secret.pdf',
  ];
  for (const bad of badNames) {
    assert.equal(isValidProtectedAssetFilename(bad), false);
    assert.equal(resolveProtectedAssetPath('/app/applet/private_assets/aistudio', bad), null);
  }
});

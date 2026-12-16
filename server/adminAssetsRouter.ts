import fs from 'node:fs/promises';
import path from 'node:path';
import { Router } from 'express';
import { APP_BUILD_ID, APP_VERSION, CURRENT_RELEASE } from '../constants/appVersion';
import { SlidingWindowRateLimiter, buildApiError } from '../lib/apiSchemas';
import type { createGoldFeedCoordinator } from '../lib/goldFeedCache';
import {
  type SupabaseApprovalChecker,
  type SupabaseJwtVerifier,
  type SupabaseServerAuthConfig,
  evaluateAiRouteAccess,
  extractBearerToken,
  isSameOriginRequest,
  resolveProtectedAssetPath,
} from '../lib/serverSecurity';
import { createRateLimitMiddleware, issueDevAiSessionCookie } from './securityMiddleware';

export interface AdminAndAssetsRouterDeps {
  projectRoot: string;
  serverStartedAt: number;
  geminiModel: string;
  isProductionEnv: boolean;
  aiSessionSecret: string;
  supabaseAuthConfig: SupabaseServerAuthConfig;
  verifySupabaseJwt: SupabaseJwtVerifier;
  checkSupabaseApproval: SupabaseApprovalChecker;
  goldFeedCoordinator: ReturnType<typeof createGoldFeedCoordinator>;
  lightApiLimiter: SlidingWindowRateLimiter;
}

export function createAdminAndAssetsRouter(deps: AdminAndAssetsRouterDeps): Router {
  const {
    projectRoot,
    serverStartedAt,
    geminiModel,
    isProductionEnv,
    aiSessionSecret,
    supabaseAuthConfig,
    verifySupabaseJwt,
    checkSupabaseApproval,
    goldFeedCoordinator,
    lightApiLimiter,
  } = deps;

  const router = Router();

  router.get('/health', createRateLimitMiddleware(lightApiLimiter, 'health'), (_req, res) => {
    const hasKey = Boolean(
      process.env.GEMINI_API_KEY &&
        process.env.GEMINI_API_KEY.trim() !== '' &&
        process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'
    );
    const now = Date.now();
    const goldSnap = goldFeedCoordinator.getSnapshot();
    const aiAuthMode = supabaseAuthConfig.configured
      ? 'SUPABASE_JWT'
      : isProductionEnv
        ? 'PRODUCTION_AUTH_REQUIRED'
        : 'DEV_SESSION_COOKIE';
    res.json({
      ok: true,
      aiConfigured: hasKey,
      aiAuthRequired: true,
      aiAuthMode,
      model: geminiModel,
      appVersion: APP_VERSION,
      buildId: APP_BUILD_ID,
      uptimeSeconds: Math.floor((now - serverStartedAt) / 1000),
      goldFeed: {
        cached: Boolean(goldSnap),
        mode: goldSnap?.mode ?? null,
        cacheAgeSeconds: goldSnap
          ? Math.max(0, Math.round((now - goldSnap.fetchedAtMs) / 1000))
          : null,
      },
    });
  });

  router.get(
    '/app-version',
    createRateLimitMiddleware(lightApiLimiter, 'version'),
    async (_req, res) => {
      const candidates = [
        path.resolve(projectRoot, 'public', 'version.json'),
        path.resolve(projectRoot, 'dist', 'version.json'),
      ];

      for (const filePath of candidates) {
        try {
          const raw = await fs.readFile(filePath, 'utf-8');
          const parsed = JSON.parse(raw) as Record<string, unknown>;
          return res.json(parsed);
        } catch {
          // Thử đường dẫn tiếp theo
        }
      }

      return res.json({
        version: CURRENT_RELEASE.version,
        buildId: CURRENT_RELEASE.buildId,
        releasedAt: CURRENT_RELEASE.releasedAt,
        title: CURRENT_RELEASE.title,
        mandatory: Boolean(CURRENT_RELEASE.mandatory),
        highlights: CURRENT_RELEASE.highlights,
      });
    }
  );

  // Cấp lại cookie phiên HMAC cục bộ cho Dev/Preview khi chưa cấu hình Supabase (bị khóa ở Production)
  router.post(
    '/ai/session',
    createRateLimitMiddleware(lightApiLimiter, 'ai_session'),
    (req, res) => {
      if (supabaseAuthConfig.configured || isProductionEnv) {
        return res.status(403).json(
          buildApiError(
            'FORBIDDEN',
            'Không thể cấp phiên Dev AI trong môi trường Production hoặc khi đã bật Supabase Auth.',
            { fallbackAvailable: false }
          )
        );
      }
      if (!isSameOriginRequest(req.headers)) {
        return res.status(403).json(
          buildApiError(
            'FORBIDDEN',
            'Yêu cầu không hợp lệ (chỉ chấp nhận Same-Origin từ HOME MONI).',
            { fallbackAvailable: false }
          )
        );
      }
      issueDevAiSessionCookie(res, aiSessionSecret);
      return res.json({ ok: true, mode: 'DEV_SESSION_COOKIE' });
    }
  );

  // Tài nguyên căn hộ bảo mật (chỉ cấp cho tài khoản Cloud đã đăng nhập & được Admin phê duyệt)
  router.get(
    '/protected-assets/:filename',
    createRateLimitMiddleware(lightApiLimiter, 'protected_asset'),
    async (req, res, next) => {
      try {
        const decision = await evaluateAiRouteAccess(
          req.headers,
          supabaseAuthConfig,
          verifySupabaseJwt,
          checkSupabaseApproval,
          {
            isProduction: isProductionEnv,
            sessionSecret: aiSessionSecret,
          }
        );
        if (!decision.allowed) {
          return res.status(decision.status || 401).json(
            buildApiError(
              decision.code || 'UNAUTHORIZED',
              decision.message || 'Vui lòng đăng nhập và chờ phê duyệt để xem tài nguyên bảo mật.',
              { fallbackAvailable: false }
            )
          );
        }

        const filename = String(req.params.filename || '').trim();
        const privateRoot = path.resolve(projectRoot, 'private_assets', 'aistudio');
        const assetPath = resolveProtectedAssetPath(privateRoot, filename);
        if (!assetPath) {
          return res.status(404).json(
            buildApiError(
              'VALIDATION_ERROR',
              'Tài nguyên không tồn tại hoặc không được phép truy cập.',
              { fallbackAvailable: false }
            )
          );
        }

        try {
          await fs.access(assetPath);
        } catch {
          return res.status(404).json(
            buildApiError(
              'VALIDATION_ERROR',
              'Không tìm thấy tệp tài nguyên bảo mật trên máy chủ.',
              { fallbackAvailable: false }
            )
          );
        }

        res.setHeader('Cache-Control', 'private, max-age=86400');
        res.setHeader('X-Content-Type-Options', 'nosniff');
        return res.sendFile(assetPath);
      } catch (err) {
        return next(err);
      }
    }
  );

  // Đồng bộ & xác thực quyền System Admin duy nhất qua APP_ADMIN_EMAIL + SUPABASE_SERVICE_ROLE_KEY
  router.post(
    '/admin/claim-status',
    createRateLimitMiddleware(lightApiLimiter, 'admin_claim'),
    async (req, res, next) => {
      try {
        if (!supabaseAuthConfig.configured) {
          return res.json({
            ok: true,
            mode: 'OFFLINE',
            isAdmin: false,
            accessStatus: 'PENDING',
          });
        }

        const token = extractBearerToken(req.headers.authorization);
        if (!token) {
          return res.status(401).json(
            buildApiError('UNAUTHORIZED', 'Thiếu phiên đăng nhập Cloud.', {
              fallbackAvailable: false,
            })
          );
        }

        const verified = await verifySupabaseJwt(token);
        if (!verified.valid || !verified.userId) {
          return res.status(401).json(
            buildApiError('UNAUTHORIZED', 'Phiên đăng nhập Cloud không hợp lệ.', {
              fallbackAvailable: false,
            })
          );
        }

        if (!supabaseAuthConfig.serviceRoleKey) {
          return res.status(503).json(
            buildApiError(
              'SERVICE_ROLE_KEY_MISSING',
              'Máy chủ chưa cấu hình SUPABASE_SERVICE_ROLE_KEY nên không thể xác thực hoặc cấp quyền System Admin.',
              { fallbackAvailable: false }
            )
          );
        }

        const isEnvAdmin = Boolean(
          supabaseAuthConfig.adminEmail &&
            verified.email &&
            verified.email === supabaseAuthConfig.adminEmail
        );
        const nowIso = new Date().toISOString();
        const serviceHeaders = {
          apikey: supabaseAuthConfig.serviceRoleKey,
          Authorization: `Bearer ${supabaseAuthConfig.serviceRoleKey}`,
          'Content-Type': 'application/json',
          Prefer: 'return=minimal',
        };

        if (isEnvAdmin) {
          const demoteOthersRes = await fetch(
            `${supabaseAuthConfig.url}/rest/v1/profiles?is_system_admin=eq.true&id=neq.${encodeURIComponent(
              verified.userId
            )}`,
            {
              method: 'PATCH',
              headers: serviceHeaders,
              body: JSON.stringify({
                is_system_admin: false,
                updated_at: nowIso,
              }),
            }
          );
          if (!demoteOthersRes.ok) {
            const detail = await demoteOthersRes.text().catch(() => '');
            console.warn(
              `[Admin Claim] Không thể hạ quyền admin cũ (${demoteOthersRes.status}): ${detail.slice(0, 200)}`
            );
          }

          const promoteRes = await fetch(
            `${supabaseAuthConfig.url}/rest/v1/profiles?id=eq.${encodeURIComponent(verified.userId)}`,
            {
              method: 'PATCH',
              headers: serviceHeaders,
              body: JSON.stringify({
                access_status: 'APPROVED',
                is_system_admin: true,
                approved_at: nowIso,
                updated_at: nowIso,
              }),
            }
          );
          if (!promoteRes.ok) {
            const detail = await promoteRes.text().catch(() => '');
            console.error(
              `[Admin Claim] PATCH profiles trả về HTTP ${promoteRes.status}: ${detail.slice(0, 200)}`
            );
            return res.status(502).json(
              buildApiError(
                'INTERNAL_ERROR',
                'Không thể đồng bộ quyền System Admin với cơ sở dữ liệu Supabase.',
                { fallbackAvailable: false }
              )
            );
          }
        } else {
          const demoteSelfRes = await fetch(
            `${supabaseAuthConfig.url}/rest/v1/profiles?id=eq.${encodeURIComponent(
              verified.userId
            )}&is_system_admin=eq.true`,
            {
              method: 'PATCH',
              headers: serviceHeaders,
              body: JSON.stringify({
                is_system_admin: false,
                updated_at: nowIso,
              }),
            }
          );
          if (!demoteSelfRes.ok) {
            const detail = await demoteSelfRes.text().catch(() => '');
            console.warn(
              `[Admin Claim] Không thể kiểm tra/hạ cờ admin của user (${demoteSelfRes.status}): ${detail.slice(0, 200)}`
            );
          }
        }

        checkSupabaseApproval.invalidate?.(verified.userId);
        const approval = await checkSupabaseApproval({
          token,
          userId: verified.userId,
          email: verified.email,
        });

        return res.json({
          ok: true,
          isAdmin: approval.isAdmin,
          accessStatus: approval.accessStatus,
          householdId: approval.householdId,
        });
      } catch (err) {
        return next(err);
      }
    }
  );

  return router;
}

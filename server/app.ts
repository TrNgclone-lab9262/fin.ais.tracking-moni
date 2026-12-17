import crypto from 'node:crypto';
import express from 'express';
import type http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { SlidingWindowRateLimiter, buildApiError } from '../lib/apiSchemas';
import {
  GOLD_CACHE_TTL_MS,
  GOLD_FORCE_COOLDOWN_MS,
  createGoldFeedCoordinator,
  fetchLiveGoldAndFx,
  readDiskGoldCache,
  writeDiskGoldCacheAtomic,
} from '../lib/goldFeedCache';
import {
  createSupabaseApprovalChecker,
  createSupabaseJwtVerifier,
  resolveAiSessionSecret,
  resolveSupabaseServerConfig,
} from '../lib/serverSecurity';
import { createAdminAndAssetsRouter } from './adminAssetsRouter';
import { createAiRouter } from './aiRouter';
import { DEFAULT_GEMINI_MODEL, getGeminiClient } from './geminiService';
import { createGoldRouter } from './goldRouter';
import {
  createAiAccessGuardMiddleware,
  createDevAiCookieBootstrapMiddleware,
  createSecurityHeadersMiddleware,
  expressGlobalErrorHandler,
} from './securityMiddleware';

export interface CreateServerAppOptions {
  projectRoot: string;
  httpServer?: http.Server;
  enableFrontendMiddleware?: boolean;
  isProduction?: boolean;
  env?: NodeJS.ProcessEnv;
}

function sanitizeIncomingRequestId(rawHeader: string | undefined): string {
  if (!rawHeader) return crypto.randomUUID();
  const trimmed = rawHeader.trim();
  if (/^[a-zA-Z0-9._-]{1,64}$/.test(trimmed)) {
    return trimmed;
  }
  return crypto.randomUUID();
}

export async function createServerApp(options: CreateServerAppOptions) {
  const {
    projectRoot,
    httpServer,
    enableFrontendMiddleware = true,
    isProduction = (options.env ?? process.env).NODE_ENV === 'production',
    env = process.env,
  } = options;

  const app = express();
  const serverStartedAt = Date.now();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use((req, res, next) => {
    const requestId = sanitizeIncomingRequestId(req.header('x-request-id'));
    res.locals.requestId = requestId;
    res.setHeader('X-Request-Id', requestId);

    const requestPath = (req.originalUrl || req.url || '').split('?')[0];
    if (requestPath.startsWith('/api/')) {
      const startNs = process.hrtime.bigint();
      res.on('finish', () => {
        const durationMs = Number(process.hrtime.bigint() - startNs) / 1_000_000;
        const level = res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'info';
        const logEntry = {
          timestamp: new Date().toISOString(),
          level,
          event: 'api_request',
          requestId,
          method: req.method,
          path: requestPath,
          status: res.statusCode,
          durationMs: Math.round(durationMs * 100) / 100,
        };
        if (level === 'error') {
          console.error(JSON.stringify(logEntry));
        } else {
          console.info(JSON.stringify(logEntry));
        }
      });
    }

    next();
  });

  // 16mb: đủ khoảng đệm thoải mái cho ảnh/PDF Base64 tối đa 14M ký tự + metadata JSON
  app.use(express.json({ limit: '16mb' }));

  const aiSessionSecret = resolveAiSessionSecret(env);
  const supabaseAuthConfig = resolveSupabaseServerConfig(env);
  const verifySupabaseJwt = createSupabaseJwtVerifier(supabaseAuthConfig);
  const checkSupabaseApproval = createSupabaseApprovalChecker(supabaseAuthConfig);

  app.use(
    createSecurityHeadersMiddleware({
      supabaseAuthConfig,
      isProductionEnv: isProduction,
    })
  );

  const lightApiLimiter = new SlidingWindowRateLimiter({
    windowMs: 60_000,
    maxRequests: 120,
    maxKeys: 2500,
  });
  const aiApiLimiter = new SlidingWindowRateLimiter({
    windowMs: 60_000,
    maxRequests: 25,
    maxKeys: 2500,
  });

  const goldCacheFile = path.join(os.tmpdir(), 'home-moni-gold-reference-cache-v1.json');
  const initialGoldCache = await readDiskGoldCache(goldCacheFile);
  const goldFeedCoordinator = createGoldFeedCoordinator({
    initialCache: initialGoldCache,
    ttlMs: GOLD_CACHE_TTL_MS,
    forceCooldownMs: GOLD_FORCE_COOLDOWN_MS,
    fetchUpstream: (fallbackBase) => fetchLiveGoldAndFx(fallbackBase),
    persistCache: (data) => writeDiskGoldCacheAtomic(goldCacheFile, data),
  });

  // Tuyến /api/health, /api/app-version, /api/ai/session, /api/protected-assets/*, /api/admin/claim-status
  // Chú ý: Mount trước /api/ai guard để /api/ai/session cấp cookie Dev khi chưa đăng nhập
  app.use(
    '/api',
    createAdminAndAssetsRouter({
      projectRoot,
      serverStartedAt,
      geminiModel: DEFAULT_GEMINI_MODEL,
      isProductionEnv: isProduction,
      aiSessionSecret,
      supabaseAuthConfig,
      verifySupabaseJwt,
      checkSupabaseApproval,
      goldFeedCoordinator,
      lightApiLimiter,
    })
  );

  app.use(
    '/api',
    createGoldRouter({
      goldFeedCoordinator,
      lightApiLimiter,
    })
  );

  const aiAccessGuardMiddleware = createAiAccessGuardMiddleware({
    supabaseAuthConfig,
    verifySupabaseJwt,
    checkSupabaseApproval,
    isProductionEnv: isProduction,
    aiSessionSecret,
  });

  app.use(
    '/api/ai',
    createAiRouter({
      aiApiLimiter,
      aiAccessGuardMiddleware,
      getGeminiClient,
      geminiModel: DEFAULT_GEMINI_MODEL,
    })
  );

  // Chặn mọi tuyến /api/* không tồn tại bằng JSON 404 thay vì rơi xuống index.html
  app.all('/api/*', (_req, res) => {
    return res.status(404).json(
      buildApiError('NOT_FOUND', 'Đường dẫn API không tồn tại.', { fallbackAvailable: false })
    );
  });

  if (enableFrontendMiddleware) {
    if (!isProduction) {
      app.use(
        createDevAiCookieBootstrapMiddleware({
          supabaseAuthConfig,
          aiSessionSecret,
        })
      );

      const { createServer: createViteServer } = await import('vite');
      const vite = await createViteServer({
        server: {
          middlewareMode: true,
          allowedHosts: true,
          ws: httpServer ? { server: httpServer } : undefined,
        },
        appType: 'spa',
      });
      app.use(vite.middlewares);
    } else {
      const distPath = path.resolve(projectRoot, 'dist');
      const assetsSegment = `${path.sep}assets${path.sep}`;
      app.use(
        express.static(distPath, {
          setHeaders: (res, filePath) => {
            const baseName = path.basename(filePath);
            if (baseName === 'index.html' || baseName === 'sw.js' || baseName === 'version.json') {
              res.setHeader(
                'Cache-Control',
                'no-store, no-cache, must-revalidate, proxy-revalidate'
              );
              res.setHeader('Pragma', 'no-cache');
              res.setHeader('Expires', '0');
            } else if (filePath.includes(assetsSegment)) {
              res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
            }
          },
        })
      );
      app.get('*', (_req, res) => {
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.use(expressGlobalErrorHandler);

  return {
    app,
    goldFeedCoordinator,
  };
}

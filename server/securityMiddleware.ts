import type { NextFunction, Request, Response } from 'express';
import { SlidingWindowRateLimiter, buildApiError } from '../lib/apiSchemas';
import {
  AI_SESSION_COOKIE_NAME,
  AI_SESSION_DEFAULT_TTL_MS,
  type SupabaseApprovalChecker,
  type SupabaseJwtVerifier,
  type SupabaseServerAuthConfig,
  createAiSessionToken,
  evaluateAiRouteAccess,
  extractTrustedClientIp,
  parseCookieHeader,
  verifyAiSessionToken,
} from '../lib/serverSecurity';

export function createRateLimitMiddleware(
  limiter: SlidingWindowRateLimiter,
  scope: string
): (req: Request, res: Response, next: NextFunction) => void {
  return (req, res, next) => {
    const key = `${scope}:${extractTrustedClientIp(req)}`;
    const decision = limiter.check(key);
    res.setHeader('X-RateLimit-Remaining', String(decision.remaining));
    if (!decision.allowed) {
      res.setHeader('Retry-After', String(decision.retryAfterSeconds));
      res.status(429).json(
        buildApiError(
          'RATE_LIMITED',
          `Bạn gửi yêu cầu quá nhanh. Vui lòng thử lại sau ${decision.retryAfterSeconds} giây.`,
          { fallbackAvailable: false }
        )
      );
      return;
    }
    next();
  };
}

export function issueDevAiSessionCookie(res: Response, aiSessionSecret: string): void {
  const token = createAiSessionToken(aiSessionSecret);
  res.cookie(AI_SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: AI_SESSION_DEFAULT_TTL_MS,
  });
}

export function createSecurityHeadersMiddleware(params: {
  supabaseAuthConfig: SupabaseServerAuthConfig;
  isProductionEnv: boolean;
}) {
  const { supabaseAuthConfig, isProductionEnv } = params;
  return (req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(self), microphone=(), geolocation=()');

    const supabaseOrigin =
      supabaseAuthConfig.configured && supabaseAuthConfig.url
        ? ` ${supabaseAuthConfig.url} ${supabaseAuthConfig.url.replace(/^https:/i, 'wss:')}`
        : '';
    const scriptSrcDirective = isProductionEnv
      ? "script-src 'self'"
      : "script-src 'self' 'unsafe-inline'";
    res.setHeader(
      'Content-Security-Policy',
      `default-src 'self'; base-uri 'self'; object-src 'none'; img-src 'self' data: blob:${supabaseOrigin}; font-src 'self' https://fonts.gstatic.com data:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; ${scriptSrcDirective}; connect-src 'self' https://fonts.googleapis.com https://fonts.gstatic.com${supabaseOrigin};`
    );

    if (req.path.startsWith('/api/')) {
      res.setHeader('X-Frame-Options', 'SAMEORIGIN');
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
    } else if (
      req.path === '/sw.js' ||
      req.path === '/index.html' ||
      req.path === '/version.json'
    ) {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
    }

    next();
  };
}

export function createAiAccessGuardMiddleware(params: {
  supabaseAuthConfig: SupabaseServerAuthConfig;
  verifySupabaseJwt: SupabaseJwtVerifier;
  checkSupabaseApproval: SupabaseApprovalChecker;
  isProductionEnv: boolean;
  aiSessionSecret: string;
}) {
  const {
    supabaseAuthConfig,
    verifySupabaseJwt,
    checkSupabaseApproval,
    isProductionEnv,
    aiSessionSecret,
  } = params;

  return async (req: Request, res: Response, next: NextFunction) => {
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
            decision.message || 'Không có quyền truy cập tuyến AI.',
            { fallbackAvailable: false }
          )
        );
      }
      return next();
    } catch (err) {
      return next(err);
    }
  };
}

export function createDevAiCookieBootstrapMiddleware(params: {
  supabaseAuthConfig: SupabaseServerAuthConfig;
  aiSessionSecret: string;
}) {
  const { supabaseAuthConfig, aiSessionSecret } = params;
  return (req: Request, res: Response, next: NextFunction) => {
    if (
      !supabaseAuthConfig.configured &&
      req.method === 'GET' &&
      !req.path.startsWith('/api/') &&
      ((req.headers.accept || '').includes('text/html') || req.path === '/')
    ) {
      const cookies = parseCookieHeader(req.headers.cookie);
      if (!verifyAiSessionToken(cookies[AI_SESSION_COOKIE_NAME], aiSessionSecret)) {
        issueDevAiSessionCookie(res, aiSessionSecret);
      }
    }
    next();
  };
}

export function expressGlobalErrorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (res.headersSent) {
    return;
  }
  const errObj = (err && typeof err === 'object' ? err : {}) as {
    type?: string;
    status?: number;
    statusCode?: number;
    message?: string;
  };
  const statusCode = errObj.status ?? errObj.statusCode;

  if (errObj.type === 'entity.too.large' || statusCode === 413) {
    res.status(413).json(
      buildApiError(
        'PAYLOAD_TOO_LARGE',
        'Dung lượng dữ liệu gửi lên vượt quá giới hạn tối đa (16MB). Vui lòng nén ảnh hoặc chọn tệp nhỏ hơn.',
        { fallbackAvailable: false }
      )
    );
    return;
  }

  if (
    errObj.type === 'entity.parse.failed' ||
    (err instanceof SyntaxError && statusCode === 400)
  ) {
    res.status(400).json(
      buildApiError(
        'INVALID_JSON',
        'Nội dung JSON gửi lên không đúng cú pháp. Vui lòng kiểm tra lại dữ liệu yêu cầu.',
        { fallbackAvailable: false }
      )
    );
    return;
  }

  const requestId =
    typeof res.locals?.requestId === 'string' ? res.locals.requestId : undefined;
  console.error(
    JSON.stringify({
      timestamp: new Date().toISOString(),
      level: 'error',
      event: 'express_unhandled_error',
      requestId,
      status: 500,
      message: errObj.message || (err instanceof Error ? err.message : 'Unknown error'),
    })
  );
  res.status(500).json(
    buildApiError(
      'INTERNAL_ERROR',
      'Đã xảy ra lỗi hệ thống nội bộ trên máy chủ. Vui lòng thử lại sau.',
      { fallbackAvailable: false }
    )
  );
}

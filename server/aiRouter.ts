import { Router, type NextFunction, type Request, type Response } from 'express';
import { SlidingWindowRateLimiter } from '../lib/apiSchemas';
import { createAiAdvisoryRouter } from './aiAdvisoryRouter';
import { createAiVisionRouter, type AiRouterContext } from './aiVisionRouter';
import { createRateLimitMiddleware } from './securityMiddleware';

export interface AiRouterDeps extends AiRouterContext {
  aiApiLimiter: SlidingWindowRateLimiter;
  aiAccessGuardMiddleware: (req: Request, res: Response, next: NextFunction) => Promise<unknown>;
}

export function createAiRouter(deps: AiRouterDeps): Router {
  const { aiApiLimiter, aiAccessGuardMiddleware, getGeminiClient, geminiModel } = deps;
  const router = Router();

  // Áp dụng Rate Limiter theo req.ip đáng tin cậy + Lớp bảo vệ xác thực + Phê duyệt Admin
  router.use(createRateLimitMiddleware(aiApiLimiter, 'ai'));
  router.use(aiAccessGuardMiddleware);

  router.use(createAiVisionRouter({ getGeminiClient, geminiModel }));
  router.use(createAiAdvisoryRouter({ getGeminiClient, geminiModel }));

  return router;
}

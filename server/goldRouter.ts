import { Router } from 'express';
import {
  GoldReferenceQuerySchema,
  SlidingWindowRateLimiter,
  buildApiError,
  formatZodApiError,
} from '../lib/apiSchemas';
import type { createGoldFeedCoordinator } from '../lib/goldFeedCache';
import { createRateLimitMiddleware } from './securityMiddleware';

export interface GoldReferenceResponse {
  source: 'SERVER_REFERENCE';
  mode: 'LIVE_FEED' | 'BENCHMARK_FALLBACK';
  tier: 'WORLD_XAU_CALIBRATED' | 'BENCHMARK_FALLBACK';
  fetchedAt: string;
  cacheAgeSeconds: number;
  cooldownActive: boolean;
  cooldownRemainingSeconds: number;
  note: string;
  calibration: {
    nhanPremiumPct: number;
    sjcPremiumPct: number;
    nhanSpreadVnd: number;
    sjcSpreadVnd: number;
  };
  macro: {
    worldXauUsdPerOz: number;
    usdVndRate: number;
  };
  quotes: {
    NHAN_9999: { brandLabel: string; buyPricePerChi: number; sellPricePerChi: number };
    SJC_BAR: { brandLabel: string; buyPricePerChi: number; sellPricePerChi: number };
    GOLD_24K_JEWELRY: { brandLabel: string; buyPricePerChi: number; sellPricePerChi: number };
    GOLD_18K: { brandLabel: string; buyPricePerChi: number; sellPricePerChi: number };
    DIGITAL_GOLD: { brandLabel: string; buyPricePerChi: number; sellPricePerChi: number };
  };
}

export function buildGoldReferencePayload(
  base: {
    worldXauUsdPerOz: number;
    usdVndRate: number;
    mode: 'LIVE_FEED' | 'BENCHMARK_FALLBACK';
    fetchedAtMs: number;
  },
  calibration: {
    nhanPremiumPct: number;
    sjcPremiumPct: number;
    nhanSpreadVnd: number;
    sjcSpreadVnd: number;
  },
  nowMs: number,
  cooldown: { cooldownActive: boolean; cooldownRemainingSeconds: number } = {
    cooldownActive: false,
    cooldownRemainingSeconds: 0,
  }
): GoldReferenceResponse {
  const worldPerChi =
    Math.round(((base.worldXauUsdPerOz * base.usdVndRate * 1.205653027) / 10) / 10000) * 10000;
  const nhanSell =
    Math.round((worldPerChi * (1 + calibration.nhanPremiumPct / 100)) / 10000) * 10000;
  const nhanBuy = Math.max(
    1_000_000,
    nhanSell - Math.round(calibration.nhanSpreadVnd / 10000) * 10000
  );
  const sjcSell =
    Math.round((worldPerChi * (1 + calibration.sjcPremiumPct / 100)) / 10000) * 10000;
  const sjcBuy = Math.max(
    1_000_000,
    sjcSell - Math.round(calibration.sjcSpreadVnd / 10000) * 10000
  );
  const gold24Sell = Math.max(1_000_000, nhanSell - 50_000);
  const gold24Buy = Math.max(1_000_000, gold24Sell - 250_000);
  const gold18Sell = Math.round((worldPerChi * 0.77) / 10000) * 10000;
  const gold18Buy = Math.max(1_000_000, gold18Sell - 380_000);
  const digitalSell = nhanSell;
  const digitalBuy = Math.max(1_000_000, digitalSell - 150_000);

  return {
    source: 'SERVER_REFERENCE',
    mode: base.mode,
    tier: base.mode === 'LIVE_FEED' ? 'WORLD_XAU_CALIBRATED' : 'BENCHMARK_FALLBACK',
    fetchedAt: new Date(base.fetchedAtMs).toISOString(),
    cacheAgeSeconds: Math.max(0, Math.round((nowMs - base.fetchedAtMs) / 1000)),
    cooldownActive: cooldown.cooldownActive,
    cooldownRemainingSeconds: cooldown.cooldownRemainingSeconds,
    note:
      base.mode === 'LIVE_FEED'
        ? `Quy đổi từ XAU/USD & USD/VND quốc tế + biên độ nội địa hiệu chỉnh (Nhẫn 9999 +${calibration.nhanPremiumPct}%, SJC +${calibration.sjcPremiumPct}%).`
        : 'Giá tham chiếu chuẩn thị trường VN (có thể hiệu chỉnh biên độ nội địa hoặc nhập tay theo hóa đơn PNJ/SJC/BTMC).',
    calibration,
    macro: {
      worldXauUsdPerOz: base.worldXauUsdPerOz,
      usdVndRate: base.usdVndRate,
    },
    quotes: {
      NHAN_9999: {
        brandLabel: 'Nhẫn trơn 9999 (PNJ/SJC/BTMC)',
        buyPricePerChi: nhanBuy,
        sellPricePerChi: nhanSell,
      },
      SJC_BAR: {
        brandLabel: 'Vàng miếng SJC 9999',
        buyPricePerChi: sjcBuy,
        sellPricePerChi: sjcSell,
      },
      GOLD_24K_JEWELRY: {
        brandLabel: 'Vàng 24K Trang sức',
        buyPricePerChi: gold24Buy,
        sellPricePerChi: gold24Sell,
      },
      GOLD_18K: {
        brandLabel: 'Vàng 18K (750)',
        buyPricePerChi: gold18Buy,
        sellPricePerChi: gold18Sell,
      },
      DIGITAL_GOLD: {
        brandLabel: 'Vàng tích lũy / eGold',
        buyPricePerChi: digitalBuy,
        sellPricePerChi: digitalSell,
      },
    },
  };
}

export function createGoldRouter(params: {
  goldFeedCoordinator: ReturnType<typeof createGoldFeedCoordinator>;
  lightApiLimiter: SlidingWindowRateLimiter;
}): Router {
  const { goldFeedCoordinator, lightApiLimiter } = params;
  const router = Router();

  router.get(
    '/gold/reference-prices',
    createRateLimitMiddleware(lightApiLimiter, 'gold'),
    async (req, res) => {
      try {
        const queryParsed = GoldReferenceQuerySchema.safeParse(req.query);
        if (!queryParsed.success) {
          return res.status(400).json(formatZodApiError(queryParsed.error));
        }

        const {
          force,
          nhanPremiumPct = 3.5,
          sjcPremiumPct = 6.0,
          nhanSpreadVnd = 180_000,
          sjcSpreadVnd = 220_000,
        } = queryParsed.data;

        const calibration = {
          nhanPremiumPct,
          sjcPremiumPct,
          nhanSpreadVnd,
          sjcSpreadVnd,
        };

        const forceRefresh = force === '1';
        const resolved = await goldFeedCoordinator.resolveFeed(forceRefresh);

        res.setHeader(
          'Cache-Control',
          forceRefresh || resolved.cooldownActive ? 'no-store' : 'private, max-age=60'
        );

        return res.json(
          buildGoldReferencePayload(resolved.data, calibration, Date.now(), {
            cooldownActive: resolved.cooldownActive,
            cooldownRemainingSeconds: resolved.cooldownRemainingSeconds,
          })
        );
      } catch (err) {
        console.error('[Gold Reference Prices Error]', err);
        return res.status(502).json(
          buildApiError(
            'INTERNAL_ERROR',
            'Không thể tải bảng giá vàng tham chiếu lúc này. Vui lòng thử lại sau.',
            { fallbackAvailable: false }
          )
        );
      }
    }
  );

  return router;
}

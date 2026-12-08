import { timingSafeEqual } from 'node:crypto';
import { NextRequest } from 'next/server';
import { cgFetch } from '@/lib/coingecko';
import { sendExpoPushNotification } from '@/lib/expo-push';
import { ATTRIBUTION, jsonError, jsonOk } from '@/lib/http';
import { listAllAlerts, type StoredAlert, upsertAlert } from '@/lib/redis';

interface CgSimpleTokenPriceResponse {
  data?: {
    attributes?: {
      token_prices?: Record<string, string | null>;
      total_reserve_in_usd?: Record<string, string | null>;
    };
  };
}

interface CgTopHoldersResponse {
  data?: {
    attributes?: {
      holders?: Array<{ percentage?: string | number | null }>;
    };
  };
}

function toNum(v: unknown): number {
  if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
  if (typeof v === 'string') {
    const n = Number(v);
    return Number.isFinite(n) ? n : 0;
  }
  return 0;
}

function isAuthorizedCron(req: NextRequest): boolean {
  const expected = process.env.CRON_SECRET;
  if (!expected) return false;

  const authHeader = req.headers.get('authorization') ?? '';
  if (!authHeader.startsWith('Bearer ')) return false;

  const provided = authHeader.slice('Bearer '.length);
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

function chunkArray<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

function formatAlertBody(alert: StoredAlert, liveValue: number): { title: string; body: string } {
  switch (alert.triggerType) {
    case 'price_above':
      return {
        title: `${alert.symbol} crossed above $${alert.threshold}`,
        body: `Live price is $${liveValue.toFixed(6)}. Tap to ${alert.swapSide} on Sonde.`,
      };
    case 'price_below':
      return {
        title: `${alert.symbol} dropped below $${alert.threshold}`,
        body: `Live price is $${liveValue.toFixed(6)}. Tap to ${alert.swapSide} on Sonde.`,
      };
    case 'liquidity_below':
      return {
        title: `${alert.symbol} liquidity alert`,
        body: `DEX liquidity fell to $${Math.round(liveValue).toLocaleString('en-US')} (< $${Math.round(alert.threshold).toLocaleString('en-US')}).`,
      };
    case 'top_holder_above':
      return {
        title: `${alert.symbol} concentration alert`,
        body: `Top-10 holders control ${liveValue.toFixed(1)}% (> ${alert.threshold}%).`,
      };
  }
}

export async function POST(req: NextRequest) {
  if (!isAuthorizedCron(req)) {
    return jsonError(401, 'Unauthorized');
  }

  try {
    const alerts = await listAllAlerts();
    if (alerts.length === 0) {
      return jsonOk(
        { evaluated: 0, triggered: 0, sent: 0, errors: 0, attribution: ATTRIBUTION },
        false,
      );
    }

    const uniqueMints = Array.from(new Set(alerts.map((a) => a.mint)));
    const priceMap = new Map<string, number>();
    const liquidityMap = new Map<string, number>();

    for (const batch of chunkArray(uniqueMints, 100)) {
      try {
        const res = await cgFetch<CgSimpleTokenPriceResponse>(
          `/onchain/simple/networks/solana/token_price/${batch.join(',')}?include_total_reserve_in_usd=true&include_24hr_price_change=true`,
        );
        const prices = res.data?.attributes?.token_prices ?? {};
        const reserves = res.data?.attributes?.total_reserve_in_usd ?? {};
        for (const mint of batch) {
          if (prices[mint] !== undefined && prices[mint] !== null) {
            priceMap.set(mint, toNum(prices[mint]));
          }
          if (reserves[mint] !== undefined && reserves[mint] !== null) {
            liquidityMap.set(mint, toNum(reserves[mint]));
          }
        }
      } catch {
        // Continue with remaining batches
      }
    }

    const holderMints = Array.from(
      new Set(
        alerts
          .filter((a) => a.triggerType === 'top_holder_above')
          .map((a) => a.mint),
      ),
    );
    const topHolderMap = new Map<string, number>();
    if (holderMints.length > 0) {
      const holderResults = await Promise.allSettled(
        holderMints.map((mint) =>
          cgFetch<CgTopHoldersResponse>(
            `/onchain/networks/solana/tokens/${mint}/top_holders?holders=10`,
          ),
        ),
      );
      holderMints.forEach((mint, idx) => {
        const res = holderResults[idx];
        if (res?.status === 'fulfilled') {
          const sum = (res.value.data?.attributes?.holders ?? [])
            .slice(0, 10)
            .reduce((acc, h) => acc + toNum(h.percentage), 0);
          topHolderMap.set(mint, sum);
        }
      });
    }

    const nowMs = Date.now();
    let triggered = 0;
    let sent = 0;
    let errors = 0;

    for (const alert of alerts) {
      if (nowMs < alert.cooldownUntil) continue;

      let liveValue: number | undefined;
      let crossed = false;

      if (alert.triggerType === 'price_above') {
        liveValue = priceMap.get(alert.mint);
        crossed = liveValue !== undefined && liveValue >= alert.threshold;
      } else if (alert.triggerType === 'price_below') {
        liveValue = priceMap.get(alert.mint);
        crossed = liveValue !== undefined && liveValue > 0 && liveValue <= alert.threshold;
      } else if (alert.triggerType === 'liquidity_below') {
        liveValue = liquidityMap.get(alert.mint);
        crossed = liveValue !== undefined && liveValue <= alert.threshold;
      } else if (alert.triggerType === 'top_holder_above') {
        liveValue = topHolderMap.get(alert.mint);
        crossed = liveValue !== undefined && liveValue >= alert.threshold;
      }

      if (!crossed || liveValue === undefined) continue;
      triggered += 1;

      const { title, body } = formatAlertBody(alert, liveValue);
      const pushRes = await sendExpoPushNotification({
        pushToken: alert.pushToken,
        title,
        body,
        mint: alert.mint,
        symbol: alert.symbol,
        triggerType: alert.triggerType,
        swapSide: alert.swapSide,
        liveValue,
      });

      if (pushRes.ok) {
        sent += 1;
        await upsertAlert({
          ...alert,
          cooldownUntil: nowMs + alert.cooldownMinutes * 60_000,
          updatedAt: new Date(nowMs).toISOString(),
        });
      } else {
        errors += 1;
      }
    }

    return jsonOk(
      {
        evaluated: alerts.length,
        triggered,
        sent,
        errors,
        attribution: ATTRIBUTION,
      },
      false,
    );
  } catch (err) {
    return jsonError(
      500,
      err instanceof Error ? err.message : 'Alert evaluation failed',
    );
  }
}

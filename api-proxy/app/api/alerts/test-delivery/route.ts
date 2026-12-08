import { NextRequest } from 'next/server';
import { cgFetch, CoinGeckoHttpError } from '@/lib/coingecko';
import { isValidExpoPushToken, sendExpoPushNotification } from '@/lib/expo-push';
import { ATTRIBUTION, jsonError, jsonOk } from '@/lib/http';
import type { AlertSwapSide, AlertTriggerType } from '@/lib/redis';
import { isValidSolanaPubkey } from '@/lib/solana';

const VALID_TRIGGER_TYPES = new Set<AlertTriggerType>([
  'price_above',
  'price_below',
  'liquidity_below',
  'top_holder_above',
]);

function toNum(v: unknown): number {
  if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
  if (typeof v === 'string') {
    const n = Number(v);
    return Number.isFinite(n) ? n : 0;
  }
  return 0;
}

export async function POST(req: NextRequest) {
  let body: {
    pushToken?: string;
    mint?: string;
    symbol?: string;
    triggerType?: AlertTriggerType;
    swapSide?: AlertSwapSide;
    delaySeconds?: number;
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return jsonError(400, 'Invalid JSON body');
  }

  const pushToken = typeof body.pushToken === 'string' ? body.pushToken.trim() : '';
  if (!isValidExpoPushToken(pushToken)) {
    return jsonError(400, 'Invalid Expo pushToken');
  }

  const mint = typeof body.mint === 'string' ? body.mint.trim() : '';
  if (!isValidSolanaPubkey(mint)) {
    return jsonError(400, 'Invalid Solana token mint');
  }

  const symbol =
    typeof body.symbol === 'string' && body.symbol.trim().length > 0
      ? body.symbol.trim().slice(0, 20)
      : 'TOKEN';

  const triggerType: AlertTriggerType =
    body.triggerType && VALID_TRIGGER_TYPES.has(body.triggerType)
      ? body.triggerType
      : 'price_above';

  const swapSide: AlertSwapSide = body.swapSide === 'buy' ? 'buy' : 'sell';

  const rawDelay = Number(body.delaySeconds ?? 0);
  const delaySeconds = Number.isFinite(rawDelay)
    ? Math.min(8, Math.max(0, rawDelay))
    : 0;

  try {
    let liveValue = 0;

    if (triggerType === 'top_holder_above') {
      const holdersRes = await cgFetch<{
        data?: { attributes?: { holders?: Array<{ percentage?: string }> } };
      }>(`/onchain/networks/solana/tokens/${mint}/top_holders?holders=10`);
      liveValue = (holdersRes.data?.attributes?.holders ?? [])
        .slice(0, 10)
        .reduce((sum, h) => sum + toNum(h.percentage), 0);
    } else {
      const priceRes = await cgFetch<{
        data?: {
          attributes?: {
            token_prices?: Record<string, string | null>;
            total_reserve_in_usd?: Record<string, string | null>;
          };
        };
      }>(
        `/onchain/simple/networks/solana/token_price/${mint}?include_total_reserve_in_usd=true&include_24hr_price_change=true`,
      );
      liveValue =
        triggerType === 'liquidity_below'
          ? toNum(priceRes.data?.attributes?.total_reserve_in_usd?.[mint])
          : toNum(priceRes.data?.attributes?.token_prices?.[mint]);
    }

    if (delaySeconds > 0) {
      await new Promise((resolve) => setTimeout(resolve, delaySeconds * 1000));
    }

    const formattedReading =
      triggerType === 'top_holder_above'
        ? `${liveValue.toFixed(1)}% top-10 concentration`
        : triggerType === 'liquidity_below'
          ? `$${Math.round(liveValue).toLocaleString('en-US')} DEX liquidity`
          : `$${liveValue.toFixed(6)} live price`;

    const pushRes = await sendExpoPushNotification({
      pushToken,
      title: `Sonde Alert Test: ${symbol}`,
      body: `Live reading: ${formattedReading}. Tap to ${swapSide} ${symbol}.`,
      mint,
      symbol,
      triggerType,
      swapSide,
      liveValue,
    });

    if (!pushRes.ok) {
      return jsonError(502, pushRes.error ?? 'Failed to deliver Expo push notification');
    }

    return jsonOk(
      {
        delivered: true,
        ticketId: pushRes.ticketId ?? null,
        mint,
        symbol,
        triggerType,
        liveValue,
        attribution: ATTRIBUTION,
      },
      false,
    );
  } catch (err) {
    if (err instanceof CoinGeckoHttpError) {
      return jsonError(err.status === 404 ? 404 : 502, err.message);
    }
    return jsonError(500, err instanceof Error ? err.message : 'Test delivery failed');
  }
}

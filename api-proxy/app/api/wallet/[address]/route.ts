import { NextRequest } from 'next/server';
import {
  cgFetch,
  CoinGeckoHttpError,
  fetchCoinInsights,
  sanitizeLogoUrl,
} from '@/lib/coingecko';
import { buildSwapDeepLink } from '@/lib/expo-push';
import { ATTRIBUTION, jsonError, jsonOk } from '@/lib/http';
import {
  checkSeekerTier,
  checkSgtOwnership,
  isValidSolanaPubkey,
  SOL_NATIVE_MINT,
} from '@/lib/solana';

interface CgBalanceItem {
  network: string;
  address: string;
  token_type: string;
  name: string;
  symbol: string;
  decimals: number;
  coingecko_coin_id?: string | null;
  image_url?: string | null;
  balance?: string | null;
  balance_raw?: string | null;
  price_usd?: string | null;
  value_usd?: string | null;
  total_reserve_in_usd?: string | null;
}

interface CgBalancesResponse {
  data?: {
    attributes?: {
      wallet_address?: string;
      total_value_usd?: string | number | null;
      total_holdings?: number;
      balances?: CgBalanceItem[];
    };
  };
}

interface CgPnlResponse {
  data?: {
    attributes?: {
      total_realized_pnl_usd?: number;
      total_unrealized_pnl_usd?: number;
      total_tokens?: number;
      token_stats?: unknown[];
    };
  };
}

interface CgTradesResponse {
  data?: Array<{
    id: string;
    attributes?: Record<string, unknown>;
  }>;
}

interface CgSimplePriceResponse {
  data?: {
    attributes?: {
      token_prices?: Record<string, string | null>;
      h24_price_change_percentage?: Record<string, string | null>;
      total_reserve_in_usd?: Record<string, string | null>;
    };
  };
}

interface CgOhlcvResponse {
  data?: {
    attributes?: {
      ohlcv_list?: Array<[number, number, number, number, number, number]>;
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

const POPULAR_WATCHLIST = [
  { mint: SOL_NATIVE_MINT, symbol: 'SOL', name: 'Solana' },
  {
    mint: 'SKRbvo6Gf7GondiT3BbTfuRDPqLWei4j2Qy2NPGZhW3',
    symbol: 'SKR',
    name: 'Seeker',
  },
  {
    mint: 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN',
    symbol: 'JUP',
    name: 'Jupiter',
  },
  {
    mint: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263',
    symbol: 'BONK',
    name: 'Bonk',
  },
] as const;

const SAFE_SKIP_MINTS = new Set<string>([
  SOL_NATIVE_MINT,
  '11111111111111111111111111111111',
  'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', // USDC
  'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB', // USDT
]);

function normalizeMintForPrice(mint: string): string {
  return mint === '11111111111111111111111111111111' ? SOL_NATIVE_MINT : mint;
}

function toNum(v: string | number | null | undefined | unknown): number {
  if (v === null || v === undefined) return 0;
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? n : 0;
}

function isNonAnomalousTrade(attr: Record<string, unknown> | undefined): boolean {
  if (!attr) return false;
  if (attr.anomalous === true || attr.is_anomalous === true) return false;
  const vol = toNum(attr.volume_in_usd ?? attr.volume_usd);
  if (vol <= 0 || vol > 500_000_000) return false;
  return true;
}

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ address: string }> },
) {
  const { address: walletAddress } = await context.params;

  if (!isValidSolanaPubkey(walletAddress)) {
    return jsonError(400, 'Invalid Solana wallet address');
  }

  try {
    const [balancesRes, pnlRes, tradesRes, sgtRes] = await Promise.allSettled([
      cgFetch<CgBalancesResponse>(
        `/onchain/wallets/${walletAddress}/balances?networks=solana&per_page=50&sort=value_usd_desc`,
      ),
      cgFetch<CgPnlResponse>(
        `/onchain/wallets/${walletAddress}/pnl?networks=solana&per_page=100`,
      ),
      cgFetch<CgTradesResponse>(
        `/onchain/networks/solana/wallets/${walletAddress}/trades`,
      ),
      checkSgtOwnership(walletAddress),
    ]);

    const balancesAttr =
      balancesRes.status === 'fulfilled' ? balancesRes.value.data?.attributes : undefined;
    const rawBalances = balancesAttr?.balances ?? [];

    const sortedBalances = [...rawBalances]
      .sort((a, b) => toNum(b.value_usd) - toNum(a.value_usd))
      .slice(0, 15);

    const priceMints = Array.from(
      new Set([
        ...sortedBalances.slice(0, 10).map((b) => normalizeMintForPrice(b.address)),
        ...POPULAR_WATCHLIST.map((w) => w.mint),
      ]),
    );

    let priceChanges: Record<string, string | null> = {};
    let livePrices: Record<string, string | null> = {};
    let liveReserves: Record<string, string | null> = {};

    if (priceMints.length > 0) {
      try {
        const priceRes = await cgFetch<CgSimplePriceResponse>(
          `/onchain/simple/networks/solana/token_price/${priceMints.join(',')}?include_total_reserve_in_usd=true&include_24hr_price_change=true`,
        );
        livePrices = priceRes.data?.attributes?.token_prices ?? {};
        priceChanges = priceRes.data?.attributes?.h24_price_change_percentage ?? {};
        liveReserves = priceRes.data?.attributes?.total_reserve_in_usd ?? {};
      } catch {
        // Non-fatal: keep balance-level prices if simple price fails
      }
    }

    const sparklineTargets = Array.from(
      new Set([
        ...sortedBalances.slice(0, 5).map((b) => normalizeMintForPrice(b.address)),
        ...POPULAR_WATCHLIST.map((w) => w.mint),
      ]),
    );
    const sparklineResults = await Promise.allSettled(
      sparklineTargets.map((mint) =>
        cgFetch<CgOhlcvResponse>(
          `/onchain/networks/solana/tokens/${mint}/ohlcv/hour?limit=24`,
        ),
      ),
    );

    const sparklinesByMint = new Map<string, number[]>();
    sparklineTargets.forEach((mint, idx) => {
      const res = sparklineResults[idx];
      if (res?.status === 'fulfilled') {
        const list = res.value.data?.attributes?.ohlcv_list ?? [];
        const closes = [...list].reverse().map((candle) => candle[4]);
        sparklinesByMint.set(mint, closes);
      }
    });

    const holdings = sortedBalances.map((b) => {
      const lookupMint = normalizeMintForPrice(b.address);
      const priceUsd = toNum(livePrices[lookupMint] ?? b.price_usd);
      const balance =
        b.balance !== null && b.balance !== undefined
          ? toNum(b.balance)
          : toNum(b.balance_raw) / 10 ** (b.decimals || 0);
      const valueUsd = toNum(b.value_usd) || balance * priceUsd;
      const change24hPct = toNum(priceChanges[lookupMint]);
      const totalReserveInUsd = toNum(
        liveReserves[lookupMint] ?? b.total_reserve_in_usd,
      );
      const logoUrl = sanitizeLogoUrl(b.image_url);

      return {
        mint: b.address,
        lookupMint,
        tokenType: b.token_type,
        name: b.name,
        symbol: b.symbol,
        decimals: b.decimals,
        logoUrl,
        imageUrl: logoUrl,
        coingeckoCoinId: b.coingecko_coin_id ?? null,
        balance,
        priceUsd,
        valueUsd,
        change24hPct,
        totalReserveInUsd,
        sparkline24h: sparklinesByMint.get(lookupMint) ?? [],
      };
    });

    // Batch-enrich missing logoUrl via /onchain/networks/solana/tokens/multi/{addresses}
    const missingLogoMints = Array.from(
      new Set([
        ...holdings.filter((h) => !h.logoUrl).map((h) => h.lookupMint),
        ...POPULAR_WATCHLIST.map((w) => w.mint),
      ]),
    ).slice(0, 30);

    const logoMap = new Map<string, string>();
    if (missingLogoMints.length > 0) {
      try {
        const multiRes = await cgFetch<{
          data?: Array<{
            attributes?: { address?: string; image_url?: string | null };
          }>;
        }>(`/onchain/networks/solana/tokens/multi/${missingLogoMints.join(',')}`);
        for (const item of multiRes.data ?? []) {
          const addr = item.attributes?.address;
          const logo = sanitizeLogoUrl(item.attributes?.image_url);
          if (addr && logo) {
            logoMap.set(addr, logo);
          }
        }
      } catch {
        // Non-fatal: fallback to null logoUrl
      }
    }

    for (const h of holdings) {
      if (!h.logoUrl) {
        const enriched = logoMap.get(h.lookupMint) ?? null;
        h.logoUrl = enriched;
        h.imageUrl = enriched;
      }
    }

    const popularWatchlist = POPULAR_WATCHLIST.map((item) => ({
      mint: item.mint,
      symbol: item.symbol,
      name: item.name,
      logoUrl: logoMap.get(item.mint) ?? null,
      priceUsd: toNum(livePrices[item.mint]),
      change24hPct: toNum(priceChanges[item.mint]),
      sparkline24h: sparklinesByMint.get(item.mint) ?? [],
    }));

    const totalValueUsd =
      toNum(balancesAttr?.total_value_usd) ||
      holdings.reduce((acc, h) => acc + h.valueUsd, 0);

    let weightedChangeNumerator = 0;
    let weightedChangeDenominator = 0;
    for (const h of holdings) {
      if (h.valueUsd > 0 && Number.isFinite(h.change24hPct)) {
        weightedChangeNumerator += h.valueUsd * h.change24hPct;
        weightedChangeDenominator += h.valueUsd;
      }
    }
    const portfolioChange24hPct =
      weightedChangeDenominator > 0
        ? weightedChangeNumerator / weightedChangeDenominator
        : 0;

    const topMoverHolding =
      holdings.length > 0
        ? [...holdings].sort(
            (a, b) => Math.abs(b.change24hPct) - Math.abs(a.change24hPct),
          )[0]
        : null;

    // Holdings Guard Shield evaluation
    const guardCandidates = holdings
      .filter((h) => !SAFE_SKIP_MINTS.has(h.lookupMint) && h.valueUsd > 0.5)
      .map((h) => {
        let riskScore = 0;
        const reasons: string[] = [];

        if (h.totalReserveInUsd > 0 && h.totalReserveInUsd < 25_000) {
          riskScore += 3;
          reasons.push(
            `Thin DEX liquidity ($${Math.round(h.totalReserveInUsd).toLocaleString('en-US')})`,
          );
        } else if (h.totalReserveInUsd > 0 && h.totalReserveInUsd < 100_000) {
          riskScore += 1;
          reasons.push(
            `Moderate DEX liquidity ($${Math.round(h.totalReserveInUsd).toLocaleString('en-US')})`,
          );
        }

        if (h.change24hPct <= -20) {
          riskScore += 2;
          reasons.push(`Sharp 24h drawdown (${h.change24hPct.toFixed(1)}%)`);
        } else if (h.change24hPct <= -10) {
          riskScore += 1;
          reasons.push(`24h pullback (${h.change24hPct.toFixed(1)}%)`);
        }

        return { holding: h, riskScore, reasons };
      })
      .sort((a, b) => b.riskScore - a.riskScore);

    // Check top-10 holder concentration on the highest-risk SPL holding
    const highestRiskCandidate = guardCandidates[0] ?? null;
    if (highestRiskCandidate) {
      try {
        const holdersRes = await cgFetch<CgTopHoldersResponse>(
          `/onchain/networks/solana/tokens/${highestRiskCandidate.holding.lookupMint}/top_holders?holders=10`,
        );
        const top10Pct = (holdersRes.data?.attributes?.holders ?? [])
          .slice(0, 10)
          .reduce((sum, item) => sum + toNum(item.percentage), 0);
        if (top10Pct > 75) {
          highestRiskCandidate.riskScore += 2;
          highestRiskCandidate.reasons.push(
            `High top-10 holder concentration (${top10Pct.toFixed(1)}%)`,
          );
        } else if (top10Pct > 55) {
          highestRiskCandidate.riskScore += 1;
          highestRiskCandidate.reasons.push(
            `Elevated top-10 concentration (${top10Pct.toFixed(1)}%)`,
          );
        }
      } catch {
        // Non-fatal if top_holders unavailable
      }
    }

    const flagged = guardCandidates.filter((c) => c.riskScore >= 1);
    const maxRiskScore = guardCandidates.reduce(
      (max, c) => Math.max(max, c.riskScore),
      0,
    );
    const guardStatus: 'CLEAR' | 'WATCH' | 'ALERT' =
      maxRiskScore >= 3 ? 'ALERT' : maxRiskScore >= 1 ? 'WATCH' : 'CLEAR';
    const healthScore = Math.max(
      0,
      Math.min(100, 100 - flagged.reduce((sum, f) => sum + f.riskScore * 10, 0)),
    );
    const topRisk =
      flagged.length > 0
        ? {
            mint: flagged[0].holding.lookupMint,
            symbol: flagged[0].holding.symbol,
            reason: flagged[0].reasons.join(' · '),
            deepLink: buildSwapDeepLink(
              flagged[0].holding.lookupMint,
              'sell',
              'guard_risk',
            ),
          }
        : null;

    const sgt =
      sgtRes.status === 'fulfilled'
        ? sgtRes.value
        : {
            verified: false,
            status: 'rpc_error' as const,
            groupMint: 'GT22s89nU4iWFkNXj1Bw6uYhJJWDRPpShHt4Bk8f99Te',
            mints: [],
          };

    const [insightRes, seekerTier] = await Promise.all([
      topMoverHolding
        ? fetchCoinInsights(topMoverHolding.coingeckoCoinId, {
            symbol: topMoverHolding.symbol,
            change24hPct: topMoverHolding.change24hPct,
          })
        : Promise.resolve(null),
      checkSeekerTier(walletAddress, sgt, holdings),
    ]);

    const pnlAttr = pnlRes.status === 'fulfilled' ? pnlRes.value.data?.attributes : undefined;
    const realizedPnlUsd = toNum(pnlAttr?.total_realized_pnl_usd);
    const unrealizedPnlUsd = toNum(pnlAttr?.total_unrealized_pnl_usd);

    const recentTrades =
      tradesRes.status === 'fulfilled'
        ? (tradesRes.value.data ?? [])
            .filter((t) => isNonAnomalousTrade(t.attributes))
            .slice(0, 10)
            .map((t) => ({
              id: t.id,
              ...t.attributes,
            }))
        : [];

    const isEmptyWallet = holdings.length === 0 && totalValueUsd <= 0;
    const updatedAt = new Date().toISOString();

    return jsonOk({
      walletAddress,
      address: walletAddress,
      isEmptyWallet,
      updatedAt,
      fetchedAt: updatedAt,
      portfolio: {
        totalValueUsd,
        change24hPct: portfolioChange24hPct,
        realizedPnlUsd,
        unrealizedPnlUsd,
      },
      totalValueUsd,
      totalHoldings: balancesAttr?.total_holdings ?? holdings.length,
      portfolioChange24hPct,
      guard: {
        status: isEmptyWallet ? 'CLEAR' : guardStatus,
        healthScore: isEmptyWallet ? 100 : healthScore,
        flaggedCount: isEmptyWallet ? 0 : flagged.length,
        topRisk: isEmptyWallet ? null : topRisk,
      },
      topMover: topMoverHolding
        ? {
            symbol: topMoverHolding.symbol,
            name: topMoverHolding.name,
            mint: topMoverHolding.lookupMint,
            logoUrl: topMoverHolding.logoUrl,
            priceUsd: topMoverHolding.priceUsd,
            change24hPct: topMoverHolding.change24hPct,
            whyItMoved: insightRes?.summary ?? null,
            insightSource: insightRes?.source ?? null,
          }
        : null,
      pnl: {
        realizedUsd: realizedPnlUsd,
        unrealizedUsd: unrealizedPnlUsd,
        totalTokens: pnlAttr?.total_tokens ?? 0,
        tokenStats: (pnlAttr?.token_stats ?? []).slice(0, 10),
      },
      holdings,
      popularWatchlist,
      recentTrades,
      sgt,
      seekerTier,
      attribution: ATTRIBUTION,
    });
  } catch (err) {
    if (err instanceof CoinGeckoHttpError) {
      return jsonError(err.status === 404 ? 404 : 502, err.message);
    }
    return jsonError(500, err instanceof Error ? err.message : 'Internal server error');
  }
}

const CG_BASE_URL = 'https://pro-api.coingecko.com/api/v3';

export function sanitizeLogoUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.toLowerCase().includes('missing.png')) return null;
  if (!trimmed.startsWith('http://') && !trimmed.startsWith('https://')) return null;
  return trimmed;
}

export class CoinGeckoHttpError extends Error {
  status: number;
  body: string;

  constructor(status: number, body: string) {
    super(`CoinGecko API error (${status})`);
    this.status = status;
    this.body = body;
  }
}

export async function cgFetch<T = unknown>(path: string): Promise<T> {
  const apiKey = process.env.COINGECKO_API_KEY;
  if (!apiKey) {
    throw new Error('COINGECKO_API_KEY is not configured on the server');
  }

  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const res = await fetch(`${CG_BASE_URL}${normalizedPath}`, {
    headers: {
      'x-cg-pro-api-key': apiKey,
      Accept: 'application/json',
    },
    next: { revalidate: 30 },
  });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new CoinGeckoHttpError(res.status, text);
  }

  return (await res.json()) as T;
}

export interface CoinInsightResult {
  title: string;
  summary: string;
  source: 'coingecko_insights' | 'market_delta';
  coinId: string | null;
  publishedAt: string | null;
}

interface CgInsightItem {
  title?: string | null;
  summary?: string | null;
  description?: string | null;
  content?: string | null;
  published_at?: string | null;
  created_at?: string | null;
}

interface CgInsightsResponse {
  data?: CgInsightItem[];
  insights?: CgInsightItem[];
}

function extractInsightItem(res: CgInsightsResponse): CgInsightItem | null {
  const list = Array.isArray(res.data)
    ? res.data
    : Array.isArray(res.insights)
      ? res.insights
      : [];
  for (const item of list) {
    const text = item.summary ?? item.description ?? item.content ?? item.title;
    if (typeof text === 'string' && text.trim().length > 0) {
      return item;
    }
  }
  return null;
}

function buildDeltaFallback(fallback?: {
  symbol: string;
  change24hPct: number;
  volume24hUsd?: number;
}): CoinInsightResult | null {
  if (!fallback) return null;
  const sign = fallback.change24hPct >= 0 ? '+' : '';
  const pctStr = `${sign}${fallback.change24hPct.toFixed(2)}%`;
  const volStr =
    typeof fallback.volume24hUsd === 'number' && fallback.volume24hUsd > 0
      ? ` with $${Math.round(fallback.volume24hUsd).toLocaleString('en-US')} 24h DEX volume`
      : '';
  return {
    title: `${fallback.symbol} 24h Market Delta`,
    summary: `${fallback.symbol} moved ${pctStr} over the last 24h${volStr}.`,
    source: 'market_delta',
    coinId: null,
    publishedAt: null,
  };
}

/**
 * Fetches CoinGecko AI Coin Insights using `/insights?coin_id=...&per_page=3`.
 * Falls back cleanly to `coin_id=solana` or live 24h market delta when unavailable.
 */
export async function fetchCoinInsights(
  coinId: string | null | undefined,
  fallbackDelta?: { symbol: string; change24hPct: number; volume24hUsd?: number },
): Promise<CoinInsightResult | null> {
  const candidates = Array.from(
    new Set([coinId?.trim(), 'solana'].filter((v): v is string => Boolean(v))),
  );

  for (const candidate of candidates) {
    try {
      const res = await cgFetch<CgInsightsResponse>(
        `/insights?coin_id=${encodeURIComponent(candidate)}&per_page=3`,
      );
      const item = extractInsightItem(res);
      if (item) {
        return {
          title: (item.title ?? `${candidate} Insight`).trim(),
          summary: (item.summary ?? item.description ?? item.content ?? item.title ?? '').trim(),
          source: 'coingecko_insights',
          coinId: candidate,
          publishedAt: item.published_at ?? item.created_at ?? null,
        };
      }
    } catch {
      // Fall through to next candidate or live market delta
    }
  }

  return buildDeltaFallback(fallbackDelta);
}

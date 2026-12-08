import { NextRequest } from 'next/server';
import { cgFetch, CoinGeckoHttpError, sanitizeLogoUrl } from '@/lib/coingecko';
import { ATTRIBUTION, jsonError, jsonOk } from '@/lib/http';
import { isValidSolanaPubkey } from '@/lib/solana';

interface CgIncludedItem {
  id: string;
  type: string;
  attributes?: Record<string, unknown>;
}

interface CgSearchPoolsResponse {
  data?: Array<{
    id: string;
    attributes?: Record<string, unknown>;
    relationships?: {
      base_token?: { data?: { id?: string } };
      quote_token?: { data?: { id?: string } };
      dex?: { data?: { id?: string } };
    };
  }>;
  included?: CgIncludedItem[];
}

interface CgTokenResponse {
  data?: {
    attributes?: Record<string, unknown>;
  };
}

export interface TokenSearchResult {
  mint: string;
  name: string;
  symbol: string;
  logoUrl: string | null;
  imageUrl: string | null;
  priceUsd: number;
  priceChange24hPct: number;
  reserveUsd: number;
  volume24hUsd: number;
  dex: string | null;
}

function toNum(v: unknown): number {
  if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
  if (typeof v === 'string') {
    const n = Number(v);
    return Number.isFinite(n) ? n : 0;
  }
  return 0;
}

function stripNetworkPrefix(id: string | undefined): string {
  if (!id) return '';
  const idx = id.indexOf('_');
  return idx >= 0 ? id.slice(idx + 1) : id;
}

export async function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get('q') ?? '').trim();
  if (!q) {
    return jsonError(400, 'Missing search query parameter "q"');
  }
  if (q.length > 64) {
    return jsonError(400, 'Search query too long');
  }

  try {
    const results: TokenSearchResult[] = [];
    const seenMints = new Set<string>();

    if (isValidSolanaPubkey(q)) {
      try {
        const direct = await cgFetch<CgTokenResponse>(
          `/onchain/networks/solana/tokens/${q}`,
        );
        const attr = direct.data?.attributes;
        if (attr) {
          seenMints.add(q);
          const logoUrl = sanitizeLogoUrl(attr.image_url);
          results.push({
            mint: q,
            name: String(attr.name ?? 'Unknown Token'),
            symbol: String(attr.symbol ?? '???'),
            logoUrl,
            imageUrl: logoUrl,
            priceUsd: toNum(attr.price_usd),
            priceChange24hPct: 0,
            reserveUsd: toNum(attr.total_reserve_in_usd),
            volume24hUsd: toNum(
              (attr.volume_usd as Record<string, unknown> | undefined)?.h24,
            ),
            dex: null,
          });
        }
      } catch {
        // Fall through to pool search
      }
    }

    const searchRes = await cgFetch<CgSearchPoolsResponse>(
      `/onchain/search/pools?query=${encodeURIComponent(q)}&network=solana&include=base_token,quote_token,dex`,
    );

    const includedById = new Map<string, Record<string, unknown>>();
    for (const inc of searchRes.included ?? []) {
      if (inc.id && inc.attributes) {
        includedById.set(inc.id, inc.attributes);
      }
    }

    for (const pool of searchRes.data ?? []) {
      const attr = pool.attributes ?? {};
      const baseId = pool.relationships?.base_token?.data?.id;
      const baseAttr = baseId ? includedById.get(baseId) : undefined;
      const mint =
        (typeof baseAttr?.address === 'string' && baseAttr.address) ||
        stripNetworkPrefix(baseId);

      if (!mint || !isValidSolanaPubkey(mint) || seenMints.has(mint)) {
        continue;
      }
      seenMints.add(mint);

      const dexId = pool.relationships?.dex?.data?.id;
      const dexAttr = dexId ? includedById.get(dexId) : undefined;

      const logoUrl = sanitizeLogoUrl(baseAttr?.image_url);
      results.push({
        mint,
        name: String(baseAttr?.name ?? attr.name ?? 'Unknown Token'),
        symbol: String(baseAttr?.symbol ?? '???'),
        logoUrl,
        imageUrl: logoUrl,
        priceUsd: toNum(attr.base_token_price_usd),
        priceChange24hPct: toNum(
          (attr.price_change_percentage as Record<string, unknown> | undefined)
            ?.h24,
        ),
        reserveUsd: toNum(attr.reserve_in_usd),
        volume24hUsd: toNum(
          (attr.volume_usd as Record<string, unknown> | undefined)?.h24,
        ),
        dex: typeof dexAttr?.name === 'string' ? dexAttr.name : (dexId ?? null),
      });

      if (results.length >= 20) break;
    }

    return jsonOk({
      query: q,
      results,
      attribution: ATTRIBUTION,
    });
  } catch (err) {
    if (err instanceof CoinGeckoHttpError) {
      return jsonError(err.status === 404 ? 404 : 502, err.message);
    }
    return jsonError(500, err instanceof Error ? err.message : 'Internal server error');
  }
}

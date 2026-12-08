import { Redis } from '@upstash/redis';

export type AlertTriggerType =
  | 'price_above'
  | 'price_below'
  | 'liquidity_below'
  | 'top_holder_above';

export type AlertSwapSide = 'buy' | 'sell';

export interface StoredAlert {
  id: string;
  pushToken: string;
  walletAddress: string;
  mint: string;
  symbol: string;
  triggerType: AlertTriggerType;
  threshold: number;
  swapSide: AlertSwapSide;
  cooldownMinutes: number;
  cooldownUntil: number;
  createdAt: string;
  updatedAt: string;
}

const PUSH_TOKENS_SET = 'sonde:push_tokens';
const tokenAlertsKey = (pushToken: string) => `sonde:token_alerts:${pushToken}`;

let cachedRedis: Redis | null = null;

export function getRedis(): Redis {
  if (cachedRedis) return cachedRedis;

  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;

  if (!url || !token) {
    throw new Error('Redis is not configured on the server (KV_REST_API_URL / KV_REST_API_TOKEN)');
  }

  cachedRedis = new Redis({ url, token });
  return cachedRedis;
}

function parseAlertEntry(raw: unknown): StoredAlert | null {
  if (!raw) return null;
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw) as StoredAlert;
    } catch {
      return null;
    }
  }
  if (typeof raw === 'object') {
    return raw as StoredAlert;
  }
  return null;
}

export async function listAlertsForToken(pushToken: string): Promise<StoredAlert[]> {
  const redis = getRedis();
  const map = await redis.hgetall<Record<string, unknown>>(tokenAlertsKey(pushToken));
  if (!map) return [];
  return Object.values(map)
    .map(parseAlertEntry)
    .filter((a): a is StoredAlert => a !== null)
    .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
}

export async function upsertAlert(alert: StoredAlert): Promise<StoredAlert> {
  const redis = getRedis();
  await Promise.all([
    redis.hset(tokenAlertsKey(alert.pushToken), { [alert.id]: JSON.stringify(alert) }),
    redis.sadd(PUSH_TOKENS_SET, alert.pushToken),
  ]);
  return alert;
}

export async function deleteAlert(pushToken: string, id: string): Promise<boolean> {
  const redis = getRedis();
  const removed = await redis.hdel(tokenAlertsKey(pushToken), id);
  const remaining = await redis.hlen(tokenAlertsKey(pushToken));
  if (remaining === 0) {
    await redis.srem(PUSH_TOKENS_SET, pushToken);
  }
  return removed > 0;
}

export async function listAllAlerts(): Promise<StoredAlert[]> {
  const redis = getRedis();
  const tokens = await redis.smembers<string[]>(PUSH_TOKENS_SET);
  if (!tokens || tokens.length === 0) return [];

  const results = await Promise.all(tokens.map((t) => listAlertsForToken(t)));
  return results.flat();
}

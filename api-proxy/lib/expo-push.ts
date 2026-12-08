import type { AlertTriggerType } from '@/lib/redis';

const EXPO_PUSH_ENDPOINT = 'https://exp.host/--/api/v2/push/send';

export interface ExpoPushPayload {
  pushToken: string;
  title: string;
  body: string;
  mint: string;
  symbol: string;
  triggerType: AlertTriggerType;
  swapSide: 'buy' | 'sell';
  liveValue: number;
}

export interface ExpoPushResult {
  ok: boolean;
  ticketId?: string;
  error?: string;
}

export function isValidExpoPushToken(token: string): boolean {
  return (
    typeof token === 'string' &&
    (token.startsWith('ExponentPushToken[') || token.startsWith('ExpoPushToken[')) &&
    token.endsWith(']') &&
    token.length > 20
  );
}

export function buildSwapDeepLink(
  mint: string,
  side: 'buy' | 'sell',
  reason: string,
): string {
  const params = new URLSearchParams({
    mint,
    side,
    reason,
  });
  return `sonde://swap?${params.toString()}`;
}

export async function sendExpoPushNotification(
  payload: ExpoPushPayload,
): Promise<ExpoPushResult> {
  const url = buildSwapDeepLink(payload.mint, payload.swapSide, payload.triggerType);

  try {
    const res = await fetch(EXPO_PUSH_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        to: payload.pushToken,
        title: payload.title,
        body: payload.body,
        channelId: 'sonde-alerts',
        priority: 'high',
        sound: 'default',
        data: {
          url,
          mint: payload.mint,
          symbol: payload.symbol,
          triggerType: payload.triggerType,
          liveValue: payload.liveValue,
        },
      }),
    });

    const json = (await res.json().catch(() => ({}))) as {
      data?: { status?: string; id?: string; message?: string };
      errors?: Array<{ message?: string }>;
    };

    if (!res.ok) {
      return {
        ok: false,
        error: json.errors?.[0]?.message ?? `Expo Push HTTP ${res.status}`,
      };
    }

    if (json.data?.status === 'error') {
      return {
        ok: false,
        error: json.data.message ?? 'Expo Push ticket error',
      };
    }

    return {
      ok: true,
      ticketId: json.data?.id,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Expo Push network error',
    };
  }
}

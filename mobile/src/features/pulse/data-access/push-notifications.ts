import Constants from 'expo-constants'
import * as Notifications from 'expo-notifications'
import { Platform } from 'react-native'

export const SONDE_NOTIFICATION_CHANNEL = 'sonde-alerts'

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
})

export async function ensureSondeNotificationChannel(): Promise<void> {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(SONDE_NOTIFICATION_CHANNEL, {
      name: 'Sonde Alerts',
      importance: Notifications.AndroidImportance.MAX,
      sound: 'default',
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#00F0FF',
    })
  }
}

export async function registerForSondePushToken(): Promise<{
  token: string | null
  error: string | null
}> {
  try {
    await ensureSondeNotificationChannel()
    const existing = await Notifications.getPermissionsAsync()
    let finalStatus = existing.status
    if (finalStatus !== 'granted') {
      const requested = await Notifications.requestPermissionsAsync()
      finalStatus = requested.status
    }
    if (finalStatus !== 'granted') {
      return { token: null, error: 'Push notification permission not granted.' }
    }

    const projectId = Constants.expoConfig?.extra?.eas?.projectId as string | undefined
    if (!projectId) {
      return { token: null, error: 'Missing EAS projectId in app config.' }
    }

    const tokenRes = await Notifications.getExpoPushTokenAsync({ projectId })
    return { token: tokenRes.data, error: null }
  } catch (err) {
    return {
      token: null,
      error: err instanceof Error ? err.message : 'Unable to obtain Expo push token.',
    }
  }
}

export interface ParsedSondeRoute {
  type: 'swap' | 'token'
  mint: string
  symbol?: string
  side?: 'buy' | 'sell'
  reason?: string
}

export function extractSolanaMint(raw: string): string | null {
  const match = raw.match(/([1-9A-HJ-NP-Za-km-z]{32,44})/)
  return match ? match[1] : null
}

export function parseSondeDeepLink(rawUrl: string | null | undefined): ParsedSondeRoute | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null
  const trimmed = rawUrl.trim()
  if (!trimmed) return null

  if (trimmed.startsWith('sonde://')) {
    try {
      const parsed = new URL(trimmed)
      const hostOrPath = (parsed.hostname || parsed.pathname).replace(/^\/+/, '')
      const mint = parsed.searchParams.get('mint')
      if (hostOrPath.startsWith('swap') && mint) {
        const side = parsed.searchParams.get('side') === 'buy' ? 'buy' : 'sell'
        const reason = parsed.searchParams.get('reason') ?? undefined
        const symbol = parsed.searchParams.get('symbol') ?? undefined
        return { type: 'swap', mint, side, reason, symbol }
      }
      if (hostOrPath.startsWith('token') || hostOrPath.startsWith('scan')) {
        const textParam = parsed.searchParams.get('text')
        const resolvedMint =
          mint || (textParam ? extractSolanaMint(textParam) : null)
        if (resolvedMint) {
          return { type: 'token', mint: resolvedMint }
        }
      }
    } catch {
      // Fall through to mint extraction
    }
  }

  // Handle Android Share Sheet (Dexscreener, Birdeye, X/Twitter, or raw mint text)
  const mint = extractSolanaMint(trimmed)
  if (mint) {
    return { type: 'token', mint }
  }
  return null
}

export function parseNotificationSwapData(
  data: Record<string, unknown> | undefined,
): ParsedSondeRoute | null {
  if (!data) return null
  if (typeof data.url === 'string') {
    const fromUrl = parseSondeDeepLink(data.url)
    if (fromUrl) {
      return {
        ...fromUrl,
        symbol: typeof data.symbol === 'string' ? data.symbol : fromUrl.symbol,
      }
    }
  }
  if (typeof data.mint === 'string' && data.mint.length >= 32) {
    return {
      type: 'swap',
      mint: data.mint,
      symbol: typeof data.symbol === 'string' ? data.symbol : undefined,
      side: data.side === 'buy' ? 'buy' : 'sell',
      reason: typeof data.triggerType === 'string' ? data.triggerType : undefined,
    }
  }
  return null
}

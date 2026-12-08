import { createMMKV } from 'react-native-mmkv'
import type { GuardStatus } from './api-client'

const storage = createMMKV({ id: 'sonde-storage' })
const WIDGET_SNAPSHOT_KEY = 'sonde_widget_snapshot_v1'
const ONBOARDING_DISMISSED_KEY = 'sonde_onboarding_dismissed_v1'
const EXPO_PUSH_TOKEN_KEY = 'sonde_expo_push_token_v1'

export interface WidgetSnapshot {
  address: string
  totalValueUsd: number
  portfolioChange24hPct: number
  realizedPnlUsd: number
  unrealizedPnlUsd: number
  healthStatus: GuardStatus
  healthScore: number
  topMoverSymbol: string | null
  topMoverChangePct: number | null
  topRiskMint: string | null
  topRiskSymbol: string | null
  topRiskDeepLink: string | null
  sgtVerified: boolean
  updatedAt: string
}

export function saveWidgetSnapshot(snapshot: WidgetSnapshot): void {
  storage.set(WIDGET_SNAPSHOT_KEY, JSON.stringify(snapshot))
}

export function loadWidgetSnapshot(): WidgetSnapshot | null {
  const raw = storage.getString(WIDGET_SNAPSHOT_KEY)
  if (!raw) return null
  try {
    return JSON.parse(raw) as WidgetSnapshot
  } catch {
    return null
  }
}

export function isOnboardingDismissed(): boolean {
  return storage.getBoolean(ONBOARDING_DISMISSED_KEY) ?? false
}

export function setOnboardingDismissed(dismissed: boolean): void {
  storage.set(ONBOARDING_DISMISSED_KEY, dismissed)
}

export function loadCachedExpoPushToken(): string | null {
  return storage.getString(EXPO_PUSH_TOKEN_KEY) ?? null
}

export function saveCachedExpoPushToken(token: string): void {
  storage.set(EXPO_PUSH_TOKEN_KEY, token)
}

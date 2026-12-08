import React, { useEffect, useState } from 'react'
import {
  ActivityIndicator,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from 'react-native'
import Ionicons from '@expo/vector-icons/Ionicons'
import { useQuery } from '@tanstack/react-query'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import * as Clipboard from 'expo-clipboard'
import * as Haptics from 'expo-haptics'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { requestWidgetUpdate } from 'react-native-android-widget'
import {
  isOnboardingDismissed,
  loadCachedExpoPushToken,
  saveWidgetSnapshot,
  setOnboardingDismissed,
  type WidgetSnapshot,
} from '../data-access/alert-store'
import {
  fetchWalletPulse,
  LIVE_DEMO_WALLET,
  sanitizeSolanaError,
  SKR_MINT,
  type WalletPulseResponse,
} from '../data-access/api-client'
import { SondeWidget } from '../widget/PulseWidget'
import { Sparkline } from './sparkline'
import { SwapOrderModal } from './swap-order-modal'
import { TokenLogo } from './token-logo'

const TABULAR = { fontVariant: ['tabular-nums'] as ('tabular-nums')[] }

function buildSnapshot(data: WalletPulseResponse): WidgetSnapshot {
  return {
    address: data.walletAddress || data.address,
    totalValueUsd: data.portfolio?.totalValueUsd ?? data.totalValueUsd ?? 0,
    portfolioChange24hPct: data.portfolio?.change24hPct ?? data.portfolioChange24hPct ?? 0,
    realizedPnlUsd: data.portfolio?.realizedPnlUsd ?? data.pnl?.realizedUsd ?? 0,
    unrealizedPnlUsd: data.portfolio?.unrealizedPnlUsd ?? data.pnl?.unrealizedUsd ?? 0,
    healthStatus: data.guard?.status ?? 'CLEAR',
    healthScore: data.guard?.healthScore ?? 100,
    topMoverSymbol: data.topMover?.symbol ?? null,
    topMoverChangePct: data.topMover?.change24hPct ?? null,
    topRiskMint: data.guard?.topRisk?.mint ?? null,
    topRiskSymbol: data.guard?.topRisk?.symbol ?? null,
    topRiskDeepLink: data.guard?.topRisk?.deepLink ?? null,
    sgtVerified: data.seekerTier?.hasSgt ?? data.sgt?.verified ?? false,
    updatedAt: data.updatedAt || data.fetchedAt,
  }
}

function formatSignedUsd(val: number): string {
  const sign = val >= 0 ? '+' : '-'
  return `${sign}$${Math.abs(val).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
}

export function PulseTab() {
  const router = useRouter()
  const params = useLocalSearchParams<{
    swapMint?: string
    swapSide?: string
    swapReason?: string
    swapSymbol?: string
  }>()
  const { account, connect, disconnect } = useMobileWallet()

  const [previewLiveWallet, setPreviewLiveWallet] = useState(false)
  const [onboardingHidden, setOnboardingHidden] = useState(() => isOnboardingDismissed())
  const [hideBalance, setHideBalance] = useState(false)
  const [copiedToast, setCopiedToast] = useState(false)
  const [widgetSyncToast, setWidgetSyncToast] = useState<string | null>(null)
  const [widgetPinned, setWidgetPinned] = useState(false)
  const [swapTarget, setSwapTarget] = useState<{
    mint: string
    symbol: string
    side: 'buy' | 'sell'
    reason?: string
    decimals?: number
  } | null>(null)

  const connectedAddress = account?.address?.toString() ?? ''
  const activeAddress =
    previewLiveWallet || !connectedAddress ? LIVE_DEMO_WALLET : connectedAddress
  const hasPushToken = Boolean(loadCachedExpoPushToken())

  const pulseQuery = useQuery({
    queryKey: ['sonde-wallet', activeAddress],
    queryFn: () => fetchWalletPulse(activeAddress),
    enabled: activeAddress.length >= 32,
    staleTime: 30_000,
  })

  useEffect(() => {
    if (params.swapMint && params.swapMint.length >= 32) {
      setSwapTarget({
        mint: params.swapMint,
        symbol: params.swapSymbol || 'TOKEN',
        side: params.swapSide === 'buy' ? 'buy' : 'sell',
        reason: params.swapReason,
      })
    }
  }, [params.swapMint, params.swapSide, params.swapReason, params.swapSymbol])

  async function syncWidget(data: WalletPulseResponse, manual = false) {
    const snapshot = buildSnapshot(data)
    saveWidgetSnapshot(snapshot)
    if (Platform.OS === 'android') {
      await requestWidgetUpdate({
        widgetName: 'SondeWidget',
        renderWidget: () => <SondeWidget snapshot={snapshot} />,
      }).catch(() => undefined)
    }
    if (manual) {
      setWidgetPinned(true)
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
      setWidgetSyncToast('SondeWidget Synced!')
      setTimeout(() => setWidgetSyncToast(null), 2200)
    }
  }

  useEffect(() => {
    if (pulseQuery.data) {
      void syncWidget(pulseQuery.data, false)
    }
  }, [pulseQuery.data])

  async function handleWalletToggle() {
    try {
      if (account) {
        await disconnect()
      } else {
        await connect()
        setPreviewLiveWallet(false)
      }
    } catch {
      // User dismissed wallet picker
    }
  }

  async function handleCopyAddress() {
    if (!activeAddress) return
    await Clipboard.setStringAsync(activeAddress)
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
    setCopiedToast(true)
    setTimeout(() => setCopiedToast(false), 1800)
  }

  const data = pulseQuery.data
  const totalUsd = data?.portfolio?.totalValueUsd ?? data?.totalValueUsd ?? 0
  const changePct = data?.portfolio?.change24hPct ?? data?.portfolioChange24hPct ?? 0
  const realizedPnl = data?.portfolio?.realizedPnlUsd ?? data?.pnl?.realizedUsd ?? 0
  const unrealizedPnl =
    data?.portfolio?.unrealizedPnlUsd ?? data?.pnl?.unrealizedUsd ?? 0
  const pnl24hDeltaUsd = totalUsd * (changePct / 100)
  const isPositive = changePct >= 0

  const guard = data?.guard ?? {
    status: 'CLEAR' as const,
    healthScore: 100,
    flaggedCount: 0,
    topRisk: null,
  }
  const shieldMeta =
    guard.status === 'ALERT'
      ? {
          color: '#FB7185',
          cardBg: 'bg-[#4C0519]/45',
          cardBorder: 'border-[#FB7185]/45',
          pillBg: 'bg-[#881337]/50',
          pillBorder: 'border-[#FB7185]/70',
          icon: 'shield-half' as const,
        }
      : guard.status === 'WATCH'
        ? {
            color: '#FBBF24',
            cardBg: 'bg-[#451A03]/45',
            cardBorder: 'border-[#FBBF24]/45',
            pillBg: 'bg-[#78350F]/40',
            pillBorder: 'border-[#FBBF24]/70',
            icon: 'shield-outline' as const,
          }
        : {
            color: '#00E5A0',
            cardBg: 'bg-[#064E3B]/35',
            cardBorder: 'border-[#10B981]/45',
            pillBg: 'bg-[#065F46]/45',
            pillBorder: 'border-[#00E5A0]/70',
            icon: 'shield-checkmark-outline' as const,
          }

  const seekerTier = data?.seekerTier ?? {
    hasSgt: Boolean(data?.sgt?.verified),
    skrBalance: 0,
    hasSkrStake: false,
    unlockedGuardSlots: data?.sgt?.verified ? 10 : 2,
  }
  const tierLabel = seekerTier.hasSgt
    ? 'TIER 2'
    : seekerTier.skrBalance > 0 || seekerTier.hasSkrStake
      ? 'TIER 1'
      : 'STANDARD'

  return (
    <View className="flex-1 bg-[#0B0F17]">
      <ScrollView
        className="flex-1 px-4 pt-12"
        contentContainerStyle={{ paddingBottom: 28 }}
        refreshControl={
          <RefreshControl
            refreshing={pulseQuery.isRefetching}
            onRefresh={() => void pulseQuery.refetch()}
            tintColor="#00E5A0"
          />
        }
      >
        {/* Header */}
        <View className="flex-row items-center justify-between mb-3">
          <View className="flex-row items-center gap-2">
            <Ionicons name="pulse" size={24} color="#00E5A0" />
            <Text className="text-2xl font-extrabold text-[#F9FAFB]">Sonde</Text>
          </View>

          <View className="flex-row items-center gap-2">
            <Pressable
              onPress={() => void handleWalletToggle()}
              className="bg-[#111827] border border-[#1F2937] px-3 py-1.5 rounded-xl flex-row items-center gap-2"
            >
              <View
                className={`w-2 h-2 rounded-full ${
                  account ? 'bg-[#00E5A0]' : 'bg-[#6B7280]'
                }`}
              />
              <View>
                <Text
                  className={`text-[11px] font-bold ${
                    account ? 'text-[#00E5A0]' : 'text-[#F9FAFB]'
                  }`}
                >
                  {account ? 'Connected' : 'Connect MWA'}
                </Text>
                <Text className="text-[10px] text-[#9CA3AF]" style={TABULAR}>
                  {account
                    ? `MWA • ${account.address.toString().slice(0, 5)}...${account.address.toString().slice(-4)}`
                    : 'Solana Mobile'}
                </Text>
              </View>
            </Pressable>

            <Pressable
              onPress={() => router.push('/settings')}
              className="bg-[#111827] border border-[#1F2937] p-2.5 rounded-full"
            >
              <Ionicons name="settings-outline" size={16} color="#9CA3AF" />
            </Pressable>
          </View>
        </View>

        {/* Compact Guard Status Strip */}
        {!onboardingHidden ? (
          <View className="bg-[#111827] border border-[#1F2937] rounded-xl px-3 py-2 mb-3 flex-row items-center justify-between">
            <View className="flex-row items-center gap-1.5 flex-1">
              <Ionicons name="checkmark-circle" size={14} color="#00E5A0" />
              <Text className="text-[#9CA3AF] text-[11px]" numberOfLines={1}>
                <Text className="text-[#F9FAFB] font-semibold">Guard:</Text>{' '}
                {account ? '✓ MWA' : '○ MWA'} • {widgetPinned ? '✓ Widget' : '○ Widget'} •{' '}
                {hasPushToken ? '✓ Alerts' : '○ Alerts'}
              </Text>
            </View>
            <Pressable
              onPress={() => {
                setOnboardingDismissed(true)
                setOnboardingHidden(true)
              }}
              hitSlop={8}
            >
              <Ionicons name="close" size={14} color="#6B7280" />
            </Pressable>
          </View>
        ) : null}

        {/* Empty-Wallet Judge Preview Toggle */}
        {!connectedAddress || data?.isEmptyWallet || previewLiveWallet ? (
          <Pressable
            onPress={() => {
              setPreviewLiveWallet((prev) => !prev)
              void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
            }}
            className="bg-[#111827] border border-[#1F2937] rounded-xl px-3.5 py-2 mb-3 flex-row items-center justify-between"
          >
            <View className="flex-row items-center gap-2">
              <Ionicons name="eye-outline" size={14} color="#00E5A0" />
              <Text className="text-[#E5E7EB] text-xs font-medium">
                {previewLiveWallet || !connectedAddress
                  ? 'Previewing Live Active Wallet'
                  : 'Preview Live Active Wallet'}
              </Text>
            </View>
            <Text className="text-[#00E5A0] text-xs font-bold">
              {previewLiveWallet ? 'Use MWA' : connectedAddress ? 'Preview' : 'Live'}
            </Text>
          </Pressable>
        ) : null}

        {/* Holdings Guard Shield Card */}
        <View
          className={`rounded-2xl p-4 mb-3.5 border ${shieldMeta.cardBg} ${shieldMeta.cardBorder}`}
        >
          <Text className="text-[#D1D5DB] text-[11px] font-bold uppercase tracking-wider mb-2.5">
            Holdings Guard Shield
          </Text>

          <View
            className={`rounded-xl px-3.5 py-2.5 border flex-row items-center gap-2 mb-2.5 ${shieldMeta.pillBg} ${shieldMeta.pillBorder}`}
          >
            <Ionicons name={shieldMeta.icon} size={18} color={shieldMeta.color} />
            <Text
              className="font-extrabold text-sm tracking-wide"
              style={[{ color: shieldMeta.color }, TABULAR]}
            >
              {guard.status} • {guard.healthScore} / 100 HEALTH SCORE
            </Text>
          </View>

          {guard.topRisk ? (
            <View>
              <Text className="text-[#E5E7EB] text-xs mb-2.5">
                {guard.topRisk.symbol}: {guard.topRisk.reason}
              </Text>
              <View className="flex-row gap-2">
                <Pressable
                  onPress={() =>
                    router.push({
                      pathname: '/scan',
                      params: { mint: guard.topRisk!.mint },
                    })
                  }
                  className="flex-1 bg-[#111827] border border-[#1F2937] rounded-xl py-2 items-center"
                >
                  <Text className="text-[#F9FAFB] text-xs font-semibold">Open X-Ray</Text>
                </Pressable>
                <Pressable
                  onPress={() =>
                    setSwapTarget({
                      mint: guard.topRisk!.mint,
                      symbol: guard.topRisk!.symbol,
                      side: 'sell',
                      reason: 'guard_risk',
                    })
                  }
                  className="flex-1 bg-[#FB7185] rounded-xl py-2 items-center"
                >
                  <Text className="text-[#0B0F17] text-xs font-bold">1-Tap Exit Swap</Text>
                </Pressable>
              </View>
            </View>
          ) : (
            <Text className="text-[#D1D5DB] text-xs">
              All {data?.holdings.length ?? 0} holdings secure • No high-risk anomalies detected
            </Text>
          )}
        </View>

        {/* Portfolio Card */}
        <View className="bg-[#111827] border border-[#1F2937] rounded-2xl p-4 mb-3.5">
          <View className="flex-row items-center justify-between mb-1">
            <Text className="text-[#9CA3AF] text-[11px] font-bold uppercase tracking-wider">
              Portfolio
            </Text>
            <View className="flex-row items-center gap-3">
              <Pressable
                onPress={() => void handleCopyAddress()}
                className="flex-row items-center gap-1"
              >
                <Text className="text-[#6B7280] text-[11px]" style={TABULAR}>
                  {activeAddress.slice(0, 5)}...{activeAddress.slice(-4)}
                </Text>
                <Ionicons name="copy-outline" size={11} color="#6B7280" />
                {copiedToast ? (
                  <Text className="text-[#00E5A0] text-[10px] font-bold">Copied</Text>
                ) : null}
              </Pressable>
              <Pressable onPress={() => setHideBalance((v) => !v)}>
                <Ionicons
                  name={hideBalance ? 'eye-off-outline' : 'eye-outline'}
                  size={15}
                  color="#9CA3AF"
                />
              </Pressable>
            </View>
          </View>

          <Text className="text-4xl font-extrabold text-[#FFFFFF] mt-0.5" style={TABULAR}>
            {hideBalance
              ? '••••••'
              : `$${totalUsd.toLocaleString('en-US', {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}`}
          </Text>

          <View className="flex-row mt-2.5 mb-3">
            <View
              className={`px-2.5 py-1 rounded-lg ${
                isPositive ? 'bg-[#064E3B]/70' : 'bg-[#4C0519]/70'
              }`}
            >
              <Text
                className={`text-xs font-bold ${
                  isPositive ? 'text-[#00E5A0]' : 'text-[#FB7185]'
                }`}
                style={TABULAR}
              >
                {isPositive ? '+' : ''}
                {changePct.toFixed(2)}% ({formatSignedUsd(pnl24hDeltaUsd)}) 24h
              </Text>
            </View>
          </View>

          <View className="flex-row gap-2.5">
            <View className="flex-1 bg-[#0B0F17] border border-[#1F2937] rounded-xl px-3 py-2">
              <Text className="text-[#9CA3AF] text-xs" style={TABULAR}>
                Realized:{' '}
                <Text
                  className={`font-bold ${
                    realizedPnl >= 0 ? 'text-[#00E5A0]' : 'text-[#FB7185]'
                  }`}
                >
                  {hideBalance ? '•••' : formatSignedUsd(realizedPnl)}
                </Text>
              </Text>
            </View>
            <View className="flex-1 bg-[#0B0F17] border border-[#1F2937] rounded-xl px-3 py-2">
              <Text className="text-[#9CA3AF] text-xs" style={TABULAR}>
                Unrealized:{' '}
                <Text
                  className={`font-bold ${
                    unrealizedPnl >= 0 ? 'text-[#00E5A0]' : 'text-[#FB7185]'
                  }`}
                >
                  {hideBalance ? '•••' : formatSignedUsd(unrealizedPnl)}
                </Text>
              </Text>
            </View>
          </View>
        </View>

        {/* Today's Top Mover */}
        {data?.topMover ? (
          <View className="bg-[#111827] border border-[#1F2937] rounded-2xl p-4 mb-3.5">
            <Text className="text-[#9CA3AF] text-[11px] font-bold uppercase tracking-wider mb-2">
              Today&apos;s Top Mover
            </Text>
            <View className="flex-row items-center gap-2.5 mb-2">
              <TokenLogo
                uri={data.topMover.logoUrl}
                symbol={data.topMover.symbol}
                size={26}
              />
              <Text className="text-[#F9FAFB] font-extrabold text-base" style={TABULAR}>
                {data.topMover.symbol} • ${data.topMover.priceUsd.toFixed(data.topMover.priceUsd < 0.01 ? 5 : 2)}{' '}
                <Text
                  className={
                    data.topMover.change24hPct >= 0 ? 'text-[#00E5A0]' : 'text-[#FB7185]'
                  }
                >
                  ({data.topMover.change24hPct >= 0 ? '+' : ''}
                  {data.topMover.change24hPct.toFixed(2)}%)
                </Text>
              </Text>
            </View>
            <Text className="text-[#9CA3AF] text-xs leading-5">
              CoinGecko Insight:{' '}
              {data.topMover.whyItMoved ||
                `${data.topMover.symbol} moved ${data.topMover.change24hPct.toFixed(2)}% over the last 24h.`}
            </Text>
          </View>
        ) : null}

        {/* Seeker Tier Card */}
        <View className="bg-[#111827] border border-[#1F2937] rounded-2xl p-4 mb-3.5">
          <View className="flex-row items-center justify-between mb-1.5">
            <Text className="text-[#9CA3AF] text-[11px] font-bold uppercase tracking-wider">
              Seeker Tier • {tierLabel}
            </Text>
            <Pressable
              onPress={() =>
                setSwapTarget({
                  mint: SKR_MINT,
                  symbol: 'SKR',
                  side: 'buy',
                })
              }
              className="bg-[#064E3B]/60 border border-[#10B981]/50 px-3 py-1 rounded-full"
            >
              <Text className="text-[#00E5A0] text-[11px] font-bold">Swap to SKR</Text>
            </Pressable>
          </View>
          <Text className="text-[#E5E7EB] text-xs" style={TABULAR}>
            {seekerTier.hasSgt ? 'SGT Holder' : 'SGT Unverified'} •{' '}
            {seekerTier.skrBalance.toLocaleString('en-US', { maximumFractionDigits: 2 })} $SKR
            {seekerTier.hasSkrStake ? ' Staked' : ''} • {seekerTier.unlockedGuardSlots} Alerts
            Unlocked
          </Text>
        </View>

        {/* Sync SondeWidget Button */}
        <Pressable
          onPress={() => {
            if (data) void syncWidget(data, true)
          }}
          className="bg-[#111827] border border-[#1F2937] rounded-2xl py-3.5 px-4 mb-4 flex-row items-center justify-center gap-2"
        >
          <Ionicons name="logo-android" size={18} color="#00E5A0" />
          <Text className="text-[#F9FAFB] text-sm font-bold">
            {widgetSyncToast || 'Sync SondeWidget to Home Screen'}
          </Text>
        </Pressable>

        {pulseQuery.isLoading ? (
          <View className="py-6 items-center">
            <ActivityIndicator color="#00E5A0" />
            <Text className="text-[#9CA3AF] text-xs mt-2">
              Loading CoinGecko Solana telemetry...
            </Text>
          </View>
        ) : pulseQuery.error ? (
          <View className="bg-[#111827] border border-[#FB7185]/40 rounded-2xl p-4 mb-4">
            <Text className="text-[#FB7185] text-xs">
              {sanitizeSolanaError(pulseQuery.error)}
            </Text>
          </View>
        ) : null}

        {/* Holdings List */}
        {data && data.holdings.length > 0 ? (
          <View className="mb-4">
            <Text className="text-[#9CA3AF] text-[11px] font-bold uppercase tracking-wider mb-2.5">
              Holdings ({data.holdings.length})
            </Text>
            <View className="gap-2">
              {data.holdings.map((h) => {
                const pos = h.change24hPct >= 0
                return (
                  <Pressable
                    key={h.mint}
                    onPress={() =>
                      router.push({
                        pathname: '/scan',
                        params: { mint: h.lookupMint },
                      })
                    }
                    className="bg-[#111827] border border-[#1F2937] rounded-2xl p-3.5 flex-row items-center justify-between"
                  >
                    <View className="flex-row items-center gap-3 flex-1 mr-2">
                      <TokenLogo
                        uri={h.logoUrl ?? h.imageUrl}
                        symbol={h.symbol}
                        size={34}
                      />
                      <View className="flex-1">
                        <Text className="text-[#F9FAFB] font-bold text-sm">{h.symbol}</Text>
                        <Text className="text-[#9CA3AF] text-xs" style={TABULAR}>
                          {h.balance.toLocaleString('en-US', { maximumFractionDigits: 4 })} · $
                          {h.priceUsd.toFixed(h.priceUsd < 0.01 ? 5 : 4)}
                        </Text>
                      </View>
                    </View>

                    {h.sparkline24h.length > 1 ? (
                      <View className="mx-2">
                        <Sparkline data={h.sparkline24h} positive={pos} width={52} height={22} />
                      </View>
                    ) : null}

                    <View className="items-end">
                      <Text className="text-[#F9FAFB] font-bold text-sm" style={TABULAR}>
                        {hideBalance ? '••••' : `$${h.valueUsd.toFixed(2)}`}
                      </Text>
                      <Text
                        className={`text-xs font-semibold ${
                          pos ? 'text-[#00E5A0]' : 'text-[#FB7185]'
                        }`}
                        style={TABULAR}
                      >
                        {pos ? '+' : ''}
                        {h.change24hPct.toFixed(2)}%
                      </Text>
                    </View>
                  </Pressable>
                )
              })}
            </View>
          </View>
        ) : null}

        {/* Popular Watchlist */}
        {data?.popularWatchlist && data.popularWatchlist.length > 0 ? (
          <View className="mb-4">
            <Text className="text-[#9CA3AF] text-[11px] font-bold uppercase tracking-wider mb-2.5">
              Solana Watchlist
            </Text>
            <View className="gap-2">
              {data.popularWatchlist.map((w) => {
                const pos = w.change24hPct >= 0
                return (
                  <Pressable
                    key={w.mint}
                    onPress={() =>
                      setSwapTarget({
                        mint: w.mint,
                        symbol: w.symbol,
                        side: 'buy',
                      })
                    }
                    className="bg-[#111827] border border-[#1F2937] rounded-2xl p-3.5 flex-row items-center justify-between"
                  >
                    <View className="flex-row items-center gap-3">
                      <TokenLogo uri={w.logoUrl} symbol={w.symbol} size={32} />
                      <View>
                        <Text className="text-[#F9FAFB] font-bold text-sm">{w.symbol}</Text>
                        <Text className="text-[#9CA3AF] text-xs">{w.name}</Text>
                      </View>
                    </View>
                    <View className="items-end">
                      <Text className="text-[#F9FAFB] font-bold text-sm" style={TABULAR}>
                        ${w.priceUsd.toFixed(w.priceUsd < 0.01 ? 5 : 4)}
                      </Text>
                      <Text
                        className={`text-xs font-semibold ${
                          pos ? 'text-[#00E5A0]' : 'text-[#FB7185]'
                        }`}
                        style={TABULAR}
                      >
                        {pos ? '+' : ''}
                        {w.change24hPct.toFixed(2)}%
                      </Text>
                    </View>
                  </Pressable>
                )
              })}
            </View>
          </View>
        ) : null}

        <Text className="text-center text-[#6B7280] text-xs mt-1">
          Data by CoinGecko API
        </Text>
      </ScrollView>

      {swapTarget ? (
        <SwapOrderModal
          visible={Boolean(swapTarget)}
          onClose={() => setSwapTarget(null)}
          outputMint={swapTarget.mint}
          outputSymbol={swapTarget.symbol}
          side={swapTarget.side}
          reason={swapTarget.reason}
          decimals={swapTarget.decimals}
        />
      ) : null}
    </View>
  )
}

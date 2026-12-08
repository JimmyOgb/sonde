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
  saveWidgetSnapshot,
  setOnboardingDismissed,
  type WidgetSnapshot,
} from '../data-access/alert-store'
import {
  fetchWalletPulse,
  LIVE_DEMO_WALLET,
  sanitizeSolanaError,
  SKR_MINT,
  SOL_MINT,
  type WalletPulseResponse,
} from '../data-access/api-client'
import { SondeWidget } from '../widget/PulseWidget'
import { Sparkline } from './sparkline'
import { SwapOrderModal } from './swap-order-modal'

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
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
      setWidgetSyncToast('SondeWidget synced!')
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
          bg: 'bg-[#FB7185]/15',
          border: 'border-[#FB7185]/40',
          icon: 'shield-half' as const,
        }
      : guard.status === 'WATCH'
        ? {
            color: '#FBBF24',
            bg: 'bg-[#FBBF24]/15',
            border: 'border-[#FBBF24]/40',
            icon: 'shield-outline' as const,
          }
        : {
            color: '#14F195',
            bg: 'bg-[#14F195]/15',
            border: 'border-[#14F195]/40',
            icon: 'shield-checkmark' as const,
          }

  const seekerTier = data?.seekerTier ?? {
    hasSgt: Boolean(data?.sgt?.verified),
    skrBalance: 0,
    hasSkrStake: false,
    unlockedGuardSlots: data?.sgt?.verified ? 10 : 2,
  }

  return (
    <View className="flex-1 bg-[#090C12]">
      <ScrollView
        className="flex-1 px-4 pt-12"
        contentContainerStyle={{ paddingBottom: 32 }}
        refreshControl={
          <RefreshControl
            refreshing={pulseQuery.isRefetching}
            onRefresh={() => void pulseQuery.refetch()}
            tintColor="#00F0FF"
          />
        }
      >
        {/* Top Bar */}
        <View className="flex-row items-center justify-between mb-4">
          <View className="flex-row items-center gap-2">
            <Text className="text-2xl font-bold text-[#F8FAFC]">Sonde</Text>
            {seekerTier.hasSgt ? (
              <View className="bg-[#14F195]/15 border border-[#14F195]/40 px-2.5 py-0.5 rounded-full">
                <Text className="text-[#14F195] text-[11px] font-bold">SGT</Text>
              </View>
            ) : null}
          </View>

          <View className="flex-row items-center gap-2">
            <Pressable
              onPress={() => void handleWalletToggle()}
              className="bg-[#121722] border border-[#1E2638] px-3.5 py-2 rounded-full flex-row items-center gap-1.5"
            >
              <View
                className={`w-2 h-2 rounded-full ${
                  account ? 'bg-[#14F195]' : 'bg-[#00F0FF]'
                }`}
              />
              <Text className="text-[#F8FAFC] text-xs font-semibold">
                {account
                  ? `${account.address.toString().slice(0, 4)}..${account.address.toString().slice(-4)}`
                  : 'Connect MWA'}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => router.push('/settings')}
              className="bg-[#121722] border border-[#1E2638] p-2 rounded-full"
            >
              <Ionicons name="settings-outline" size={16} color="#8A96AD" />
            </Pressable>
          </View>
        </View>

        {/* Dismissible 3-Step Onboarding */}
        {!onboardingHidden ? (
          <View className="bg-[#121722] border border-[#00F0FF]/35 rounded-2xl p-4 mb-4">
            <View className="flex-row items-center justify-between mb-2">
              <Text className="text-[#00F0FF] text-xs font-bold uppercase tracking-wider">
                Quick Setup (3 Steps)
              </Text>
              <Pressable
                onPress={() => {
                  setOnboardingDismissed(true)
                  setOnboardingHidden(true)
                }}
              >
                <Text className="text-[#8A96AD] text-xs font-semibold">Dismiss</Text>
              </Pressable>
            </View>
            <Text className="text-[#F8FAFC] text-xs leading-5">
              1. Connect MWA → 2. Pin <Text className="font-bold">SondeWidget</Text> → 3. Arm
              Holdings Guard
            </Text>
          </View>
        ) : null}

        {/* Judge Preview Toggle */}
        <Pressable
          onPress={() => {
            setPreviewLiveWallet((prev) => !prev)
            void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
          }}
          className={`mb-4 rounded-2xl px-4 py-2.5 border flex-row items-center justify-between ${
            previewLiveWallet || !connectedAddress
              ? 'bg-[#00F0FF]/10 border-[#00F0FF]/35'
              : 'bg-[#121722] border-[#1E2638]'
          }`}
        >
          <View className="flex-row items-center gap-2">
            <Ionicons name="eye-outline" size={16} color="#00F0FF" />
            <Text className="text-[#F8FAFC] text-xs font-semibold">
              {previewLiveWallet || !connectedAddress
                ? 'Previewing Live Active Solana Wallet'
                : 'Preview Live Active Wallet'}
            </Text>
          </View>
          <Text className="text-[#00F0FF] text-[11px] font-bold">
            {previewLiveWallet ? 'Use MWA' : connectedAddress ? 'Preview' : 'Live'}
          </Text>
        </Pressable>

        {/* Hero Bag Value & PnL */}
        <View className="bg-[#121722] border border-[#1E2638] rounded-3xl p-5 mb-4">
          <View className="flex-row items-center justify-between mb-1">
            <Pressable
              onPress={() => void handleCopyAddress()}
              className="flex-row items-center gap-1.5"
            >
              <Text className="text-[#8A96AD] text-xs" style={TABULAR}>
                {activeAddress.slice(0, 6)}...{activeAddress.slice(-6)}
              </Text>
              <Ionicons name="copy-outline" size={12} color="#8A96AD" />
              {copiedToast ? (
                <Text className="text-[#14F195] text-[11px] font-semibold">Copied</Text>
              ) : null}
            </Pressable>

            <Pressable onPress={() => setHideBalance((v) => !v)}>
              <Ionicons
                name={hideBalance ? 'eye-off-outline' : 'eye-outline'}
                size={16}
                color="#8A96AD"
              />
            </Pressable>
          </View>

          <Text className="text-4xl font-bold text-[#F8FAFC] mt-1" style={TABULAR}>
            {hideBalance
              ? '••••••'
              : `$${totalUsd.toLocaleString('en-US', {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}`}
          </Text>

          <View className="flex-row items-center gap-3 mt-2">
            <Text
              className={`text-sm font-semibold ${
                isPositive ? 'text-[#14F195]' : 'text-[#FB7185]'
              }`}
              style={TABULAR}
            >
              {isPositive ? '+' : ''}
              {changePct.toFixed(2)}% (24h)
            </Text>
            <Text className="text-[#64748B] text-xs">•</Text>
            <Text className="text-[#8A96AD] text-xs" style={TABULAR}>
              Realized {hideBalance ? '•••' : formatSignedUsd(realizedPnl)}
            </Text>
            <Text className="text-[#64748B] text-xs">•</Text>
            <Text className="text-[#8A96AD] text-xs" style={TABULAR}>
              Unreal {hideBalance ? '•••' : formatSignedUsd(unrealizedPnl)}
            </Text>
          </View>

          {/* Sync Home Widget Now */}
          <View className="flex-row items-center gap-2 mt-4">
            <Pressable
              onPress={() => {
                if (data) void syncWidget(data, true)
              }}
              className="flex-1 bg-[#090C12] border border-[#1E2638] rounded-full py-2.5 px-3 flex-row items-center justify-center gap-1.5"
            >
              <Ionicons name="sync-outline" size={14} color="#00F0FF" />
              <Text className="text-[#00F0FF] text-xs font-bold">
                {widgetSyncToast || 'Sync Home Widget Now'}
              </Text>
            </Pressable>

            <Pressable
              onPress={() =>
                setSwapTarget({
                  mint: SKR_MINT,
                  symbol: 'SKR',
                  side: 'buy',
                })
              }
              className="bg-[#14F195]/15 border border-[#14F195]/40 rounded-full py-2.5 px-4"
            >
              <Text className="text-[#14F195] text-xs font-bold">Swap to SKR</Text>
            </Pressable>
          </View>
        </View>

        {/* Holdings Guard Shield */}
        <View className={`rounded-3xl p-4 mb-4 border ${shieldMeta.bg} ${shieldMeta.border}`}>
          <View className="flex-row items-center justify-between mb-1.5">
            <View className="flex-row items-center gap-2">
              <Ionicons name={shieldMeta.icon} size={18} color={shieldMeta.color} />
              <Text className="text-[#F8FAFC] font-bold text-sm">
                Holdings Guard Shield: {guard.status}
              </Text>
            </View>
            <Text className="font-bold text-xs" style={{ color: shieldMeta.color }}>
              Score {guard.healthScore}/100
            </Text>
          </View>

          {guard.topRisk ? (
            <View className="mt-1">
              <Text className="text-[#CBD5E1] text-xs mb-2.5">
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
                  className="flex-1 bg-[#090C12] border border-[#1E2638] rounded-full py-2 items-center"
                >
                  <Text className="text-[#F8FAFC] text-xs font-semibold">Open X-Ray</Text>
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
                  className="flex-1 bg-[#FB7185] rounded-full py-2 items-center"
                >
                  <Text className="text-[#090C12] text-xs font-bold">1-Tap Exit Swap</Text>
                </Pressable>
              </View>
            </View>
          ) : (
            <Text className="text-[#CBD5E1] text-xs">
              All held SPL tokens pass liquidity & drawdown checks.
            </Text>
          )}
        </View>

        {/* Today's Top Mover + CoinGecko Insights */}
        {data?.topMover ? (
          <View className="bg-[#121722] border border-[#1E2638] rounded-2xl p-4 mb-4">
            <View className="flex-row items-center justify-between mb-1">
              <Text className="text-[#8A96AD] text-xs font-semibold uppercase">
                Today&apos;s Top Mover
              </Text>
              <Text
                className={`text-xs font-bold ${
                  data.topMover.change24hPct >= 0 ? 'text-[#14F195]' : 'text-[#FB7185]'
                }`}
                style={TABULAR}
              >
                {data.topMover.symbol} {data.topMover.change24hPct >= 0 ? '+' : ''}
                {data.topMover.change24hPct.toFixed(2)}%
              </Text>
            </View>
            <Text className="text-[#F8FAFC] text-xs leading-5">
              {data.topMover.whyItMoved ||
                `${data.topMover.symbol} moved ${data.topMover.change24hPct.toFixed(2)}% over 24h.`}
            </Text>
          </View>
        ) : null}

        {/* Seeker Tier Card */}
        <View className="bg-[#121722] border border-[#1E2638] rounded-2xl p-4 mb-4 flex-row items-center justify-between">
          <View>
            <Text className="text-[#F8FAFC] text-sm font-bold">
              Seeker Tier · {seekerTier.unlockedGuardSlots} Alert Slots
            </Text>
            <Text className="text-[#8A96AD] text-xs mt-0.5" style={TABULAR}>
              SGT: {seekerTier.hasSgt ? 'Verified' : 'Unverified'} · $SKR:{' '}
              {seekerTier.skrBalance.toFixed(2)}
              {seekerTier.hasSkrStake ? ' (Staked)' : ''}
            </Text>
          </View>
          <Pressable
            onPress={() => router.push('/alerts')}
            className="bg-[#00F0FF]/15 border border-[#00F0FF]/40 px-3 py-1.5 rounded-full"
          >
            <Text className="text-[#00F0FF] text-xs font-bold">Arm Alerts</Text>
          </Pressable>
        </View>

        {pulseQuery.isLoading ? (
          <View className="py-8 items-center">
            <ActivityIndicator color="#00F0FF" />
            <Text className="text-[#8A96AD] text-xs mt-2">
              Loading CoinGecko Solana telemetry...
            </Text>
          </View>
        ) : pulseQuery.error ? (
          <View className="bg-[#121722] border border-[#FB7185]/40 rounded-2xl p-4 mb-4">
            <Text className="text-[#FB7185] text-xs">
              {sanitizeSolanaError(pulseQuery.error)}
            </Text>
          </View>
        ) : null}

        {/* Holdings List */}
        {data && data.holdings.length > 0 ? (
          <View className="mb-4">
            <Text className="text-[#F8FAFC] font-bold text-base mb-2.5">
              Holdings ({data.holdings.length})
            </Text>
            <View className="gap-2.5">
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
                    className="bg-[#121722] border border-[#1E2638] rounded-2xl p-3.5 flex-row items-center justify-between"
                  >
                    <View className="flex-1 mr-2">
                      <Text className="text-[#F8FAFC] font-bold text-sm">{h.symbol}</Text>
                      <Text className="text-[#8A96AD] text-xs" style={TABULAR}>
                        {h.balance.toLocaleString('en-US', { maximumFractionDigits: 4 })} · $
                        {h.priceUsd.toFixed(4)}
                      </Text>
                    </View>

                    {h.sparkline24h.length > 1 ? (
                      <View className="mx-2">
                        <Sparkline data={h.sparkline24h} positive={pos} width={56} height={24} />
                      </View>
                    ) : null}

                    <View className="items-end">
                      <Text className="text-[#F8FAFC] font-bold text-sm" style={TABULAR}>
                        {hideBalance ? '••••' : `$${h.valueUsd.toFixed(2)}`}
                      </Text>
                      <Text
                        className={`text-xs font-semibold ${
                          pos ? 'text-[#14F195]' : 'text-[#FB7185]'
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
            <Text className="text-[#F8FAFC] font-bold text-base mb-2.5">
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
                        side: w.mint === SOL_MINT ? 'buy' : 'buy',
                      })
                    }
                    className="bg-[#121722] border border-[#1E2638] rounded-2xl p-3.5 flex-row items-center justify-between"
                  >
                    <View>
                      <Text className="text-[#F8FAFC] font-bold text-sm">{w.symbol}</Text>
                      <Text className="text-[#8A96AD] text-xs">{w.name}</Text>
                    </View>
                    <View className="items-end">
                      <Text className="text-[#F8FAFC] font-bold text-sm" style={TABULAR}>
                        ${w.priceUsd.toFixed(4)}
                      </Text>
                      <Text
                        className={`text-xs font-semibold ${
                          pos ? 'text-[#14F195]' : 'text-[#FB7185]'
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

        <Text className="text-center text-[#64748B] text-xs mt-2">
          Data by Coingecko API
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

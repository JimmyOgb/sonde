import React, { useEffect, useState } from 'react'
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native'
import Ionicons from '@expo/vector-icons/Ionicons'
import { useQuery } from '@tanstack/react-query'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import * as Haptics from 'expo-haptics'
import {
  loadCachedExpoPushToken,
  saveCachedExpoPushToken,
} from '../data-access/alert-store'
import {
  type AlertSwapSide,
  type AlertTriggerType,
  deleteRemoteAlert,
  fetchAlerts,
  fetchWalletPulse,
  JUP_MINT,
  LIVE_DEMO_WALLET,
  sanitizeSolanaError,
  saveRemoteAlert,
  searchSolanaTokens,
  type StoredAlert,
  type TokenSearchResult,
  triggerTestDelivery,
} from '../data-access/api-client'
import {
  extractSolanaMint,
  registerForSondePushToken,
} from '../data-access/push-notifications'
import { SwapOrderModal } from './swap-order-modal'
import { TokenLogo } from './token-logo'

const TABULAR = { fontVariant: ['tabular-nums'] as ('tabular-nums')[] }

const TRIGGER_OPTIONS: Array<{
  type: AlertTriggerType
  label: string
  unit: string
}> = [
  { type: 'price_above', label: 'Price Above', unit: 'USD' },
  { type: 'price_below', label: 'Price Below', unit: 'USD' },
  { type: 'liquidity_below', label: 'Liquidity Below', unit: 'USD' },
  { type: 'top_holder_above', label: 'Top-10 Holders >', unit: '%' },
]

export function AlertsTab() {
  const { account } = useMobileWallet()
  const activeWallet = account?.address?.toString() || LIVE_DEMO_WALLET

  const [pushToken, setPushToken] = useState<string | null>(() =>
    loadCachedExpoPushToken(),
  )
  const [pushError, setPushError] = useState<string | null>(null)

  const [searchQuery, setSearchQuery] = useState('')
  const [searching, setSearching] = useState(false)
  const [searchResults, setSearchResults] = useState<TokenSearchResult[]>([])

  const [selectedMint, setSelectedMint] = useState(JUP_MINT)
  const [selectedSymbol, setSelectedSymbol] = useState('JUP')
  const [livePriceRef, setLivePriceRef] = useState<number>(0.15)
  const [liveReserveRef, setLiveReserveRef] = useState<number>(100000)
  const [triggerType, setTriggerType] = useState<AlertTriggerType>('price_above')
  const [thresholdInput, setThresholdInput] = useState('0.20')
  const [swapSide, setSwapSide] = useState<AlertSwapSide>('sell')

  const [alerts, setAlerts] = useState<StoredAlert[]>([])
  const [loadingAlerts, setLoadingAlerts] = useState(false)
  const [saving, setSaving] = useState(false)
  const [testingPush, setTestingPush] = useState(false)
  const [statusBanner, setStatusBanner] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [swapTarget, setSwapTarget] = useState<{
    mint: string
    symbol: string
    side: 'buy' | 'sell'
  } | null>(null)

  const walletQuery = useQuery({
    queryKey: ['sonde-wallet', activeWallet],
    queryFn: () => fetchWalletPulse(activeWallet),
    staleTime: 60_000,
  })

  useEffect(() => {
    let mounted = true
    async function initPush() {
      const res = await registerForSondePushToken()
      if (!mounted) return
      if (res.token) {
        setPushToken(res.token)
        saveCachedExpoPushToken(res.token)
        setPushError(null)
      } else if (res.error) {
        setPushError(res.error)
      }
    }
    void initPush()
    return () => {
      mounted = false
    }
  }, [])

  async function refreshAlerts(tokenToUse: string) {
    setLoadingAlerts(true)
    try {
      const list = await fetchAlerts(tokenToUse)
      setAlerts(list)
    } catch (e) {
      setError(sanitizeSolanaError(e))
    } finally {
      setLoadingAlerts(false)
    }
  }

  useEffect(() => {
    if (pushToken) {
      void refreshAlerts(pushToken)
    }
  }, [pushToken])

  function applySmartPreset(
    type: AlertTriggerType,
    price = livePriceRef,
    reserve = liveReserveRef,
  ) {
    setTriggerType(type)
    if (type === 'price_above') {
      setThresholdInput((price > 0 ? price * 1.1 : 0.2).toFixed(4))
      setSwapSide('sell')
    } else if (type === 'price_below') {
      setThresholdInput((price > 0 ? price * 0.9 : 0.1).toFixed(4))
      setSwapSide('sell')
    } else if (type === 'liquidity_below') {
      const target = reserve > 0 ? Math.round(reserve * 0.6) : 50000
      setThresholdInput(String(target))
      setSwapSide('sell')
    } else {
      setThresholdInput('65')
      setSwapSide('sell')
    }
  }

  function selectToken(
    mint: string,
    symbol: string,
    priceUsd = 0,
    reserveUsd = 0,
  ) {
    setSelectedMint(mint)
    setSelectedSymbol(symbol)
    if (priceUsd > 0) setLivePriceRef(priceUsd)
    if (reserveUsd > 0) setLiveReserveRef(reserveUsd)
    applySmartPreset(triggerType, priceUsd || livePriceRef, reserveUsd || liveReserveRef)
    setSearchResults([])
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
  }

  async function handleSearchTokens() {
    const q = searchQuery.trim()
    if (!q) return
    setError(null)
    const directMint = extractSolanaMint(q)
    if (directMint && q.length >= 32) {
      setSelectedMint(directMint)
    }
    setSearching(true)
    try {
      const res = await searchSolanaTokens(q)
      setSearchResults(res.results)
      if (res.results.length === 0 && directMint) {
        selectToken(directMint, 'SPL', 0, 0)
      }
    } catch (e) {
      setError(sanitizeSolanaError(e))
    } finally {
      setSearching(false)
    }
  }

  async function handleArmAlert() {
    setError(null)
    setStatusBanner(null)
    if (!pushToken) {
      setError(
        pushError ||
          'Expo Push Token unavailable on this device. Test on a physical Android device with Google Play Services.',
      )
      return
    }
    const threshold = Number(thresholdInput)
    if (!Number.isFinite(threshold) || threshold < 0) {
      setError('Enter a valid non-negative threshold.')
      return
    }

    setSaving(true)
    try {
      await saveRemoteAlert({
        pushToken,
        walletAddress: activeWallet,
        mint: selectedMint,
        symbol: selectedSymbol,
        triggerType,
        threshold,
        swapSide,
        cooldownMinutes: 15,
      })
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
      setStatusBanner(`Alert armed for ${selectedSymbol} (${triggerType}).`)
      await refreshAlerts(pushToken)
    } catch (e) {
      setError(sanitizeSolanaError(e))
    } finally {
      setSaving(false)
    }
  }

  async function handleDeleteAlert(id: string) {
    if (!pushToken) return
    try {
      await deleteRemoteAlert(pushToken, id)
      setAlerts((prev) => prev.filter((a) => a.id !== id))
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
    } catch (e) {
      setError(sanitizeSolanaError(e))
    }
  }

  async function handleTestLivePush() {
    setError(null)
    setStatusBanner(null)
    if (!pushToken) {
      setError(
        pushError ||
          'Expo Push Token unavailable. Run on a physical Seeker/Android device.',
      )
      return
    }
    setTestingPush(true)
    setStatusBanner('Scheduled 5s live CoinGecko push — swipe Sonde away now!')
    try {
      const res = await triggerTestDelivery({
        pushToken,
        mint: selectedMint,
        symbol: selectedSymbol,
        triggerType,
        swapSide,
        delaySeconds: 5,
      })
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
      setStatusBanner(
        `Live push sent for ${selectedSymbol} (reading: ${res.liveValue.toFixed(4)}). Tap the notification to swap!`,
      )
    } catch (e) {
      setError(sanitizeSolanaError(e))
    } finally {
      setTestingPush(false)
    }
  }

  const holdings = walletQuery.data?.holdings ?? []

  return (
    <View className="flex-1 bg-[#0B0F17]">
      <ScrollView
        className="flex-1 px-4 pt-12"
        contentContainerStyle={{ paddingBottom: 32 }}
      >
        <Text className="text-2xl font-extrabold text-[#F9FAFB]">51M+ Token Push Alerts</Text>
        <Text className="text-xs text-[#9CA3AF] mb-4">
          Server-side Redis + QStash alerts → killed-state 1-tap MWA swap
        </Text>

        {/* Search any of 51M+ Solana tokens */}
        <View className="bg-[#111827] border border-[#1F2937] rounded-2xl p-4 mb-4">
          <Text className="text-[#F9FAFB] font-bold text-sm mb-2">
            1. Pick Holding or Search Any SPL Mint
          </Text>

          {holdings.length > 0 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              className="mb-3"
              contentContainerStyle={{ gap: 8 }}
            >
              {holdings.slice(0, 8).map((h) => {
                const active = selectedMint === h.lookupMint
                return (
                  <Pressable
                    key={h.mint}
                    onPress={() =>
                      selectToken(
                        h.lookupMint,
                        h.symbol,
                        h.priceUsd,
                        h.totalReserveInUsd ?? 0,
                      )
                    }
                    className={`px-3 py-1.5 rounded-full border flex-row items-center gap-1.5 ${
                      active
                        ? 'bg-[#064E3B]/60 border-[#00E5A0]'
                        : 'bg-[#0B0F17] border-[#1F2937]'
                    }`}
                  >
                    <TokenLogo uri={h.logoUrl ?? h.imageUrl} symbol={h.symbol} size={18} />
                    <Text
                      className={`text-xs font-bold ${
                        active ? 'text-[#00E5A0]' : 'text-[#F9FAFB]'
                      }`}
                    >
                      {h.symbol}
                    </Text>
                  </Pressable>
                )
              })}
            </ScrollView>
          ) : null}

          <View className="flex-row gap-2">
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              onSubmitEditing={() => void handleSearchTokens()}
              placeholder="Search ticker (e.g. BONK) or paste SPL mint..."
              placeholderTextColor="#6B7280"
              className="flex-1 bg-[#0B0F17] border border-[#1F2937] rounded-xl px-3 py-2.5 text-[#F9FAFB] text-xs"
            />
            <Pressable
              onPress={() => void handleSearchTokens()}
              disabled={searching}
              className="bg-[#00E5A0] px-4 rounded-xl items-center justify-center"
            >
              {searching ? (
                <ActivityIndicator color="#0B0F17" size="small" />
              ) : (
                <Text className="text-[#0B0F17] font-bold text-xs">Search</Text>
              )}
            </Pressable>
          </View>

          {searchResults.length > 0 ? (
            <View className="mt-3 gap-2">
              {searchResults.slice(0, 5).map((item) => (
                <Pressable
                  key={item.mint}
                  onPress={() =>
                    selectToken(item.mint, item.symbol, item.priceUsd, item.reserveUsd)
                  }
                  className="bg-[#0B0F17] border border-[#1F2937] rounded-xl p-2.5 flex-row items-center justify-between"
                >
                  <View className="flex-row items-center gap-2.5 flex-1 mr-2">
                    <TokenLogo
                      uri={item.logoUrl ?? item.imageUrl}
                      symbol={item.symbol}
                      size={28}
                    />
                    <View className="flex-1">
                      <Text className="text-[#F9FAFB] font-bold text-xs">
                        {item.symbol} · {item.name}
                      </Text>
                      <Text className="text-[#6B7280] text-[11px]" numberOfLines={1}>
                        {item.mint}
                      </Text>
                    </View>
                  </View>
                  <Text className="text-[#00E5A0] text-xs font-semibold" style={TABULAR}>
                    ${item.priceUsd.toFixed(5)}
                  </Text>
                </Pressable>
              ))}
            </View>
          ) : null}
        </View>

        {/* Configure Trigger & Swap Side */}
        <View className="bg-[#111827] border border-[#1F2937] rounded-2xl p-4 mb-4">
          <Text className="text-[#F9FAFB] font-bold text-sm mb-2">
            2. Arm {selectedSymbol} Trigger
          </Text>

          <View className="flex-row flex-wrap gap-2 mb-3">
            {TRIGGER_OPTIONS.map((opt) => {
              const active = triggerType === opt.type
              return (
                <Pressable
                  key={opt.type}
                  onPress={() => applySmartPreset(opt.type)}
                  className={`px-3 py-1.5 rounded-full border ${
                    active
                      ? 'bg-[#064E3B]/60 border-[#00E5A0]'
                      : 'bg-[#0B0F17] border-[#1F2937]'
                  }`}
                >
                  <Text
                    className={`text-xs font-semibold ${
                      active ? 'text-[#00E5A0]' : 'text-[#9CA3AF]'
                    }`}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              )
            })}
          </View>

          <View className="flex-row gap-2 mb-3">
            <View className="flex-1 bg-[#0B0F17] border border-[#1F2937] rounded-xl px-3 py-2">
              <Text className="text-[#9CA3AF] text-[10px] mb-0.5">Threshold</Text>
              <TextInput
                value={thresholdInput}
                onChangeText={setThresholdInput}
                keyboardType="decimal-pad"
                className="text-[#F9FAFB] font-bold text-sm"
                style={TABULAR}
              />
            </View>

            <View className="flex-row bg-[#0B0F17] border border-[#1F2937] rounded-xl p-1 items-center">
              <Pressable
                onPress={() => setSwapSide('sell')}
                className={`px-3 py-2 rounded-lg ${
                  swapSide === 'sell' ? 'bg-[#FB7185]' : ''
                }`}
              >
                <Text
                  className={`text-xs font-bold ${
                    swapSide === 'sell' ? 'text-[#0B0F17]' : 'text-[#9CA3AF]'
                  }`}
                >
                  Sell→USDC
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setSwapSide('buy')}
                className={`px-3 py-2 rounded-lg ${
                  swapSide === 'buy' ? 'bg-[#00E5A0]' : ''
                }`}
              >
                <Text
                  className={`text-xs font-bold ${
                    swapSide === 'buy' ? 'text-[#0B0F17]' : 'text-[#9CA3AF]'
                  }`}
                >
                  Buy w/SOL
                </Text>
              </Pressable>
            </View>
          </View>

          <Pressable
            onPress={() => void handleArmAlert()}
            disabled={saving}
            className="bg-[#00E5A0] rounded-full py-3.5 items-center mb-2.5"
          >
            <Text className="text-[#0B0F17] font-bold text-sm">
              {saving ? 'Saving to Redis...' : `Arm ${selectedSymbol} Push Alert`}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => void handleTestLivePush()}
            disabled={testingPush}
            className="bg-[#064E3B]/45 border border-[#10B981]/50 rounded-full py-3 items-center flex-row justify-center gap-2"
          >
            <Ionicons name="notifications-outline" size={16} color="#00E5A0" />
            <Text className="text-[#00E5A0] font-bold text-xs">
              {testingPush
                ? 'Dispatching in 5s...'
                : 'Test Live Push (5s — Swipe App Away)'}
            </Text>
          </Pressable>
        </View>

        {statusBanner ? (
          <View className="bg-[#064E3B]/45 border border-[#10B981]/50 rounded-2xl p-3.5 mb-3">
            <Text className="text-[#00E5A0] text-xs font-semibold">{statusBanner}</Text>
          </View>
        ) : null}

        {error ? (
          <View className="bg-[#4C0519]/45 border border-[#FB7185]/45 rounded-2xl p-3.5 mb-3">
            <Text className="text-[#FB7185] text-xs">{error}</Text>
          </View>
        ) : null}

        {/* Armed Alerts List */}
        <View className="mb-4">
          <View className="flex-row items-center justify-between mb-2">
            <Text className="text-[#F9FAFB] font-bold text-base">
              Armed Cloud Alerts ({alerts.length})
            </Text>
            {loadingAlerts ? <ActivityIndicator color="#00E5A0" size="small" /> : null}
          </View>

          {alerts.length === 0 ? (
            <View className="bg-[#111827] border border-[#1F2937] rounded-2xl p-4">
              <Text className="text-[#9CA3AF] text-xs">
                No armed cloud alerts yet. Select a token above and tap Arm Push Alert.
              </Text>
            </View>
          ) : (
            <View className="gap-2.5">
              {alerts.map((a) => {
                const matchedLogo = holdings.find((h) => h.lookupMint === a.mint)?.logoUrl
                return (
                  <View
                    key={a.id}
                    className="bg-[#111827] border border-[#1F2937] rounded-2xl p-3.5 flex-row items-center justify-between"
                  >
                    <View className="flex-row items-center gap-2.5 flex-1 mr-2">
                      <TokenLogo uri={matchedLogo} symbol={a.symbol} size={30} />
                      <View className="flex-1">
                        <Text className="text-[#F9FAFB] font-bold text-sm">
                          {a.symbol} · {a.triggerType.replace(/_/g, ' ')}
                        </Text>
                        <Text className="text-[#9CA3AF] text-xs" style={TABULAR}>
                          Threshold: {a.threshold} · Action: {a.swapSide.toUpperCase()}
                        </Text>
                      </View>
                    </View>

                    <View className="flex-row items-center gap-2">
                      <Pressable
                        onPress={() =>
                          setSwapTarget({
                            mint: a.mint,
                            symbol: a.symbol,
                            side: a.swapSide,
                          })
                        }
                        className="bg-[#064E3B]/60 border border-[#10B981]/50 px-3 py-1.5 rounded-full"
                      >
                        <Text className="text-[#00E5A0] text-xs font-bold">Swap</Text>
                      </Pressable>
                      <Pressable
                        onPress={() => void handleDeleteAlert(a.id)}
                        className="p-1.5"
                      >
                        <Ionicons name="trash-outline" size={16} color="#FB7185" />
                      </Pressable>
                    </View>
                  </View>
                )
              })}
            </View>
          )}
        </View>

        <Text className="text-center text-[#6B7280] text-xs mt-2">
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
        />
      ) : null}
    </View>
  )
}

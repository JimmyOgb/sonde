export const API_BASE_URL = (
  process.env.EXPO_PUBLIC_API_BASE_URL || 'https://seeker-pulse-api-proxy.vercel.app'
).replace(/\/+$/, '')

export const SOL_MINT = 'So11111111111111111111111111111111111111112'
export const SKR_MINT = 'SKRbvo6Gf7GondiT3BbTfuRDPqLWei4j2Qy2NPGZhW3'
export const USDC_MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'
export const JUP_MINT = 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN'
export const BONK_MINT = 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263'

export const LIVE_DEMO_WALLET = 'vines1vzrYbzLMRdu58ou5XTby4qAqVRLmqo36NKPTg'

export function sanitizeSolanaError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err ?? 'Unknown error')
  if (
    raw.includes('429') ||
    raw.toLowerCase().includes('rate') ||
    raw.toLowerCase().includes('too many requests') ||
    raw.toLowerCase().includes('faucet') ||
    raw.includes('SolanaError') ||
    raw.includes('@solana/errors')
  ) {
    return 'Devnet faucet rate-limited on this IP.'
  }
  const clean = raw
    .replace(/https?:\/\/\S+/g, '')
    .replace(/npx\s+@solana\/errors[^\n]*/gi, '')
    .trim()
  return clean.slice(0, 140) || 'Action could not be completed. Please try again.'
}

export interface WalletHolding {
  mint: string
  lookupMint: string
  tokenType: string
  name: string
  symbol: string
  decimals: number
  logoUrl?: string | null
  imageUrl: string | null
  coingeckoCoinId: string | null
  balance: number
  priceUsd: number
  valueUsd: number
  change24hPct: number
  totalReserveInUsd?: number
  sparkline24h: number[]
}

export interface WatchlistToken {
  mint: string
  symbol: string
  name: string
  logoUrl?: string | null
  priceUsd: number
  change24hPct: number
  sparkline24h: number[]
}

export type GuardStatus = 'CLEAR' | 'WATCH' | 'ALERT'

export interface WalletGuard {
  status: GuardStatus
  healthScore: number
  flaggedCount: number
  topRisk: {
    mint: string
    symbol: string
    reason: string
    deepLink: string
  } | null
}

export interface SeekerTier {
  hasSgt: boolean
  skrBalance: number
  hasSkrStake: boolean
  unlockedGuardSlots: number
}

export interface WalletPulseResponse {
  walletAddress: string
  address: string
  isEmptyWallet: boolean
  updatedAt: string
  fetchedAt: string
  portfolio: {
    totalValueUsd: number
    change24hPct: number
    realizedPnlUsd: number
    unrealizedPnlUsd: number
  }
  totalValueUsd: number
  totalHoldings: number
  portfolioChange24hPct: number
  guard: WalletGuard
  topMover: {
    symbol: string
    name: string
    mint: string
    logoUrl?: string | null
    priceUsd: number
    change24hPct: number
    whyItMoved: string | null
    insightSource: 'coingecko_insights' | 'market_delta' | null
  } | null
  pnl: {
    realizedUsd: number
    unrealizedUsd: number
    totalTokens: number
    tokenStats: unknown[]
  }
  holdings: WalletHolding[]
  popularWatchlist?: WatchlistToken[]
  recentTrades: Array<Record<string, unknown>>
  sgt: {
    verified: boolean
    status: 'verified' | 'unverified' | 'rpc_error'
    groupMint: string
    mints: string[]
  }
  seekerTier: SeekerTier
  attribution: string
}

export interface CoinInsight {
  title: string
  summary: string
  source: 'coingecko_insights' | 'market_delta'
  coinId: string | null
  publishedAt: string | null
}

export interface TokenXrayResponse {
  mint: string
  name: string
  symbol: string
  decimals: number
  logoUrl?: string | null
  imageUrl: string | null
  coingeckoCoinId: string | null
  gtScore: number | null
  isHoneypot: boolean | string | null
  priceUsd: number
  priceChange24hPct: number
  fdvUsd: number
  marketCapUsd: number
  totalLiquidityUsd: number
  volume24hUsd: number
  poolAgeDays: number | null
  top10ConcentrationPct: number
  authorities: {
    mintAuthority: string | null
    freezeAuthority: string | null
    decimals: number | null
    supply: string | null
    rpcChecked: boolean
  }
  verdict: 'SAFE' | 'CAUTION' | 'HIGH_RISK'
  riskPoints: number
  reasons: string[]
  insight: CoinInsight | null
  topHolders: Array<{
    rank: number
    address: string
    label: string | null
    percentage: number
    valueUsd: number
  }>
  topPools: Array<{
    address: string
    name: string
    dex: string
    reserveUsd: number
    volume24hUsd: number
    priceChange24hPct: number
    poolCreatedAt: string | null
  }>
  tradePressure: {
    buys: number
    sells: number
    buyVolumeUsd: number
    sellVolumeUsd: number
  }
  recentTrades: Array<{
    id: string
    kind: string
    volumeUsd: number
    priceFromInUsd: number
    priceToInUsd: number
    blockTimestamp: string | null
    txHash: string | null
    poolDex: string | null
  }>
  attribution: string
  fetchedAt: string
}

export interface TokenSearchResult {
  mint: string
  name: string
  symbol: string
  logoUrl?: string | null
  imageUrl: string | null
  priceUsd: number
  priceChange24hPct: number
  reserveUsd: number
  volume24hUsd: number
  dex: string | null
}

export type AlertTriggerType =
  | 'price_above'
  | 'price_below'
  | 'liquidity_below'
  | 'top_holder_above'

export type AlertSwapSide = 'buy' | 'sell'

export interface StoredAlert {
  id: string
  pushToken: string
  walletAddress: string
  mint: string
  symbol: string
  triggerType: AlertTriggerType
  threshold: number
  swapSide: AlertSwapSide
  cooldownMinutes: number
  cooldownUntil: number
  createdAt: string
  updatedAt: string
}

export interface SwapOrderResponse {
  inputMint: string
  outputMint: string
  inAmount: string
  outAmount: string
  priceImpactPct: string
  slippageBps: number
  swapTransaction: string
  lastValidBlockHeight: number
  prioritizationFeeLamports: number | null
  fetchedAt: string
}

async function parseJsonOrThrow<T>(res: Response): Promise<T> {
  const data = (await res.json().catch(() => ({}))) as { error?: string } & T
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`)
  }
  return data
}

export async function fetchWalletPulse(address: string): Promise<WalletPulseResponse> {
  const res = await fetch(`${API_BASE_URL}/api/wallet/${encodeURIComponent(address)}`)
  return parseJsonOrThrow<WalletPulseResponse>(res)
}

export async function fetchTokenXray(mint: string): Promise<TokenXrayResponse> {
  const res = await fetch(`${API_BASE_URL}/api/token/${encodeURIComponent(mint)}`)
  return parseJsonOrThrow<TokenXrayResponse>(res)
}

export async function searchSolanaTokens(query: string): Promise<{
  query: string
  results: TokenSearchResult[]
  attribution: string
}> {
  const res = await fetch(
    `${API_BASE_URL}/api/tokens/search?q=${encodeURIComponent(query)}`,
  )
  return parseJsonOrThrow(res)
}

export async function fetchAlerts(pushToken: string): Promise<StoredAlert[]> {
  const res = await fetch(
    `${API_BASE_URL}/api/alerts?pushToken=${encodeURIComponent(pushToken)}`,
  )
  const data = await parseJsonOrThrow<{ alerts: StoredAlert[] }>(res)
  return data.alerts ?? []
}

export async function saveRemoteAlert(params: {
  id?: string
  pushToken: string
  walletAddress: string
  mint: string
  symbol: string
  triggerType: AlertTriggerType
  threshold: number
  swapSide: AlertSwapSide
  cooldownMinutes?: number
}): Promise<StoredAlert> {
  const res = await fetch(`${API_BASE_URL}/api/alerts`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  })
  const data = await parseJsonOrThrow<{ alert: StoredAlert }>(res)
  return data.alert
}

export async function deleteRemoteAlert(
  pushToken: string,
  id: string,
): Promise<boolean> {
  const res = await fetch(
    `${API_BASE_URL}/api/alerts?id=${encodeURIComponent(id)}&pushToken=${encodeURIComponent(pushToken)}`,
    { method: 'DELETE' },
  )
  const data = await parseJsonOrThrow<{ deleted: boolean }>(res)
  return Boolean(data.deleted)
}

export async function triggerTestDelivery(params: {
  pushToken: string
  mint: string
  symbol: string
  triggerType: AlertTriggerType
  swapSide: AlertSwapSide
  delaySeconds: number
}): Promise<{
  delivered: boolean
  ticketId: string | null
  liveValue: number
}> {
  const res = await fetch(`${API_BASE_URL}/api/alerts/test-delivery`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  })
  return parseJsonOrThrow(res)
}

export async function buildJupiterSwapOrder(params: {
  inputMint: string
  outputMint: string
  amount: string
  userPublicKey: string
  slippageBps?: number
}): Promise<SwapOrderResponse> {
  const res = await fetch(`${API_BASE_URL}/api/swap/order`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  })
  return parseJsonOrThrow<SwapOrderResponse>(res)
}

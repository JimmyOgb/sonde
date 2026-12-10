# Sonde — Phone-Native Portfolio Guard for Solana Mobile Seeker

Always-on Android home-screen widget, 51M+ CoinGecko token push alerts with killed-state 1-tap MWA Jupiter swaps, and Android Share Sheet Token X-Ray—with **zero API keys in the APK**.

[![Release APK](https://img.shields.io/badge/Android%20APK-v1.0.1-00E5A0?style=flat-square&logo=android)](https://github.com/JimmyOgb/sonde/releases/download/v1.0.1/sonde-v1.0.1.apk)
[![Demo Video](https://img.shields.io/badge/Demo%20Video-1%3A57-FF0000?style=flat-square&logo=youtube)](https://youtu.be/Wz_2EhgWBjg)
[![Live Proxy](https://img.shields.io/badge/Vercel%20Edge%20Proxy-Online-000000?style=flat-square&logo=vercel)](https://seeker-pulse-api-proxy.vercel.app)
[![CoinGecko](https://img.shields.io/badge/Data%20by-CoinGecko%20API-8DC63F?style=flat-square)](https://www.coingecko.com/en/api)

### Live Proof & Submission Links

| Artifact | Link / Details |
| :--- | :--- |
| **Demo Video (1:57)** | https://youtu.be/Wz_2EhgWBjg |
| **Release-Signed APK (`v1.0.1`)** | https://github.com/JimmyOgb/sonde/releases/download/v1.0.1/sonde-v1.0.1.apk |
| **Live Edge Proxy & Landing Page** | https://seeker-pulse-api-proxy.vercel.app |
| **Privacy Policy & Terms** | [Privacy](https://seeker-pulse-api-proxy.vercel.app/privacy) · [Terms](https://seeker-pulse-api-proxy.vercel.app/terms) |
| **GitHub Repository** | https://github.com/JimmyOgb/sonde |
| **Package ID / Stack** | `com.jimmyogb.sonde` · Expo / React Native (`npx solana-mobile@latest create` template) · MWA · CoinGecko API · Upstash Redis/QStash · FCM v1 |
| **Attribution** | Data by CoinGecko API |

---

## The Problem & Why Sonde Exists

- **Solana moves in milliseconds, mobile workflows take 5+ apps:** Traders jump between a wallet app, block explorer, DEX aggregator, rug checker, and web chart tracker just to evaluate a single token or protect an open position.
- **Passive dashboards react too late:** By the time a user manually opens a web portfolio tracker, DEX pool liquidity may already be thinned out or top holders may have exited.
- **Sonde turns the phone itself into an always-on guard:** Live launcher telemetry (`SondeWidget`), server-side 2-minute alert evaluation with killed-state push-to-swap, and OS Share Sheet Token X-Ray live natively on Android.

---

## Why Build on Solana Seeker?

Sonde is engineered specifically around **Solana Mobile Seeker** hardware and Android OS primitives that a web app or wrapped PWA cannot replicate:

- **Hardware-Backed Seed Vault + Mobile Wallet Adapter (MWA):** Non-custodial, one-tap transaction signing (`signAndSendTransaction`) via `@wallet-ui/react-native-kit` and `@solana/kit` without ever touching seed phrases or private keys inside Sonde.
- **True OS-Level Android Primitives:**
  - **Launcher Widget (`SondeWidget`):** Always-on home-screen widget backed by `react-native-android-widget` and persisted MMKV snapshots so it never renders blank on launcher wake.
  - **Killed-State Push-to-Swap (`sonde-alerts`):** High-priority FCM v1 notifications wake Sonde from a completely swiped-away state and route via `sonde://swap` directly into a pre-filled Jupiter swap sheet.
  - **System Share Sheet (`ACTION_SEND`):** Native `MainActivity` intent interception lets users share any Solana mint, Dexscreener, Pump.fun, Solscan, or X link straight into Token X-Ray.
- **Solana dApp Store & Seeker Ecosystem Alignment:** Built for 0% platform-fee distribution to 150,000+ Seeker users, with on-chain **Seeker Genesis Token (SGT)** verification and **`$SKR`** staking tiers unlocking expanded alert slots natively.

---

## How Everything Works (Technical Architecture & Data Flows)

```text
+------------------------------------------+       HTTPS        +-----------------------------------------------+
|  Signed Android APK (com.jimmyogb.sonde) | -----------------> |  Vercel Edge Proxy                            |
|  - Zero API keys in bundle               |                    |  https://seeker-pulse-api-proxy.vercel.app    |
|  - MWA (@wallet-ui/react-native-kit)     | <----------------- |  - COINGECKO_API_KEY, JUPITER_API_KEY         |
|  - SondeWidget (MMKV persisted)          |   JSON Responses   |  - KV_REST_API_URL/TOKEN, CRON_SECRET         |
|  - Share Sheet (withShareIntent.js)      |                    +-----------------------------------------------+
|  - Killed-state push (useLastNotif...)   |                       |            |              |              |
+------------------------------------------+                       v            v              v              v
                                                            CoinGecko Pro   Solana RPC    Jupiter Swap   Upstash Redis
                                                            & Onchain API   (SGT / $SKR)    V1 API      + QStash -> FCM v1
```

### 1. Zero-Key Edge Proxy & Portfolio Guard Shield (`GET /api/wallet/[address]`)
- **Server-side aggregation** in [`api-proxy/app/api/wallet/[address]/route.ts`](api-proxy/app/api/wallet/%5Baddress%5D/route.ts) queries CoinGecko's Solana wallet balances, realized/unrealized PnL, and recent trades (`networks=solana`), then batch-enriches missing token logos (`logoUrl`) via `/onchain/networks/solana/tokens/multi/{addresses}`.
- **Holdings Guard Shield** evaluates held SPL tokens for thin DEX liquidity (`total_reserve_in_usd`), sharp 24h drawdowns, and top-10 holder concentration on the highest-risk holding—computing `guard: { status: "CLEAR" | "WATCH" | "ALERT", healthScore, flaggedCount, topRisk }`.
- **Today's Top Mover + Insights** queries CoinGecko `/insights?coin_id={id}&per_page=3` (falling back cleanly to `coin_id=solana` or live 24h deltas).
- **Widget Persistence:** [`mobile/src/features/pulse/ui/pulse-tab.tsx`](mobile/src/features/pulse/ui/pulse-tab.tsx) saves every snapshot to MMKV via [`alert-store.ts`](mobile/src/features/pulse/data-access/alert-store.ts) and updates [`PulseWidget.tsx`](mobile/src/features/pulse/widget/PulseWidget.tsx) (`SondeWidget`) on the Android launcher.

### 2. 51M+ Token Push Alerts & Killed-State 1-Tap MWA Swaps
- **Token Search & Rule Persistence:** [`alerts-tab.tsx`](mobile/src/features/pulse/ui/alerts-tab.tsx) searches any of CoinGecko's 51M+ Solana tokens via [`api-proxy/app/api/tokens/search/route.ts`](api-proxy/app/api/tokens/search/route.ts) and persists rules (`price_above`, `price_below`, `liquidity_below`, `top_holder_above`) in Upstash Redis via [`api-proxy/app/api/alerts/route.ts`](api-proxy/app/api/alerts/route.ts) and [`api-proxy/lib/redis.ts`](api-proxy/lib/redis.ts).
- **2-Minute Cloud Evaluator:** Upstash QStash (`*/2 * * * *`) invokes [`api-proxy/app/api/alerts/evaluate/route.ts`](api-proxy/app/api/alerts/evaluate/route.ts) (`Authorization: Bearer CRON_SECRET`), batching up to 100 mints per CoinGecko `token_price` call and dispatching high-priority Expo/FCM v1 notifications via [`api-proxy/lib/expo-push.ts`](api-proxy/lib/expo-push.ts) (`channelId: "sonde-alerts"`).
- **Killed-State Cold Start to MWA Swap:** [`mobile/src/app/_layout.tsx`](mobile/src/app/_layout.tsx) listens to both `Notifications.useLastNotificationResponse()` (killed/cold-start) and `Notifications.addNotificationResponseReceivedListener()` (active/background), routing `sonde://swap?mint=...&side=...&reason=...` straight into [`swap-order-modal.tsx`](mobile/src/features/pulse/ui/swap-order-modal.tsx) with a live Jupiter quote from [`api-proxy/app/api/swap/order/route.ts`](api-proxy/app/api/swap/order/route.ts) ready for MWA signing.

### 3. Android Share Sheet (`ACTION_SEND`) & QR Token X-Ray
- **Native Share Sheet Plugin:** [`mobile/plugins/withShareIntent.js`](mobile/plugins/withShareIntent.js) hooks into `MainActivity.onCreate` and `onNewIntent` to rewrite `Intent.ACTION_SEND` (`text/plain`) into `sonde://scan?text=<encoded>`.
- **Mint Extraction & Security Verdict:** [`push-notifications.ts`](mobile/src/features/pulse/data-access/push-notifications.ts) extracts the first valid base58 Solana mint from raw text or Dexscreener/Pump.fun/Solscan/X URLs and opens [`scan-tab.tsx`](mobile/src/features/pulse/ui/scan-tab.tsx), which queries [`api-proxy/app/api/token/[mint]/route.ts`](api-proxy/app/api/token/%5Bmint%5D/route.ts) for on-chain mint/freeze authorities, liquidity depth, top-10 concentration, buy/sell pressure, and a `SAFE` / `CAUTION` / `HIGH_RISK` verdict.

### 4. Seeker Genesis Token (SGT) & `$SKR` Tier Engine
- [`api-proxy/lib/solana.ts`](api-proxy/lib/solana.ts) verifies on-chain Token-2022 SGT ownership (`GT22s89nU4iWFkNXj1Bw6uYhJJWDRPpShHt4Bk8f99Te`) via `@solana-mobile/skr-genesis-token` alongside `$SKR` (`SKRbvo6Gf7GondiT3BbTfuRDPqLWei4j2Qy2NPGZhW3`) balance and active staking (`SKRskrmtL83pcL4YqLWt6iPefDqwXQWHSw9S9vz94BZ`) to unlock up to 10 Guard Alert slots, paired with a 1-tap **Swap to SKR** MWA flow.

### 5. Zero-Key Security Model
- Zero CoinGecko, Jupiter, Upstash Redis, QStash, `CRON_SECRET`, or Firebase Admin credentials exist anywhere in `mobile/` or the signed APK. All secrets live exclusively in Vercel server environment variables and Expo FCM v1 server credentials.

---

## How CoinGecko API Is Used

| CoinGecko Endpoint | Proxy Route | Sonde Feature Powered |
| :--- | :--- | :--- |
| `/api/v3/onchain/wallets/{address}/balances`<br>`/api/v3/onchain/wallets/{address}/pnl`<br>`/api/v3/onchain/networks/solana/wallets/{address}/trades` | `GET /api/wallet/[address]` | Portfolio total value, realized & unrealized PnL, recent trades, Holdings Guard Shield |
| `/api/v3/onchain/networks/solana/tokens/multi/{addresses}` | `GET /api/wallet/[address]` | Batch token `logoUrl` enrichment for holdings & watchlist |
| `/api/v3/onchain/simple/networks/solana/token_price/{addresses}` | `GET /api/wallet/[address]`<br>`POST /api/alerts/evaluate`<br>`POST /api/alerts/test-delivery` | Live prices, 24h changes, DEX reserves, batched 100-mint alert evaluation |
| `/api/v3/onchain/networks/solana/tokens/{mint}/ohlcv/hour` | `GET /api/wallet/[address]` | 24h token sparklines |
| `/api/v3/onchain/search/pools?query=...&network=solana` | `GET /api/tokens/search` | Search 51M+ Solana tokens + `logoUrl` for alert creation |
| `/api/v3/onchain/networks/solana/tokens/{mint}` & `/info` & `/pools` & `/trades` | `GET /api/token/[mint]` | Token X-Ray metadata, liquidity depth, pool age, buy/sell pressure |
| `/api/v3/onchain/networks/solana/tokens/{mint}/top_holders` | `GET /api/wallet/[address]`<br>`GET /api/token/[mint]`<br>`POST /api/alerts/evaluate` | Top-10 holder concentration % for Guard Shield, X-Ray, and alerts |
| `/api/v3/insights?coin_id={id}&per_page=3` | `GET /api/wallet/[address]`<br>`GET /api/token/[mint]` | AI Coin Insights for Today's Top Mover & Token X-Ray |

**Attribution:** `Data by CoinGecko API`

---

## 60-Second Judge Verification Guide

1. **Install APK:** Download [`sonde-v1.0.1.apk`](https://github.com/JimmyOgb/sonde/releases/download/v1.0.1/sonde-v1.0.1.apk) on a Solana Seeker or Android device.
2. **Portfolio & `SondeWidget`:** Connect via MWA (or tap **Preview Live Active Wallet** if testing with an empty Fake Wallet), inspect the **Holdings Guard Shield** and PnL, then tap **Sync SondeWidget to Home Screen** and pin `SondeWidget` on your launcher.
3. **Killed-State Push → 1-Tap Swap:** Open **Alerts**, pick any token (or search `Bonk`), tap **Test Live Push (5s — Swipe App Away)**, swipe Sonde away, and tap the incoming `sonde-alerts` notification to cold-start directly into the pre-filled **1-Tap Jupiter MWA Swap**.
4. **Share Sheet Token X-Ray:** Share any Solana mint or Dexscreener/X link to **Sonde** from Telegram/X (or tap **Load Sample Token (JUP)** in **Token X-Ray**) to verify authorities, top-10 concentration, and risk verdict.

---

## What's Next & Sustainability

- **Post-Hackathon Roadmap:** Expand `SondeWidget` with customizable multi-wallet views, ship Solana dApp Store submission for Seeker, and add stricter Redis caching + adaptive polling intervals to keep background CoinGecko API costs lean at scale.
- **Sustainable Business Model (Zero-Incentive Fit):** Rather than paywalling a basic portfolio tracker, Sonde monetizes at the moment of urgency—wiring a small Jupiter integrator fee into the killed-state push → 1-tap MWA swap flow, paired with expanded alert slots unlocked via on-chain SGT and `$SKR` tiers.

---

## Repository Structure & Local Development

```text
sonde/
├── mobile/                              # Expo / React Native Android app (com.jimmyogb.sonde)
│   ├── app.json                         # Expo config, intentFilters, SondeWidget, googleServicesFile
│   ├── eas.json                         # EAS APK build profiles (production, dapp-store)
│   ├── plugins/withShareIntent.js       # Android ACTION_SEND -> sonde://scan?text=... config plugin
│   └── src/
├── api-proxy/                           # Zero-key Next.js Vercel edge proxy
│   ├── .env.example                     # Server-only env var placeholders
│   ├── app/api/                         # wallet, token, tokens/search, alerts, swap/order
│   └── lib/                             # coingecko.ts, redis.ts, expo-push.ts, solana.ts
├── demo-video/                          # Remotion 1080p 60fps composition (SondeFinalDemo)
└── .github/workflows/publish-apk.yml    # workflow_dispatch APK release publisher
```

### Local Setup

```bash
# 1. API Proxy
cd api-proxy
cp .env.example .env.local
# Populate COINGECKO_API_KEY, JUPITER_API_KEY, KV_REST_API_URL, KV_REST_API_TOKEN, CRON_SECRET, SOLANA_RPC_URL
npm install && npm run dev

# 2. Mobile App
cd ../mobile
cp .env.example .env
# Set EXPO_PUBLIC_API_BASE_URL=https://seeker-pulse-api-proxy.vercel.app
npm install && npx tsc --noEmit
```

---

## Attribution & License

- **Market & Onchain Data:** `Data by CoinGecko API`
- **License:** MIT

# Sonde (`com.jimmyogb.sonde`)

**Non-custodial Solana Seeker mobile companion for Home-Screen Wallet PnL & Health Shield, 51M+ Token Push Alerts → 1-Tap MWA Swaps, Android Share Sheet & QR Token X-Ray, and SGT + `$SKR` Seeker Perks.**

- **Hackathon Track:** Long Tail: Seeker Mobile Apps with Coingecko Data
- **Live Zero-Key Proxy:** https://seeker-pulse-api-proxy.vercel.app
- **Privacy Policy:** https://seeker-pulse-api-proxy.vercel.app/privacy
- **Terms of Service:** https://seeker-pulse-api-proxy.vercel.app/terms
- **Android APK Releases:** https://github.com/JimmyOgb/seeker-pulse/releases
- **Attribution:** Data by Coingecko API

---

## Core Pillars (Scaffolded from Official Solana Mobile Template)

Built from the official Solana Mobile Expo template (`npx solana-mobile@latest create` / `expo-kit-wallet`), **Sonde** unifies four Seeker-native workflows:

1. **Home-Screen Wallet PnL & Health Shield (`Sonde` Tab + `SondeWidget`):**
   - Live Solana portfolio valuation, 24h change, realized/unrealized PnL, Today's Top Mover + 1-sentence CoinGecko Insights, and a **Holdings Guard Shield** (`CLEAR` / `WATCH` / `ALERT`) persisted locally to MMKV for the native `SondeWidget` (`react-native-android-widget`).
   - Includes a 1-tap **"Preview Live Active Wallet"** toggle for instant judge inspection alongside real MWA signing.
2. **Real 51M+ Token Push Alerts → Killed-State 1-Tap MWA Swap (`Alerts` Tab):**
   - Arm server-side Upstash Redis + QStash (`*/2 * * * *`) alerts on wallet holdings or any of CoinGecko's 51M+ Solana tokens (`price_above`, `price_below`, `liquidity_below`, `top_holder_above`) with FCM v1 push delivery (`sonde-alerts` channel).
   - Tapping a notification in active, background, or **killed** state routes via `sonde://swap?mint=...` directly into a pre-filled **1-Tap Jupiter Swap** signed via Mobile Wallet Adapter (MWA).
3. **Android Share Sheet + Quick QR Token X-Ray (`X-Ray` Tab):**
   - Share any Solana mint, Dexscreener, Pump.fun, Solscan, or X link directly into Sonde via Android Share Sheet (`ACTION_SEND` → `withShareIntent.js` → `sonde://scan?text=...`) or scan a QR code with haptic feedback.
   - Displays liquidity depth, pool age, mint/freeze authorities, top-10 holder concentration, buy/sell pressure, CoinGecko Insights, and a `SAFE` / `CAUTION` / `HIGH_RISK` verdict.
4. **SGT + `$SKR` Seeker Perks:**
   - Verifies on-chain Seeker Genesis Token (SGT) ownership and `$SKR` balance / active staking to unlock expanded Holdings Guard alert slots and 1-tap **Swap to SKR**.

---

## How Coingecko API Is Used

All CoinGecko requests run strictly server-side through the zero-key Vercel proxy (`api-proxy/`, using `COINGECKO_API_KEY` in `process.env`):

| Proxy Route | CoinGecko Endpoints Used | Sonde Feature Powered |
|---|---|---|
| `GET /api/wallet/[address]` | `/onchain/wallets/{address}/balances?networks=solana`<br>`/onchain/wallets/{address}/pnl?networks=solana`<br>`/onchain/networks/solana/wallets/{address}/trades`<br>`/onchain/simple/networks/solana/token_price/{addresses}`<br>`/onchain/networks/solana/tokens/{mint}/ohlcv/hour`<br>`/onchain/networks/solana/tokens/{mint}/top_holders`<br>`/insights?coin_id={id}&per_page=3` | **Sonde Tab & `SondeWidget`:** Portfolio value, realized/unrealized PnL, Holdings Guard Shield, Top Mover + CoinGecko Insights, and 24h sparklines |
| `GET /api/tokens/search?q=` | `/onchain/search/pools?query={q}&network=solana`<br>`/onchain/networks/solana/tokens/{mint}` | **Alerts Tab:** Search any of 51M+ Solana tokens or resolve any SPL mint |
| `GET /api/token/[mint]` | `/onchain/networks/solana/tokens/{mint}`<br>`/onchain/networks/solana/tokens/{mint}/info`<br>`/onchain/networks/solana/tokens/{mint}/top_holders`<br>`/onchain/networks/solana/tokens/{mint}/pools`<br>`/onchain/networks/solana/tokens/{mint}/trades`<br>`/insights?coin_id={id}&per_page=3` | **X-Ray Tab & Share Sheet:** Token security verdict, top-10 concentration, pool age, buy/sell pressure, and CoinGecko Insights |
| `POST /api/alerts/evaluate`<br>`POST /api/alerts/test-delivery` | `/onchain/simple/networks/solana/token_price/{addresses}` (batched up to 100 mints)<br>`/onchain/networks/solana/tokens/{mint}/top_holders` | **Push Alerts (QStash 2-min cron + 5s live test):** Real threshold evaluation and Expo/FCM v1 push delivery |

---

## How Solana Is Used

- **Mobile Wallet Adapter (MWA):** Built on `@wallet-ui/react-native-kit` and `@solana/kit` for non-custodial connection and transaction signing (`signAndSendTransaction`) with Phantom, Solflare, or Solana Mobile Fake Wallet.
- **SGT + `$SKR` Staking Tier Perks:** Verifies Token-2022 Seeker Genesis Token (SGT) ownership (`GT22s89nU4iWFkNXj1Bw6uYhJJWDRPpShHt4Bk8f99Te`) via `@solana-mobile/skr-genesis-token` and `$SKR` (`SKRbvo6Gf7GondiT3BbTfuRDPqLWei4j2Qy2NPGZhW3`) balance & staking (`SKRskrmtL83pcL4YqLWt6iPefDqwXQWHSw9S9vz94BZ`) on-chain to unlock up to 10 Guard Alert slots.
- **1-Tap Jupiter Swaps (`POST /api/swap/order`):** Builds unsigned base64 Jupiter swap transactions for both `Buy with SOL` and `Sell to USDC` exit routes, signed locally via MWA.

---

## Local Development & Release Build

### 1. API Proxy (`api-proxy/`)

```bash
cd seeker-pulse/api-proxy
cp .env.example .env.local
# Add COINGECKO_API_KEY, JUPITER_API_KEY, KV_REST_API_URL, KV_REST_API_TOKEN, CRON_SECRET, SOLANA_RPC_URL
npm install
npm run dev
```

### 2. Mobile App (`mobile/`)

```bash
cd seeker-pulse/mobile
cp .env.example .env
# Set EXPO_PUBLIC_API_BASE_URL=https://seeker-pulse-api-proxy.vercel.app
npm install
npx tsc --noEmit
```

Build release-signed Android APK for Solana dApp Store via Expo EAS:

```bash
npx eas-cli build --platform android --profile dapp-store
```

---

## Attribution & License

- **Market & Onchain Data:** `Data by Coingecko API` (CoinGecko Pro & Onchain API).
- **License:** MIT

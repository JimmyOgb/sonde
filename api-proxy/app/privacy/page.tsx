import Link from 'next/link';

export const metadata = {
  title: 'Privacy Policy — Sonde',
  description: 'Non-custodial privacy policy for Sonde on Solana Seeker.',
};

export default function PrivacyPage() {
  return (
    <main style={{ maxWidth: 760, margin: '0 auto', padding: '48px 24px' }}>
      <p style={{ marginBottom: 24 }}>
        <Link href="/" style={{ color: '#14F195', textDecoration: 'none' }}>
          ← Back to Sonde
        </Link>
      </p>
      <h1 style={{ fontSize: 32, margin: '0 0 8px', color: '#FFFFFF' }}>Privacy Policy</h1>
      <p style={{ color: '#9FB0C3', marginBottom: 32 }}>Last updated: December 8, 2026</p>

      <section style={{ marginBottom: 24 }}>
        <h2 style={{ fontSize: 18, color: '#FFFFFF' }}>1. Zero Private Key Collection</h2>
        <p style={{ color: '#C9D4E0' }}>
          Sonde is strictly non-custodial. We never request, access, store, or transmit your
          recovery phrase, private keys, or signing secrets. All transaction signing occurs
          locally on your device via Solana Mobile Wallet Adapter (MWA).
        </p>
      </section>

      <section style={{ marginBottom: 24 }}>
        <h2 style={{ fontSize: 18, color: '#FFFFFF' }}>2. Read-Only Public Wallet Telemetry</h2>
        <p style={{ color: '#C9D4E0' }}>
          To display balances, realized/unrealized PnL, Seeker Genesis Token (SGT) / $SKR tier
          status, and token safety metrics, Sonde queries public Solana blockchain state and
          CoinGecko market data using your public wallet address.
        </p>
      </section>

      <section style={{ marginBottom: 24 }}>
        <h2 style={{ fontSize: 18, color: '#FFFFFF' }}>3. Push Notification Tokens & Alerts</h2>
        <p style={{ color: '#C9D4E0' }}>
          If you opt into push alerts, Sonde stores your Expo push token alongside the token
          mints and thresholds you explicitly configure so our backend can evaluate your alert
          rules and deliver notifications. You may delete any alert rule at any time from the
          app, which removes it from our Redis alert store.
        </p>
      </section>

      <section style={{ marginBottom: 24 }}>
        <h2 style={{ fontSize: 18, color: '#FFFFFF' }}>4. No Sale of Personal Data</h2>
        <p style={{ color: '#C9D4E0' }}>
          Sonde does not sell, rent, or share user data with third-party advertisers or data
          brokers. Market data is provided by CoinGecko API.
        </p>
      </section>
    </main>
  );
}

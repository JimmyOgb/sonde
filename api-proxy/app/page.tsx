import Link from 'next/link';

const RELEASES_URL = 'https://github.com/JimmyOgb/seeker-pulse/releases';

const PILLARS = [
  {
    title: 'Home-Screen Health Shield Widget',
    description:
      'Pin SondeWidget to your Android launcher for live Solana portfolio value, realized/unrealized PnL, top mover insights, and CLEAR / WATCH / ALERT risk status.',
  },
  {
    title: '51M+ Token Push Alerts → 1-Tap MWA Swap',
    description:
      'Arm price, liquidity, and top-holder concentration thresholds across Solana SPL tokens. Notification taps route directly from killed state into a pre-filled Jupiter swap.',
  },
  {
    title: 'Android Share Sheet + QR Token X-Ray',
    description:
      'Share any Solana mint, Dexscreener, Pump.fun, Solscan, or X link straight into Sonde—or scan a QR code—to inspect authorities, holder concentration, and liquidity depth.',
  },
  {
    title: 'SGT + $SKR Seeker Perks',
    description:
      'Verify on-chain Seeker Genesis Token (SGT) ownership and $SKR balance or active staking to unlock expanded Holdings Guard alert slots and 1-tap SKR swaps.',
  },
] as const;

export default function HomePage() {
  return (
    <main
      style={{
        maxWidth: 880,
        margin: '0 auto',
        padding: '56px 24px 40px',
        color: '#F8FAFC',
      }}
    >
      <header style={{ marginBottom: 40 }}>
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            padding: '5px 12px',
            borderRadius: 999,
            backgroundColor: 'rgba(16, 185, 129, 0.14)',
            border: '1px solid rgba(0, 229, 160, 0.35)',
            color: '#00E5A0',
            fontSize: 12,
            fontWeight: 700,
            letterSpacing: '0.04em',
            textTransform: 'uppercase',
            marginBottom: 16,
          }}
        >
          Solana Seeker · com.jimmyogb.sonde
        </div>

        <h1
          style={{
            fontSize: 42,
            lineHeight: 1.12,
            fontWeight: 800,
            margin: '0 0 14px',
            color: '#FFFFFF',
          }}
        >
          Sonde
        </h1>

        <p
          style={{
            fontSize: 18,
            color: '#9CA3AF',
            margin: '0 0 24px',
            maxWidth: 660,
          }}
        >
          Non-custodial Solana Seeker portfolio guard, 51M+ token X-Ray safety checks, and
          real-time push alerts powered by a zero-key edge proxy.
        </p>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
          <a
            href={RELEASES_URL}
            target="_blank"
            rel="noopener noreferrer"
            style={{
              display: 'inline-block',
              backgroundColor: '#00E5A0',
              color: '#0B0F17',
              fontWeight: 700,
              fontSize: 14,
              padding: '12px 22px',
              borderRadius: 999,
              textDecoration: 'none',
            }}
          >
            Download Android APK (GitHub Releases)
          </a>

          <Link
            href="/privacy"
            style={{
              display: 'inline-block',
              backgroundColor: '#111827',
              border: '1px solid #1F2937',
              color: '#E5E7EB',
              fontWeight: 600,
              fontSize: 14,
              padding: '12px 20px',
              borderRadius: 999,
              textDecoration: 'none',
            }}
          >
            Privacy Policy
          </Link>
        </div>
      </header>

      <section
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
          gap: 16,
          marginBottom: 40,
        }}
      >
        {PILLARS.map((pillar) => (
          <div
            key={pillar.title}
            style={{
              backgroundColor: '#111827',
              border: '1px solid #1F2937',
              borderRadius: 16,
              padding: 22,
            }}
          >
            <div
              style={{
                width: 8,
                height: 8,
                borderRadius: 999,
                backgroundColor: '#00E5A0',
                marginBottom: 12,
              }}
            />
            <h2
              style={{
                fontSize: 17,
                fontWeight: 700,
                margin: '0 0 8px',
                color: '#F9FAFB',
              }}
            >
              {pillar.title}
            </h2>
            <p
              style={{
                fontSize: 14,
                color: '#9CA3AF',
                margin: 0,
                lineHeight: 1.55,
              }}
            >
              {pillar.description}
            </p>
          </div>
        ))}
      </section>

      <footer
        style={{
          borderTop: '1px solid #1F2937',
          paddingTop: 20,
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 12,
          fontSize: 13,
          color: '#6B7280',
        }}
      >
        <div>Data by CoinGecko API</div>
        <nav style={{ display: 'flex', gap: 20 }}>
          <Link href="/privacy" style={{ color: '#9CA3AF', textDecoration: 'none' }}>
            Privacy Policy
          </Link>
          <Link href="/terms" style={{ color: '#9CA3AF', textDecoration: 'none' }}>
            Terms of Service
          </Link>
        </nav>
      </footer>
    </main>
  );
}

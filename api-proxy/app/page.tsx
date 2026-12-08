import Link from 'next/link';

const RELEASES_URL = 'https://github.com/jimmyogb/seeker-pulse/releases';

export default function HomePage() {
  return (
    <main style={{ maxWidth: 820, margin: '0 auto', padding: '48px 24px' }}>
      <header style={{ marginBottom: 40 }}>
        <div
          style={{
            display: 'inline-block',
            padding: '4px 10px',
            borderRadius: 999,
            backgroundColor: 'rgba(20, 241, 149, 0.12)',
            color: '#14F195',
            fontSize: 13,
            fontWeight: 600,
            marginBottom: 12,
          }}
        >
          Solana Seeker Mobile Companion
        </div>
        <h1 style={{ fontSize: 38, margin: '0 0 12px', color: '#FFFFFF' }}>Sonde</h1>
        <p style={{ fontSize: 18, color: '#9FB0C3', margin: 0 }}>
          Non-custodial Solana portfolio guard, 51M+ token X-Ray safety checks, and real-time
          push alerts built for Solana Seeker.
        </p>
      </header>

      <section
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: 16,
          marginBottom: 36,
        }}
      >
        <div
          style={{
            backgroundColor: '#121826',
            border: '1px solid #1F2937',
            borderRadius: 12,
            padding: 20,
          }}
        >
          <h2 style={{ fontSize: 16, margin: '0 0 8px', color: '#FFFFFF' }}>
            Holdings Guard Shield
          </h2>
          <p style={{ fontSize: 14, color: '#9FB0C3', margin: 0 }}>
            Monitors your Solana SPL holdings for thin DEX liquidity, sharp drawdowns, and
            concentrated holder risk.
          </p>
        </div>

        <div
          style={{
            backgroundColor: '#121826',
            border: '1px solid #1F2937',
            borderRadius: 12,
            padding: 20,
          }}
        >
          <h2 style={{ fontSize: 16, margin: '0 0 8px', color: '#FFFFFF' }}>
            Instant Token X-Ray
          </h2>
          <p style={{ fontSize: 14, color: '#9FB0C3', margin: 0 }}>
            Inspect mint/freeze authorities, top-10 holder concentration, pool age, and live
            buy/sell pressure before swapping.
          </p>
        </div>

        <div
          style={{
            backgroundColor: '#121826',
            border: '1px solid #1F2937',
            borderRadius: 12,
            padding: 20,
          }}
        >
          <h2 style={{ fontSize: 16, margin: '0 0 8px', color: '#FFFFFF' }}>
            Real-Time Push Alerts
          </h2>
          <p style={{ fontSize: 14, color: '#9FB0C3', margin: 0 }}>
            Set price, liquidity, or top-holder concentration thresholds with one-tap deep links
            to Mobile Wallet Adapter swaps.
          </p>
        </div>
      </section>

      <section style={{ marginBottom: 40 }}>
        <a
          href={RELEASES_URL}
          target="_blank"
          rel="noopener noreferrer"
          style={{
            display: 'inline-block',
            backgroundColor: '#14F195',
            color: '#0B0F17',
            fontWeight: 700,
            padding: '12px 22px',
            borderRadius: 10,
            textDecoration: 'none',
          }}
        >
          Download Android APK (GitHub Releases)
        </a>
      </section>

      <footer
        style={{
          borderTop: '1px solid #1F2937',
          paddingTop: 20,
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          gap: 12,
          fontSize: 14,
          color: '#9FB0C3',
        }}
      >
        <div>Data by Coingecko API</div>
        <nav style={{ display: 'flex', gap: 20 }}>
          <Link href="/privacy" style={{ color: '#9FB0C3', textDecoration: 'none' }}>
            Privacy Policy
          </Link>
          <Link href="/terms" style={{ color: '#9FB0C3', textDecoration: 'none' }}>
            Terms of Service
          </Link>
        </nav>
      </footer>
    </main>
  );
}

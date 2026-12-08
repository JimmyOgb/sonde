import Link from 'next/link';

export const metadata = {
  title: 'Terms of Service — Sonde',
  description: 'Non-custodial terms of service and risk disclaimer for Sonde.',
};

export default function TermsPage() {
  return (
    <main style={{ maxWidth: 760, margin: '0 auto', padding: '48px 24px' }}>
      <p style={{ marginBottom: 24 }}>
        <Link href="/" style={{ color: '#14F195', textDecoration: 'none' }}>
          ← Back to Sonde
        </Link>
      </p>
      <h1 style={{ fontSize: 32, margin: '0 0 8px', color: '#FFFFFF' }}>Terms of Service</h1>
      <p style={{ color: '#9FB0C3', marginBottom: 32 }}>Last updated: December 8, 2026</p>

      <section style={{ marginBottom: 24 }}>
        <h2 style={{ fontSize: 18, color: '#FFFFFF' }}>1. Non-Custodial Software</h2>
        <p style={{ color: '#C9D4E0' }}>
          Sonde provides read-only portfolio analytics, token risk heuristics, alert delivery, and
          routing interfaces to decentralized liquidity protocols. Sonde does not custody funds,
          execute trades on your behalf, or act as a broker, exchange, or investment advisor.
        </p>
      </section>

      <section style={{ marginBottom: 24 }}>
        <h2 style={{ fontSize: 18, color: '#FFFFFF' }}>2. Informational Risk Indicators</h2>
        <p style={{ color: '#C9D4E0' }}>
          Token X-Ray verdicts, Holdings Guard Shield scores, and market insights are automated
          informational signals derived from on-chain data and CoinGecko API feeds. They are not
          financial advice and do not guarantee token safety or future performance.
        </p>
      </section>

      <section style={{ marginBottom: 24 }}>
        <h2 style={{ fontSize: 18, color: '#FFFFFF' }}>3. User Responsibility</h2>
        <p style={{ color: '#C9D4E0' }}>
          You are solely responsible for verifying transaction details in your Solana Mobile
          Wallet Adapter wallet before signing and for complying with applicable laws in your
          jurisdiction.
        </p>
      </section>
    </main>
  );
}

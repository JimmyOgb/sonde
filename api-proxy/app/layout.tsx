import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Sonde — Solana Seeker Portfolio Guard & Token X-Ray',
  description:
    'Non-custodial Solana Seeker companion for wallet health shields, 51M+ token X-Ray safety checks, push alerts, and MWA swaps.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          backgroundColor: '#0B0F17',
          color: '#E6EDF3',
          fontFamily:
            'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
          lineHeight: 1.6,
        }}
      >
        {children}
      </body>
    </html>
  );
}

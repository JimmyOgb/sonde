import React from 'react'
import { FlexWidget, TextWidget } from 'react-native-android-widget'
import type { WidgetSnapshot } from '../data-access/alert-store'

interface SondeWidgetProps {
  snapshot: WidgetSnapshot | null
}

function formatCompactUsd(val: number): string {
  const sign = val >= 0 ? '+' : '-'
  return `${sign}$${Math.abs(val).toFixed(2)}`
}

export function SondeWidget({ snapshot }: SondeWidgetProps) {
  const totalUsd = snapshot
    ? `$${snapshot.totalValueUsd.toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`
    : 'Connect Wallet'

  const change24h = snapshot?.portfolioChange24hPct ?? 0
  const changeSign = change24h >= 0 ? '+' : ''
  const changeColor = change24h >= 0 ? '#14F195' : '#F87171'

  const healthStatus = snapshot?.healthStatus ?? 'CLEAR'
  const shieldColor =
    healthStatus === 'ALERT'
      ? '#FB7185'
      : healthStatus === 'WATCH'
        ? '#FBBF24'
        : '#14F195'
  const shieldLabel =
    healthStatus === 'ALERT'
      ? `ALERT ${snapshot?.topRiskSymbol ?? ''}`.trim()
      : healthStatus === 'WATCH'
        ? `WATCH ${snapshot?.healthScore ?? 100}`
        : `CLEAR ${snapshot?.healthScore ?? 100}`

  const pnlLine = snapshot
    ? `Realized ${formatCompactUsd(snapshot.realizedPnlUsd)} · Unreal ${formatCompactUsd(snapshot.unrealizedPnlUsd)}`
    : 'Pin SondeWidget · Tap to connect MWA'

  const topMoverText = snapshot?.topMoverSymbol
    ? `Top: ${snapshot.topMoverSymbol} (${(snapshot.topMoverChangePct ?? 0) >= 0 ? '+' : ''}${(snapshot.topMoverChangePct ?? 0).toFixed(2)}%)`
    : 'Tap to open Sonde'

  const badgeAction = snapshot?.topRiskDeepLink ? 'OPEN_URI' : 'OPEN_APP'
  const badgeActionData = snapshot?.topRiskDeepLink
    ? { uri: snapshot.topRiskDeepLink }
    : undefined

  return (
    <FlexWidget
      clickAction="OPEN_APP"
      style={{
        height: 'match_parent',
        width: 'match_parent',
        justifyContent: 'space-between',
        backgroundColor: '#0B0F17',
        borderRadius: 16,
        padding: 14,
      }}
    >
      <FlexWidget
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          width: 'match_parent',
        }}
      >
        <TextWidget
          text={snapshot?.sgtVerified ? 'Sonde · Seeker' : 'Sonde'}
          style={{
            fontSize: 13,
            fontWeight: '700',
            color: '#94A3B8',
          }}
        />
        <FlexWidget
          clickAction={badgeAction}
          clickActionData={badgeActionData}
          style={{
            backgroundColor: '#121722',
            borderRadius: 999,
            paddingHorizontal: 8,
            paddingVertical: 3,
          }}
        >
          <TextWidget
            text={shieldLabel}
            style={{
              fontSize: 11,
              fontWeight: '700',
              color: shieldColor,
            }}
          />
        </FlexWidget>
      </FlexWidget>

      <FlexWidget
        style={{
          flexDirection: 'column',
          width: 'match_parent',
        }}
      >
        <FlexWidget
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            width: 'match_parent',
          }}
        >
          <TextWidget
            text={totalUsd}
            style={{
              fontSize: 22,
              fontWeight: '700',
              color: '#F8FAFC',
            }}
          />
          {snapshot ? (
            <TextWidget
              text={`${changeSign}${change24h.toFixed(2)}% (24h)`}
              style={{
                fontSize: 12,
                fontWeight: '600',
                color: changeColor,
              }}
            />
          ) : null}
        </FlexWidget>
        <TextWidget
          text={pnlLine}
          style={{
            fontSize: 11,
            color: '#8A96AD',
          }}
        />
      </FlexWidget>

      <FlexWidget
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          width: 'match_parent',
        }}
      >
        <TextWidget
          text={topMoverText}
          style={{
            fontSize: 11,
            color: '#CBD5E1',
          }}
        />
        <TextWidget
          text="Data by Coingecko API"
          style={{
            fontSize: 10,
            color: '#64748B',
          }}
        />
      </FlexWidget>
    </FlexWidget>
  )
}

export { SondeWidget as PulseWidget }

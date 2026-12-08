import '../global.css'

import React, { useEffect, useRef } from 'react'
import Ionicons from '@expo/vector-icons/Ionicons'
import * as Linking from 'expo-linking'
import * as Notifications from 'expo-notifications'
import { useRouter } from 'expo-router'
import { Tabs } from 'expo-router/js-tabs'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { AppProviders } from '@/features/core/data-access/app-providers'
import {
  ensureSondeNotificationChannel,
  parseNotificationSwapData,
  parseSondeDeepLink,
  type ParsedSondeRoute,
} from '@/features/pulse/data-access/push-notifications'

export default function Layout() {
  return (
    <AppProviders>
      <DeepLinkAndNotificationBridge />
      <AppTabs />
    </AppProviders>
  )
}

function DeepLinkAndNotificationBridge() {
  const router = useRouter()
  const lastHandledRef = useRef<string | null>(null)
  const lastNotificationResponse = Notifications.useLastNotificationResponse()
  const incomingUrl = Linking.useURL()

  function routeTo(parsed: ParsedSondeRoute | null, dedupeKey: string) {
    if (!parsed || lastHandledRef.current === dedupeKey) return
    lastHandledRef.current = dedupeKey

    if (parsed.type === 'swap') {
      router.replace({
        pathname: '/(wallet)',
        params: {
          swapMint: parsed.mint,
          swapSide: parsed.side ?? 'sell',
          swapReason: parsed.reason ?? '',
          swapSymbol: parsed.symbol ?? 'TOKEN',
        },
      })
    } else if (parsed.type === 'token') {
      router.replace({
        pathname: '/scan',
        params: { mint: parsed.mint },
      })
    }
  }

  useEffect(() => {
    void ensureSondeNotificationChannel()

    const sub = Notifications.addNotificationResponseReceivedListener((response) => {
      const data = response.notification.request.content.data as
        | Record<string, unknown>
        | undefined
      const id = response.notification.request.identifier
      routeTo(parseNotificationSwapData(data), `notif:${id}`)
    })

    return () => sub.remove()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!lastNotificationResponse) return
    const data = lastNotificationResponse.notification.request.content.data as
      | Record<string, unknown>
      | undefined
    const id = lastNotificationResponse.notification.request.identifier
    routeTo(parseNotificationSwapData(data), `cold:${id}`)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastNotificationResponse])

  useEffect(() => {
    if (!incomingUrl) return
    routeTo(parseSondeDeepLink(incomingUrl), `url:${incomingUrl}`)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [incomingUrl])

  return null
}

function AppTabs() {
  const insets = useSafeAreaInsets()
  const bottomPad = Math.max(insets.bottom, 10)

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: '#0B0F17' },
        tabBarActiveTintColor: '#00E5A0',
        tabBarHideOnKeyboard: true,
        tabBarInactiveTintColor: '#6B7280',
        tabBarStyle: {
          backgroundColor: '#0B0F17',
          borderTopColor: '#1F2937',
          borderTopWidth: 1,
          height: 60 + bottomPad,
          paddingBottom: bottomPad,
          paddingTop: 8,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
        },
      }}
    >
      <Tabs.Screen
        name="(wallet)"
        options={{
          tabBarIcon: ({ color, focused, size }) => (
            <Ionicons
              color={color as string}
              name={focused ? 'pie-chart' : 'pie-chart-outline'}
              size={size}
            />
          ),
          title: 'Portfolio',
        }}
      />
      <Tabs.Screen
        name="alerts"
        options={{
          tabBarIcon: ({ color, focused, size }) => (
            <Ionicons
              color={color as string}
              name={focused ? 'notifications' : 'notifications-outline'}
              size={size}
            />
          ),
          title: 'Alerts',
        }}
      />
      <Tabs.Screen
        name="scan"
        options={{
          tabBarIcon: ({ color, focused, size }) => (
            <Ionicons
              color={color as string}
              name={focused ? 'scan' : 'scan-outline'}
              size={size}
            />
          ),
          title: 'Token X-Ray',
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          tabBarIcon: ({ color, focused, size }) => (
            <Ionicons
              color={color as string}
              name={focused ? 'settings' : 'settings-outline'}
              size={size}
            />
          ),
          title: 'Settings',
        }}
      />
      <Tabs.Screen name="tools" options={{ href: null }} />
    </Tabs>
  )
}

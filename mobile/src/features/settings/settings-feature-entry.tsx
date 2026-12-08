import Constants from 'expo-constants'
import Ionicons from '@expo/vector-icons/Ionicons'
import { Link } from 'expo-router'
import { Card } from 'heroui-native/card'
import { Linking, Pressable, Text, View } from 'react-native'

import { API_BASE_URL } from '@/features/pulse/data-access/api-client'
import { useTheme } from '@/features/shell/data-access/use-theme'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
import { ShellUiThemeSwitcher } from '@/features/shell/ui/shell-ui-theme-switcher'
import packageJson from '../../../package.json'

export function SettingsFeatureEntry() {
  const { tintColor } = useTheme()
  const appName = Constants.expoConfig?.name ?? 'Sonde'
  const appVersion = packageJson.version

  return (
    <ShellUiPage contentClassName="flex-1 justify-between gap-0">
      <View className="gap-4">
        <Link asChild href="/settings/cluster">
          <Pressable accessibilityRole="button">
            <Card className="gap-2 p-5">
              <View className="flex-row items-center gap-2">
                <Ionicons color={tintColor} name="server-outline" size={22} />
                <Card.Title className="flex-1 text-xl font-bold">Cluster</Card.Title>
                <Ionicons color={tintColor} name="chevron-forward" size={18} />
              </View>
              <Card.Description className="leading-relaxed">RPC and wallet authorization target.</Card.Description>
            </Card>
          </Pressable>
        </Link>
        <ShellUiThemeSwitcher />
        <Pressable
          accessibilityRole="link"
          onPress={() => void Linking.openURL(`${API_BASE_URL}/privacy`)}
        >
          <Card className="gap-1 p-4">
            <View className="flex-row items-center justify-between">
              <Text className="text-base font-semibold text-foreground">Privacy Policy</Text>
              <Ionicons color={tintColor} name="open-outline" size={18} />
            </View>
            <Text className="text-xs text-muted">Non-custodial telemetry & push alert disclosure</Text>
          </Card>
        </Pressable>
        <Pressable
          accessibilityRole="link"
          onPress={() => void Linking.openURL(`${API_BASE_URL}/terms`)}
        >
          <Card className="gap-1 p-4">
            <View className="flex-row items-center justify-between">
              <Text className="text-base font-semibold text-foreground">Terms of Service</Text>
              <Ionicons color={tintColor} name="open-outline" size={18} />
            </View>
            <Text className="text-xs text-muted">Non-custodial software terms & risk disclaimer</Text>
          </Card>
        </Pressable>
      </View>
      <View className="py-3 items-center gap-1">
        <Text className="text-center text-xs text-muted">Data by Coingecko API</Text>
        <Text className="text-center text-muted">{`${appName} v${appVersion}`}</Text>
      </View>
    </ShellUiPage>
  )
}

import React, { useState } from 'react'
import { Image, Text, View } from 'react-native'

interface TokenLogoProps {
  uri?: string | null
  symbol?: string | null
  size?: number
}

export function TokenLogo({ uri, symbol, size = 32 }: TokenLogoProps) {
  const [failed, setFailed] = useState(false)
  const label = (symbol || '?').trim().slice(0, 2).toUpperCase()
  const showImage = Boolean(uri) && !failed

  if (showImage && uri) {
    return (
      <Image
        source={{ uri }}
        onError={() => setFailed(true)}
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: '#1F2937',
        }}
      />
    )
  }

  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: '#1F2937',
        borderWidth: 1,
        borderColor: '#374151',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text
        style={{
          color: '#00E5A0',
          fontSize: Math.max(10, Math.round(size * 0.36)),
          fontWeight: '700',
        }}
      >
        {label}
      </Text>
    </View>
  )
}

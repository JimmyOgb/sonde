import React, { useEffect, useState } from 'react'
import { ActivityIndicator, Modal, Pressable, Text, TextInput, View } from 'react-native'
import { getBase58Decoder, getBase64Encoder, getTransactionDecoder } from '@solana/kit'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import * as Haptics from 'expo-haptics'
import {
  buildJupiterSwapOrder,
  LIVE_DEMO_WALLET,
  sanitizeSolanaError,
  SOL_MINT,
  type SwapOrderResponse,
  USDC_MINT,
} from '../data-access/api-client'

const TABULAR = { fontVariant: ['tabular-nums'] as ('tabular-nums')[] }

interface SwapOrderModalProps {
  visible: boolean
  onClose: () => void
  outputMint: string
  outputSymbol: string
  side?: 'buy' | 'sell'
  reason?: string
  decimals?: number
  initialSolAmount?: string
}

export function SwapOrderModal({
  visible,
  onClose,
  outputMint,
  outputSymbol,
  side = 'buy',
  reason,
  decimals = 6,
  initialSolAmount,
}: SwapOrderModalProps) {
  const { account, chain, client, connect, signAndSendTransaction } = useMobileWallet()
  const isSell = side === 'sell' && outputMint !== SOL_MINT
  const defaultAmount = initialSolAmount ?? (isSell ? '10' : '0.05')
  const [amountInput, setAmountInput] = useState(defaultAmount)
  const [quote, setQuote] = useState<SwapOrderResponse | null>(null)
  const [loadingQuote, setLoadingQuote] = useState(false)
  const [signing, setSigning] = useState(false)
  const [txSignature, setTxSignature] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const inputMint = isSell ? outputMint : SOL_MINT
  const jupOutputMint = isSell ? USDC_MINT : outputMint
  const inputDecimals = isSell ? decimals : 9
  const inputUnitLabel = isSell ? outputSymbol : 'SOL'

  useEffect(() => {
    if (!visible) return
    setAmountInput(initialSolAmount ?? (isSell ? '10' : '0.05'))
    setTxSignature(null)
    setError(null)
    setQuote(null)
  }, [visible, outputMint, isSell, initialSolAmount])

  function computeBaseUnits(): string | null {
    const parsed = Number(amountInput)
    if (!Number.isFinite(parsed) || parsed <= 0) return null
    return String(Math.max(1, Math.round(parsed * 10 ** inputDecimals)))
  }

  async function handleFetchQuote() {
    setError(null)
    setTxSignature(null)
    const baseUnits = computeBaseUnits()
    if (!baseUnits) {
      setError(`Enter a valid ${inputUnitLabel} amount > 0`)
      return
    }

    const userPublicKey = account?.address?.toString() || LIVE_DEMO_WALLET
    setLoadingQuote(true)
    try {
      const order = await buildJupiterSwapOrder({
        inputMint,
        outputMint: jupOutputMint,
        amount: baseUnits,
        userPublicKey,
        slippageBps: 50,
      })
      setQuote(order)
    } catch (e) {
      setError(sanitizeSolanaError(e))
    } finally {
      setLoadingQuote(false)
    }
  }

  useEffect(() => {
    if (visible && outputMint) {
      void handleFetchQuote()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, outputMint, side])

  async function handleSwapSign() {
    setError(null)
    try {
      const activeAccount = account ?? (await connect())
      if (!activeAccount) {
        setError('Connect a Solana wallet first')
        return
      }

      const baseUnits = computeBaseUnits()
      if (!baseUnits) {
        setError(`Enter a valid ${inputUnitLabel} amount > 0`)
        return
      }

      setSigning(true)
      const order = await buildJupiterSwapOrder({
        inputMint,
        outputMint: jupOutputMint,
        amount: baseUnits,
        userPublicKey: activeAccount.address.toString(),
        slippageBps: 50,
      })
      setQuote(order)

      const txBytes = getBase64Encoder().encode(order.swapTransaction)
      const transaction = getTransactionDecoder().decode(txBytes)
      const {
        context: { slot: minContextSlot },
      } = await client.rpc.getLatestBlockhash({ commitment: 'confirmed' }).send()

      const sigBytes = await signAndSendTransaction(transaction, minContextSlot)
      const sig = getBase58Decoder().decode(sigBytes)
      setTxSignature(sig)
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
    } catch (e) {
      setError(sanitizeSolanaError(e))
    } finally {
      setSigning(false)
    }
  }

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View className="flex-1 justify-end bg-black/75">
        <View className="rounded-t-3xl bg-[#121722] p-6 border-t border-[#1E2638]">
          <View className="flex-row items-center justify-between mb-3">
            <Text className="text-xl font-bold text-[#F8FAFC]">
              {isSell ? `1-Tap Exit ${outputSymbol}` : '1-Tap Jupiter Swap'}
            </Text>
            <Pressable
              onPress={onClose}
              className="px-3.5 py-1.5 rounded-full bg-[#090C12] border border-[#1E2638]"
            >
              <Text className="text-[#8A96AD] font-semibold text-xs">Close</Text>
            </Pressable>
          </View>

          {reason ? (
            <View className="bg-[#FFB020]/15 border border-[#FFB020]/40 rounded-xl px-3 py-2 mb-3">
              <Text className="text-[#FFB020] text-xs font-semibold">
                Triggered by {reason.replace(/_/g, ' ')}
              </Text>
            </View>
          ) : null}

          <Text className="text-[#8A96AD] text-xs mb-3">
            {isSell ? `${outputSymbol} → USDC` : `SOL → ${outputSymbol}`} ({outputMint.slice(0, 6)}...
            {outputMint.slice(-4)}) • {chain}
          </Text>

          <View className="bg-[#090C12] border border-[#1E2638] rounded-2xl p-4 mb-3">
            <Text className="text-[#8A96AD] text-xs mb-1">
              Pay Amount ({inputUnitLabel})
            </Text>
            <View className="flex-row items-center justify-between">
              <TextInput
                value={amountInput}
                onChangeText={setAmountInput}
                keyboardType="decimal-pad"
                className="text-[#F8FAFC] text-2xl font-bold flex-1"
                style={TABULAR}
                placeholder={defaultAmount}
                placeholderTextColor="#64748B"
              />
              <Pressable
                onPress={() => void handleFetchQuote()}
                className="bg-[#121722] border border-[#1E2638] px-3 py-2 rounded-full"
              >
                <Text className="text-[#00F0FF] font-semibold text-xs">Refresh Quote</Text>
              </Pressable>
            </View>
          </View>

          {loadingQuote ? (
            <View className="py-4 items-center">
              <ActivityIndicator color="#00F0FF" />
              <Text className="text-[#8A96AD] text-xs mt-2">Fetching live Jupiter quote...</Text>
            </View>
          ) : quote ? (
            <View className="bg-[#090C12] rounded-2xl p-4 mb-4 border border-[#1E2638]">
              <View className="flex-row justify-between mb-1.5">
                <Text className="text-[#8A96AD] text-xs">Estimated Output (base units)</Text>
                <Text className="text-[#F8FAFC] font-semibold text-xs" style={TABULAR}>
                  {quote.outAmount}
                </Text>
              </View>
              <View className="flex-row justify-between mb-1.5">
                <Text className="text-[#8A96AD] text-xs">Price Impact</Text>
                <Text className="text-[#00E599] font-semibold text-xs" style={TABULAR}>
                  {Number(quote.priceImpactPct || 0).toFixed(4)}%
                </Text>
              </View>
              <View className="flex-row justify-between">
                <Text className="text-[#8A96AD] text-xs">Slippage</Text>
                <Text className="text-[#F8FAFC] text-xs" style={TABULAR}>
                  {quote.slippageBps / 100}%
                </Text>
              </View>
            </View>
          ) : null}

          {error ? (
            <View className="bg-[#090C12] border border-[#FF4D6A]/40 rounded-xl p-3 mb-3">
              <Text className="text-[#FF4D6A] text-xs">{error}</Text>
            </View>
          ) : null}

          {txSignature ? (
            <View className="bg-[#090C12] border border-[#00E599]/40 rounded-xl p-3 mb-3">
              <Text className="text-[#00E599] font-semibold text-xs">Swap Submitted!</Text>
              <Text className="text-[#F8FAFC] text-xs mt-1" selectable>
                {txSignature}
              </Text>
            </View>
          ) : null}

          <Pressable
            onPress={() => void handleSwapSign()}
            disabled={signing || loadingQuote}
            className={`rounded-full py-4 items-center ${
              signing ? 'bg-[#00E5A0]/60' : isSell ? 'bg-[#FB7185]' : 'bg-[#00E5A0]'
            }`}
          >
            <Text className="text-[#0B0F17] font-bold text-sm">
              {signing
                ? 'Signing in Wallet...'
                : account
                  ? isSell
                    ? `Confirm 1-Tap Sell ${outputSymbol} → USDC`
                    : `Confirm 1-Tap Buy ${outputSymbol}`
                  : 'Connect Wallet & Swap'}
            </Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  )
}

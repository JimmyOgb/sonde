import { randomUUID } from 'node:crypto';
import { NextRequest } from 'next/server';
import { isValidExpoPushToken } from '@/lib/expo-push';
import { ATTRIBUTION, jsonError, jsonOk } from '@/lib/http';
import {
  type AlertSwapSide,
  type AlertTriggerType,
  deleteAlert,
  listAlertsForToken,
  type StoredAlert,
  upsertAlert,
} from '@/lib/redis';
import { isValidSolanaPubkey } from '@/lib/solana';

const VALID_TRIGGER_TYPES = new Set<AlertTriggerType>([
  'price_above',
  'price_below',
  'liquidity_below',
  'top_holder_above',
]);
const VALID_SWAP_SIDES = new Set<AlertSwapSide>(['buy', 'sell']);

export async function GET(req: NextRequest) {
  const pushToken = (req.nextUrl.searchParams.get('pushToken') ?? '').trim();
  if (!isValidExpoPushToken(pushToken)) {
    return jsonError(400, 'Invalid or missing Expo pushToken');
  }

  try {
    const alerts = await listAlertsForToken(pushToken);
    return jsonOk({ alerts, attribution: ATTRIBUTION }, false);
  } catch (err) {
    return jsonError(500, err instanceof Error ? err.message : 'Failed to list alerts');
  }
}

export async function POST(req: NextRequest) {
  let body: Partial<StoredAlert>;
  try {
    body = (await req.json()) as Partial<StoredAlert>;
  } catch {
    return jsonError(400, 'Invalid JSON body');
  }

  const pushToken = typeof body.pushToken === 'string' ? body.pushToken.trim() : '';
  if (!isValidExpoPushToken(pushToken)) {
    return jsonError(400, 'Invalid Expo pushToken');
  }

  const walletAddress =
    typeof body.walletAddress === 'string' ? body.walletAddress.trim() : '';
  if (walletAddress && !isValidSolanaPubkey(walletAddress)) {
    return jsonError(400, 'Invalid walletAddress');
  }

  const mint = typeof body.mint === 'string' ? body.mint.trim() : '';
  if (!isValidSolanaPubkey(mint)) {
    return jsonError(400, 'Invalid Solana token mint');
  }

  const symbol =
    typeof body.symbol === 'string' && body.symbol.trim().length > 0
      ? body.symbol.trim().slice(0, 20)
      : 'TOKEN';

  if (!body.triggerType || !VALID_TRIGGER_TYPES.has(body.triggerType)) {
    return jsonError(400, 'Invalid triggerType');
  }

  const threshold = Number(body.threshold);
  if (!Number.isFinite(threshold) || threshold < 0) {
    return jsonError(400, 'threshold must be a non-negative finite number');
  }

  const swapSide: AlertSwapSide =
    body.swapSide && VALID_SWAP_SIDES.has(body.swapSide) ? body.swapSide : 'sell';

  const rawCooldown = Number(body.cooldownMinutes ?? 15);
  const cooldownMinutes = Number.isFinite(rawCooldown)
    ? Math.min(1440, Math.max(1, Math.round(rawCooldown)))
    : 15;

  const now = new Date().toISOString();
  const id =
    typeof body.id === 'string' && body.id.trim().length > 0
      ? body.id.trim().slice(0, 64)
      : randomUUID();

  const alert: StoredAlert = {
    id,
    pushToken,
    walletAddress,
    mint,
    symbol,
    triggerType: body.triggerType,
    threshold,
    swapSide,
    cooldownMinutes,
    cooldownUntil: 0,
    createdAt: now,
    updatedAt: now,
  };

  try {
    await upsertAlert(alert);
    return jsonOk({ alert, attribution: ATTRIBUTION }, false);
  } catch (err) {
    return jsonError(500, err instanceof Error ? err.message : 'Failed to save alert');
  }
}

export async function DELETE(req: NextRequest) {
  const pushToken = (req.nextUrl.searchParams.get('pushToken') ?? '').trim();
  const id = (req.nextUrl.searchParams.get('id') ?? '').trim();

  if (!isValidExpoPushToken(pushToken)) {
    return jsonError(400, 'Invalid or missing Expo pushToken');
  }
  if (!id) {
    return jsonError(400, 'Missing alert id');
  }

  try {
    const deleted = await deleteAlert(pushToken, id);
    return jsonOk({ deleted, id, attribution: ATTRIBUTION }, false);
  } catch (err) {
    return jsonError(500, err instanceof Error ? err.message : 'Failed to delete alert');
  }
}

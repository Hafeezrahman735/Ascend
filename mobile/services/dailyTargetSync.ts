import AsyncStorage from '@react-native-async-storage/async-storage';
import { api, type ApiResponse } from './api';
import { fetchMe, invalidateMe } from './me';
import { useTimerStore } from '../stores/timerStore';
import {
  DEFAULT_DAILY_TARGET_MINUTES, resolveDailyTarget, targetToKeepOnSignOut,
} from '../lib/dailyTarget';
import { log } from '../lib/log';

/**
 * The daily target, kept with the account (beta plan, Phase 3b).
 *
 * The phone's timer settings still hold the value the screens read; the
 * server is the truth. The rule for which side wins is lib/dailyTarget.ts.
 *
 * - syncDailyTarget: after sign-in or launch, once the timer settings have
 *   been read from disk, so that read can never overwrite the merged value.
 * - setDailyTarget: a user edit. Saved on the phone at once, then sent.
 * - retryDailyTarget: on coming to the foreground, sends an edit that could
 *   not be sent (offline, timeout, server error).
 * - handOffDailyTarget: on sign-out. An unsent value is kept for that account,
 *   and the phone resets to the default so the next account starts clean.
 *
 * Per-account keys, since the timer settings are per phone.
 */

const pendingKey = (userId: string) => `dailyTarget:pending:${userId}`;
const migratedKey = (userId: string) => `dailyTarget:migrated:${userId}`;

async function readPending(userId: string): Promise<number | null> {
  const raw = await AsyncStorage.getItem(pendingKey(userId));
  const minutes = raw === null ? NaN : Number(raw);
  return Number.isFinite(minutes) ? minutes : null;
}

const isMigrated = async (userId: string) => (await AsyncStorage.getItem(migratedKey(userId))) === '1';

/** A failure worth trying again: the request never got a real answer. */
function isRetryable(response: ApiResponse<unknown>): boolean {
  return response.errorKind === 'offline' || response.errorKind === 'timeout' || response.errorKind === 'server';
}

/**
 * One send at a time, in order: Settings' stepper sends on every tap, and two
 * requests racing could leave the server on the older value.
 */
let queue: Promise<void> = Promise.resolve();
function send(userId: string, minutes: number): Promise<void> {
  queue = queue.then(() => sendNow(userId, minutes), () => sendNow(userId, minutes));
  return queue;
}

/** Sends a target, and records what happened so it is retried only when worth it. */
async function sendNow(userId: string, minutes: number): Promise<void> {
  const response = await api.patch('/auth/me/profile', { dailyFocusMinutes: minutes });
  if (response.success) {
    await AsyncStorage.removeItem(pendingKey(userId));
    await AsyncStorage.setItem(migratedKey(userId), '1');
    invalidateMe(); // a later launch must not read the old value back
    return;
  }
  if (isRetryable(response)) {
    await AsyncStorage.setItem(pendingKey(userId), String(minutes));
    return;
  }
  // Refused (an older server, a bad value): drop it, keep the phone's value.
  // `migrated` stays unset, so the move is tried again after the release.
  await AsyncStorage.removeItem(pendingKey(userId));
  log(`[dailyTarget] save refused: ${response.error ?? 'unknown error'}`);
}

/** Brings the phone and the account into line. Call after the timer settings are hydrated. */
export async function syncDailyTarget(userId: string): Promise<void> {
  try {
    const me = await fetchMe<{ dailyFocusMinutes?: number | null }>();
    // Offline: leave everything as it is; the next launch tries again.
    if (!me.success || !me.data) return;
    const [pending, migrated] = await Promise.all([readPending(userId), isMigrated(userId)]);
    const { apply, push } = resolveDailyTarget({
      server: me.data.dailyFocusMinutes ?? null,
      local: useTimerStore.getState().settings.dailyFocusMinutes,
      pending,
      migrated,
    });
    if (apply !== null) useTimerStore.getState().setDailyFocusMinutes(apply);
    if (push !== null) await send(userId, push);
  } catch (err) {
    log(`[dailyTarget] sync failed: ${String(err)}`);
  }
}

/** A user edit: on the phone now, on the account as soon as it can be sent. */
export async function setDailyTarget(userId: string | undefined, minutes: number): Promise<void> {
  useTimerStore.getState().setDailyFocusMinutes(minutes);
  if (!userId) return;
  const saved = useTimerStore.getState().settings.dailyFocusMinutes; // clamped
  try {
    // Written first, so the edit survives the app closing mid-request.
    await AsyncStorage.setItem(pendingKey(userId), String(saved));
    await send(userId, saved);
  } catch (err) {
    log(`[dailyTarget] save failed: ${String(err)}`);
  }
}

/** Sends an edit left over from earlier, if there is one. */
export async function retryDailyTarget(userId: string): Promise<void> {
  try {
    const pending = await readPending(userId);
    if (pending !== null) await send(userId, pending);
  } catch (err) {
    log(`[dailyTarget] retry failed: ${String(err)}`);
  }
}

/** On sign-out: keep an unsent value for this account, then reset the phone. */
export async function handOffDailyTarget(userId: string): Promise<void> {
  try {
    const [pending, migrated] = await Promise.all([readPending(userId), isMigrated(userId)]);
    const keep = targetToKeepOnSignOut({
      local: useTimerStore.getState().settings.dailyFocusMinutes,
      pending,
      migrated,
    });
    if (keep !== null) await AsyncStorage.setItem(pendingKey(userId), String(keep));
  } catch (err) {
    log(`[dailyTarget] sign-out hand-off failed: ${String(err)}`);
  }
  useTimerStore.getState().setDailyFocusMinutes(DEFAULT_DAILY_TARGET_MINUTES);
}

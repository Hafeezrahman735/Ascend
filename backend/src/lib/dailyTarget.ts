/**
 * The daily focus target's bounds on the server. They must equal the app's
 * (mobile/lib/dailyTarget.ts); dailyTarget.test.ts reads that file and fails
 * if the two drift, without importing across packages.
 */

export const GOAL_MIN_MINUTES = 15;
export const GOAL_MAX_MINUTES = 480;

export type DailyTargetErrorCode = 'DAILY_TARGET_INVALID' | 'DAILY_TARGET_OUT_OF_RANGE';

/** Why a sent target is refused, or null when it is a whole number in bounds. */
export function dailyTargetError(value: unknown): { code: DailyTargetErrorCode; message: string } | null {
  if (typeof value !== 'number' || !Number.isInteger(value)) {
    return { code: 'DAILY_TARGET_INVALID', message: 'dailyFocusMinutes must be a whole number of minutes' };
  }
  if (value < GOAL_MIN_MINUTES || value > GOAL_MAX_MINUTES) {
    return {
      code: 'DAILY_TARGET_OUT_OF_RANGE',
      message: `dailyFocusMinutes must be from ${GOAL_MIN_MINUTES} to ${GOAL_MAX_MINUTES}`,
    };
  }
  return null;
}

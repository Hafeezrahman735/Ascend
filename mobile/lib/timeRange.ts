/**
 * Committing a start/end time picked on a wheel.
 *
 * The iOS spinner reports every scroll, not just the final value. The time
 * pickers used to save on each report and, on the first one, derive an end, so
 * half a scroll of the hour wheel turned into a saved start and a guessed end
 * before the user had finished. Now the wheel only moves a draft, and these
 * functions run when Done is pressed (or Android's dialog returns a time).
 *
 * Pure, so the vitest config can reach it without react-native.
 */

/** The last minute of the day; a range never runs past midnight. */
export const LAST_MINUTE = 1439;

/** Used for the end when a task has no estimated focus time. */
export const DEFAULT_RANGE_MINUTES = 60;

export interface TimeRange {
  start: number;
  end: number;
}

/**
 * The range after the start is committed.
 *
 * The end comes from the estimated focus time, so the block is as long as the
 * work. With no estimate it keeps the range's current length, or an hour for a
 * new one. The end picker opens next, so the user can still change it.
 */
export function commitStart(
  start: number,
  current: { start: number | null; end: number | null },
  estimatedMinutes: number,
): TimeRange {
  const currentLength = current.start !== null && current.end !== null && current.end > current.start
    ? current.end - current.start
    : null;
  const length = estimatedMinutes > 0 ? estimatedMinutes : currentLength ?? DEFAULT_RANGE_MINUTES;
  return { start, end: Math.min(LAST_MINUTE, start + length) };
}

/** Minutes from midnight of a picked time. */
export function minutesOf(date: Date): number {
  return date.getHours() * 60 + date.getMinutes();
}

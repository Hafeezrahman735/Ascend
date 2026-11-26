import type { WorkBlock } from '../types';
import { getLocalDateString } from '../utils/date';

/**
 * Rules for the sign-up's "Plan your first task" screen (onboarding3), the
 * evening switch to tomorrow that the empty states share, and the one-time
 * prompts after the first and third focus sessions.
 *
 * Beta plan, Phase 4 (docs/designs/beta-readiness.md, "Gate overrides,
 * revision 2"). Pure, so vitest reaches it without react-native.
 */

/** The estimate chips, in minutes. The user's session length is added. */
export const ESTIMATE_CHIPS = [25, 50, 90] as const;

/** From this hour, "Tomorrow" is the suggested day. */
export const EVENING_HOUR = 21;

/** From this hour, a block today is no longer offered. */
export const LAST_TODAY_HOUR = 23;

const QUARTER = 15;
const LAST_MINUTE = 1439;

export type PlanDay = 'today' | 'tomorrow';

/** The chips to show: the fixed three plus the user's length, sorted. */
export function estimateChoices(sessionMinutes: number): number[] {
  const all = new Set<number>([...ESTIMATE_CHIPS, sessionMinutes]);
  return [...all].filter((m) => m > 0).sort((a, b) => a - b);
}

/** The day suggested first: today until 21:00, then tomorrow. */
export function suggestedDay(now: Date): PlanDay {
  return now.getHours() >= EVENING_HOUR ? 'tomorrow' : 'today';
}

/** Whether "Today" can still be chosen: until 23:00. */
export function todayAvailable(now: Date): boolean {
  return now.getHours() < LAST_TODAY_HOUR;
}

function tomorrowKey(now: Date): string {
  return getLocalDateString(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1));
}

/**
 * The work block saved with the first task.
 *
 * Today: from the current quarter hour, rounded down, so the session the user
 * starts next overlaps the plan, for the estimate (capped at 23:59). Tomorrow:
 * that day, any time, since no time has been chosen.
 */
export function firstTaskBlock(day: PlanDay, estimateMinutes: number, now: Date): WorkBlock {
  if (day === 'tomorrow') return { date: tomorrowKey(now), startMinutes: null, endMinutes: null };
  const minutes = now.getHours() * 60 + now.getMinutes();
  const start = Math.floor(minutes / QUARTER) * QUARTER;
  return {
    date: getLocalDateString(now),
    startMinutes: start,
    endMinutes: Math.min(LAST_MINUTE, start + estimateMinutes),
  };
}

function clock(minutes: number): string {
  return new Date(2000, 0, 1, Math.floor(minutes / 60), minutes % 60)
    .toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

/** The preview under the day choice: "Today 2:00 PM–2:25 PM", "Tomorrow, any time". */
export function blockPreview(block: WorkBlock, now: Date): string {
  const day = block.date === getLocalDateString(now) ? 'Today' : 'Tomorrow';
  if (block.startMinutes === null || block.endMinutes === null) return `${day}, any time`;
  return `${day} ${clock(block.startMinutes)}–${clock(block.endMinutes)}`;
}

// ── After a focus session ─────────────────────────────────────

/** Once-only flags, kept per user on the phone under `onboarding:<userId>`. */
export interface OnboardingFlags {
  calendarOfferShown: boolean;
  feedbackPromptShown: boolean;
}

export const NO_FLAGS: OnboardingFlags = { calendarOfferShown: false, feedbackPromptShown: false };

export type PostSessionPrompt = 'calendar' | 'feedback' | null;

/**
 * Which one-time prompt the Focus screen shows after a session, if any.
 *
 * First session: "See it on your calendar", the moment the plan and the
 * work meet. Skipped without a work block that day, so it never shows a
 * session with no plan. Third session: "Anything confusing so far?".
 * Exact counts, so an account that is already past them never sees either.
 */
export function postSessionPrompt(input: {
  totalSessions: number;
  flags: OnboardingFlags;
  hasBlockToday: boolean;
}): PostSessionPrompt {
  const { totalSessions, flags, hasBlockToday } = input;
  if (totalSessions === 1 && !flags.calendarOfferShown && hasBlockToday) return 'calendar';
  if (totalSessions === 3 && !flags.feedbackPromptShown) return 'feedback';
  return null;
}

/**
 * The block an empty state's "Plan a task" opens the form with: any time on
 * the suggested day, so after 21:00 it plans tomorrow. The form sets times.
 */
export function suggestedDayBlock(now: Date): WorkBlock {
  const date = suggestedDay(now) === 'today' ? getLocalDateString(now) : tomorrowKey(now);
  return { date, startMinutes: null, endMinutes: null };
}

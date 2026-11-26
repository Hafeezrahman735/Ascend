import { describe, expect, it } from 'vitest';
import {
  NO_FLAGS,
  blockPreview,
  estimateChoices,
  firstTaskBlock,
  postSessionPrompt,
  suggestedDay,
  suggestedDayBlock,
  todayAvailable,
} from './onboarding';

const at = (h: number, m: number, day = 25) => new Date(2026, 10, day, h, m);

describe('estimateChoices', () => {
  it('adds the user’s session length when it is not a chip', () => {
    expect(estimateChoices(40)).toEqual([25, 40, 50, 90]);
  });

  it('does not repeat a length that is already a chip', () => {
    expect(estimateChoices(25)).toEqual([25, 50, 90]);
  });
});

describe('suggestedDay and todayAvailable', () => {
  it('suggests today until 21:00, then tomorrow', () => {
    expect(suggestedDay(at(20, 59))).toBe('today');
    expect(suggestedDay(at(21, 0))).toBe('tomorrow');
  });

  it('keeps today available until 23:00', () => {
    expect(todayAvailable(at(22, 59))).toBe(true);
    expect(todayAvailable(at(23, 0))).toBe(false);
  });
});

describe('firstTaskBlock', () => {
  it('starts today at the current quarter hour, rounded down', () => {
    expect(firstTaskBlock('today', 25, at(20, 44))).toEqual({ date: '2026-11-25', startMinutes: 1230, endMinutes: 1255 });
    expect(firstTaskBlock('today', 25, at(20, 46))).toEqual({ date: '2026-11-25', startMinutes: 1245, endMinutes: 1270 });
    expect(firstTaskBlock('today', 50, at(20, 59))).toEqual({ date: '2026-11-25', startMinutes: 1245, endMinutes: 1295 });
    expect(firstTaskBlock('today', 25, at(21, 0))).toEqual({ date: '2026-11-25', startMinutes: 1260, endMinutes: 1285 });
  });

  it('never runs past the end of the day', () => {
    expect(firstTaskBlock('today', 90, at(22, 50)).endMinutes).toBe(1439);
  });

  it('makes tomorrow’s block untimed', () => {
    expect(firstTaskBlock('tomorrow', 50, at(21, 30))).toEqual({ date: '2026-11-26', startMinutes: null, endMinutes: null });
  });

  it('names the right day across a DST change', () => {
    // US clocks fall back on 1 Nov 2026; the local day is what counts.
    expect(firstTaskBlock('tomorrow', 25, new Date(2026, 9, 31, 22, 0)).date).toBe('2026-11-01');
    expect(firstTaskBlock('today', 25, new Date(2026, 10, 1, 9, 10))).toEqual({ date: '2026-11-01', startMinutes: 540, endMinutes: 565 });
  });
});

describe('blockPreview', () => {
  it('says the day, and the times or "any time"', () => {
    const now = at(14, 5);
    const today = firstTaskBlock('today', 25, now);
    expect(blockPreview(today, now)).toMatch(/^Today .+–.+$/);
    expect(blockPreview(firstTaskBlock('tomorrow', 25, now), now)).toBe('Tomorrow, any time');
  });
});

describe('postSessionPrompt', () => {
  it('offers the calendar after the first session, when that day has a plan', () => {
    expect(postSessionPrompt({ totalSessions: 1, flags: NO_FLAGS, hasBlockToday: true })).toBe('calendar');
    expect(postSessionPrompt({ totalSessions: 1, flags: NO_FLAGS, hasBlockToday: false })).toBeNull();
  });

  it('asks for feedback after the third session', () => {
    expect(postSessionPrompt({ totalSessions: 3, flags: NO_FLAGS, hasBlockToday: false })).toBe('feedback');
  });

  it('shows each once, and never to an account past the count', () => {
    expect(postSessionPrompt({ totalSessions: 1, flags: { ...NO_FLAGS, calendarOfferShown: true }, hasBlockToday: true })).toBeNull();
    expect(postSessionPrompt({ totalSessions: 3, flags: { ...NO_FLAGS, feedbackPromptShown: true }, hasBlockToday: true })).toBeNull();
    expect(postSessionPrompt({ totalSessions: 2, flags: NO_FLAGS, hasBlockToday: true })).toBeNull();
    expect(postSessionPrompt({ totalSessions: 40, flags: NO_FLAGS, hasBlockToday: true })).toBeNull();
  });
});

describe('suggestedDayBlock', () => {
  it('is any time today until 21:00, then tomorrow', () => {
    expect(suggestedDayBlock(at(20, 59))).toEqual({ date: '2026-11-25', startMinutes: null, endMinutes: null });
    expect(suggestedDayBlock(at(21, 0))).toEqual({ date: '2026-11-26', startMinutes: null, endMinutes: null });
  });
});

import { describe, expect, it } from 'vitest';
import {
  NO_FLAGS,
  blockPreview,
  earliestStart,
  estimateChoices,
  firstTaskBlock,
  parseCustomMinutes,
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

describe('earliestStart', () => {
  it('is five minutes from now, rounded up to the next five', () => {
    expect(earliestStart(at(15, 28))).toBe(935); // 3:35 PM
    expect(earliestStart(at(15, 30))).toBe(935);
    expect(earliestStart(at(15, 31))).toBe(940);
    expect(earliestStart(at(20, 59))).toBe(1265);
  });

  it('never runs past the end of the day', () => {
    expect(earliestStart(at(23, 58))).toBe(1439);
  });
});

describe('firstTaskBlock', () => {
  it('starts today at the earliest start, never in the past', () => {
    // The device check: at 3:28 the plan said 3:15. It now says 3:35.
    expect(firstTaskBlock('today', 25, at(15, 28))).toEqual({ date: '2026-11-25', startMinutes: 935, endMinutes: 960 });
    expect(firstTaskBlock('today', 50, at(20, 59))).toEqual({ date: '2026-11-25', startMinutes: 1265, endMinutes: 1315 });
  });

  it('uses a picked start today, but not one before the earliest', () => {
    expect(firstTaskBlock('today', 25, at(15, 28), 1020)).toEqual({ date: '2026-11-25', startMinutes: 1020, endMinutes: 1045 });
    expect(firstTaskBlock('today', 25, at(15, 28), 930).startMinutes).toBe(935);
    expect(firstTaskBlock('today', 25, at(15, 28), 900).startMinutes).toBe(935);
  });

  it('never runs past the end of the day', () => {
    expect(firstTaskBlock('today', 90, at(22, 50)).endMinutes).toBe(1439);
    expect(firstTaskBlock('tomorrow', 90, at(21, 0), 1400).endMinutes).toBe(1439);
  });

  it('makes tomorrow’s block untimed unless a start was picked', () => {
    expect(firstTaskBlock('tomorrow', 50, at(21, 30))).toEqual({ date: '2026-11-26', startMinutes: null, endMinutes: null });
    // Tomorrow has no "now" to stay ahead of: an early start is allowed.
    expect(firstTaskBlock('tomorrow', 50, at(21, 30), 480)).toEqual({ date: '2026-11-26', startMinutes: 480, endMinutes: 530 });
  });

  it('names the right day across a DST change', () => {
    // US clocks fall back on 1 Nov 2026; the local day is what counts.
    expect(firstTaskBlock('tomorrow', 25, new Date(2026, 9, 31, 22, 0)).date).toBe('2026-11-01');
    expect(firstTaskBlock('today', 25, new Date(2026, 10, 1, 9, 10))).toEqual({ date: '2026-11-01', startMinutes: 555, endMinutes: 580 });
  });
});

describe('parseCustomMinutes', () => {
  it('accepts a whole number from 5 to 480', () => {
    expect(parseCustomMinutes('5')).toBe(5);
    expect(parseCustomMinutes(' 45 ')).toBe(45);
    expect(parseCustomMinutes('480')).toBe(480);
  });

  it('refuses anything else', () => {
    for (const text of ['', '4', '481', '0', '2.5', '-10', 'abc', '30m']) {
      expect(parseCustomMinutes(text)).toBeNull();
    }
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

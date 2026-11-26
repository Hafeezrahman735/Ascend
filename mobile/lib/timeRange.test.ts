import { describe, expect, it } from 'vitest';
import { commitStart, minutesOf } from './timeRange';

describe('commitStart', () => {
  it('sets the end from the estimated focus time', () => {
    expect(commitStart(9 * 60, { start: null, end: null }, 45)).toEqual({ start: 540, end: 585 });
  });

  it('uses the estimate even when an end was already set', () => {
    expect(commitStart(600, { start: 540, end: 660 }, 30)).toEqual({ start: 600, end: 630 });
  });

  it('keeps the current length when there is no estimate', () => {
    expect(commitStart(600, { start: 540, end: 570 }, 0)).toEqual({ start: 600, end: 630 });
  });

  it('defaults a new range to an hour when there is no estimate', () => {
    expect(commitStart(600, { start: null, end: null }, 0)).toEqual({ start: 600, end: 660 });
  });

  it('ignores a broken current range', () => {
    expect(commitStart(600, { start: 700, end: 650 }, 0)).toEqual({ start: 600, end: 660 });
  });

  it('never runs past the end of the day', () => {
    expect(commitStart(23 * 60 + 30, { start: null, end: null }, 90)).toEqual({ start: 1410, end: 1439 });
  });
});

describe('minutesOf', () => {
  it('reads hours and minutes', () => {
    expect(minutesOf(new Date(2000, 0, 1, 14, 5))).toBe(845);
  });
});

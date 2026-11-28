import { existsSync, readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';
import { GOAL_MAX_MINUTES, GOAL_MIN_MINUTES, dailyTargetError } from './dailyTarget';

const MOBILE_FILE = join(__dirname, '../../../mobile/lib/dailyTarget.ts');

describe('dailyTargetError', () => {
  it('accepts whole minutes in bounds', () => {
    expect(dailyTargetError(15)).toBeNull();
    expect(dailyTargetError(480)).toBeNull();
  });

  it('names what is wrong', () => {
    expect(dailyTargetError(14)?.code).toBe('DAILY_TARGET_OUT_OF_RANGE');
    expect(dailyTargetError(481)?.code).toBe('DAILY_TARGET_OUT_OF_RANGE');
    expect(dailyTargetError(30.5)?.code).toBe('DAILY_TARGET_INVALID');
    expect(dailyTargetError('30')?.code).toBe('DAILY_TARGET_INVALID');
    expect(dailyTargetError(Number.NaN)?.code).toBe('DAILY_TARGET_INVALID');
  });
});

// Skipped, with a warning, where the app is not checked out (a backend-only build).
describe.skipIf(!existsSync(MOBILE_FILE))('bounds parity with the app', () => {
  it('uses the same bounds as mobile/lib/dailyTarget.ts', () => {
    const source = readFileSync(MOBILE_FILE, 'utf8');
    const read = (name: string) => Number(source.match(new RegExp(`export const ${name} = (\\d+);`))?.[1]);
    expect(read('GOAL_MIN_MINUTES')).toBe(GOAL_MIN_MINUTES);
    expect(read('GOAL_MAX_MINUTES')).toBe(GOAL_MAX_MINUTES);
  });
});

if (!existsSync(MOBILE_FILE)) console.warn('[dailyTarget.test] mobile/lib/dailyTarget.ts not found; parity check skipped');

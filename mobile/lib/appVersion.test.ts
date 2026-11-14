import { describe, it, expect } from 'vitest';
import { compareVersions, isUpdateRequired, parseVersion } from './appVersion';

describe('parseVersion', () => {
  it('reads x.y.z and nothing else', () => {
    expect(parseVersion('2.1.0')).toEqual([2, 1, 0]);
    expect(parseVersion(' 10.0.12 ')).toEqual([10, 0, 12]);
    expect(parseVersion('2.1')).toBeNull();
    expect(parseVersion('v2.1.0')).toBeNull();
    expect(parseVersion(null)).toBeNull();
  });
});

describe('compareVersions', () => {
  it('compares each part as a number, not as text', () => {
    expect(compareVersions([2, 10, 0], [2, 9, 0])).toBeGreaterThan(0);
    expect(compareVersions([2, 1, 0], [2, 1, 0])).toBe(0);
    expect(compareVersions([1, 9, 9], [2, 0, 0])).toBeLessThan(0);
  });
});

describe('isUpdateRequired', () => {
  it('asks for an update only when this build is older than the minimum', () => {
    expect(isUpdateRequired('2.1.0', '2.2.0')).toBe(true);
    expect(isUpdateRequired('2.1.0', '2.1.0')).toBe(false);
    expect(isUpdateRequired('2.2.0', '2.1.0')).toBe(false);
  });

  it('fails open when either version is missing or unreadable', () => {
    expect(isUpdateRequired('2.1.0', null)).toBe(false);
    expect(isUpdateRequired(undefined, '9.0.0')).toBe(false);
    expect(isUpdateRequired('2.1.0', 'soon')).toBe(false);
  });
});

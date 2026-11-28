import { describe, expect, it } from 'vitest';
import { versionLabel } from './versionLabel';

describe('versionLabel', () => {
  it('shows the version and build when running the shipped code', () => {
    expect(versionLabel({ version: '2.1.0', buildNumber: '10', update: null })).toBe('2.1.0 (10)');
    expect(versionLabel({ version: '2.1.0', buildNumber: null, update: null })).toBe('2.1.0');
  });

  it('says when a quick fix is running', () => {
    const label = versionLabel({ version: '2.1.0', buildNumber: '10', update: { createdAt: new Date(2026, 10, 28) } });
    expect(label).toMatch(/^2\.1\.0 \(10\) · update of .*28/);
    expect(versionLabel({ version: '2.1.0', buildNumber: '10', update: { createdAt: null } }))
      .toBe('2.1.0 (10) · update of unknown date');
  });
});

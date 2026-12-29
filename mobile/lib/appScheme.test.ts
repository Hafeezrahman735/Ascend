import { describe, expect, it } from 'vitest';
import appJson from '../app.json';

/**
 * The app answers to two link schemes since the Ascend → Azen rename.
 *
 * - `azen` is first, so it is the default for anything Expo generates.
 * - `ascend` must stay forever: password-reset emails already in inboxes, the
 *   Google Calendar return (the backend opens `${APP_DEEP_LINK_SCHEME}://…`,
 *   still `ascend`), and every build from before the rename use it.
 *
 * expo-router ignores the scheme and routes on what follows `://`, so both
 * open the same screens; this only guards that the phone hands both to us.
 */
describe('app.json scheme', () => {
  const scheme = appJson.expo.scheme as string | string[];
  const schemes = Array.isArray(scheme) ? scheme : [scheme];

  it('puts azen first', () => {
    expect(schemes[0]).toBe('azen');
  });

  it('never drops ascend', () => {
    expect(schemes).toContain('ascend');
  });
});

import { describe, expect, it } from 'vitest';
import { ONBOARDING_SCREENS, authRoute, type AuthRouteInput } from './authRoute';

const base: AuthRouteInput = {
  hasUser: true, isNewUser: false, inAuthGroup: false, currentScreen: undefined,
  sessionUnavailable: false, termsAccepted: true,
};

describe('authRoute', () => {
  it('sends a signed-out user to login, but not when the server is unreachable', () => {
    expect(authRoute({ ...base, hasUser: false })).toBe('login');
    expect(authRoute({ ...base, hasUser: false, sessionUnavailable: true })).toBeNull();
    expect(authRoute({ ...base, hasUser: false, inAuthGroup: true, currentScreen: 'login' })).toBeNull();
  });

  it('sends a user without accepted terms to the gate', () => {
    expect(authRoute({ ...base, termsAccepted: false })).toBe('terms');
    expect(authRoute({ ...base, termsAccepted: false, inAuthGroup: true, currentScreen: 'terms-gate' })).toBeNull();
  });

  it('keeps a new user on every onboarding screen', () => {
    for (const screen of ONBOARDING_SCREENS) {
      expect(authRoute({ ...base, isNewUser: true, inAuthGroup: true, currentScreen: screen })).toBeNull();
    }
  });

  it('sends a new user who lands elsewhere in (auth) to onboarding', () => {
    expect(authRoute({ ...base, isNewUser: true, inAuthGroup: true, currentScreen: 'login' })).toBe('onboarding');
  });

  it('lets onboarding exit into the tabs before isNewUser is cleared', () => {
    // Exits navigate first; (tabs)/_layout clears the flag after mounting.
    expect(authRoute({ ...base, isNewUser: true, inAuthGroup: false, currentScreen: 'focus' })).toBeNull();
  });

  it('sends an existing user out of (auth), including off an onboarding screen', () => {
    expect(authRoute({ ...base, inAuthGroup: true, currentScreen: 'login' })).toBe('tabs');
    expect(authRoute({ ...base, inAuthGroup: true, currentScreen: 'onboarding3' })).toBe('tabs');
  });

  it('leaves the password-reset screens open to a signed-in user', () => {
    expect(authRoute({ ...base, inAuthGroup: true, currentScreen: 'reset-password' })).toBeNull();
  });
});

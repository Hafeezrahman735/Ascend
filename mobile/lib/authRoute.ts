/**
 * Where the root auth guard sends the user, or null to leave them be.
 *
 * Pulled out of app/_layout.tsx so the decision is unit-tested; the layout
 * only reads the inputs and navigates. The rules, and why each exists, are
 * written up beside the guard there.
 */

/** The sign-up's onboarding screens, in order. */
export const ONBOARDING_SCREENS = ['onboarding1', 'onboarding2', 'onboarding3', 'onboarding4'] as const;

export type AuthRoute = 'login' | 'terms' | 'onboarding' | 'tabs' | null;

export interface AuthRouteInput {
  hasUser: boolean;
  isNewUser: boolean;
  /** Whether the current route is inside the (auth) group. */
  inAuthGroup: boolean;
  /** The screen within the group, e.g. 'onboarding3'. */
  currentScreen: string | undefined;
  /** No user because the server could not be reached, not signed out. */
  sessionUnavailable: boolean;
  /** Accepted the terms version this binary shows. */
  termsAccepted: boolean;
}

function isOnboardingScreen(screen: string | undefined): boolean {
  return (ONBOARDING_SCREENS as readonly string[]).includes(screen ?? '');
}

export function authRoute(input: AuthRouteInput): AuthRoute {
  const { hasUser, isNewUser, inAuthGroup, currentScreen, sessionUnavailable, termsAccepted } = input;
  const onOnboarding = hasUser && isNewUser && isOnboardingScreen(currentScreen);
  const onPasswordReset = currentScreen === 'reset-password' || currentScreen === 'forgot-password';
  const onTerms = currentScreen === 'terms-gate' || currentScreen === 'terms';

  if (!hasUser) return !inAuthGroup && !sessionUnavailable ? 'login' : null;
  if (!termsAccepted && !sessionUnavailable && !onTerms) return 'terms';

  const needsApp = inAuthGroup && !onOnboarding && !onPasswordReset && (!onTerms || termsAccepted);
  if (!needsApp) return null;
  return isNewUser ? 'onboarding' : 'tabs';
}

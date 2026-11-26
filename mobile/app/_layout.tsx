import { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, Pressable, ActivityIndicator } from 'react-native';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { loadTokensFromStorage } from '../services/api';
import { useAuthStore } from '../stores/authStore';
import { useGamificationStore } from '../stores/gamificationStore';
import { useTaskStore, initTaskStore } from '../stores/taskStore';
import { pruneLegacyDailyAggregates } from '../store/sync';
import { useTimerStore, initTimerStore, syncQueuedSessions } from '../stores/timerStore';
import { useSocialStore } from '../stores/socialStore';
import { useGoalStore } from '../stores/goalStore';
import { useUserSettingsStore } from '../stores/userSettingsStore';
import { useHeroCardStore } from '../stores/heroCardStore';
import { useTheme, useIsDark } from '../hooks/useTheme';
import UnlockOverlay from '../components/achievements/UnlockOverlay';
import { setupNotifications, configureNotificationHandler } from '../services/notifications';
import { useNotificationListener } from '../hooks/useNotificationListener';
import { useTaskReminders } from '../hooks/useTaskReminders';
import { useTimerNotifications } from '../hooks/useTimerNotifications';
import { useTimerLiveActivity } from '../hooks/useTimerLiveActivity';
import { useAppForeground } from '../hooks/useAppState';
import { log } from '../lib/log';
import { CURRENT_TERMS_VERSION } from '../constants/legal';
import { useUpdateRequired } from '../hooks/useUpdateRequired';
import UpdateRequiredScreen from '../components/UpdateRequiredScreen';

// Module-level flag prevents React Strict Mode from running bootstrap twice.
let bootstrapRan = false;

// Blocking hydration: everything the first painted screen needs. Settings come
// first so the theme is correct before the UI appears.
async function hydrateForUser(userId: string): Promise<void> {
  await useUserSettingsStore.getState().load(userId);
  await useTaskStore.getState().hydrateTasks(userId);
  await useGoalStore.getState().hydrateGoals(userId);
  await useTimerStore.getState().hydrate(userId);
  // Before the first paint of the Today tab: without the baseline the hero
  // rotation thinks it has never shown overdue work, and the urgency card leads
  // again on every cold launch — the behaviour the cap exists to prevent.
  await useHeroCardStore.getState().load(userId);
}

// Non-blocking refresh. Deliberately unawaited — these populate screens the
// user has not reached yet.
function refreshBackgroundData(): void {
  useTaskStore.getState().refreshRecurring();
  // Reset the overall day-streak immediately if a day was missed (mirrors
  // the immediate recurring-streak reset), before fetchProfile reads it.
  useGamificationStore.getState().checkAndResetDayStreak();
  useGoalStore.getState().fetchGoals(true);
  useGamificationStore.getState().fetchProfile();
  useGamificationStore.getState().fetchAchievements();
  useSocialStore.getState().fetchNotifications();
  useSocialStore.getState().fetchStudyGroups();
  useTimerStore.getState().fetchWeekSessions();

  // One-off sweep of the retired `session:daily:*` keys. Costs one getAllKeys
  // after the first launch that clears them, and nothing waits on it.
  pruneLegacyDailyAggregates()
    .then((n) => { if (n > 0) log(`[storage] pruned ${n} legacy daily-aggregate keys`); })
    .catch(() => {});
}

export default function RootLayout() {
  const Colors = useTheme();
  const isDark = useIsDark();
  // Before anything else: a build older than the server supports stops here.
  const updateRequired = useUpdateRequired();
  const [isReady, setIsReady] = useState(false);
  const [isRetrying, setIsRetrying] = useState(false);

  // No useFonts here on purpose. The four families are compiled into the binary
  // by the expo-font config plugin (see app.json and assets/fonts), so they are
  // registered before any JavaScript runs and there is nothing to await. That
  // removes a whole class of startup failure: the previous runtime load fetched
  // 1.8 MB across ten requests and gated the entire app on the result, so a
  // download that stalled left the app on a spinner forever.
  const router = useRouter();
  const segments = useSegments();
  const user = useAuthStore((s) => s.user);
  const isNewUser = useAuthStore((s) => s.isNewUser);
  const sessionUnavailable = useAuthStore((s) => s.sessionUnavailable);
  const isNavigating = useRef(false);

  // Subscribes to the timer store and schedules/cancels timer notifications, and
  // routes the user to the timer tab when they tap one. Mounted at the root so
  // they stay alive across tab navigation — never inside the timer screen.
  useTimerNotifications();
  useNotificationListener();
  // Work block, recurring time, due date and streak reminders, for this phone.
  useTaskReminders();

  // Mirrors the running session onto the Lock Screen and Dynamic Island. Root
  // level for the same reason as the notifications above: the card has to
  // outlive the timer screen, not be torn down when the user changes tab.
  useTimerLiveActivity();

  // Configure how notifications render — must run before any can fire, no
  // permission needed, every launch.
  useEffect(() => {
    configureNotificationHandler();
  }, []);

  // The Google OAuth return used to be intercepted here, because
  // ascend://calendar/google-connected matched no route and expo-router landed
  // on its Unmatched Route screen. There are real routes for it now
  // (app/calendar/google-connected.tsx and google-failed.tsx), so the router
  // resolves the deep link itself — including on cold start — and this
  // listener, which raced that navigation, is gone.

  // Auth guard — fires only after Stack is mounted (isReady === true).
  // The isNavigating ref stops the guard from re-firing on intermediate segment changes.
  useEffect(() => {
    if (!isReady) return;

    const inAuthGroup = segments[0] === '(auth)';
    // segments is typed as a 1-tuple but is a plain array at runtime; index 1 is
    // the screen within the group (e.g. '(auth)' / 'onboarding1').
    const currentScreen = (segments as string[])[1] as string | undefined;
    const onOnboarding = !!user && isNewUser && (currentScreen === 'onboarding1' || currentScreen === 'onboarding2');
    // Having no user because the server was unreachable is not the same as being
    // signed out. Redirecting in that case strands the user on a login screen
    // that cannot work either — the retry screen below handles it instead.
    // The password-reset screens must open even for someone already signed in.
    // The link arrives by email and gets tapped on whatever device is to hand,
    // which is often one that still holds a session — and without this the
    // guard sees a user inside (auth) and bounces them to the tabs, so the
    // emailed link simply appears broken.
    const onPasswordReset = currentScreen === 'reset-password' || currentScreen === 'forgot-password';
    // The terms screens must render for a SIGNED-IN user: the gate is shown to
    // one by definition, and the terms text is pushed from it. Without this
    // escape needsApp would see a user inside (auth) and bounce them to the tabs
    // the instant they arrived — the same trap onPasswordReset exists to avoid.
    const onTerms = currentScreen === 'terms-gate' || currentScreen === 'terms';
    // Compared against the version THIS BINARY ships, not merely "has accepted
    // something". Section 12 of the Terms promises that when they change
    // materially we ask again on next open, and checking only for a non-null
    // timestamp would quietly break that promise — an account that accepted the
    // first version would never see the second.
    //
    // The client's constant is the right side of the comparison because the
    // client is what renders the text: an older binary still showing v1 should
    // keep accepting a stored v1, and only a binary that displays v2 should ask
    // for v2.
    const termsAccepted =
      !!user?.termsAcceptedAt && user?.termsVersion === CURRENT_TERMS_VERSION;
    // Accounts created before the terms existed have nothing recorded, and a
    // returning user never passes through the signup form again — they bootstrap
    // straight through /auth/me. This branch is the only thing that catches them,
    // and it is what App Store Guideline 1.2 means by "or logging in".
    //
    // Gated on sessionUnavailable for the same reason needsAuth is: when the
    // server cannot be reached the user object is stale or absent, and "no
    // recorded consent" is indistinguishable from "we could not ask". Gating on
    // an outage would lock out everyone at once.
    const needsTerms = !!user && !termsAccepted && !sessionUnavailable && !onTerms;
    const needsAuth = !user && !inAuthGroup && !sessionUnavailable;
    // (!onTerms || termsAccepted): someone still sitting on the gate stays put,
    // but the moment they accept, this is what moves them into the app.
    const needsApp =
      !!user && inAuthGroup && !onOnboarding && !onPasswordReset && (!onTerms || termsAccepted);

    if (!needsAuth && !needsTerms && !needsApp) return;
    if (isNavigating.current) return;

    isNavigating.current = true;

    if (needsAuth) {
      log('[auth guard] no user — redirecting to login');
      router.replace('/(auth)/login');
    } else if (needsTerms) {
      // Ahead of the onboarding branch, but the two never both apply: a new
      // account accepted the terms on the signup form and had them stamped by
      // /auth/register, so it arrives here already accepted.
      log('[auth guard] terms not accepted — redirecting to terms gate');
      router.replace('/(auth)/terms-gate');
    } else if (isNewUser) {
      log('[auth guard] new user — redirecting to onboarding');
      router.replace('/(auth)/onboarding1');
    } else {
      log('[auth guard] user exists in auth group — redirecting to tabs');
      router.replace('/(tabs)');
    }

    setTimeout(() => { isNavigating.current = false; }, 500);
    // sessionUnavailable is READ above but was missing here, which is a real stale
    // closure and not a lint technicality: the guard is what decides between
    // "signed out, send them to login" and "server unreachable, leave them on the
    // retry screen". When that flag flipped, the guard did not re-run, so someone
    // who came back online and turned out to be signed out stayed stranded on the
    // retry screen until something unrelated re-triggered the effect.
  }, [isReady, user, isNewUser, segments, sessionUnavailable, router]);

  // Bootstrap — loads data only, never touches the router.
  useEffect(() => {
    async function bootstrap() {
      if (bootstrapRan) return;
      bootstrapRan = true;

      // Wire up cross-store subscriptions now that all modules are loaded.
      initTaskStore();
      initTimerStore();

      try {
        // loadTokensFromStorage seeds the in-memory accessToken used by apiRequest.
        const { accessToken: token } = await loadTokensFromStorage();
        log('[bootstrap] token found:', !!token);

        if (token) {
          try {
            await useAuthStore.getState().loadUser();
          } catch (err: any) {
            log('[bootstrap] loadUser failed:', err?.message);
          }

          const authedUser = useAuthStore.getState().user;
          log('[bootstrap] user:', authedUser?.id, authedUser?.username);

          if (authedUser) {
            await hydrateForUser(authedUser.id);
          } else {
            await useTimerStore.getState().hydrate('');
          }
        }

        // Always set ready — the auth guard handles all navigation from here.
        setIsReady(true);

        // Non-blocking background refresh after Stack mounts.
        if (useAuthStore.getState().user) {
          refreshBackgroundData();
        }

      } catch (err) {
        console.error('[bootstrap] unexpected error:', err);
        setIsReady(true);
      }
    }

    bootstrap();
  }, []);

  // Send any focus sessions that finished while the server was unreachable.
  // Keyed on the user id so it runs at launch, after sign-in, and after a
  // successful connection retry; the foreground hook covers coming back online
  // while the app was in the background.
  const userId = user?.id;
  useEffect(() => {
    if (userId) syncQueuedSessions();
  }, [userId]);
  useAppForeground(() => {
    if (useAuthStore.getState().user) syncQueuedSessions();
  });

  // Request notification permission once a user is logged in — not on the cold
  // launch splash. iOS only shows the system prompt once, so timing matters.
  useEffect(() => {
    if (user) {
      setupNotifications();
    }
  }, [user]);

  // Retry after the server was unreachable at launch. Runs the same hydration
  // bootstrap does, so a successful retry lands on a fully populated app rather
  // than an empty one.
  const retryConnection = useCallback(async () => {
    if (isRetrying) return;
    setIsRetrying(true);
    try {
      await useAuthStore.getState().loadUser();
      const authedUser = useAuthStore.getState().user;
      if (authedUser) {
        await hydrateForUser(authedUser.id);
        refreshBackgroundData();
      }
    } finally {
      setIsRetrying(false);
    }
  }, [isRetrying]);

  if (updateRequired) {
    return (
      <GestureHandlerRootView style={{ flex: 1 }}>
        <UpdateRequiredScreen required={updateRequired} />
      </GestureHandlerRootView>
    );
  }

  if (!isReady) {
    return (
      <GestureHandlerRootView style={{ flex: 1 }}>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <View
          style={{
            flex: 1,
            backgroundColor: Colors.bg,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <ActivityIndicator color={Colors.primary} size="large" />
        </View>
      </GestureHandlerRootView>
    );
  }

  // We hold tokens but could not reach the server to validate them. The login
  // screen would fail for the same reason, so offer a retry rather than a
  // misleading "signed out".
  if (sessionUnavailable && !user) {
    return (
      <GestureHandlerRootView style={{ flex: 1 }}>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <View
          style={{
            flex: 1,
            backgroundColor: Colors.bg,
            alignItems: 'center',
            justifyContent: 'center',
            paddingHorizontal: 32,
          }}
        >
          <Text style={{ color: Colors.textBright, fontSize: 18, fontWeight: '600', textAlign: 'center' }}>
            Can&apos;t reach the server
          </Text>
          <Text style={{ color: Colors.subtext, fontSize: 14, textAlign: 'center', marginTop: 8 }}>
            You&apos;re still signed in. This usually clears up in a moment.
          </Text>
          <Pressable
            accessibilityRole="button"
            disabled={isRetrying}
            onPress={retryConnection}
            style={{
              marginTop: 24,
              minHeight: 48,
              justifyContent: 'center',
              paddingHorizontal: 28,
              borderRadius: 12,
              backgroundColor: Colors.primary,
              opacity: isRetrying ? 0.6 : 1,
            }}
          >
            <Text style={{ color: Colors.textBright, fontSize: 15, fontWeight: '600' }}>
              {isRetrying ? 'Retrying…' : 'Try again'}
            </Text>
          </Pressable>
        </View>
      </GestureHandlerRootView>
    );
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="achievements" />
        <Stack.Screen name="settings" options={{ presentation: 'modal' }} />
        <Stack.Screen name="search" />
        <Stack.Screen name="user/[id]" />
        <Stack.Screen name="groups" />
        <Stack.Screen name="group/[id]" />
        <Stack.Screen name="community" />
        <Stack.Screen name="calendar/google-connected" />
        <Stack.Screen name="calendar/google-failed" />
      </Stack>
      {/* App-level so an unlock is celebrated wherever the user is — sessions
          complete on the Timer tab, not the profile. */}
      <UnlockOverlay />
    </GestureHandlerRootView>
  );
}

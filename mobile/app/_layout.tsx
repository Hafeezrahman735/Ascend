import { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, Pressable, ActivityIndicator } from 'react-native';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { loadTokensFromStorage } from '../services/api';
import { hydrateForUser, refreshBackgroundData } from '../services/hydrate';
import { useAuthStore } from '../stores/authStore';
import { initTaskStore } from '../stores/taskStore';
import { useTimerStore, initTimerStore, syncQueuedSessions } from '../stores/timerStore';
import { useTheme, useIsDark } from '../hooks/useTheme';
import UnlockOverlay from '../components/achievements/UnlockOverlay';
import { setupNotifications, configureNotificationHandler } from '../services/notifications';
import { useNotificationListener } from '../hooks/useNotificationListener';
import { useTaskReminders } from '../hooks/useTaskReminders';
import { useTimerNotifications } from '../hooks/useTimerNotifications';
import { useTimerLiveActivity } from '../hooks/useTimerLiveActivity';
import { useAppForeground } from '../hooks/useAppState';
import { retryDailyTarget } from '../services/dailyTargetSync';
import { log } from '../lib/log';
import { authRoute } from '../lib/authRoute';
import { CURRENT_TERMS_VERSION } from '../constants/legal';
import { useUpdateRequired } from '../hooks/useUpdateRequired';
import UpdateRequiredScreen from '../components/UpdateRequiredScreen';

// Module-level flag prevents React Strict Mode from running bootstrap twice.
let bootstrapRan = false;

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

    // The decision is lib/authRoute.ts (unit-tested). Why each rule exists:
    // - No user while the server is unreachable is not "signed out": the retry
    //   screen handles it, a login screen could not work either.
    // - The password-reset screens open even for a signed-in user: the emailed
    //   link is often tapped on a device that still holds a session.
    // - The terms screens render for a signed-in user: the gate is shown to one
    //   by definition. Accepted means the version THIS binary shows (Terms
    //   section 12 promises to ask again when they change), and it is not
    //   checked during an outage, which would lock everyone out at once. This
    //   is what App Store Guideline 1.2 means by "or logging in".
    // - A new user stays on onboarding1-4. Each exit navigates into the tabs
    //   first, and (tabs)/_layout clears isNewUser after it mounts, so this
    //   guard never sends them to Today mid-navigation.
    const termsAccepted =
      !!user?.termsAcceptedAt && user?.termsVersion === CURRENT_TERMS_VERSION;
    const route = authRoute({
      hasUser: !!user,
      isNewUser,
      inAuthGroup: segments[0] === '(auth)',
      // segments is typed as a 1-tuple but is a plain array at runtime.
      currentScreen: (segments as string[])[1],
      sessionUnavailable,
      termsAccepted,
    });

    if (!route) return;
    if (isNavigating.current) return;

    isNavigating.current = true;
    log('[auth guard] redirecting to', route);
    if (route === 'login') router.replace('/(auth)/login');
    else if (route === 'terms') router.replace('/(auth)/terms-gate');
    else if (route === 'onboarding') router.replace('/(auth)/onboarding1');
    else router.replace('/(tabs)');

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
    const signedIn = useAuthStore.getState().user;
    if (!signedIn) return;
    syncQueuedSessions();
    void retryDailyTarget(signedIn.id);
  });

  // Request notification permission once a user is logged in — not on the cold
  // launch splash, and not during sign-up's onboarding, where it would land on
  // the first screen. iOS only shows the system prompt once, so timing matters.
  useEffect(() => {
    if (user && !isNewUser) {
      setupNotifications();
    }
  }, [user, isNewUser]);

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

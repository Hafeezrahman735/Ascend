import { useEffect, useRef, useState } from 'react';
import { View, Text, TouchableOpacity, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import Constants from 'expo-constants';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../hooks/useTheme';
import { useTimerStore } from '../../stores/timerStore';
import { useGamificationStore } from '../../stores/gamificationStore';
import { useTaskStore } from '../../stores/taskStore';
import { useAuthStore } from '../../stores/authStore';
import { postSessionPrompt, type PostSessionPrompt as Prompt } from '../../lib/onboarding';
import { loadOnboardingFlags, markOnboardingFlag } from '../../services/onboardingFlags';
import { feedbackMailto } from '../../lib/feedback';
import { openExternal } from '../../lib/openExternal';
import { SUPPORT_EMAIL } from '../../constants/legal';
import { getLocalDateString } from '../../utils/date';

/**
 * The one-time prompts on Focus after a completed session (beta plan,
 * Phase 4): "See it on your calendar" after the first, "Anything confusing
 * so far?" after the third. Which one, if either, is lib/onboarding.ts.
 *
 * Re-checked each time a session is delivered to the server, since that is
 * when the session count moves. Only one shows at a time, and each is marked
 * shown as soon as it appears, so it never comes back.
 */
export function PostSessionPrompt() {
  const Colors = useTheme();
  const router = useRouter();
  const delivered = useTimerStore((s) => s.sessionsDelivered);
  const [prompt, setPrompt] = useState<Prompt>(null);
  const seenDelivered = useRef(delivered);

  useEffect(() => {
    // Only a session delivered while this screen is alive, not the count at mount.
    if (delivered === seenDelivered.current) return;
    seenDelivered.current = delivered;
    const userId = useAuthStore.getState().user?.id;
    if (!userId) return;
    let cancelled = false;
    (async () => {
      const flags = await loadOnboardingFlags(userId);
      const today = getLocalDateString();
      const next = postSessionPrompt({
        totalSessions: useGamificationStore.getState().totalSessions,
        flags,
        hasBlockToday: useTaskStore.getState().tasks.some((t) => t.blocks?.some((b) => b.date === today)),
      });
      if (cancelled || !next) return;
      setPrompt(next);
      void markOnboardingFlag(userId, next === 'calendar' ? 'calendarOfferShown' : 'feedbackPromptShown');
    })();
    return () => { cancelled = true; };
  }, [delivered]);

  if (!prompt) return null;

  const isCalendar = prompt === 'calendar';
  const act = () => {
    setPrompt(null);
    if (isCalendar) {
      router.push('/(tabs)/calendar?view=planning');
      return;
    }
    openExternal(feedbackMailto(SUPPORT_EMAIL, {
      appVersion: Constants.expoConfig?.version ?? 'unknown',
      platform: Platform.OS,
      osVersion: Platform.Version,
    }));
  };

  return (
    <View
      style={{
        flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 8, padding: 14,
        borderRadius: 16, backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.primary,
      }}
    >
      <Ionicons name={isCalendar ? 'calendar-outline' : 'chatbubble-ellipses-outline'} size={20} color={Colors.primarySoft} />
      <View style={{ flex: 1 }}>
        <Text style={{ color: Colors.textBright, fontSize: 14, fontWeight: '700' }}>
          {isCalendar ? 'See it on your calendar' : 'Anything confusing so far?'}
        </Text>
        <Text style={{ color: Colors.subtext, fontSize: 12, marginTop: 2 }}>
          {isCalendar ? 'Your session, next to what you planned.' : 'Tell us. It shapes what gets fixed next.'}
        </Text>
      </View>
      <TouchableOpacity
        onPress={act}
        accessibilityRole="button"
        accessibilityLabel={isCalendar ? 'Open the calendar' : 'Send feedback'}
        style={{ minHeight: 44, paddingHorizontal: 12, borderRadius: 10, backgroundColor: Colors.primary, justifyContent: 'center' }}
      >
        <Text style={{ color: '#fff', fontSize: 13, fontWeight: '700' }}>{isCalendar ? 'Open' : 'Send'}</Text>
      </TouchableOpacity>
      <TouchableOpacity
        onPress={() => setPrompt(null)}
        accessibilityRole="button"
        accessibilityLabel="Dismiss"
        hitSlop={8}
        style={{ width: 32, height: 44, alignItems: 'center', justifyContent: 'center' }}
      >
        <Ionicons name="close" size={18} color={Colors.subtext} />
      </TouchableOpacity>
    </View>
  );
}

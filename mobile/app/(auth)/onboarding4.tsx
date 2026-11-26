import { View, Text, TouchableOpacity } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../../hooks/useTheme';
import { useTaskStore } from '../../stores/taskStore';
import { ProgressDots } from '../../components/onboarding/ProgressDots';
import { blockPreview } from '../../lib/onboarding';

/**
 * Sign-up step 4 of 4: "Start your first focus session".
 *
 * Three cases, from what step 3 did:
 * - planned for today: "Go to the timer" opens Focus with that task loaded;
 * - planned for tomorrow: it is on tomorrow's plan, so the offer is a short
 *   session now with no task;
 * - skipped: a session with no task.
 * The timer is never started for them; the label says it opens the timer.
 *
 * Both exits navigate into the tabs FIRST. isNewUser is cleared by
 * (tabs)/_layout once it has mounted, so the root auth guard (lib/authRoute)
 * can never send the user anywhere mid-navigation.
 */
export default function Onboarding4Screen() {
  const Colors = useTheme();
  const router = useRouter();
  const { taskId, day } = useLocalSearchParams<{ taskId?: string; day?: string }>();
  const task = useTaskStore((s) => (taskId ? s.tasks.find((t) => t.id === taskId) ?? null : null));
  const block = task?.blocks?.[0] ?? null;
  const plannedToday = !!task && day === 'today';

  const heading = !task
    ? 'Start your first focus session'
    : plannedToday
      ? 'Your first task is planned'
      : 'It’s on tomorrow’s plan';
  const body = !task
    ? 'Try one session now. No task needed: the timer works on its own.'
    : plannedToday
      ? 'Start a focus session on it now, and you will see it against your plan on the calendar.'
      : 'Want a short session now to see how focusing works?';

  function goToTimer() {
    useTaskStore.getState().selectTask(plannedToday && task ? task.id : null);
    router.replace('/(tabs)/focus');
  }

  function maybeLater() {
    router.replace('/(tabs)');
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: Colors.bg }}>
      <View style={{ flex: 1, paddingHorizontal: 28, paddingTop: 48 }}>
        <ProgressDots step={4} />

        <Text accessibilityRole="header" style={{ color: Colors.textBright, fontSize: 28, fontWeight: '800', marginBottom: 8 }}>
          {heading}
        </Text>
        <Text style={{ color: Colors.subtext, fontSize: 15, marginBottom: 28, lineHeight: 22 }}>{body}</Text>

        {task && (
          <View style={{ backgroundColor: Colors.surface, borderRadius: 16, borderWidth: 1, borderColor: Colors.border, padding: 16 }}>
            <Text style={{ color: Colors.textBright, fontSize: 16, fontWeight: '700' }} numberOfLines={2}>{task.title}</Text>
            {block && (
              <Text style={{ color: Colors.subtext, fontSize: 13, marginTop: 6 }}>{blockPreview(block, new Date())}</Text>
            )}
          </View>
        )}

        <View style={{ flex: 1 }} />

        <TouchableOpacity
          onPress={goToTimer}
          accessibilityRole="button"
          style={{ backgroundColor: Colors.primary, borderRadius: 14, paddingVertical: 16, alignItems: 'center', marginTop: 12 }}
        >
          <Text style={{ color: '#fff', fontWeight: '700', fontSize: 16 }}>Go to the timer</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={maybeLater}
          accessibilityRole="button"
          style={{ minHeight: 48, alignItems: 'center', justifyContent: 'center', marginBottom: 32 }}
        >
          <Text style={{ color: Colors.subtext, fontSize: 15, fontWeight: '600' }}>Maybe later</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

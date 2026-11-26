import { useMemo, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../../hooks/useTheme';
import { useSettings } from '../../store/hooks';
import { ProgressDots } from '../../components/onboarding/ProgressDots';
import { createTaskWithRetry } from '../../services/createTaskWithRetry';
import {
  blockPreview, estimateChoices, firstTaskBlock, suggestedDay, todayAvailable, type PlanDay,
} from '../../lib/onboarding';

const TITLE_MAX = 100;

/**
 * Sign-up step 3 of 4: "Plan your first task".
 *
 * Saves one task with one work block, so the first focus session has a plan
 * to land on and the calendar can show plan vs actual straight away. The
 * block rules (current quarter hour today, any time tomorrow, the 21:00
 * switch) are lib/onboarding.ts. Skip goes to step 4, which then offers a
 * session with no task.
 */
export default function Onboarding3Screen() {
  const Colors = useTheme();
  const router = useRouter();
  const sessionMinutes = Math.round(useSettings().workDuration / 60);

  // Fixed when the screen opens, so the preview does not shift while typing.
  const [now] = useState(() => new Date());
  const [title, setTitle] = useState('');
  const [estimate, setEstimate] = useState(sessionMinutes);
  const [day, setDay] = useState<PlanDay>(() => suggestedDay(now));
  const [saving, setSaving] = useState(false);

  const chips = useMemo(() => estimateChoices(sessionMinutes), [sessionMinutes]);
  const block = firstTaskBlock(day, estimate, now);
  const preview = blockPreview(block, now);
  const canToday = todayAvailable(now);
  const canSave = title.trim().length > 0 && !saving;

  async function handleContinue() {
    if (!canSave) return;
    setSaving(true);
    const { task, error } = await createTaskWithRetry({
      title: title.trim(),
      estimatedMinutes: estimate,
      blocks: [block],
    });
    setSaving(false);
    if (error || !task) return; // cancelled after a failure: stay, Skip is available again
    router.replace({ pathname: '/(auth)/onboarding4', params: { taskId: task.id, day } });
  }

  function handleSkip() {
    router.replace('/(auth)/onboarding4');
  }

  const chip = (selected: boolean) => ({
    minHeight: 44, minWidth: 64, paddingHorizontal: 14, borderRadius: 12,
    alignItems: 'center' as const, justifyContent: 'center' as const,
    backgroundColor: selected ? Colors.primaryDim : Colors.surface,
    borderWidth: 1.5, borderColor: selected ? Colors.primary : Colors.border,
  });
  const chipText = (selected: boolean) => ({
    color: selected ? Colors.primarySoft : Colors.text, fontSize: 14, fontWeight: '600' as const,
  });

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: Colors.bg }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <SafeAreaView style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 28, paddingTop: 48 }} keyboardShouldPersistTaps="handled">
          <ProgressDots step={3} />

          <Text accessibilityRole="header" style={{ color: Colors.textBright, fontSize: 28, fontWeight: '800', marginBottom: 8 }}>
            Plan your first task
          </Text>
          <Text style={{ color: Colors.subtext, fontSize: 15, marginBottom: 28, lineHeight: 22 }}>
            One thing you want to get done. You can change it later.
          </Text>

          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder="What are you working on?"
            placeholderTextColor={Colors.subtext}
            maxLength={TITLE_MAX}
            returnKeyType="done"
            accessibilityLabel="Task name"
            style={{
              backgroundColor: Colors.surface, borderRadius: 14, borderWidth: 1, borderColor: Colors.border,
              paddingHorizontal: 16, paddingVertical: 15, color: Colors.textBright, fontSize: 16, marginBottom: 24,
            }}
          />

          <Text style={{ color: Colors.subtext, fontSize: 12, fontWeight: '700', letterSpacing: 1, marginBottom: 10 }}>HOW LONG</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 24 }}>
            {chips.map((m) => (
              <TouchableOpacity
                key={m}
                onPress={() => setEstimate(m)}
                accessibilityRole="button"
                accessibilityState={{ selected: estimate === m }}
                accessibilityLabel={`${m} minutes`}
                style={chip(estimate === m)}
              >
                <Text style={chipText(estimate === m)}>{m} min</Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={{ color: Colors.subtext, fontSize: 12, fontWeight: '700', letterSpacing: 1, marginBottom: 10 }}>WHEN</Text>
          <View style={{ flexDirection: 'row', gap: 10, marginBottom: 10 }}>
            {(['today', 'tomorrow'] as const).map((d) => {
              const disabled = d === 'today' && !canToday;
              return (
                <TouchableOpacity
                  key={d}
                  onPress={() => setDay(d)}
                  disabled={disabled}
                  accessibilityRole="button"
                  accessibilityState={{ selected: day === d, disabled }}
                  accessibilityLabel={d === 'today' ? 'Today' : 'Tomorrow'}
                  style={[chip(day === d), { flex: 1, opacity: disabled ? 0.4 : 1 }]}
                >
                  <Text style={chipText(day === d)}>{d === 'today' ? 'Today' : 'Tomorrow'}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
          <Text accessibilityLabel={`Planned for ${preview}`} style={{ color: Colors.subtext, fontSize: 13, marginBottom: 24 }}>
            {preview}
          </Text>

          <View style={{ flex: 1 }} />

          <TouchableOpacity
            onPress={handleContinue}
            disabled={!canSave}
            accessibilityRole="button"
            accessibilityState={{ disabled: !canSave }}
            style={{
              backgroundColor: Colors.primary, borderRadius: 14, paddingVertical: 16, alignItems: 'center',
              marginTop: 12, opacity: canSave ? 1 : 0.5,
            }}
          >
            <Text style={{ color: '#fff', fontWeight: '700', fontSize: 16 }}>{saving ? 'Saving…' : 'Continue'}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={handleSkip}
            disabled={saving}
            accessibilityRole="button"
            style={{ minHeight: 48, alignItems: 'center', justifyContent: 'center', marginBottom: 24, opacity: saving ? 0.5 : 1 }}
          >
            <Text style={{ color: Colors.subtext, fontSize: 15, fontWeight: '600' }}>Skip</Text>
          </TouchableOpacity>
        </ScrollView>
      </SafeAreaView>
    </KeyboardAvoidingView>
  );
}

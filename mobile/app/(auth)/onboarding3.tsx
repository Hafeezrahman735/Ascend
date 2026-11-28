import { useEffect, useMemo, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../../hooks/useTheme';
import { useSettings } from '../../store/hooks';
import { ProgressDots } from '../../components/onboarding/ProgressDots';
import { StartTimeRow } from '../../components/onboarding/StartTimeRow';
import { createTaskWithRetry } from '../../services/createTaskWithRetry';
import {
  CUSTOM_MAX_MINUTES, CUSTOM_MIN_MINUTES, earliestStart, estimateChoices, firstTaskBlock,
  parseCustomMinutes, suggestedDay, todayAvailable, type PlanDay,
} from '../../lib/onboarding';

const TITLE_MAX = 100;

/** How often the clock is re-read, so the earliest start never falls behind. */
const CLOCK_TICK_MS = 30_000;

/**
 * Sign-up step 3 of 4: "Plan your first task".
 *
 * Saves one task with one work block, so the first focus session has a plan
 * to land on and the calendar can show plan vs actual straight away. The
 * length is a chip or a typed custom number, and the start can be picked.
 * The block rules (today at least five minutes from now, any time tomorrow
 * unless picked, the 21:00 switch) are lib/onboarding.ts. Skip goes to step 4,
 * which then offers a session with no task.
 */
export default function Onboarding3Screen() {
  const Colors = useTheme();
  const router = useRouter();
  const sessionMinutes = Math.round(useSettings().workDuration / 60);

  // Re-read every 30s: the plan for today has to stay at least 5 minutes ahead.
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), CLOCK_TICK_MS);
    return () => clearInterval(id);
  }, []);

  const [title, setTitle] = useState('');
  const [chipEstimate, setChipEstimate] = useState(sessionMinutes);
  const [customText, setCustomText] = useState<string | null>(null); // null: a chip is chosen
  const [day, setDay] = useState<PlanDay>(() => suggestedDay(now));
  const [pickedStart, setPickedStart] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  const chips = useMemo(() => estimateChoices(sessionMinutes), [sessionMinutes]);
  const canToday = todayAvailable(now);
  // Today can run out while the screen is open (23:00); the plan then moves on.
  const planDay: PlanDay = day === 'today' && !canToday ? 'tomorrow' : day;
  const isCustom = customText !== null;
  const estimate = isCustom ? parseCustomMinutes(customText) : chipEstimate;
  const customInvalid = isCustom && customText !== '' && estimate === null;
  const block = firstTaskBlock(planDay, estimate ?? chipEstimate, now, pickedStart);
  const canSave = title.trim().length > 0 && estimate !== null && !saving;

  function chooseDay(next: PlanDay) {
    if (next === planDay) return;
    setDay(next);
    setPickedStart(null); // a time picked for one day means nothing on the other
  }

  async function handleContinue() {
    if (!canSave || estimate === null) return;
    setSaving(true);
    // Built from the clock at the tap, so a slow typist is still planned ahead.
    const { task, error } = await createTaskWithRetry({
      title: title.trim(),
      estimatedMinutes: estimate,
      blocks: [firstTaskBlock(planDay, estimate, new Date(), pickedStart)],
    });
    setSaving(false);
    if (error || !task) return; // cancelled after a failure: stay, Skip is available again
    router.replace({ pathname: '/(auth)/onboarding4', params: { taskId: task.id, day: planDay } });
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
            {chips.map((m) => {
              const selected = !isCustom && chipEstimate === m;
              return (
                <TouchableOpacity
                  key={m}
                  onPress={() => { setChipEstimate(m); setCustomText(null); }}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  accessibilityLabel={`${m} minutes`}
                  style={chip(selected)}
                >
                  <Text style={chipText(selected)}>{m} min</Text>
                </TouchableOpacity>
              );
            })}
            <TouchableOpacity
              onPress={() => setCustomText((t) => t ?? '')}
              accessibilityRole="button"
              accessibilityState={{ selected: isCustom }}
              accessibilityLabel="Custom length"
              style={chip(isCustom)}
            >
              <Text style={chipText(isCustom)}>Custom</Text>
            </TouchableOpacity>
          </View>
          {isCustom && (
            <View style={{ marginTop: -12, marginBottom: 24 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <TextInput
                  value={customText}
                  onChangeText={(t) => setCustomText(t.replace(/[^0-9]/g, '').slice(0, 3))}
                  placeholder="45"
                  placeholderTextColor={Colors.subtext}
                  keyboardType="number-pad"
                  returnKeyType="done"
                  autoFocus
                  accessibilityLabel="Custom length in minutes"
                  style={{
                    width: 96, backgroundColor: Colors.surface, borderRadius: 12, borderWidth: 1.5,
                    borderColor: customInvalid ? Colors.error : Colors.primary,
                    paddingHorizontal: 14, paddingVertical: 12, color: Colors.textBright, fontSize: 16, fontWeight: '600',
                  }}
                />
                <Text style={{ color: Colors.text, fontSize: 15 }}>minutes</Text>
              </View>
              <Text style={{ color: customInvalid ? Colors.error : Colors.subtext, fontSize: 12, marginTop: 6 }}>
                From {CUSTOM_MIN_MINUTES} to {CUSTOM_MAX_MINUTES} minutes.
              </Text>
            </View>
          )}

          <Text style={{ color: Colors.subtext, fontSize: 12, fontWeight: '700', letterSpacing: 1, marginBottom: 10 }}>WHEN</Text>
          <View style={{ flexDirection: 'row', gap: 10, marginBottom: 10 }}>
            {(['today', 'tomorrow'] as const).map((d) => {
              const disabled = d === 'today' && !canToday;
              return (
                <TouchableOpacity
                  key={d}
                  onPress={() => chooseDay(d)}
                  disabled={disabled}
                  accessibilityRole="button"
                  accessibilityState={{ selected: planDay === d, disabled }}
                  accessibilityLabel={d === 'today' ? 'Today' : 'Tomorrow'}
                  style={[chip(planDay === d), { flex: 1, opacity: disabled ? 0.4 : 1 }]}
                >
                  <Text style={chipText(planDay === d)}>{d === 'today' ? 'Today' : 'Tomorrow'}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
          <StartTimeRow
            block={block}
            earliest={planDay === 'today' ? earliestStart(now) : null}
            onPick={setPickedStart}
          />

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

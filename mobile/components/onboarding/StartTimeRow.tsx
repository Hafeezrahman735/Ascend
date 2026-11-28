import { useState } from 'react';
import { View, Text, TouchableOpacity, Platform } from 'react-native';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { useTheme, useIsDark } from '../../hooks/useTheme';
import type { WorkBlock } from '../../types';
import { clock } from '../../lib/onboarding';
import { minutesOf } from '../../lib/timeRange';

function minutesToDate(minutes: number): Date {
  return new Date(2000, 0, 1, Math.floor(minutes / 60), minutes % 60);
}

/**
 * The start time on sign-up step 3: what the plan says, and a way to change it.
 *
 * The wheel only moves a draft; Done (iOS) or the Android dialog's OK picks it,
 * the same rule as the task form's pickers (lib/timeRange.ts). The screen
 * keeps the final say: a start before `earliest` is moved up to it there.
 */
export function StartTimeRow({ block, earliest, onPick }: {
  block: WorkBlock;
  /** Today's earliest start, in minutes; null for tomorrow, where "Any time" is offered. */
  earliest: number | null;
  /** A picked start, or null for "any time". */
  onPick: (minutes: number | null) => void;
}) {
  const Colors = useTheme();
  const isDark = useIsDark();
  const [draft, setDraft] = useState<number | null>(null);
  const open = draft !== null;
  const start = block.startMinutes;

  const openPicker = () => setDraft(start ?? earliest ?? 9 * 60);
  const pick = (minutes: number | null) => { setDraft(null); onPick(minutes); };

  const handleChange = (event: DateTimePickerEvent, date?: Date) => {
    if (Platform.OS === 'ios') { if (date) setDraft(minutesOf(date)); return; }
    // Android's dialog has already closed: OK picks, Cancel keeps the plan.
    setDraft(null);
    if (event.type === 'set' && date) onPick(minutesOf(date));
  };

  const summary = start === null || block.endMinutes === null
    ? 'Any time'
    : `${clock(start)} – ${clock(block.endMinutes)}`;
  const action = start === null ? 'Pick a time' : 'Change time';

  return (
    <View style={{ marginBottom: 24 }}>
      <View
        style={{
          flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.surface,
          borderRadius: 14, borderWidth: 1, borderColor: Colors.border, paddingLeft: 16,
        }}
      >
        <Text style={{ flex: 1, color: Colors.textBright, fontSize: 15, fontWeight: '600' }}>{summary}</Text>
        <TouchableOpacity
          onPress={open ? () => setDraft(null) : openPicker}
          accessibilityRole="button"
          accessibilityLabel={open ? 'Close the time picker' : `${action}. Planned for ${summary}`}
          style={{ minHeight: 48, paddingHorizontal: 16, justifyContent: 'center' }}
        >
          <Text style={{ color: Colors.primarySoft, fontSize: 14, fontWeight: '700' }}>{open ? 'Cancel' : action}</Text>
        </TouchableOpacity>
      </View>

      {earliest !== null && (
        <Text style={{ color: Colors.subtext, fontSize: 12, marginTop: 6 }}>
          The earliest start is {clock(earliest)}, so you have a moment to get ready.
        </Text>
      )}

      {open && (
        <View style={{ backgroundColor: Colors.raised, borderRadius: 14, marginTop: 10, alignItems: 'center', overflow: 'hidden' }}>
          <DateTimePicker
            value={minutesToDate(draft)}
            mode="time"
            minuteInterval={5}
            display={Platform.OS === 'ios' ? 'spinner' : 'default'}
            onChange={handleChange}
            themeVariant={isDark ? 'dark' : 'light'}
            accentColor={Colors.primary}
          />
          {Platform.OS === 'ios' && (
            <View style={{ flexDirection: 'row', alignSelf: 'stretch' }}>
              {earliest === null && start !== null && (
                <TouchableOpacity
                  onPress={() => pick(null)}
                  accessibilityRole="button"
                  style={{ flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}
                >
                  <Text style={{ color: Colors.subtext, fontSize: 14, fontWeight: '600' }}>Any time</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity
                onPress={() => pick(draft)}
                accessibilityRole="button"
                accessibilityLabel="Done, set start time"
                style={{ flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}
              >
                <Text style={{ color: Colors.primarySoft, fontSize: 14, fontWeight: '700' }}>Done</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      )}

      {/* Android's dialog has no "Any time" button, so tomorrow's is offered here. */}
      {Platform.OS === 'android' && earliest === null && start !== null && (
        <TouchableOpacity onPress={() => onPick(null)} accessibilityRole="button" style={{ minHeight: 44, justifyContent: 'center' }}>
          <Text style={{ color: Colors.subtext, fontSize: 13, fontWeight: '600' }}>Make it any time</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

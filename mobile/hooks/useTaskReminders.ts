import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useAuthStore } from '../stores/authStore';
import { useTaskStore } from '../stores/taskStore';
import { useTimerStore } from '../stores/timerStore';
import { useGamificationStore } from '../stores/gamificationStore';
import { useUserSettingsStore } from '../stores/userSettingsStore';
import { taskRemindersToSchedule } from '../lib/taskReminders';
import { cancelTaskReminders, syncTaskReminders } from '../services/notifications';

/** Edits come in bursts (a save, then its refetch); sync once they settle. */
const SYNC_DELAY_MS = 1000;

/**
 * Keeps this phone's task reminders in line with what it knows.
 *
 * Mounted once at the root, like the timer notifications. Re-plans whenever
 * the tasks, the reminder settings, the streak or the timer change, and each
 * time the app comes to the front, since a new day changes what is due. The
 * rules live in lib/taskReminders.ts; this only gathers the inputs.
 */
export function useTaskReminders(): void {
  const userId = useAuthStore((s) => s.user?.id ?? null);
  const { tasks, recurringTemplates, selectedTaskId } = useTaskStore(
    useShallow((s) => ({ tasks: s.tasks, recurringTemplates: s.recurringTemplates, selectedTaskId: s.selectedTaskId })),
  );
  const timerStatus = useTimerStore((s) => s.status);
  const { currentStreak, lastActiveDay } = useGamificationStore(
    useShallow((s) => ({ currentStreak: s.currentStreak, lastActiveDay: s.lastActiveDay })),
  );
  const prefs = useUserSettingsStore(
    useShallow((s) => ({
      isLoaded: s.isLoaded,
      plannedWork: s.remindPlannedWork,
      missedBlock: s.remindMissedBlock,
      dueDates: s.remindDueDates,
      streakAtRisk: s.remindStreakAtRisk,
    })),
  );

  // Bumped when the app returns to the front, so a new day re-plans.
  const [foregroundTick, setForegroundTick] = useState(0);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') setForegroundTick((n) => n + 1);
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (!userId) {
      cancelTaskReminders();
      return;
    }
    // Wait for this user's settings, or a toggle that is off would briefly
    // read as its default and schedule what the user switched off.
    if (!prefs.isLoaded) return;

    const timer = setTimeout(() => {
      const inTimer = timerStatus === 'running' || timerStatus === 'paused';
      syncTaskReminders(taskRemindersToSchedule({
        tasks,
        recurringTemplates,
        prefs,
        currentStreak,
        lastActiveDay,
        activeTaskId: inTimer ? selectedTaskId : null,
        now: new Date(),
      }));
    }, SYNC_DELAY_MS);
    return () => clearTimeout(timer);
  }, [userId, tasks, recurringTemplates, selectedTaskId, timerStatus, currentStreak, lastActiveDay, prefs, foregroundTick]);
}

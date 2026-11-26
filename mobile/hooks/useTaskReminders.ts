import { useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useAuthStore } from '../stores/authStore';
import { useTaskStore } from '../stores/taskStore';
import { useTimerStore } from '../stores/timerStore';
import { useGamificationStore } from '../stores/gamificationStore';
import { useUserSettingsStore } from '../stores/userSettingsStore';
import { taskRemindersToSchedule, type TaskReminderInput } from '../lib/taskReminders';
import { cancelTaskReminders, syncTaskReminders } from '../services/notifications';

/** Edits come in bursts (a save, then its refetch); sync once they settle. */
const SYNC_DELAY_MS = 1000;

/**
 * Everything the reminder plan reads, except the time, or null until this
 * user's settings are loaded: before then a toggle that is off would read as
 * its default and plan what the user switched off.
 *
 * Shared by the scheduler below and the bell sheet's Upcoming list, so the
 * list shows exactly what the phone schedules.
 */
export function useTaskReminderInput(): Omit<TaskReminderInput, 'now'> | null {
  const { tasks, recurringTemplates, selectedTaskId } = useTaskStore(
    useShallow((s) => ({ tasks: s.tasks, recurringTemplates: s.recurringTemplates, selectedTaskId: s.selectedTaskId })),
  );
  const timerStatus = useTimerStore((s) => s.status);
  const { currentStreak, lastActiveDay } = useGamificationStore(
    useShallow((s) => ({ currentStreak: s.currentStreak, lastActiveDay: s.lastActiveDay })),
  );
  const { isLoaded, plannedWork, missedBlock, dueDates, streakAtRisk } = useUserSettingsStore(
    useShallow((s) => ({
      isLoaded: s.isLoaded,
      plannedWork: s.remindPlannedWork,
      missedBlock: s.remindMissedBlock,
      dueDates: s.remindDueDates,
      streakAtRisk: s.remindStreakAtRisk,
    })),
  );

  return useMemo(() => {
    if (!isLoaded) return null;
    const inTimer = timerStatus === 'running' || timerStatus === 'paused';
    return {
      tasks,
      recurringTemplates,
      prefs: { plannedWork, missedBlock, dueDates, streakAtRisk },
      currentStreak,
      lastActiveDay,
      activeTaskId: inTimer ? selectedTaskId : null,
    };
  }, [isLoaded, timerStatus, tasks, recurringTemplates, plannedWork, missedBlock, dueDates, streakAtRisk,
    currentStreak, lastActiveDay, selectedTaskId]);
}

/**
 * Keeps this phone's task reminders in line with what it knows.
 *
 * Mounted once at the root, like the timer notifications. Re-plans whenever
 * the input changes, and each time the app comes to the front, since a new
 * day changes what is due. The rules live in lib/taskReminders.ts.
 */
export function useTaskReminders(): void {
  const userId = useAuthStore((s) => s.user?.id ?? null);
  const input = useTaskReminderInput();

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
    if (!input) return;
    const timer = setTimeout(() => {
      syncTaskReminders(taskRemindersToSchedule({ ...input, now: new Date() }));
    }, SYNC_DELAY_MS);
    return () => clearTimeout(timer);
  }, [userId, input, foregroundTick]);
}

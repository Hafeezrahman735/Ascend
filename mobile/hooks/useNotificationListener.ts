import { useEffect } from 'react';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { getNotificationTarget, isExpoGo, type LocalNotificationType } from '../services/notifications';
import { useTaskStore } from '../stores/taskStore';
import { log } from '../lib/log';

/**
 * Where each notification lands when tapped: somewhere you can act on it.
 * Timer alarms, the daily nudge, the streak and a planned block open Focus;
 * a goal or a due date opens Today; the weekly review opens the calendar week.
 */
function destinationFor(type: LocalNotificationType | null): string | null {
  switch (type) {
    case 'focus_complete':
    case 'break_complete':
    case 'daily_reminder':
    case 'streak_at_risk':
    case 'task_block':
    case 'task_block_missed':
      return '/(tabs)/focus';
    case 'goal_due':
    case 'task_due_tomorrow':
    case 'task_overdue':
      return '/(tabs)';
    case 'weekly_review':
      return '/(tabs)/calendar?view=week';
    default:
      return null;
  }
}

/**
 * Handles what happens when the user taps a notification (from the lock
 * screen, background, or a cold launch), plus foreground receipt logging.
 */
export function useNotificationListener(): void {
  useEffect(() => {
    // Expo Go emits no notifications (see services/notifications.ts), so skip the
    // subscriptions — they'd otherwise trigger Expo Go's "not fully supported" warning.
    if (isExpoGo) return;

    // Fired when the user taps a notification — works backgrounded, closed, or
    // on the lock screen.
    const tapSubscription = Notifications.addNotificationResponseReceivedListener((response) => {
      const { type, taskId } = getNotificationTarget(response);
      const destination = destinationFor(type);

      // A planned block lands on Focus with its task loaded, ready to start.
      // Skipped while a session is running: selectTask refuses then.
      if (taskId && (type === 'task_block' || type === 'task_block_missed')) {
        useTaskStore.getState().selectTask(taskId);
      }

      if (destination) {
        // On a cold launch the router may not be ready yet — retry once.
        try {
          router.replace(destination);
        } catch {
          setTimeout(() => {
            router.replace(destination);
          }, 100);
        }
      }
    });

    // Fired when a notification arrives while the app is foregrounded; the
    // handler set in configureNotificationHandler shows it.
    const receiveSubscription = Notifications.addNotificationReceivedListener((notification) => {
      const type = notification.request.content.data?.type;
      log('[notifications] received in foreground:', type);
    });

    return () => {
      tapSubscription.remove();
      receiveSubscription.remove();
    };
  }, []);
}

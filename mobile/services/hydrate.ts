/**
 * Loading a signed-in user's data: what bootstrap does on a cold start, and
 * what sign-in and sign-up now do too.
 *
 * Sign-in used to load only the timer's stats, so a brand-new account reached
 * onboarding and Today with settings, goals, tasks and profile never loaded.
 * hydrateAfterAuth runs the same two steps as bootstrap.
 */
import { useGamificationStore } from '../stores/gamificationStore';
import { useTaskStore } from '../stores/taskStore';
import { pruneLegacyDailyAggregates } from '../store/sync';
import { useTimerStore } from '../stores/timerStore';
import { useSocialStore } from '../stores/socialStore';
import { useGoalStore } from '../stores/goalStore';
import { useUserSettingsStore } from '../stores/userSettingsStore';
import { useHeroCardStore } from '../stores/heroCardStore';
import { log } from '../lib/log';
import { syncDailyTarget } from './dailyTargetSync';

// Blocking hydration: everything the first painted screen needs. Settings come
// first so the theme is correct before the UI appears.
export async function hydrateForUser(userId: string): Promise<void> {
  await useUserSettingsStore.getState().load(userId);
  await useTaskStore.getState().hydrateTasks(userId);
  await useGoalStore.getState().hydrateGoals(userId);
  await useTimerStore.getState().hydrate(userId);
  // After the timer settings are read from disk, so that read cannot overwrite
  // the account's value. Not awaited: it needs /auth/me and the first paint does not.
  void syncDailyTarget(userId);
  // Before the first paint of the Today tab: without the baseline the hero
  // rotation thinks it has never shown overdue work, and the urgency card leads
  // again on every cold launch — the behaviour the cap exists to prevent.
  await useHeroCardStore.getState().load(userId);
}

// Non-blocking refresh. Deliberately unawaited — these populate screens the
// user has not reached yet.
export function refreshBackgroundData(): void {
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

/** After a successful sign-in or sign-up: block on what the next screen needs. */
export async function hydrateAfterAuth(userId: string): Promise<void> {
  await hydrateForUser(userId);
  refreshBackgroundData();
}

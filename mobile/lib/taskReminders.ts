import type { DayOfWeek, Task } from '../types';
import { getLocalDateString, parseLocalDate } from '../utils/date';

/**
 * Which task reminders should be pending on this phone, and when each fires.
 *
 * Pure, like goalReminders.ts, so vitest can reach it; services/notifications
 * is the effectful half. The same three facts hold here:
 *
 * 1. Days are LOCAL calendar days ('YYYY-MM-DD') and times are minutes from
 *    local midnight, so every fire time is built with the local Date
 *    constructor. A 9:00 block fires at 9:00 wherever the phone is.
 * 2. iOS keeps at most 64 pending local notifications per app and silently
 *    drops the rest. Goals hold up to 10, the daily reminder 1, the timer 2,
 *    the weekly review 1; task reminders take the soonest MAX_TASK_REMINDERS.
 * 3. Every identifier starts with ID_PREFIX, so a sync can find and replace
 *    its own reminders without touching anything else that is scheduled.
 *
 * Reminders are local, so they only fire on the phone that scheduled them,
 * and only reflect what that phone last loaded. The sync runs whenever tasks,
 * settings or the streak change, and when the app comes to the front.
 */

/** How far ahead reminders are scheduled. The sync re-runs well inside it. */
export const REMINDER_WINDOW_DAYS = 7;

/** Pending task reminders allowed at once (see note 2). */
export const MAX_TASK_REMINDERS = 40;

/** How long into a planned block, with nothing started, before the nudge. */
export const MISSED_BLOCK_AFTER_MINUTES = 15;

/** Local hour for "due tomorrow" and "overdue" reminders. */
export const DUE_REMINDER_HOUR = 9;

/** Local hour for the streak-at-risk reminder. */
export const STREAK_REMINDER_HOUR = 20;

const ID_PREFIX = 'ascend-task-';

export type TaskReminderType =
  | 'task_block'
  | 'task_block_missed'
  | 'task_due_tomorrow'
  | 'task_overdue'
  | 'streak_at_risk';

export interface TaskReminderPrefs {
  /** A work block's or a recurring task's start time. */
  plannedWork: boolean;
  /** 15 minutes into a planned block with no session started. */
  missedBlock: boolean;
  /** The day before a due date, and the day after a missed one. */
  dueDates: boolean;
  /** 8pm, when there is a streak and no focus session today. */
  streakAtRisk: boolean;
}

export interface TaskReminderInput {
  /** GET /tasks: one-off tasks, plus today's row of each recurring task. */
  tasks: Task[];
  /** GET /tasks/recurring: each recurring task as itself. */
  recurringTemplates: Task[];
  prefs: TaskReminderPrefs;
  currentStreak: number;
  /** Local day of the last focus session, from any device. */
  lastActiveDay: string | null;
  /** The task in a running or paused focus session, if any. */
  activeTaskId: string | null;
  now: Date;
}

export interface TaskReminder {
  identifier: string;
  type: TaskReminderType;
  taskId: string | null;
  fireAt: Date;
  title: string;
  body: string;
}

/** True for identifiers this feature owns, and nothing else the app schedules. */
export function isTaskReminderId(identifier: string): boolean {
  return identifier.startsWith(ID_PREFIX);
}

const WEEKDAYS: DayOfWeek[] = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

function at(day: string, minutes: number): Date {
  const d = parseLocalDate(day);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), Math.floor(minutes / 60), minutes % 60);
}

function shiftDay(day: string, days: number): string {
  const d = parseLocalDate(day);
  return getLocalDateString(new Date(d.getFullYear(), d.getMonth(), d.getDate() + days));
}

function clock(minutes: number): string {
  return at('2000-01-01', minutes).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

/** The days a planned range of work happens on, with its times. */
interface Slot {
  task: Task;
  day: string;
  start: number;
  end: number;
  /** A session for this task already happened that day. */
  worked: boolean;
}

/** Timed work blocks of open one-off tasks. */
function blockSlots(tasks: Task[], today: string): Slot[] {
  return tasks
    .filter((t) => !t.isRecurring && !t.isOccurrence && !t.isCompleted && !t.isArchived)
    .flatMap((task) =>
      (task.blocks ?? [])
        .filter((b) => b.startMinutes !== null && b.endMinutes !== null)
        .map((b) => ({
          task,
          day: b.date,
          start: b.startMinutes as number,
          end: b.endMinutes as number,
          worked: b.date === today && task.sessionDates.includes(today),
        })),
    );
}

/** Each day in the window a recurring task repeats on, while still open. */
function recurringSlots(templates: Task[], tasks: Task[], today: string, days: string[]): Slot[] {
  return templates
    .filter((t) => !t.isCompleted && !t.isArchived && t.startMinutes != null && t.endMinutes != null)
    .flatMap((task) => {
      const lastDay = task.repeatsUntil ?? task.dueDate ?? null;
      const firstDay = getLocalDateString(new Date(task.createdAt));
      const todayRow = tasks.find((r) => r.isOccurrence && r.id === task.id && r.occurrenceDate === today);
      return days
        .filter((day) => day >= firstDay && (!lastDay || day <= lastDay))
        .filter((day) => task.recurringDays.length === 0
          || task.recurringDays.includes(WEEKDAYS[parseLocalDate(day).getDay()]))
        // Today's tick is the only one that can already be done.
        .filter((day) => !(day === today && todayRow?.isCompleted))
        .map((day) => ({
          task,
          day,
          start: task.startMinutes as number,
          end: task.endMinutes as number,
          worked: day === today && (todayRow?.sessionsOnTask ?? 0) > 0,
        }));
    });
}

function slotReminders(slot: Slot, prefs: TaskReminderPrefs, activeTaskId: string | null): TaskReminder[] {
  const { task, day, start, end } = slot;
  const key = `${task.id}-${day}-${start}`;
  const out: TaskReminder[] = [];
  if (prefs.plannedWork) {
    out.push({
      identifier: `${ID_PREFIX}block-${key}`,
      type: 'task_block',
      taskId: task.id,
      fireAt: at(day, start),
      title: `Time to work: ${task.title}`,
      body: `Planned ${clock(start)}–${clock(end)}. Tap to start focusing.`,
    });
  }
  const nudgeAt = start + MISSED_BLOCK_AFTER_MINUTES;
  const startedAlready = slot.worked || activeTaskId === task.id;
  if (prefs.missedBlock && nudgeAt < end && !startedAlready) {
    out.push({
      identifier: `${ID_PREFIX}missed-${key}`,
      type: 'task_block_missed',
      taskId: task.id,
      fireAt: at(day, nudgeAt),
      title: `Still planning to work on ${task.title}?`,
      body: `It was planned for ${clock(start)}. Start now, or move it.`,
    });
  }
  return out;
}

function dueReminders(tasks: Task[]): TaskReminder[] {
  return tasks
    .filter((t) => !t.isRecurring && !t.isOccurrence && !t.isCompleted && !t.isArchived && t.dueDate)
    .flatMap((task) => {
      const due = task.dueDate as string;
      return [
        {
          identifier: `${ID_PREFIX}due-${task.id}-${due}`,
          type: 'task_due_tomorrow' as const,
          taskId: task.id,
          fireAt: at(shiftDay(due, -1), DUE_REMINDER_HOUR * 60),
          title: `Due tomorrow: ${task.title}`,
          body: 'Plan a work block today so it gets done.',
        },
        {
          identifier: `${ID_PREFIX}overdue-${task.id}-${due}`,
          type: 'task_overdue' as const,
          taskId: task.id,
          fireAt: at(shiftDay(due, 1), DUE_REMINDER_HOUR * 60),
          title: `Overdue: ${task.title}`,
          body: 'It was due yesterday. Finish it, or set a new date.',
        },
      ];
    });
}

function streakReminder(input: TaskReminderInput, today: string): TaskReminder[] {
  if (!input.prefs.streakAtRisk || input.currentStreak <= 0 || input.lastActiveDay === today) return [];
  const days = input.currentStreak;
  return [{
    identifier: `${ID_PREFIX}streak`,
    type: 'streak_at_risk',
    taskId: null,
    fireAt: at(today, STREAK_REMINDER_HOUR * 60),
    title: `Keep your ${days}-day streak`,
    body: 'No focus session yet today. One session keeps it going.',
  }];
}

/**
 * Every reminder that should be pending now, soonest first, capped.
 *
 * Only future fire times inside the window are kept. Identifiers are stable
 * per task, day and time, so a re-sync replaces rather than duplicates.
 */
export function taskRemindersToSchedule(input: TaskReminderInput): TaskReminder[] {
  const { now, prefs } = input;
  const today = getLocalDateString(now);
  const days = Array.from({ length: REMINDER_WINDOW_DAYS }, (_, i) => shiftDay(today, i));
  const windowEnd = at(shiftDay(today, REMINDER_WINDOW_DAYS), 0);

  const slots = [
    ...blockSlots(input.tasks, today),
    ...recurringSlots(input.recurringTemplates, input.tasks, today, days),
  ];
  const all = [
    ...slots.flatMap((s) => slotReminders(s, prefs, input.activeTaskId)),
    ...(prefs.dueDates ? dueReminders(input.tasks) : []),
    ...streakReminder(input, today),
  ];

  return all
    .filter((r) => r.fireAt > now && r.fireAt < windowEnd)
    .sort((a, b) => a.fireAt.getTime() - b.fireAt.getTime())
    .slice(0, MAX_TASK_REMINDERS);
}

/**
 * When a reminder fires, for the bell sheet's Upcoming list:
 * "Today 2:00 PM", "Tomorrow 9:00 AM", or "Thu 6:00 PM" later in the week.
 */
export function upcomingLabel(fireAt: Date, now: Date): string {
  const time = fireAt.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  const day = getLocalDateString(fireAt);
  const today = getLocalDateString(now);
  if (day === today) return `Today ${time}`;
  if (day === shiftDay(today, 1)) return `Tomorrow ${time}`;
  return `${fireAt.toLocaleDateString(undefined, { weekday: 'short' })} ${time}`;
}

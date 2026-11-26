import { describe, expect, it } from 'vitest';
import type { Task } from '../types';
import {
  MAX_TASK_REMINDERS,
  isTaskReminderId,
  taskRemindersToSchedule,
  upcomingLabel,
  type TaskReminderInput,
  type TaskReminderPrefs,
} from './taskReminders';

// Wednesday 25 Nov 2026, 08:00 local.
const NOW = new Date(2026, 10, 25, 8, 0);
const TODAY = '2026-11-25';
const ALL_ON: TaskReminderPrefs = { plannedWork: true, missedBlock: true, dueDates: true, streakAtRisk: true };

function task(over: Partial<Task> = {}): Task {
  return {
    id: 'report', title: 'Write report', tags: [], priority: 'medium',
    isArchived: false, isCompleted: false, isRecurring: false, isOccurrence: false,
    occurrenceDate: null, repeatsUntil: null, recurringDays: [], blocks: [],
    sessionDates: [], sessionsOnTask: 0, createdAt: '2026-11-01T12:00:00.000Z',
    ...over,
  } as Task;
}

function plan(over: Partial<TaskReminderInput> = {}) {
  return taskRemindersToSchedule({
    tasks: [], recurringTemplates: [], prefs: ALL_ON,
    currentStreak: 0, lastActiveDay: null, activeTaskId: null, now: NOW,
    ...over,
  });
}

const fire = (d: Date) => [d.getDate(), d.getHours(), d.getMinutes()];

describe('work blocks', () => {
  const blocked = task({ blocks: [{ date: TODAY, startMinutes: 14 * 60, endMinutes: 15 * 60 }] });

  it('reminds at the start and nudges 15 minutes in', () => {
    const out = plan({ tasks: [blocked] });
    expect(out.map((r) => [r.type, ...fire(r.fireAt)])).toEqual([
      ['task_block', 25, 14, 0],
      ['task_block_missed', 25, 14, 15],
    ]);
    expect(out[0].title).toBe('Time to work: Write report');
    expect(out.every((r) => isTaskReminderId(r.identifier))).toBe(true);
  });

  it('skips the nudge once that task was worked on today, or is in the timer', () => {
    expect(plan({ tasks: [{ ...blocked, sessionDates: [TODAY] }] }).map((r) => r.type)).toEqual(['task_block']);
    expect(plan({ tasks: [blocked], activeTaskId: 'report' }).map((r) => r.type)).toEqual(['task_block']);
  });

  it('skips the nudge when the block is 15 minutes or shorter', () => {
    const short = task({ blocks: [{ date: TODAY, startMinutes: 600, endMinutes: 615 }] });
    expect(plan({ tasks: [short] }).map((r) => r.type)).toEqual(['task_block']);
  });

  it('ignores untimed blocks, past times, done tasks and days past the window', () => {
    const tasks = [
      task({ id: 'a', blocks: [{ date: TODAY, startMinutes: null, endMinutes: null }] }),
      task({ id: 'b', blocks: [{ date: TODAY, startMinutes: 7 * 60, endMinutes: 7 * 60 + 10 }] }),
      task({ id: 'c', isCompleted: true, blocks: [{ date: TODAY, startMinutes: 900, endMinutes: 960 }] }),
      task({ id: 'd', blocks: [{ date: '2026-12-09', startMinutes: 900, endMinutes: 960 }] }),
    ];
    expect(plan({ tasks })).toEqual([]);
  });

  it('follows the toggles', () => {
    expect(plan({ tasks: [blocked], prefs: { ...ALL_ON, plannedWork: false } }).map((r) => r.type))
      .toEqual(['task_block_missed']);
    expect(plan({ tasks: [blocked], prefs: { ...ALL_ON, missedBlock: false } }).map((r) => r.type))
      .toEqual(['task_block']);
  });
});

describe('recurring tasks', () => {
  // Mon, Wed, Fri at 18:00–18:30.
  const gym = task({
    id: 'gym', title: 'Gym', isRecurring: true, recurringDays: ['mon', 'wed', 'fri'],
    startMinutes: 18 * 60, endMinutes: 18 * 60 + 30,
  });

  it('reminds on each repeating day in the next week', () => {
    const starts = plan({ recurringTemplates: [gym], prefs: { ...ALL_ON, missedBlock: false } });
    expect(starts.map((r) => fire(r.fireAt))).toEqual([[25, 18, 0], [27, 18, 0], [30, 18, 0]]);
  });

  it('skips today once today is ticked', () => {
    const todayRow = { ...gym, isOccurrence: true, occurrenceDate: TODAY, isCompleted: true };
    const out = plan({ tasks: [todayRow], recurringTemplates: [gym], prefs: { ...ALL_ON, missedBlock: false } });
    expect(out.map((r) => r.fireAt.getDate())).toEqual([27, 30]);
  });

  it('stops after the last day and for a completed series', () => {
    expect(plan({ recurringTemplates: [{ ...gym, repeatsUntil: TODAY }], prefs: { ...ALL_ON, missedBlock: false } })
      .map((r) => r.fireAt.getDate())).toEqual([25]);
    expect(plan({ recurringTemplates: [{ ...gym, isCompleted: true }] })).toEqual([]);
  });

  it('needs a time of day', () => {
    expect(plan({ recurringTemplates: [{ ...gym, startMinutes: null, endMinutes: null }] })).toEqual([]);
  });
});

describe('due dates', () => {
  it('reminds at 9am the day before and the day after', () => {
    const out = plan({ tasks: [task({ dueDate: '2026-11-27' })] });
    expect(out.map((r) => [r.type, ...fire(r.fireAt)])).toEqual([
      ['task_due_tomorrow', 26, 9, 0],
      ['task_overdue', 28, 9, 0],
    ]);
  });

  it('sends only what is still ahead', () => {
    // Due today: "due tomorrow" was yesterday, overdue is tomorrow at 9.
    expect(plan({ tasks: [task({ dueDate: TODAY })] }).map((r) => r.type)).toEqual(['task_overdue']);
  });

  it('is off with the toggle and for done tasks', () => {
    expect(plan({ tasks: [task({ dueDate: '2026-11-27' })], prefs: { ...ALL_ON, dueDates: false } })).toEqual([]);
    expect(plan({ tasks: [task({ dueDate: '2026-11-27', isCompleted: true })] })).toEqual([]);
  });
});

describe('streak at risk', () => {
  it('fires at 8pm when there is a streak and no session today', () => {
    const out = plan({ currentStreak: 4, lastActiveDay: '2026-11-24' });
    expect(out.map((r) => [r.type, ...fire(r.fireAt)])).toEqual([['streak_at_risk', 25, 20, 0]]);
    expect(out[0].title).toBe('Keep your 4-day streak');
  });

  it('stays quiet once you focused today, with no streak, or after 8pm', () => {
    expect(plan({ currentStreak: 4, lastActiveDay: TODAY })).toEqual([]);
    expect(plan({ currentStreak: 0 })).toEqual([]);
    expect(plan({ currentStreak: 4, now: new Date(2026, 10, 25, 20, 30) })).toEqual([]);
  });
});

describe('the cap', () => {
  it('keeps only the soonest reminders', () => {
    const tasks = Array.from({ length: 30 }, (_, i) => task({
      id: `t${i}`,
      blocks: [{ date: TODAY, startMinutes: 9 * 60 + i * 20, endMinutes: 9 * 60 + i * 20 + 60 }],
    }));
    const out = plan({ tasks });
    expect(out).toHaveLength(MAX_TASK_REMINDERS);
    const times = out.map((r) => r.fireAt.getTime());
    expect(times).toEqual([...times].sort((a, b) => a - b));
  });
});

describe('upcomingLabel', () => {
  const time = (d: Date) => d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });

  it('names today and tomorrow, and the weekday after that', () => {
    const today = new Date(2026, 10, 25, 14, 0);
    const tomorrow = new Date(2026, 10, 26, 9, 0);
    const friday = new Date(2026, 10, 27, 18, 0);
    expect(upcomingLabel(today, NOW)).toBe(`Today ${time(today)}`);
    expect(upcomingLabel(tomorrow, NOW)).toBe(`Tomorrow ${time(tomorrow)}`);
    expect(upcomingLabel(friday, NOW)).toBe(`${friday.toLocaleDateString(undefined, { weekday: 'short' })} ${time(friday)}`);
  });
});

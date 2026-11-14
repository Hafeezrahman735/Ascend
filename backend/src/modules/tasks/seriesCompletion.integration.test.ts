import { describe, it, expect } from 'vitest';
import { createUser, authed, type TestUser } from '../../test/factories';
import { prisma } from '../../lib/prisma';

/**
 * Completing a recurring series, and the missed-day figures
 * (docs/designs/tasks-recurring-blocks-sessions.md, test cases R1, R6, R6b,
 * R6c, R9), against a real database.
 *
 * Any series can be completed; it stops after the completion day. The first
 * completion pays a one-time bonus (a one-off task's XP for its priority);
 * reopening keeps it and completing again pays nothing. Days up to the
 * completion day can still be ticked. Every request sends the client's local
 * day, as the app does.
 */

const DAY_NAMES = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

/** Local date N days from today, 'YYYY-MM-DD'. */
function dayOffset(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function dayNameOffset(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return DAY_NAMES[d.getDay()];
}

const today = () => dayOffset(0);
const q = () => `localDate=${encodeURIComponent(today())}`;

async function makeHabit(
  user: TestUser,
  opts: { endsOn?: string | null; recurringDays?: string[]; createdOn?: string } = {},
) {
  return prisma.task.create({
    data: {
      userId: user.id,
      title: 'Read for 20 minutes',
      priority: 'medium',
      isRecurring: true,
      recurringDays: opts.recurringDays ?? [],
      dueDate: opts.endsOn ? new Date(`${opts.endsOn}T00:00:00.000Z`) : null,
      createdAt: opts.createdOn
        ? new Date(`${opts.createdOn}T12:00:00.000Z`)
        : new Date(Date.now() - 30 * 86_400_000),
    },
  });
}

/** The bonus for a medium-priority series (TASK_COMPLETION_XP.medium). */
const BONUS = 20;

const patch = (user: TestUser, id: string, body: object) =>
  authed(user).patch(`/tasks/${id}?${q()}`).send(body);

async function userStats(user: TestUser) {
  return prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { xp: true, tasksCompleted: true } });
}

async function recurringRow(user: TestUser, id: string) {
  const res = await authed(user).get(`/tasks/recurring?${q()}`);
  expect(res.status).toBe(200);
  return res.body.data.find((t: { id: string }) => t.id === id);
}

describe('PATCH /tasks/:id — completing a recurring series', () => {
  it('R6: completes an ended series with a one-time bonus, and reopens it', async () => {
    const user = await createUser();
    const habit = await makeHabit(user, { endsOn: dayOffset(-3) });
    const before = await userStats(user);

    const done = await patch(user, habit.id, { isCompleted: true });
    expect(done.status).toBe(200);
    expect(done.body.data.isCompleted).toBe(true);
    expect(done.body.data.completedAt).not.toBeNull();
    expect(done.body.reward).not.toBeNull();
    // The bonus is XP only: no task counted as completed.
    expect(await userStats(user)).toEqual({ xp: before.xp + BONUS, tasksCompleted: before.tasksCompleted });

    const row = await recurringRow(user, habit.id);
    expect(row).toMatchObject({ isCompleted: true, seriesFinished: true, yesterdayOpen: false });

    const reopened = await patch(user, habit.id, { isCompleted: false });
    expect(reopened.status).toBe(200);
    expect(reopened.body.data.isCompleted).toBe(false);
    expect(reopened.body.data.completedAt).toBeNull();
    // Reopening keeps the bonus...
    expect((await userStats(user)).xp).toBe(before.xp + BONUS);

    // ...and completing again pays nothing more.
    const again = await patch(user, habit.id, { isCompleted: true });
    expect(again.status).toBe(200);
    expect(again.body.reward).toBeNull();
    expect((await userStats(user)).xp).toBe(before.xp + BONUS);
  });

  it('pays the bonus once when two completions race', async () => {
    const user = await createUser();
    const habit = await makeHabit(user, { endsOn: dayOffset(-3) });
    const before = await userStats(user);

    await Promise.all([patch(user, habit.id, { isCompleted: true }), patch(user, habit.id, { isCompleted: true })]);

    expect((await userStats(user)).xp).toBe(before.xp + BONUS);
  });

  it('R6b: completes a series whose end comes before its next scheduled day', async () => {
    const user = await createUser();
    // Scheduled only three days from now, but ending in two.
    const habit = await makeHabit(user, { recurringDays: [dayNameOffset(3)], endsOn: dayOffset(2) });

    const res = await patch(user, habit.id, { isCompleted: true });

    expect(res.status).toBe(200);
    expect(res.body.data.isCompleted).toBe(true);
  });

  it('R6c: completes a series with no end date, which then stops repeating', async () => {
    const user = await createUser();
    const habit = await makeHabit(user, { endsOn: null });
    const before = await userStats(user);

    const res = await patch(user, habit.id, { isCompleted: true });

    expect(res.status).toBe(200);
    expect(res.body.data.isCompleted).toBe(true);
    // Stamped with the local completion day: noon UTC of it.
    expect(res.body.data.completedAt).toBe(`${today()}T12:00:00.000Z`);
    expect((await userStats(user)).xp).toBe(before.xp + BONUS);
    const listed = await authed(user).get(`/tasks?${q()}`);
    expect(listed.body.data.some((t: { id: string }) => t.id === habit.id)).toBe(false);
  });

  it('refuses changing the task kind and completing it in one request', async () => {
    const user = await createUser();
    const habit = await makeHabit(user, { endsOn: dayOffset(-3) });

    const res = await patch(user, habit.id, { isCompleted: true, isRecurring: false });

    expect(res.status).toBe(400);
    const stored = await prisma.task.findUniqueOrThrow({ where: { id: habit.id } });
    expect(stored).toMatchObject({ isCompleted: false, isRecurring: true });
  });

  it("returns 404 for another user's series", async () => {
    const owner = await createUser();
    const other = await createUser();
    const habit = await makeHabit(owner, { endsOn: dayOffset(-3) });

    const res = await patch(other, habit.id, { isCompleted: true });

    expect(res.status).toBe(404);
  });
});

describe('PUT /tasks/:id/completions/:date — a completed or ended series', () => {
  it('lets a missed day up to the completion day be marked, and refuses later days', async () => {
    const user = await createUser();
    const habit = await makeHabit(user, { endsOn: null });
    // Completed yesterday, as PATCH stamps it: noon UTC of that local day.
    await prisma.task.update({
      where: { id: habit.id },
      data: { isCompleted: true, completedAt: new Date(`${dayOffset(-1)}T12:00:00.000Z`) },
    });
    const before = await userStats(user);

    const yesterday = await authed(user).put(`/tasks/${habit.id}/completions/${dayOffset(-1)}`).send({ localDate: today() });
    expect(yesterday.status).toBe(200);
    expect(yesterday.body.data.changed).toBe(true);
    // A marked day pays as it would on an open series.
    expect((await userStats(user)).xp).toBe(before.xp + BONUS);

    const todayTick = await authed(user).put(`/tasks/${habit.id}/completions/${today()}`).send({ localDate: today() });
    expect(todayTick.status).toBe(400);
    expect(todayTick.body.error).toBe('This series is completed');

    await patch(user, habit.id, { isCompleted: false });
    const reopened = await authed(user).put(`/tasks/${habit.id}/completions/${today()}`).send({ localDate: today() });
    expect(reopened.status).toBe(200);
  });

  it('offers yesterday on a series completed today', async () => {
    const user = await createUser();
    const habit = await makeHabit(user, { createdOn: dayOffset(-5), endsOn: null });
    await patch(user, habit.id, { isCompleted: true });

    const row = await recurringRow(user, habit.id);

    expect(row).toMatchObject({ isCompleted: true, yesterdayOpen: true });
  });

  it('refuses a tick on a day after the series ends', async () => {
    const user = await createUser();
    const habit = await makeHabit(user, { endsOn: dayOffset(-2) });

    const res = await authed(user).put(`/tasks/${habit.id}/completions/${dayOffset(-1)}`).send({ localDate: today() });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Date is after the task stops repeating');
  });
});

describe('GET /tasks/recurring — missed days', () => {
  it('R1/R9: counts from the creation day to yesterday, which stays tickable', async () => {
    const user = await createUser();
    // Daily, created five days ago. Done five and three days ago; yesterday unticked.
    const habit = await makeHabit(user, { createdOn: dayOffset(-5) });
    await prisma.recurringCompletion.createMany({
      data: [dayOffset(-5), dayOffset(-3)].map((date) => ({ userId: user.id, taskId: habit.id, date })),
    });

    const row = await recurringRow(user, habit.id);

    // Window: -5 .. -1 = 5 scheduled days, 2 done; yesterday counts as missed until marked.
    expect(row).toMatchObject({
      scheduledDays: 5,
      doneOnSchedule: 2,
      missedDays: 3,
      totalCompletions: 2,
      yesterdayOpen: true,
      seriesFinished: false,
    });
  });

  it('leaves a completed series off the day list', async () => {
    const user = await createUser();
    const habit = await makeHabit(user, { endsOn: dayOffset(-3) });
    await patch(user, habit.id, { isCompleted: true });

    const res = await authed(user).get(`/tasks?${q()}`);

    expect(res.status).toBe(200);
    expect(res.body.data.some((t: { id: string }) => t.id === habit.id)).toBe(false);
  });
});

describe('GET /calendar — a completed series', () => {
  it('keeps its past days, done and missed, and drops every later day', async () => {
    const user = await createUser();
    // Daily with no end date, created three days ago; done only two days ago.
    const habit = await makeHabit(user, { createdOn: dayOffset(-3), endsOn: null });
    await prisma.recurringCompletion.create({ data: { userId: user.id, taskId: habit.id, date: dayOffset(-2) } });
    const days = async () => {
      const res = await authed(user).get(`/calendar?start=${dayOffset(-3)}&end=${dayOffset(3)}`);
      expect(res.status).toBe(200);
      return res.body.data.items
        .filter((i: { type: string; data: { id?: string } }) => i.type === 'habit_instance' && i.data?.id === habit.id)
        .map((i: { date: string }) => i.date)
        .sort();
    };

    // Before completing: every day, forever.
    expect(await days()).toEqual([-3, -2, -1, 0, 1, 2, 3].map(dayOffset));

    await patch(user, habit.id, { isCompleted: true });

    // After: up to and including the completion day (today), nothing later.
    expect(await days()).toEqual([-3, -2, -1, 0].map(dayOffset));

    // Reopening brings the future back.
    await patch(user, habit.id, { isCompleted: false });
    expect(await days()).toEqual([-3, -2, -1, 0, 1, 2, 3].map(dayOffset));
  });
});

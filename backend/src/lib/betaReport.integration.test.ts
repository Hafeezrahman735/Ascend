import { describe, expect, it } from 'vitest';
import { createUser, type TestUser } from '../test/factories';
import { prisma } from './prisma';
import { betaReport } from './betaReport';

/**
 * The beta report against a real database: who it includes, what it counts,
 * and that it writes nothing. Users are registered through the real route, so
 * createdAt is "now"; `since` is set relative to that.
 */

const today = () => new Date().toISOString().slice(0, 10);
const longAgo = '2000-01-01';
const future = '2999-01-01';

async function focus(user: TestUser, localDate: string | null, taskId: string | null = null, minutes = 25) {
  await prisma.session.create({
    data: {
      userId: user.id, type: 'focus', durationSeconds: minutes * 60, completedAt: new Date(),
      localDate, taskId,
    },
  });
}

async function taskWithBlock(user: TestUser, date: string | null) {
  const task = await prisma.task.create({ data: { userId: user.id, title: 'Plan' } });
  if (date) await prisma.workBlock.create({ data: { userId: user.id, taskId: task.id, date } });
  return task.id;
}

describe('betaReport', () => {
  it('reports activation, return and plan met per tester, including one who never focused', async () => {
    const active = await createUser({ username: 'active_tester' });
    const idle = await createUser({ username: 'idle_tester' });

    const planned = await taskWithBlock(active, '2026-12-01');
    await taskWithBlock(active, null);
    await focus(active, '2026-12-01', planned);          // plan met
    await focus(active, '2026-12-03', planned, 50);      // returned, not planned that day
    await focus(active, null);                           // approx
    await prisma.session.create({                         // a break is not focus
      data: { userId: active.id, type: 'short_break', durationSeconds: 300, completedAt: new Date(), localDate: '2026-12-04' },
    });
    await taskWithBlock(idle, '2026-12-02');

    const rows = await betaReport({ since: longAgo });
    const byName = Object.fromEntries(rows.map((r) => [r.username, r]));

    expect(byName.active_tester).toMatchObject({
      activated: true, sessions: 3, focusMinutes: 100, returned: true, approxSessions: 1,
      tasksCreated: 2, tasksWithBlock: 1, plannedDays: 1, planMetSessions: 1,
    });
    expect(byName.active_tester.activeDays).toBe(3); // 1st, 3rd, and today's UTC day for the null one
    expect(byName.idle_tester).toMatchObject({
      activated: false, daysToFirstSession: null, sessions: 0, returned: false, tasksCreated: 1, plannedDays: 1,
    });
    expect(byName.idle_tester.signupDay).toBe(today());
  });

  it('leaves out seed accounts unless they are listed', async () => {
    const seeded = await createUser({ username: 'test_user_1' });
    const demo = await createUser({ email: 'leo@ascend.app', username: 'leo_kim' });
    await createUser({ username: 'real_tester' });

    const names = (rows: { username: string }[]) => rows.map((r) => r.username).sort();
    expect(names(await betaReport({ since: longAgo }))).toEqual(['real_tester']);
    expect(names(await betaReport({ since: longAgo, userIds: [seeded.id, demo.id] })))
      .toEqual(['leo_kim', 'real_tester', 'test_user_1']);
  });

  it('includes only accounts created since the given day, plus listed ones', async () => {
    const tester = await createUser({ username: 'listed_tester' });
    expect(await betaReport({ since: future })).toEqual([]);
    expect((await betaReport({ since: future, userIds: [tester.id] })).map((r) => r.username)).toEqual(['listed_tester']);
  });

  it('keeps each tester to their own rows', async () => {
    const a = await createUser({ username: 'tester_a' });
    const b = await createUser({ username: 'tester_b' });
    const aTask = await taskWithBlock(a, '2026-12-01');
    await focus(a, '2026-12-01', aTask);

    const rows = await betaReport({ since: longAgo });
    expect(rows.find((r) => r.userId === b.id)).toMatchObject({ sessions: 0, tasksCreated: 0, planMetSessions: 0 });
    expect(rows.find((r) => r.userId === a.id)).toMatchObject({ sessions: 1, planMetSessions: 1 });
  });

  it('writes nothing', async () => {
    const tester = await createUser({ username: 'readonly_tester' });
    await focus(tester, '2026-12-01');
    const before = await prisma.user.findUniqueOrThrow({ where: { id: tester.id } });
    const counts = async () => Promise.all([prisma.session.count(), prisma.task.count(), prisma.workBlock.count(), prisma.user.count()]);
    const countsBefore = await counts();

    await betaReport({ since: longAgo });

    expect(await counts()).toEqual(countsBefore);
    expect((await prisma.user.findUniqueOrThrow({ where: { id: tester.id } })).updatedAt).toEqual(before.updatedAt);
  });
});

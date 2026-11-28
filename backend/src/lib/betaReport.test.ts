import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';
import {
  SEED_DEMO_EMAILS, checkReportHost, formatReportTable, isSeedAccount, parseReportArgs, summarizeUser,
  type ReportSession,
} from './betaReport';

const user = { id: 'u1', username: 'tester', createdAt: new Date('2026-12-01T10:00:00Z') };
const session = (over: Partial<ReportSession> = {}): ReportSession => ({
  taskId: null, durationSeconds: 1500, completedAt: new Date('2026-12-01T12:00:00Z'),
  localDate: '2026-12-01', localDateApprox: false, ...over,
});

describe('summarizeUser', () => {
  it('shows a tester who never focused as not activated', () => {
    const row = summarizeUser({ user, sessions: [], taskIds: ['t1'], blocks: [{ taskId: 't1', date: '2026-12-01' }] });
    expect(row).toMatchObject({
      activated: false, daysToFirstSession: null, activeDays: 0, returned: false,
      sessions: 0, tasksCreated: 1, tasksWithBlock: 1, plannedDays: 1, planMetSessions: 0,
    });
  });

  it('counts active days by local day, and returned only after a later day', () => {
    const sameDay = summarizeUser({ user, sessions: [session(), session()], taskIds: [], blocks: [] });
    expect(sameDay).toMatchObject({ activeDays: 1, returned: false, sessions: 2, focusMinutes: 50, daysToFirstSession: 0 });

    const later = summarizeUser({ user, sessions: [session({ localDate: '2026-12-03' }), session()], taskIds: [], blocks: [] });
    expect(later).toMatchObject({ activeDays: 2, returned: true, firstActiveDay: '2026-12-01', lastActiveDay: '2026-12-03' });
  });

  it('counts a session as plan met only on a block for that task and day', () => {
    const row = summarizeUser({
      user,
      sessions: [
        session({ taskId: 't1' }),                          // planned today: met
        session({ taskId: 't1', localDate: '2026-12-02' }), // no block that day
        session({ taskId: 't2' }),                          // another task's block
        session(),                                          // no task
      ],
      taskIds: ['t1', 't2', 't3'],
      blocks: [{ taskId: 't1', date: '2026-12-01' }, { taskId: 't1', date: '2026-12-05' }],
    });
    expect(row).toMatchObject({ planMetSessions: 1, tasksCreated: 3, tasksWithBlock: 1, plannedDays: 2 });
  });

  it('flags a fallback or inferred day as approx', () => {
    const row = summarizeUser({
      user,
      sessions: [session({ localDate: null, completedAt: new Date('2026-12-04T23:30:00Z') }), session({ localDateApprox: true })],
      taskIds: [], blocks: [],
    });
    expect(row).toMatchObject({ approxSessions: 2, lastActiveDay: '2026-12-04' });
  });

  it('never reports a negative wait for a local day before the UTC signup day', () => {
    const row = summarizeUser({ user, sessions: [session({ localDate: '2026-11-30' })], taskIds: [], blocks: [] });
    expect(row.daysToFirstSession).toBe(0);
  });
});

describe('isSeedAccount', () => {
  it('leaves out the demo, screenshot and seeded accounts', () => {
    expect(isSeedAccount({ username: 'test_user_1', email: 'a@example.com' })).toBe(true);
    expect(isSeedAccount({ username: 'x', email: 'demo1@ascend.invalid' })).toBe(true);
    expect(isSeedAccount({ username: 'x', email: 'Leo@Ascend.app' })).toBe(true);
    expect(isSeedAccount({ username: 'tester', email: 'tester@gmail.com' })).toBe(false);
  });

  it('knows every account prisma/seed-demo-users.ts creates', () => {
    const seed = readFileSync(join(__dirname, '../../prisma/seed-demo-users.ts'), 'utf8');
    const emails = [...seed.matchAll(/email: '([^']+)'/g)].map((m) => m[1].toLowerCase());
    expect(emails.length).toBeGreaterThan(0);
    expect([...emails].sort()).toEqual([...SEED_DEMO_EMAILS].sort());
  });
});

describe('parseReportArgs', () => {
  it('requires --env and --since', () => {
    expect(parseReportArgs(['--since', '2026-12-01'])).toEqual({ error: expect.stringContaining('--env') });
    expect(parseReportArgs(['--env', 'staging'])).toEqual({ error: expect.stringContaining('--since') });
    expect(parseReportArgs(['--env', 'prod', '--since', '2026-12-01'])).toEqual({ error: expect.stringContaining('--env') });
    expect(parseReportArgs(['--env', 'staging', '--since', '1 Dec'])).toEqual({ error: expect.stringContaining('--since') });
  });

  it('reads users and --json', () => {
    const id = '4b8f0c2e-1d3a-4c5b-9e6f-7a8b9c0d1e2f';
    expect(parseReportArgs(['--env', 'local', '--since', '2026-12-01', '--users', `${id}, `, '--json']))
      .toEqual({ env: 'local', since: '2026-12-01', userIds: [id], json: true });
  });

  it('refuses a user that is not an id (an email, say)', () => {
    expect(parseReportArgs(['--env', 'local', '--since', '2026-12-01', '--users', 'a@b.com']))
      .toEqual({ error: expect.stringContaining('a@b.com') });
  });
});

describe('checkReportHost', () => {
  const hosts = { staging: 'stage.example.net:5432', production: 'prod.example.net:6543' };

  it('accepts the named database', () => {
    expect(checkReportHost('staging', 'postgresql://u:p@stage.example.net:5432/railway', hosts)).toMatchObject({ ok: true });
    expect(checkReportHost('local', 'postgresql://u:p@localhost:5432/ascend_test', {})).toMatchObject({ ok: true });
  });

  it('refuses a mismatch, an unset host and a missing URL', () => {
    expect(checkReportHost('production', 'postgresql://u:p@stage.example.net:5432/railway', hosts)).toMatchObject({ ok: false });
    expect(checkReportHost('staging', 'postgresql://u:p@stage.example.net:5432/railway', {})).toMatchObject({ ok: false });
    expect(checkReportHost('local', 'postgresql://u:p@stage.example.net:5432/railway', hosts)).toMatchObject({ ok: false });
    expect(checkReportHost('staging', undefined, hosts)).toMatchObject({ ok: false });
  });

  it('never prints the password', () => {
    const result = checkReportHost('production', 'postgresql://u:secret@stage.example.net:5432/railway', hosts);
    expect(JSON.stringify(result)).not.toContain('secret');
  });
});

describe('formatReportTable', () => {
  it('prints one line per tester under a header', () => {
    const row = summarizeUser({ user, sessions: [session()], taskIds: [], blocks: [] });
    const lines = formatReportTable([row]).split('\n');
    expect(lines).toHaveLength(3);
    expect(lines[2]).toMatch(/^tester\s+2026-12-01\s+yes\s+0/);
  });
});

/**
 * The beta report: one row per tester, read-only, over data the app already
 * stores (no schema, no route). Beta plan, Phase 2, final gate d2b.
 *
 *   npx tsx prisma/betaReport.ts --env staging --since 2026-12-01 [--users id,id] [--json]
 *
 * Definitions (the charter's):
 * - active: completed a focus session. An active day is a distinct local day
 *   of a focus session (Session.localDate). A session with no localDate falls
 *   back to the UTC day it completed, and it, or one whose localDate was
 *   inferred (localDateApprox), is counted as "approx".
 * - returned: active on a later day than the first active day.
 * - plan met: focus sessions whose task and local day match one of that
 *   task's work blocks. This measures the wedge: planned, then done.
 * - the signup day is the UTC day the account was created.
 *
 * Output names users by id and username only, never by email.
 */

import type { PrismaClient } from '@prisma/client';
import { prisma as defaultPrisma } from './prisma';
import { DEMO_EMAIL_DOMAIN, MAIN_USERNAME, PREVIOUS_MAIN_USERNAMES } from './demoAccount/content';

/** The staging screenshot account, under its current and earlier names. */
export const SEED_USERNAMES: readonly string[] = [MAIN_USERNAME, ...PREVIOUS_MAIN_USERNAMES];

/**
 * The accounts prisma/seed-demo-users.ts creates. Kept as a list, not an
 * import, because importing that script would run it; a unit test checks the
 * two stay in step.
 */
export const SEED_DEMO_EMAILS = [
  'leo@ascend.app',
  'maya@ascend.app',
  'sam@ascend.app',
  'jordan@ascend.app',
  'priya@ascend.app',
] as const;

const DAY_MS = 86_400_000;

export interface BetaReportOptions {
  /** 'YYYY-MM-DD': accounts created on or after this UTC day. */
  since: string;
  /** Always included, even when older than `since` or a seed account. */
  userIds?: string[];
}

export interface BetaReportRow {
  userId: string;
  username: string;
  signupDay: string;
  activated: boolean;
  /** Null until the first focus session. */
  daysToFirstSession: number | null;
  activeDays: number;
  firstActiveDay: string | null;
  lastActiveDay: string | null;
  returned: boolean;
  sessions: number;
  focusMinutes: number;
  /** Sessions whose day is a fallback or an inference. */
  approxSessions: number;
  tasksCreated: number;
  tasksWithBlock: number;
  plannedDays: number;
  planMetSessions: number;
}

/** Whether an account is a demo or seed account, which the report leaves out. */
export function isSeedAccount(user: { username: string; email: string }): boolean {
  const email = user.email.toLowerCase();
  return SEED_USERNAMES.includes(user.username)
    || email.endsWith(DEMO_EMAIL_DOMAIN)
    || (SEED_DEMO_EMAILS as readonly string[]).includes(email);
}

export interface ReportSession {
  taskId: string | null;
  durationSeconds: number;
  completedAt: Date;
  localDate: string | null;
  localDateApprox: boolean;
}

export interface ReportBlock {
  taskId: string;
  date: string;
}

const utcDay = (d: Date) => d.toISOString().slice(0, 10);

function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);
}

/** One tester's row, from their own rows. Pure. */
export function summarizeUser(input: {
  user: { id: string; username: string; createdAt: Date };
  sessions: ReportSession[];
  taskIds: string[];
  blocks: ReportBlock[];
}): BetaReportRow {
  const { user, sessions, taskIds, blocks } = input;
  const signupDay = utcDay(user.createdAt);
  const planned = new Set(blocks.map((b) => `${b.taskId}|${b.date}`));

  const days = new Set<string>();
  let approxSessions = 0;
  let planMetSessions = 0;
  let seconds = 0;
  for (const s of sessions) {
    const day = s.localDate ?? utcDay(s.completedAt);
    if (s.localDate === null || s.localDateApprox) approxSessions += 1;
    if (s.taskId && planned.has(`${s.taskId}|${day}`)) planMetSessions += 1;
    days.add(day);
    seconds += s.durationSeconds;
  }

  const sorted = [...days].sort();
  const first = sorted[0] ?? null;
  const last = sorted[sorted.length - 1] ?? null;

  return {
    userId: user.id,
    username: user.username,
    signupDay,
    activated: sessions.length > 0,
    // A local day can be the UTC day before signup (west of UTC): never below 0.
    daysToFirstSession: first === null ? null : Math.max(0, daysBetween(signupDay, first)),
    activeDays: days.size,
    firstActiveDay: first,
    lastActiveDay: last,
    returned: sorted.length > 1,
    sessions: sessions.length,
    focusMinutes: Math.round(seconds / 60),
    approxSessions,
    tasksCreated: taskIds.length,
    tasksWithBlock: new Set(blocks.map((b) => b.taskId)).size,
    plannedDays: new Set(blocks.map((b) => b.date)).size,
    planMetSessions,
  };
}

/** The report, oldest signup first. Reads only. */
export async function betaReport(
  options: BetaReportOptions,
  db: PrismaClient = defaultPrisma,
): Promise<BetaReportRow[]> {
  const listed = options.userIds ?? [];
  const candidates = await db.user.findMany({
    where: {
      OR: [
        { createdAt: { gte: new Date(`${options.since}T00:00:00Z`) } },
        ...(listed.length > 0 ? [{ id: { in: listed } }] : []),
      ],
    },
    select: { id: true, username: true, email: true, createdAt: true },
    orderBy: { createdAt: 'asc' },
  });
  const users = candidates.filter((u) => listed.includes(u.id) || !isSeedAccount(u));
  const ids = users.map((u) => u.id);
  if (ids.length === 0) return [];

  const [sessions, tasks, blocks] = await Promise.all([
    db.session.findMany({
      where: { userId: { in: ids }, type: 'focus' },
      select: { userId: true, taskId: true, durationSeconds: true, completedAt: true, localDate: true, localDateApprox: true },
    }),
    db.task.findMany({ where: { userId: { in: ids } }, select: { id: true, userId: true } }),
    db.workBlock.findMany({ where: { userId: { in: ids } }, select: { userId: true, taskId: true, date: true } }),
  ]);

  return users.map((user) => summarizeUser({
    user,
    sessions: sessions.filter((s) => s.userId === user.id),
    taskIds: tasks.filter((t) => t.userId === user.id).map((t) => t.id),
    blocks: blocks.filter((b) => b.userId === user.id),
  }));
}

// ── The command line ─────────────────────────────────────────────

export type ReportEnv = 'local' | 'staging' | 'production';

export interface ReportArgs {
  env: ReportEnv;
  since: string;
  userIds: string[];
  json: boolean;
}

const LOCAL_HOSTS = ['localhost', '127.0.0.1', '::1'];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The arguments, or the message to print before exiting with a usage error. */
export function parseReportArgs(argv: string[]): ReportArgs | { error: string } {
  const value = (flag: string) => {
    const i = argv.indexOf(flag);
    return i >= 0 ? argv[i + 1] : undefined;
  };
  const env = value('--env');
  if (env !== 'local' && env !== 'staging' && env !== 'production') {
    return { error: '--env is required: local, staging or production' };
  }
  const since = value('--since');
  if (!since || !/^\d{4}-\d{2}-\d{2}$/.test(since) || Number.isNaN(Date.parse(`${since}T00:00:00Z`))) {
    return { error: '--since is required, as YYYY-MM-DD' };
  }
  const users = value('--users');
  const userIds = users ? users.split(',').map((s) => s.trim()).filter(Boolean) : [];
  const bad = userIds.find((id) => !UUID.test(id));
  if (bad) return { error: `--users takes user ids; "${bad}" is not one` };
  return { env, since, userIds, json: argv.includes('--json') };
}

/**
 * Whether DATABASE_URL is the database `--env` names. Fails closed: staging
 * and production are compared with BETA_REPORT_STAGING_HOST and
 * BETA_REPORT_PRODUCTION_HOST, and an unset one refuses, so a report can never
 * run against a database nobody named. Hosts stay out of the public repo.
 */
export function checkReportHost(
  env: ReportEnv,
  databaseUrl: string | undefined,
  expected: { staging?: string; production?: string },
): { ok: true; host: string } | { ok: false; error: string } {
  let host: string;
  try {
    host = new URL(databaseUrl ?? '').host;
  } catch {
    return { ok: false, error: 'DATABASE_URL is missing or not a URL' };
  }
  const hostname = host.replace(/:\d+$/, '').replace(/^\[|\]$/g, '');
  if (env === 'local') {
    return LOCAL_HOSTS.includes(hostname)
      ? { ok: true, host }
      : { ok: false, error: `--env local, but DATABASE_URL points at ${host}` };
  }
  const want = expected[env];
  if (!want) return { ok: false, error: `BETA_REPORT_${env.toUpperCase()}_HOST is not set; refusing to guess` };
  if (want !== host && want !== hostname) {
    return { ok: false, error: `--env ${env} expects ${want}, but DATABASE_URL points at ${host}` };
  }
  return { ok: true, host };
}

const yes = (b: boolean) => (b ? 'yes' : 'no');

/** The rows as a plain-text table. */
export function formatReportTable(rows: BetaReportRow[]): string {
  const header = ['user', 'signup', 'active', 'to 1st', 'days', 'first', 'last', 'returned',
    'sessions', 'minutes', 'approx', 'tasks', 'w/ block', 'planned', 'plan met'];
  const body = rows.map((r) => [
    r.username, r.signupDay, yes(r.activated), r.daysToFirstSession === null ? '—' : String(r.daysToFirstSession),
    String(r.activeDays), r.firstActiveDay ?? '—', r.lastActiveDay ?? '—', yes(r.returned),
    String(r.sessions), String(r.focusMinutes), String(r.approxSessions), String(r.tasksCreated),
    String(r.tasksWithBlock), String(r.plannedDays), String(r.planMetSessions),
  ]);
  const widths = header.map((h, i) => Math.max(h.length, ...body.map((row) => row[i].length)));
  const line = (cells: string[]) => cells.map((c, i) => c.padEnd(widths[i])).join('  ').trimEnd();
  return [line(header), line(widths.map((w) => '─'.repeat(w))), ...body.map(line)].join('\n');
}

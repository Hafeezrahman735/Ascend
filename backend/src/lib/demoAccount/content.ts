/**
 * What the marketing demo account contains: a freelance designer's workday
 * across three clients, and the people around it. Written for the App Store
 * screenshots, whose audience is freelancers and solo workers juggling
 * several projects.
 *
 * This file declares INTENT only — which tasks exist, which days were worked,
 * what people said. Every number a screen adds up (streaks, totals, per-task
 * time, goal progress, achievements) is derived by plan.ts and seed.ts from
 * the rows that actually get written. See prisma/seed-demo-users.ts for why
 * that rule matters: a profile that declares its totals beside its history is
 * two screens waiting to disagree.
 */

/** Every account this seed owns has an email on this domain. It is what the
 *  teardown matches on, and `.invalid` is reserved (RFC 2606), so nothing is
 *  ever delivered to one. */
export const DEMO_EMAIL_DOMAIN = '@ascend.invalid';

export const MAIN_USERNAME = 'test_user_1';
export const MAIN_AVATAR = '🎨';

/**
 * XP decides Rank. It is set rather than summed from sessions on purpose: at
 * 10 XP per focus minute (lib/xp.ts), four weeks of real history is already
 * Champion, the top tier — and the brief is a rank that looks earned, not
 * maxed. Nothing in the app recomputes XP from sessions, so no screen can
 * contradict it. 3,400 is Elite, the middle of the five tiers.
 */
export const MAIN_XP = 3400;

/** A focus block counted as "one session" when a task is estimated in sessions. */
export const SESSION_MINUTES = 50;

export type GoalKey = 'northwind' | 'acme' | 'fieldnote' | 'portfolio' | 'business' | 'kestrel';

export interface GoalSpec {
  key: GoalKey;
  title: string;
  tag: string;
  /** The goal's start, where the Goals lens pace line begins. No task or
   *  habit on the goal is older than it. */
  createdDaysAgo: number;
  /** Days from today; negative is past. Omitted = no deadline. */
  deadlineInDays?: number;
  /** Planned focus time. Omitted = unplanned, which the Goals lens lists apart. */
  plannedHours?: number;
  /** Set = finished on that day, after every task on it. */
  completedDaysAgo?: number;
}

/**
 * A freelancer's clients, as goals. One of each shape the Goals lens draws:
 * planned with a deadline, once behind (Northwind), ahead (Acme) and on pace
 * (Fieldnote); planned without a deadline (portfolio); unplanned (the
 * business itself); and finished (Kestrel Coffee). checkPlan pins the three
 * pace states (GOAL_PACE), so a content change that flips one fails the run.
 * The planned hours are tuned to the history: change one, re-run the tests.
 */
export const GOALS: GoalSpec[] = [
  { key: 'northwind', title: 'Northwind website', tag: 'northwind', createdDaysAgo: 24, deadlineInDays: 12, plannedHours: 19 },
  { key: 'acme', title: 'Acme rebrand', tag: 'acme', createdDaysAgo: 21, deadlineInDays: 18, plannedHours: 19 },
  { key: 'fieldnote', title: 'Fieldnote app redesign', tag: 'fieldnote', createdDaysAgo: 14, deadlineInDays: 35, plannedHours: 18 },
  { key: 'portfolio', title: 'Studio portfolio refresh', tag: 'portfolio', createdDaysAgo: 28, plannedHours: 12 },
  { key: 'business', title: 'Running the studio', tag: 'admin', createdDaysAgo: 88 },
  { key: 'kestrel', title: 'Kestrel Coffee website', tag: 'kestrel', createdDaysAgo: 80, deadlineInDays: -30, plannedHours: 45, completedDaysAgo: 33 },
];

export type TaskKey =
  | 'nw-pricing' | 'nw-review' | 'nw-cms' | 'nw-home' | 'nw-wireframes' | 'nw-copy'
  | 'acme-logo' | 'acme-guidelines' | 'acme-logo-1' | 'acme-moodboard' | 'acme-discovery'
  | 'fn-checkout' | 'fn-onboarding' | 'fn-audit'
  | 'pf-case-study' | 'pf-homepage'
  | 'admin' | 'invoices' | 'tax-estimate' | 'acme-proposal'
  | 'ks-design' | 'ks-build' | 'ks-launch'
  | 'bd-logo' | 'bd-signage';

export interface TaskSpec {
  key: TaskKey;
  title: string;
  tag: string;
  goal?: GoalKey;
  estSessions: number;
  priority: 'low' | 'medium' | 'high';
  createdDaysAgo: number;
  /** Days from today; negative is past. Omitted = no due date. */
  dueInDays?: number;
  /** Set = the task is done, on that day. */
  completedDaysAgo?: number;
  /** The task's Description box. */
  description?: string;
  /** A work block on the due day, so the task sits on the calendar timeline.
   *  Needs a due day after today: today's blocks are TODAY_PLAN's. */
  slot?: { startHour: number; minutes: number };
}

export const TASKS: TaskSpec[] = [
  // Today's plan (TODAY_PLAN). Due Soon holds the ones due in 0-2 days.
  {
    key: 'nw-pricing', title: 'Build the Northwind pricing page', tag: 'northwind', goal: 'northwind', estSessions: 4, priority: 'high', createdDaysAgo: 3, dueInDays: 0,
    description: 'Three plans side by side, a monthly/yearly switch, and the FAQ under it. Copy is in the shared doc.',
  },
  {
    key: 'acme-logo', title: 'Acme logo concepts, round 2', tag: 'acme', goal: 'acme', estSessions: 3, priority: 'high', createdDaysAgo: 4, dueInDays: 2,
    description: 'Push the two directions they liked: the monogram and the wordmark. Three variations each, in black and in colour.',
  },
  {
    key: 'fn-checkout', title: 'Fix the Fieldnote checkout on small phones', tag: 'fieldnote', goal: 'fieldnote', estSessions: 3, priority: 'high', createdDaysAgo: 2, dueInDays: 1,
    description: 'The Pay button falls below the fold on a 5.4-inch screen. Collapse the order summary by default.',
  },
  {
    key: 'nw-review', title: 'Prep the Northwind client review', tag: 'northwind', goal: 'northwind', estSessions: 1, priority: 'medium', createdDaysAgo: 1, dueInDays: 1,
    description: 'Walk-through order: homepage, pricing, blog. One question per page to get a decision on.',
  },
  // Open, later this week and beyond.
  {
    key: 'nw-cms', title: 'Connect the Northwind blog to the CMS', tag: 'northwind', goal: 'northwind', estSessions: 4, priority: 'medium', createdDaysAgo: 6, dueInDays: 6,
    description: 'Posts, authors and categories from the CMS. Static pages stay in the repo.',
    slot: { startHour: 10, minutes: 90 },
  },
  {
    key: 'fn-onboarding', title: 'Redesign the Fieldnote onboarding screens', tag: 'fieldnote', goal: 'fieldnote', estSessions: 6, priority: 'medium', createdDaysAgo: 8, dueInDays: 4,
    description: 'Three screens down to two. Ask for notifications only after the first note is saved.',
    slot: { startHour: 14, minutes: 90 },
  },
  {
    key: 'acme-guidelines', title: 'Acme brand guidelines PDF', tag: 'acme', goal: 'acme', estSessions: 6, priority: 'medium', createdDaysAgo: 5, dueInDays: 10,
    description: 'Logo use, colour, type, and a page of do and don’t examples. Twelve pages at most.',
    slot: { startHour: 9, minutes: 120 },
  },
  {
    key: 'invoices', title: 'Send this month’s invoices', tag: 'admin', goal: 'business', estSessions: 1, priority: 'high', createdDaysAgo: 2, dueInDays: 3,
    description: 'Northwind milestone 2, Acme deposit, Fieldnote hours. Net 14.',
    slot: { startHour: 16, minutes: 30 },
  },
  {
    key: 'pf-case-study', title: 'Write the Kestrel Coffee case study', tag: 'portfolio', goal: 'portfolio', estSessions: 4, priority: 'low', createdDaysAgo: 25,
    description: 'The brief, two rejected directions, the final site, and the numbers after launch.',
  },
  {
    key: 'pf-homepage', title: 'Refresh the portfolio homepage', tag: 'portfolio', goal: 'portfolio', estSessions: 3, priority: 'low', createdDaysAgo: 28,
    description: 'Lead with three projects, not ten. Add the Acme work once it is public.',
  },
  // The odd jobs every freelancer has. Today's unplanned session is on it.
  {
    key: 'admin', title: 'Email & admin', tag: 'admin', goal: 'business', estSessions: 24, priority: 'medium', createdDaysAgo: 85,
    description: 'Inbox, quotes, scheduling, receipts.',
  },
  // Recently finished, so there is history behind the completion rate.
  {
    key: 'nw-home', title: 'Northwind homepage design and build', tag: 'northwind', goal: 'northwind', estSessions: 10, priority: 'high', createdDaysAgo: 20, dueInDays: -7, completedDaysAgo: 8,
    description: 'Hero, three feature rows, testimonials, footer. Signed off on the second review.',
  },
  {
    key: 'nw-wireframes', title: 'Wireframes for all 8 Northwind pages', tag: 'northwind', goal: 'northwind', estSessions: 6, priority: 'high', createdDaysAgo: 24, dueInDays: -15, completedDaysAgo: 16,
  },
  {
    key: 'nw-copy', title: 'Collect page copy from Northwind', tag: 'northwind', goal: 'northwind', estSessions: 1, priority: 'medium', createdDaysAgo: 23, dueInDays: -18, completedDaysAgo: 19,
  },
  {
    key: 'acme-logo-1', title: 'Acme logo concepts, round 1', tag: 'acme', goal: 'acme', estSessions: 6, priority: 'high', createdDaysAgo: 15, dueInDays: -5, completedDaysAgo: 6,
    description: 'Six directions, one page each. They picked two.',
  },
  {
    key: 'acme-moodboard', title: 'Acme moodboards and type pairings', tag: 'acme', goal: 'acme', estSessions: 5, priority: 'medium', createdDaysAgo: 19, dueInDays: -11, completedDaysAgo: 12,
  },
  {
    key: 'acme-discovery', title: 'Acme discovery workshop and brief', tag: 'acme', goal: 'acme', estSessions: 4, priority: 'high', createdDaysAgo: 21, dueInDays: -16, completedDaysAgo: 17,
  },
  {
    key: 'fn-audit', title: 'UX audit of the current Fieldnote app', tag: 'fieldnote', goal: 'fieldnote', estSessions: 4, priority: 'high', createdDaysAgo: 14, dueInDays: -9, completedDaysAgo: 9,
    description: 'Twenty-one issues, ranked. The checkout and onboarding fixes come first.',
  },
  {
    key: 'acme-proposal', title: 'Proposal and quote for Acme', tag: 'admin', estSessions: 3, priority: 'high', createdDaysAgo: 30, dueInDays: -24, completedDaysAgo: 25,
  },
  {
    key: 'tax-estimate', title: 'Quarterly tax estimate', tag: 'admin', goal: 'business', estSessions: 2, priority: 'high', createdDaysAgo: 50, dueInDays: -38, completedDaysAgo: 40,
  },
  // The two months before: earlier clients. They carry the older history
  // behind the Activity lens and the climb charts.
  {
    key: 'ks-design', title: 'Kestrel Coffee site design', tag: 'kestrel', goal: 'kestrel', estSessions: 24, priority: 'high', createdDaysAgo: 80, dueInDays: -55, completedDaysAgo: 55,
    description: 'Menu, locations, the story page, and online ordering for pickup.',
  },
  {
    key: 'ks-build', title: 'Kestrel Coffee site build', tag: 'kestrel', goal: 'kestrel', estSessions: 28, priority: 'high', createdDaysAgo: 60, dueInDays: -35, completedDaysAgo: 36,
  },
  {
    key: 'ks-launch', title: 'Kestrel launch-week fixes', tag: 'kestrel', goal: 'kestrel', estSessions: 4, priority: 'medium', createdDaysAgo: 40, dueInDays: -31, completedDaysAgo: 33,
  },
  {
    key: 'bd-logo', title: 'Brightside Dental logo', tag: 'brightside', estSessions: 12, priority: 'medium', createdDaysAgo: 88, dueInDays: -70, completedDaysAgo: 70,
  },
  {
    key: 'bd-signage', title: 'Brightside Dental signage and cards', tag: 'brightside', estSessions: 8, priority: 'low', createdDaysAgo: 72, dueInDays: -60, completedDaysAgo: 62,
  },
];

export type HabitKey = 'sketch' | 'client-updates' | 'share-work' | 'plan-tomorrow' | 'type-study' | 'weekly-review' | 'webflow-course';

export interface HabitSpec {
  key: HabitKey;
  title: string;
  tag: string;
  goal?: GoalKey;
  /** Empty = every day, the same convention as Task.recurringDays. */
  days: string[];
  minutes: number;
  /** When the recurring task was created. It has no occurrences before. */
  startedDaysAgo: number;
  /** "Repeat until", days from today, inclusive. Negative = it has ended.
   *  Omitted = it never ends. */
  endInDays?: number;
  /** Today's instance exists but is not ticked off yet. Not a miss: the day
   *  is not over, so the streak still stands on yesterday. */
  pendingToday?: boolean;
  /** Scheduled occurrences, counting back from the latest one (today, or the
   *  last day of an ended task), that were NOT done. Everything else in the
   *  window was done. The streak falls out of where the first miss sits. */
  missedOccurrences: number[];
}

/**
 * One recurring task for each thing the feature does: every day, weekdays,
 * chosen weekdays, one day a week, an end date still ahead, an end date
 * already passed, one still open today, and streaks at different lengths, one
 * broken yesterday.
 *
 * None has a time of day. A timed recurring task counts as planned time, so
 * it would change today's "of 4h 15m planned" line whenever it falls on the
 * day the seed runs.
 */
export const HABITS: HabitSpec[] = [
  // Daily: 12 in a row, broken by the day the overall streak broke.
  { key: 'sketch', title: '20-minute sketch', tag: 'practice', goal: 'portfolio', days: [], minutes: 20, startedDaysAgo: 28, missedOccurrences: [12, 18] },
  // Weekdays: 8 in a row.
  { key: 'client-updates', title: 'Send clients a progress note', tag: 'admin', goal: 'business', days: ['mon', 'tue', 'wed', 'thu', 'fri'], minutes: 15, startedDaysAgo: 28, missedOccurrences: [8, 13] },
  // Three times a week.
  { key: 'share-work', title: 'Share one piece of work online', tag: 'portfolio', goal: 'portfolio', days: ['mon', 'wed', 'fri'], minutes: 20, startedDaysAgo: 28, missedOccurrences: [5] },
  // Daily, still to do today: the one recurring task to tick off on the phone.
  { key: 'plan-tomorrow', title: 'Plan tomorrow’s work blocks', tag: 'planning', days: [], minutes: 10, startedDaysAgo: 21, pendingToday: true, missedOccurrences: [3, 9] },
  // 30 days in all, 10 still to go. Missed yesterday, so its streak is 1.
  { key: 'type-study', title: '30-day type study', tag: 'practice', goal: 'portfolio', days: [], minutes: 20, startedDaysAgo: 20, endInDays: 10, missedOccurrences: [1, 11] },
  // Sundays only.
  { key: 'weekly-review', title: 'Weekly review', tag: 'planning', days: ['sun'], minutes: 30, startedDaysAgo: 84, missedOccurrences: [4] },
  // Ended six days ago.
  { key: 'webflow-course', title: 'Webflow course, one lesson', tag: 'learning', days: ['mon', 'tue', 'wed', 'thu', 'fri'], minutes: 30, startedDaysAgo: 45, endInDays: -6, missedOccurrences: [2, 9] },
];

/**
 * How many focus blocks were run each day, by days-ago. Days not listed were
 * not worked. Days 0-11 are the live 12-day streak; day 12 is the miss that
 * started it, and day 18 is an earlier one. Days 0 and 1 are spelled out
 * below, so their counts here must match them.
 */
export const SESSIONS_BY_DAY: Record<number, number> = {
  0: 5, 1: 4, 2: 2, 3: 5, 4: 1, 5: 3, 6: 2, 7: 4, 8: 3, 9: 1, 10: 2, 11: 3,
  13: 2, 14: 4, 15: 3, 16: 1, 17: 2,
  19: 3, 20: 2, 21: 5, 22: 1, 23: 2, 24: 3, 25: 2, 26: 1, 27: 2,
};

/** What a block was spent on: a task, a habit's instance that day, or nothing
 *  in particular — the timer started without a task, as people do. */
export type Strand = { kind: 'task'; key: TaskKey } | { kind: 'habit'; key: HabitKey } | { kind: 'free' };

export interface FixedBlock {
  strand: Strand;
  minutes: number;
}

/** [hour, minute] on the template day of TODAY_PLAN. */
export type ClockTime = [number, number];

/**
 * Today, the hero screenshot: four planned blocks across three clients, focus
 * in the first three, and one session nobody planned (email). The Day view and
 * Today read "3h 5m of 4h 15m planned · 25m unplanned".
 *
 * The times are a template for a seed run at about 2:30 PM. Run at another
 * time, the whole day slides with the clock (in 15-minute steps) so the last
 * session still ended about half an hour ago and the last block is still
 * ahead. See planMain.
 */
export const TODAY_PLAN: {
  blocks: { task: TaskKey; start: ClockTime; minutes: number }[];
  sessions: { strand: Strand; start: ClockTime; minutes: number }[];
} = {
  blocks: [
    { task: 'nw-pricing', start: [9, 0], minutes: 90 },
    { task: 'acme-logo', start: [11, 0], minutes: 60 },
    { task: 'fn-checkout', start: [13, 30], minutes: 60 },
    // Still ahead: the plan is not done yet.
    { task: 'nw-review', start: [15, 30], minutes: 45 },
  ],
  sessions: [
    { strand: { kind: 'task', key: 'nw-pricing' }, start: [9, 5], minutes: 50 },
    { strand: { kind: 'task', key: 'nw-pricing' }, start: [10, 5], minutes: 25 },
    { strand: { kind: 'task', key: 'acme-logo' }, start: [11, 0], minutes: 50 },
    { strand: { kind: 'task', key: 'admin' }, start: [12, 5], minutes: 25 },
    { strand: { kind: 'task', key: 'fn-checkout' }, start: [13, 30], minutes: 35 },
  ],
};

/**
 * Past days whose blocks are chosen rather than generated, because a post
 * describes them. Yesterday is the "two clients and an empty inbox" recap.
 * Only tasks and habits that run every day belong here: a weekday habit's
 * block would land on a Saturday whenever the seed is re-run on one.
 */
export const FIXED_DAYS: Record<number, FixedBlock[]> = {
  1: [
    { strand: { kind: 'task', key: 'nw-pricing' }, minutes: 50 },
    { strand: { kind: 'task', key: 'acme-logo' }, minutes: 50 },
    { strand: { kind: 'task', key: 'admin' }, minutes: 30 },
    { strand: { kind: 'task', key: 'fn-checkout' }, minutes: 45 },
  ],
};

/** Tasks a generated block may never land on: their history is fixed above. */
export const FIXED_ONLY_TASKS: TaskKey[] = ['nw-pricing', 'acme-logo', 'fn-checkout', 'nw-review'];

/**
 * Notes carry no title, so a checklist is a run of to-dos rather than one
 * note — which is how the Notes screen shows a checklist anyway.
 */
export interface NoteSpec {
  content: string;
  isTodo: boolean;
  isCompleted: boolean;
  /** The day it is pinned to, from today. Omitted = today; null = no day. */
  dayOffset?: number | null;
}

export const NOTES: NoteSpec[] = [
  {
    content: [
      'Northwind review: what to get a decision on',
      '• Pricing: show yearly prices by default, or monthly?',
      '• Blog: launch with 3 posts or wait for 6?',
      '• Homepage: keep the customer logos row?',
    ].join('\n'),
    isTodo: false,
    isCompleted: false,
  },
  { content: 'Acme: export round 2 as one PDF', isTodo: true, isCompleted: false },
  { content: 'Fieldnote: test checkout on the small iPhone', isTodo: true, isCompleted: true },
  { content: 'Reply to the Kestrel referral', isTodo: true, isCompleted: true },
  // Spread over the calendar, past and ahead, plus two with no day.
  { content: 'Retro: quoting Northwind by the page was a mistake. Quote by milestone next time.', isTodo: false, isCompleted: false, dayOffset: -5 },
  { content: 'Renew the font licence for Acme', isTodo: true, isCompleted: true, dayOffset: -3 },
  { content: 'Ask Fieldnote for analytics access before the onboarding work', isTodo: true, isCompleted: true, dayOffset: -1 },
  { content: 'Book the co-working desk for next week', isTodo: true, isCompleted: false, dayOffset: 2 },
  { content: 'Northwind milestone 3 invoice goes out when the blog ships', isTodo: false, isCompleted: false, dayOffset: 6 },
  { content: 'Pack the drawing tablet for the Acme workshop', isTodo: true, isCompleted: false, dayOffset: 8 },
  { content: 'Rate review: raise the day rate for new clients from January', isTodo: false, isCompleted: false, dayOffset: 12 },
  { content: 'Portfolio ideas: a page per client, with the before and after', isTodo: false, isCompleted: false, dayOffset: null },
  { content: 'Cancel the unused stock photo subscription', isTodo: true, isCompleted: false, dayOffset: null },
];

export interface EventSpec {
  title: string;
  /** Days from today; negative is past. */
  dayOffset: number;
  /** Start as [hour, minute] with a length. Omitted = all day. */
  at?: { start: [number, number]; minutes: number };
}

/** Repeating appointments, written out one row per day: events do not repeat. */
export const WEEKLY_EVENTS: { title: string; days: string[]; at: { start: [number, number]; minutes: number }; fromDay: number; toDay: number }[] = [
  { title: 'Gym', days: ['mon', 'wed', 'fri'], at: { start: [7, 0], minutes: 60 }, fromDay: -21, toDay: 21 },
];

/** Nothing timed today: today's times slide with the clock (TODAY_PLAN), and
 *  a fixed meeting could land on top of a focus block. */
export const EVENTS: EventSpec[] = [
  { title: 'Acme discovery workshop', dayOffset: -17, at: { start: [10, 0], minutes: 180 } },
  { title: 'Fieldnote kickoff call', dayOffset: -14, at: { start: [15, 0], minutes: 45 } },
  { title: 'Dentist', dayOffset: -9, at: { start: [9, 0], minutes: 45 } },
  { title: 'Acme round 1 presentation', dayOffset: -6, at: { start: [11, 0], minutes: 60 } },
  { title: 'Coffee with Priya', dayOffset: -3, at: { start: [15, 0], minutes: 60 } },
  { title: 'Northwind review', dayOffset: 1, at: { start: [11, 0], minutes: 60 } },
  { title: 'Acme feedback call', dayOffset: 3, at: { start: [14, 0], minutes: 30 } },
  { title: 'Invoices due out', dayOffset: 3 },
  { title: 'Intro call: new lead from Kestrel', dayOffset: 5, at: { start: [16, 0], minutes: 30 } },
  { title: 'Acme in-person workshop', dayOffset: 9, at: { start: [10, 0], minutes: 240 } },
  { title: 'Design meetup', dayOffset: 10, at: { start: [18, 30], minutes: 120 } },
  { title: 'Northwind launch', dayOffset: 12 },
  { title: 'Mom’s birthday', dayOffset: 14 },
  { title: 'Dentist follow-up', dayOffset: 15, at: { start: [8, 30], minutes: 30 } },
  { title: 'Quarterly planning', dayOffset: 25, at: { start: [10, 0], minutes: 120 } },
];

// ── The people around them ──────────────────────────────────────────────────

export interface RecapSpec {
  /** When it was posted, in minutes before the seed runs. */
  minutesAgo: number;
  sessions: number;
  focusMinutes: number;
  caption: string;
}

export interface FriendSpec {
  username: string;
  /** Documents the persona; the User row has no bio column. */
  persona: string;
  avatarEmoji: string;
  xp: number;
  /** Consecutive worked days ending on the day of their latest recap. */
  streak: number;
  /** What their sessions are labelled as. */
  strands: string[];
  /** Typical blocks on a worked day that no recap describes. */
  blocksPerDay: [min: number, max: number];
  blockMinutes: number[];
  /** Worked days before the streak, reaching back this far. */
  historyDays: number;
  recaps: RecapSpec[];
}

export const FRIENDS: FriendSpec[] = [
  {
    username: 'tom_founder', persona: 'Early-stage founder', avatarEmoji: '🦅', xp: 8800, streak: 40,
    strands: ['Pricing page copy', 'Investor update', 'Customer calls prep', 'Onboarding teardown'],
    blocksPerDay: [2, 4], blockMinutes: [45, 50, 60, 90], historyDays: 30,
    recaps: [
      { minutesAgo: 70, sessions: 2, focusMinutes: 130, caption: 'Pricing page copy. Rewrote it three times, kept the shortest one.' },
    ],
  },
  {
    username: 'jordan_ml', persona: 'ML grad student', avatarEmoji: '🐙', xp: 6200, streak: 27,
    strands: ['LoRA paper', 'Ablation runs', 'Thesis chapter 3', 'Reading group prep'],
    blocksPerDay: [2, 3], blockMinutes: [45, 50, 60], historyDays: 25,
    recaps: [
      { minutesAgo: 180, sessions: 3, focusMinutes: 150, caption: 'Read the whole LoRA paper. Now I actually get it.' },
      { minutesAgo: 1000, sessions: 4, focusMinutes: 150, caption: 'Ablations finally finished. Writing up the numbers tomorrow.' },
    ],
  },
  {
    username: 'priya_codes', persona: 'Backend engineer', avatarEmoji: '🦉', xp: 4100, streak: 18,
    strands: ['Auth middleware', 'Billing service migration', 'On-call follow-ups'],
    blocksPerDay: [1, 2], blockMinutes: [45, 50], historyDays: 10,
    recaps: [
      { minutesAgo: 45, sessions: 2, focusMinutes: 95, caption: 'Finally untangled the auth middleware. Two sessions, zero tabs open.' },
      { minutesAgo: 1100, sessions: 3, focusMinutes: 140, caption: 'Moved the billing service off the old queue. Quiet, boring, done.' },
    ],
  },
  {
    username: 'marcus.builds', persona: 'Indie iOS developer', avatarEmoji: '🐻', xp: 2900, streak: 9,
    strands: ['TestFlight build', 'Widget extension', 'App Review notes'],
    blocksPerDay: [1, 2], blockMinutes: [30, 45, 50], historyDays: 12,
    recaps: [
      { minutesAgo: 12, sessions: 1, focusMinutes: 50, caption: 'Shipped a TestFlight build. Going for a walk.' },
    ],
  },
  {
    username: 'sam_writes', persona: 'Technical writer', avatarEmoji: '🦔', xp: 2200, streak: 14,
    strands: ['Payments API docs', 'Style guide pass', 'Changelog'],
    blocksPerDay: [1, 2], blockMinutes: [30, 45], historyDays: 8,
    recaps: [
      { minutesAgo: 400, sessions: 2, focusMinutes: 110, caption: 'Docs rewrite for the payments API, done before lunch.' },
    ],
  },
  {
    username: 'elena_designs', persona: 'Product designer, freelance', avatarEmoji: '🦩', xp: 1600, streak: 6,
    strands: ['Onboarding wireframes', 'Client design review', 'Component library'],
    blocksPerDay: [1, 2], blockMinutes: [40, 45, 50], historyDays: 10,
    recaps: [
      { minutesAgo: 260, sessions: 2, focusMinutes: 80, caption: 'Morning block before client calls. Wireframes for the onboarding flow.' },
    ],
  },
  {
    username: 'aisha.dev', persona: 'Bootcamp grad, job searching', avatarEmoji: '🐝', xp: 450, streak: 2,
    strands: ['LeetCode mediums', 'Portfolio project', 'Applications'],
    blocksPerDay: [1, 2], blockMinutes: [25, 30, 45], historyDays: 6,
    recaps: [
      { minutesAgo: 95, sessions: 3, focusMinutes: 105, caption: 'Three LeetCode mediums. Graph problems are starting to click.' },
      { minutesAgo: 1200, sessions: 1, focusMinutes: 25, caption: 'Slow day, but I showed up. 25 minutes is still 25 minutes.' },
    ],
  },
];

/** The main account's own recaps. Their numbers come from the day's sessions. */
export const MAIN_RECAPS: { daysAgo: 0 | 1; minutesAfterLastSession: number; caption: string }[] = [
  { daysAgo: 0, minutesAfterLastSession: 20, caption: 'Northwind pricing page is up for review. Acme round 2 is next.' },
  { daysAgo: 1, minutesAfterLastSession: 15, caption: 'Three clients, one admin block, and the inbox is empty. Good day.' },
];

export const GROUP = {
  name: 'Solo Studio Club',
  description: 'Freelancers and one-person studios. Post what shipped this week, not how busy you are.',
  emoji: '🌙',
  color: 'teal' as const,
  // Private so the group does not show up in other staging users' group lists.
  isPrivate: true,
  members: ['priya_codes', 'marcus.builds', 'jordan_ml', 'elena_designs'],
  posts: [
    { author: 'marcus.builds', minutesAgo: 300, caption: 'Widget extension builds again. Two evenings on a provisioning profile.' },
    { author: MAIN_USERNAME, minutesAgo: 150, caption: 'Acme logo round 2 goes out Friday. Blocking mornings for it has helped a lot.' },
  ],
};

/** The reaction bar on a post, matching mobile's REACTIONS. */
export const REACTION_EMOJIS = ['🔥', '🫡', '❤️', '💪'] as const;

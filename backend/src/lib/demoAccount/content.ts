/**
 * What the marketing demo account contains: a freelance social media and AI
 * content manager's workday across three clients, and the people around it. Written for the App Store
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

/** The main account's name on screen. The teardown finds it by this name AND
 *  the login email together, never the name alone, so a real person who picks
 *  the same name is never touched. */
export const MAIN_USERNAME = 'jon_rivera';
/** Names the main account went by before. A re-run removes those too, on the
 *  same email only, so renaming it leaves nothing behind. */
export const PREVIOUS_MAIN_USERNAMES = ['test_user_1', 'jon_snow'];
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

export type GoalKey = 'bloom' | 'acme' | 'fieldnote' | 'brand' | 'business' | 'kestrel';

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
 * planned with a deadline, once behind (Bloom Bakery), ahead (Acme) and on
 * pace (Fieldnote); planned without a deadline (their own LinkedIn); unplanned
 * (the business itself); and finished (Kestrel Fitness). checkPlan pins the
 * three pace states (GOAL_PACE), so a content change that flips one fails the
 * run. The planned hours are tuned to the history: change one, re-run the tests.
 */
export const GOALS: GoalSpec[] = [
  { key: 'bloom', title: 'Bloom Bakery social media', tag: 'bloom', createdDaysAgo: 24, deadlineInDays: 12, plannedHours: 19 },
  { key: 'acme', title: 'Acme YouTube channel', tag: 'acme', createdDaysAgo: 21, deadlineInDays: 18, plannedHours: 17 },
  { key: 'fieldnote', title: 'Fieldnote AI content system', tag: 'fieldnote', createdDaysAgo: 14, deadlineInDays: 35, plannedHours: 18 },
  { key: 'brand', title: 'Grow my own LinkedIn', tag: 'linkedin', createdDaysAgo: 28, plannedHours: 12 },
  { key: 'business', title: 'Running the business', tag: 'admin', createdDaysAgo: 88 },
  { key: 'kestrel', title: 'Kestrel Fitness launch campaign', tag: 'kestrel', createdDaysAgo: 80, deadlineInDays: -30, plannedHours: 45, completedDaysAgo: 33 },
];

export type TaskKey =
  | 'bloom-captions' | 'bloom-report' | 'bloom-reels' | 'bloom-holiday' | 'bloom-audit' | 'bloom-photos'
  | 'acme-edit' | 'acme-plan' | 'acme-script' | 'acme-channel' | 'acme-kickoff'
  | 'fn-prompts' | 'fn-newsletter' | 'fn-map'
  | 'own-posts' | 'own-portfolio'
  | 'admin' | 'invoices' | 'tax-estimate' | 'acme-proposal' | 'fn-contract'
  | 'bloom-schedule' | 'acme-thumbs' | 'fn-review'
  | 'ks-strategy' | 'ks-content' | 'ks-report'
  | 'bd-ads' | 'bd-reviews';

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
    key: 'bloom-captions', title: 'Write next week’s Instagram captions for Bloom Bakery', tag: 'bloom', goal: 'bloom', estSessions: 4, priority: 'high', createdDaysAgo: 3, dueInDays: 0,
    description: 'Seven posts: two product shots, two behind-the-scenes, one customer repost, one Reel, one offer. Hashtags from the saved set.',
  },
  {
    key: 'acme-edit', title: 'Edit Acme’s YouTube video: 5 AI tools for small teams', tag: 'acme', goal: 'acme', estSessions: 3, priority: 'high', createdDaysAgo: 4, dueInDays: 2,
    description: 'Cut the 40-minute recording to 12. Captions, chapter markers, and a 30-second Short from the best tip.',
  },
  {
    key: 'fn-prompts', title: 'Build a ChatGPT prompt library for Fieldnote', tag: 'fieldnote', goal: 'fieldnote', estSessions: 3, priority: 'high', createdDaysAgo: 2, dueInDays: 1,
    description: 'Prompts for blog outlines, newsletter drafts and social posts in their brand voice, with an example output for each.',
  },
  {
    key: 'bloom-report', title: 'Prep Bloom Bakery’s monthly analytics report', tag: 'bloom', goal: 'bloom', estSessions: 1, priority: 'medium', createdDaysAgo: 1, dueInDays: 1,
    description: 'Reach, saves and link clicks against last month. Top three posts and what to do more of.',
  },
  // Open, later this week and beyond.
  {
    key: 'bloom-reels', title: 'Film and edit 3 Reels for Bloom Bakery', tag: 'bloom', goal: 'bloom', estSessions: 4, priority: 'medium', createdDaysAgo: 6, dueInDays: 6,
    description: 'Morning bake, decorating a cake, and the new seasonal menu. Under 20 seconds each, trending audio.',
    slot: { startHour: 10, minutes: 90 },
  },
  {
    key: 'fn-newsletter', title: 'Set up Fieldnote’s AI-assisted newsletter workflow', tag: 'fieldnote', goal: 'fieldnote', estSessions: 6, priority: 'medium', createdDaysAgo: 8, dueInDays: 4,
    description: 'Draft with AI from the week’s blog posts, edit by hand, schedule in their email tool. One page of instructions for the team.',
    slot: { startHour: 14, minutes: 90 },
  },
  {
    key: 'acme-plan', title: 'Plan Acme’s next month of videos', tag: 'acme', goal: 'acme', estSessions: 6, priority: 'medium', createdDaysAgo: 5, dueInDays: 10,
    description: 'Four long videos and eight Shorts. Titles, hooks and thumbnail ideas, based on what the first videos did.',
    slot: { startHour: 9, minutes: 120 },
  },
  {
    // Today's unplanned session is on it: one of its 2 x 25 minutes done, the
    // Focus screenshot runs the other.
    key: 'invoices', title: 'Send this month’s invoices', tag: 'admin', goal: 'business', estSessions: 1, priority: 'high', createdDaysAgo: 2, dueInDays: 3,
    description: 'Bloom monthly retainer, Acme video edits, Fieldnote setup hours. Net 14.',
    slot: { startHour: 16, minutes: 30 },
  },
  {
    key: 'own-posts', title: 'Write 3 LinkedIn posts about client results', tag: 'linkedin', goal: 'brand', estSessions: 4, priority: 'low', createdDaysAgo: 25,
    description: 'The Kestrel launch numbers, how AI halved Fieldnote’s drafting time, and one lesson from a bad month.',
  },
  {
    key: 'own-portfolio', title: 'Add the Kestrel campaign to my portfolio', tag: 'linkedin', goal: 'brand', estSessions: 3, priority: 'low', createdDaysAgo: 28,
    description: 'Before and after, the posts that worked, and the follower growth.',
  },
  // The odd jobs every freelancer has.
  {
    key: 'admin', title: 'Email & admin', tag: 'admin', goal: 'business', estSessions: 24, priority: 'medium', createdDaysAgo: 85,
    description: 'Inbox, client DMs, quotes, scheduling, receipts.',
  },
  // Finished this morning, worked on yesterday (FIXED_DAYS). Done today
  // counts in this week whatever the weekday, so Today's "Tasks done" and
  // weekly completion read like a working day on any day the seed runs.
  {
    key: 'bloom-schedule', title: 'Schedule Bloom Bakery’s weekend posts', tag: 'bloom', estSessions: 1, priority: 'medium', createdDaysAgo: 3, dueInDays: 0, completedDaysAgo: 0,
  },
  {
    key: 'acme-thumbs', title: 'Reply to Acme’s thumbnail feedback', tag: 'acme', estSessions: 1, priority: 'medium', createdDaysAgo: 1, dueInDays: 0, completedDaysAgo: 0,
  },
  {
    key: 'fn-review', title: 'Review Fieldnote’s first AI-drafted newsletter', tag: 'fieldnote', estSessions: 1, priority: 'high', createdDaysAgo: 2, dueInDays: 0, completedDaysAgo: 0,
  },
  // Recently finished, so there is history behind the completion rate.
  {
    key: 'fn-contract', title: 'Send Fieldnote the updated contract', tag: 'admin', goal: 'business', estSessions: 1, priority: 'high', createdDaysAgo: 5, dueInDays: -3, completedDaysAgo: 3,
  },
  {
    key: 'bloom-holiday', title: 'Plan Bloom Bakery’s holiday content calendar', tag: 'bloom', goal: 'bloom', estSessions: 10, priority: 'high', createdDaysAgo: 20, dueInDays: -7, completedDaysAgo: 8,
    description: 'Six weeks of posts around the holiday menu and pre-orders. Approved on the second round.',
  },
  {
    key: 'bloom-audit', title: 'Audit Bloom Bakery’s Instagram and TikTok', tag: 'bloom', goal: 'bloom', estSessions: 6, priority: 'high', createdDaysAgo: 24, dueInDays: -15, completedDaysAgo: 16,
  },
  {
    key: 'bloom-photos', title: 'Collect brand photos and logins from Bloom', tag: 'bloom', goal: 'bloom', estSessions: 1, priority: 'medium', createdDaysAgo: 23, dueInDays: -18, completedDaysAgo: 19,
  },
  {
    key: 'acme-script', title: 'Write the script for Acme’s first video', tag: 'acme', goal: 'acme', estSessions: 6, priority: 'high', createdDaysAgo: 15, dueInDays: -5, completedDaysAgo: 6,
    description: 'Hook in the first 10 seconds, three sections, one call to action.',
  },
  {
    key: 'acme-channel', title: 'Set up Acme’s channel art and descriptions', tag: 'acme', goal: 'acme', estSessions: 5, priority: 'medium', createdDaysAgo: 19, dueInDays: -11, completedDaysAgo: 12,
  },
  {
    key: 'acme-kickoff', title: 'Acme kickoff call and content plan', tag: 'acme', goal: 'acme', estSessions: 4, priority: 'high', createdDaysAgo: 21, dueInDays: -16, completedDaysAgo: 17,
  },
  {
    key: 'fn-map', title: 'Map Fieldnote’s content process and where AI fits', tag: 'fieldnote', goal: 'fieldnote', estSessions: 4, priority: 'high', createdDaysAgo: 14, dueInDays: -9, completedDaysAgo: 9,
    description: 'Eleven steps from idea to published. AI helps with four of them; people keep the rest.',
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
    key: 'ks-strategy', title: 'Kestrel Fitness launch campaign strategy', tag: 'kestrel', goal: 'kestrel', estSessions: 24, priority: 'high', createdDaysAgo: 80, dueInDays: -55, completedDaysAgo: 55,
    description: 'Audience, channels, a four-week posting plan, and a small ads budget for opening week.',
  },
  {
    key: 'ks-content', title: 'Create the Kestrel launch posts and ads', tag: 'kestrel', goal: 'kestrel', estSessions: 28, priority: 'high', createdDaysAgo: 60, dueInDays: -35, completedDaysAgo: 36,
  },
  {
    key: 'ks-report', title: 'Kestrel launch results report', tag: 'kestrel', goal: 'kestrel', estSessions: 4, priority: 'medium', createdDaysAgo: 40, dueInDays: -31, completedDaysAgo: 33,
  },
  {
    key: 'bd-ads', title: 'Run Facebook ads for Brightside Dental', tag: 'brightside', estSessions: 12, priority: 'medium', createdDaysAgo: 88, dueInDays: -70, completedDaysAgo: 70,
  },
  {
    key: 'bd-reviews', title: 'Brightside Dental Google reviews campaign', tag: 'brightside', estSessions: 8, priority: 'low', createdDaysAgo: 72, dueInDays: -60, completedDaysAgo: 62,
  },
];

export type HabitKey = 'ai-tool' | 'client-updates' | 'own-post' | 'plan-tomorrow' | 'video-challenge' | 'weekly-review' | 'ai-course';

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
  { key: 'ai-tool', title: 'Try one new AI tool for 20 minutes', tag: 'learning', goal: 'brand', days: [], minutes: 20, startedDaysAgo: 28, missedOccurrences: [12, 18] },
  // Weekdays: 8 in a row.
  { key: 'client-updates', title: 'Send clients a progress update', tag: 'admin', goal: 'business', days: ['mon', 'tue', 'wed', 'thu', 'fri'], minutes: 15, startedDaysAgo: 28, missedOccurrences: [8, 13] },
  // Three times a week.
  { key: 'own-post', title: 'Post on my own LinkedIn', tag: 'linkedin', goal: 'brand', days: ['mon', 'wed', 'fri'], minutes: 20, startedDaysAgo: 28, missedOccurrences: [5] },
  // Daily, still to do today: the one recurring task to tick off on the phone.
  { key: 'plan-tomorrow', title: 'Plan tomorrow’s work blocks', tag: 'planning', days: [], minutes: 10, startedDaysAgo: 21, pendingToday: true, missedOccurrences: [3, 9] },
  // 30 days in all, 10 still to go. Missed yesterday, so its streak is 1.
  { key: 'video-challenge', title: '30-day short-video challenge', tag: 'learning', goal: 'brand', days: [], minutes: 20, startedDaysAgo: 20, endInDays: 10, missedOccurrences: [1, 11] },
  // Sundays only.
  { key: 'weekly-review', title: 'Weekly review', tag: 'planning', days: ['sun'], minutes: 30, startedDaysAgo: 84, missedOccurrences: [4] },
  // Ended six days ago.
  { key: 'ai-course', title: 'AI automation course, one lesson', tag: 'learning', days: ['mon', 'tue', 'wed', 'thu', 'fri'], minutes: 30, startedDaysAgo: 45, endInDays: -6, missedOccurrences: [2, 9] },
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
 * in the first three, and one session nobody planned (the month's invoices). The Day view and
 * Today read "3h 5m of 4h 15m planned · 25m unplanned".
 *
 * The times are a template for a seed run at about 5:30 PM, when the founder
 * takes the screenshots; the last block, at 7 PM, is still ahead. Run at
 * another time, the whole day slides with the clock (in 15-minute steps) so
 * the last session still ended about half an hour ago. See layOutToday.
 */
export const TODAY_PLAN: {
  blocks: { task: TaskKey; start: ClockTime; minutes: number }[];
  sessions: { strand: Strand; start: ClockTime; minutes: number }[];
} = {
  blocks: [
    { task: 'bloom-captions', start: [12, 0], minutes: 90 },
    { task: 'acme-edit', start: [14, 0], minutes: 60 },
    { task: 'fn-prompts', start: [16, 30], minutes: 60 },
    // Still ahead: the plan is not done yet.
    { task: 'bloom-report', start: [19, 0], minutes: 45 },
  ],
  sessions: [
    { strand: { kind: 'task', key: 'bloom-captions' }, start: [12, 5], minutes: 50 },
    { strand: { kind: 'task', key: 'bloom-captions' }, start: [13, 5], minutes: 25 },
    { strand: { kind: 'task', key: 'acme-edit' }, start: [14, 0], minutes: 50 },
    { strand: { kind: 'task', key: 'invoices' }, start: [15, 5], minutes: 25 },
    { strand: { kind: 'task', key: 'fn-prompts' }, start: [16, 30], minutes: 35 },
  ],
};

/**
 * Past days whose blocks are chosen rather than generated, because a post
 * describes them. Yesterday is the "three clients and an empty inbox" recap.
 * Only tasks and habits that run every day belong here: a weekday habit's
 * block would land on a Saturday whenever the seed is re-run on one.
 */
export const FIXED_DAYS: Record<number, FixedBlock[]> = {
  1: [
    { strand: { kind: 'task', key: 'bloom-captions' }, minutes: 50 },
    { strand: { kind: 'task', key: 'acme-edit' }, minutes: 50 },
    { strand: { kind: 'task', key: 'admin' }, minutes: 30 },
    { strand: { kind: 'task', key: 'fn-prompts' }, minutes: 45 },
    { strand: { kind: 'task', key: 'bloom-schedule' }, minutes: 25 },
    { strand: { kind: 'task', key: 'acme-thumbs' }, minutes: 25 },
    { strand: { kind: 'task', key: 'fn-review' }, minutes: 25 },
  ],
};

/** Tasks a generated block may never land on: their history is fixed above. */
export const FIXED_ONLY_TASKS: TaskKey[] = ['bloom-captions', 'acme-edit', 'fn-prompts', 'bloom-report'];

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
      'Bloom report: what to show them',
      '• Reels reach is up, carousel saves are down',
      '• The cake decorating Reel was the best post of the month',
      '• Ask: can we post the pre-order link in Stories every Friday?',
    ].join('\n'),
    isTodo: false,
    isCompleted: false,
  },
  { content: 'Acme: export the Short in 9:16 as well', isTodo: true, isCompleted: false },
  { content: 'Fieldnote: test every prompt against last month’s blog posts', isTodo: true, isCompleted: true },
  { content: 'Reply to the Kestrel referral', isTodo: true, isCompleted: true },
  // Spread over the calendar, past and ahead, plus two with no day.
  { content: 'Retro: unlimited revisions for Bloom was a mistake. Two rounds per month from now on.', isTodo: false, isCompleted: false, dayOffset: -5 },
  { content: 'Renew the scheduling tool subscription', isTodo: true, isCompleted: true, dayOffset: -3 },
  { content: 'Ask Acme for access to YouTube Studio analytics', isTodo: true, isCompleted: true, dayOffset: -1 },
  { content: 'Book the co-working desk for next week', isTodo: true, isCompleted: false, dayOffset: 2 },
  { content: 'Bloom invoice goes out with the monthly report', isTodo: false, isCompleted: false, dayOffset: 6 },
  { content: 'Charge the camera and mic for the Acme shoot', isTodo: true, isCompleted: false, dayOffset: 8 },
  { content: 'Rate review: raise the monthly retainer for new clients from January', isTodo: false, isCompleted: false, dayOffset: 12 },
  { content: 'Content ideas: a weekly “AI tool I tried” post on my own LinkedIn', isTodo: false, isCompleted: false, dayOffset: null },
  { content: 'Cancel the unused stock video subscription', isTodo: true, isCompleted: false, dayOffset: null },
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
  { title: 'Acme kickoff call', dayOffset: -17, at: { start: [10, 0], minutes: 90 } },
  { title: 'Fieldnote discovery call', dayOffset: -14, at: { start: [15, 0], minutes: 45 } },
  { title: 'Dentist', dayOffset: -9, at: { start: [9, 0], minutes: 45 } },
  { title: 'Acme first video review', dayOffset: -6, at: { start: [11, 0], minutes: 60 } },
  { title: 'Coffee with Priya', dayOffset: -3, at: { start: [15, 0], minutes: 60 } },
  { title: 'Bloom Bakery monthly call', dayOffset: 1, at: { start: [11, 0], minutes: 45 } },
  { title: 'Acme feedback call', dayOffset: 3, at: { start: [14, 0], minutes: 30 } },
  { title: 'Invoices due out', dayOffset: 3 },
  { title: 'Intro call: new lead from Kestrel', dayOffset: 5, at: { start: [16, 0], minutes: 30 } },
  { title: 'Acme video shoot', dayOffset: 9, at: { start: [10, 0], minutes: 240 } },
  { title: 'Creators meetup', dayOffset: 10, at: { start: [18, 30], minutes: 120 } },
  { title: 'Bloom holiday menu launch', dayOffset: 12 },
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
  { daysAgo: 0, minutesAfterLastSession: 20, caption: 'A week of Bloom captions done, and the Acme video is cut to 12 minutes.' },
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
    { author: MAIN_USERNAME, minutesAgo: 150, caption: 'Acme’s first video passed 1,000 views. Blocking afternoons for editing has helped a lot.' },
  ],
};

/** The reaction bar on a post, matching mobile's REACTIONS. */
export const REACTION_EMOJIS = ['🔥', '🫡', '❤️', '💪'] as const;

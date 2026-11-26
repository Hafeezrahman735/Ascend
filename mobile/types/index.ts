export interface User {
  id: string;
  username: string;
  email?: string;
  avatarUrl: string | null;
  privacySetting?: string;
  createdAt?: string;
  /**
   * Terms of Use consent. Null/absent means this account has never accepted —
   * true for every account created before the terms existed — and the auth guard
   * in app/_layout.tsx routes those to the terms gate before the app.
   *
   * Optional rather than required because an older backend that predates these
   * fields simply omits them, and a client that treated "absent" as a type error
   * would break against it.
   */
  termsAcceptedAt?: string | null;
  termsVersion?: string | null;
}

export interface Session {
  id: string;
  userId: string;
  type: string;
  durationSeconds: number;
  taskLabel: string | null;
  completedAt: string;
  user?: { id: string; username: string; avatarUrl: string | null };
}

export interface GoalProgressResponse {
  daily: {
    sessionsCompleted: number;
    goal: number | null;
    progress: number;
    targetCount: number | null;
  };
  weekly: {
    sessionsCompleted: number;
    focusHours: number;
    goal: number | null;
    targetHours: number | null;
  };
  streak: {
    current: number;
    longest: number;
    lastSessionDate: string | null;
  };
}

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  username: string;
  avatarUrl: string | null;
  pomodoros?: number;
  totalSeconds?: number;
  currentStreak?: number;
  longestStreak?: number;
  isMe: boolean;
}

export interface SessionReward {
  xpEarned: number;
  totalXP: number;
  leveledUp: boolean;
  newStreak: number;
  longestStreak: number;
  newlyUnlocked: NewlyUnlockedAchievement[];
}

export interface NewlyUnlockedAchievement {
  id: string;
  key: string;
  title: string;
  description: string;
  icon: string;
  xpReward: number;
  category: string;
  threshold: number;
  unlockedAt: string;
}

export interface Achievement {
  id: string;
  key: string;
  title: string;
  description: string;
  icon: string;
  xpReward: number;
  category: string;
  threshold: number;
  isUnlocked: boolean;
  unlockedAt: string | null;
  isShared: boolean;
  /** How far the user is toward `threshold`, capped at it. Server-computed. */
  currentValue: number;
  /** currentValue / threshold, 0..1 — for progress bars on locked achievements. */
  progress: number;
  /**
   * Difficulty tier 1-4, server-derived from xpReward. Ordering only — never
   * rendered as a visible label, because the tier is provisional until an
   * authored `tier` column lands and a re-tiering would read as a downgrade.
   * Optional so a client running against an older server still type-checks.
   */
  tier?: 1 | 2 | 3 | 4;
}

/** One entry in the personal accomplishment log (GET /activity). */
export interface ActivityEvent {
  id: string;
  eventType:
    | 'session_completed'
    | 'achievement_unlocked'
    | 'streak_milestone'
    // Retired: nothing emits level_up since the Level ladder was removed, but
    // rows written before that still exist and must keep rendering.
    | 'level_up'
    | 'rank_up'
    | 'task_completed'
    | 'goal_completed';
  payload: Record<string, unknown>;
  createdAt: string;
}

export interface UserGamification {
  xp: number;
  currentStreak: number;
  longestStreak: number;
  totalSessions: number;
  totalFocusTime: number;
  /** Local day of the last focus session, 'YYYY-MM-DD'; missing on older servers. */
  lastActiveDay?: string | null;
}

export interface AnalyticsSummary {
  totalSessions: number;
  totalHours: number;
  currentStreak: number;
  longestStreak: number;
}

export type DayOfWeek = 'sun' | 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat';

export const DAY_LABELS: Record<DayOfWeek, string> = {
  sun: 'S',
  mon: 'M',
  tue: 'T',
  wed: 'W',
  thu: 'T',
  fri: 'F',
  sat: 'S',
};

export const DAY_FULL_LABELS: Record<DayOfWeek, string> = {
  sun: 'Sun',
  mon: 'Mon',
  tue: 'Tue',
  wed: 'Wed',
  thu: 'Thu',
  fri: 'Fri',
  sat: 'Sat',
};

export interface Task {
  id: string;
  title: string;
  // These are nullable columns on the backend, so the API sends `null` (not
  // undefined) when they are unset, and PATCH accepts `null` to clear them.
  description?: string | null;
  /** A one-off task's deadline only; on a recurring task, the last day it repeats. */
  dueDate?: string | null;
  tags: string[];
  estimatedMinutes?: number | null;
  // A RECURRING task's time of day, as minutes from LOCAL midnight (0-1439).
  // Both set or both null. Not an instant on purpose: 09:00 must stay 09:00
  // across a timezone change. A one-off task has none of its own — its planned
  // time is `blocks` — except on a calendar item, where a work block's times
  // are copied onto the task it draws.
  startMinutes?: number | null;
  endMinutes?: number | null;
  /**
   * When the user plans to work on a one-off task (docs/designs/
   * task-due-and-work-blocks.md), sorted by day then start. Every block the
   * task has: a save sends the whole list back and the server replaces it.
   * Missing on rows cached by an older build and on recurring tasks.
   */
  blocks?: WorkBlock[];
  priority: 'low' | 'medium' | 'high' | 'urgent';
  isArchived: boolean;
  isCompleted: boolean;
  completedAt?: string | null;
  createdAt: string;
  sessionsOnTask: number;
  totalTimeOnTask: number;
  sessionDates: string[];
  estimationAccuracy?: number | null;
  taskGoalId?: string | null;
  order?: number | null;

  // Recurring task fields
  isRecurring: boolean;
  recurringDays: DayOfWeek[]; // empty array = every day

  // A recurring task's row for one day, as GET /tasks and the calendar send it.
  // Its id is the recurring task's own, so edit, delete, the timer and goal
  // links all act on the task itself; ticking it off goes through
  // PUT/DELETE /tasks/:id/completions/:occurrenceDate. On such a row dueDate is
  // the day, the task's own end is `repeatsUntil`, and the session counters
  // are that day's.
  isOccurrence: boolean;
  occurrenceDate: string | null; // 'YYYY-MM-DD'
  repeatsUntil: string | null;   // 'YYYY-MM-DD', inclusive; null = never ends

  // Recurring tasks — calculated by the server from the completion log.
  currentStreak: number;    // consecutive due days done
  longestStreak: number;
  totalCompletions: number;
  totalFocusSeconds: number;
  // Past scheduled days (up to yesterday) by the current rule; missed =
  // scheduled − done. An unticked yesterday is missed until marked done.
  scheduledDays: number;
  doneOnSchedule: number;
  missedDays: number;
  // On a recurring task shown as itself (GET /tasks/recurring), not on a day
  // row: no scheduled day is left, and yesterday can still be ticked. There,
  // isCompleted means the whole series was completed.
  seriesFinished?: boolean;
  yesterdayOpen?: boolean;
  // On a calendar day row of a recurring task, whose own isCompleted is that
  // day's: the whole series was completed (its completedAt is then the day).
  seriesCompleted?: boolean;
}

/** One planned stretch of work on a one-off task: a local day, optionally timed. */
export interface WorkBlock {
  /** 'YYYY-MM-DD' */
  date: string;
  /** Minutes from local midnight, both set or both null ("any time"). */
  startMinutes: number | null;
  endMinutes: number | null;
}

// ─── Calendar ────────────────────────────────────────────────────────────────

export interface Note {
  id: string;
  content: string;
  /** 'YYYY-MM-DD' when pinned to a day, null when unscheduled. */
  date: string | null;
  isTodo: boolean;
  isCompleted: boolean;
  isArchived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface GoogleCalendarEvent {
  id: string;
  date: string;
  title: string;
  startTime: string | null;
  endTime: string | null;
  isAllDay: boolean;
}

/**
 * An event authored in Ascend: time that is spoken for but is not work you do.
 *
 * Named CalendarEvent rather than Event to avoid shadowing the global DOM Event
 * type. Deliberately thin — no description, no location, no reminders. Those are
 * omissions, not oversights: the model exists to hold a day and a slot.
 */
export interface CalendarEvent {
  id: string;
  title: string;
  /** 'YYYY-MM-DD'. Always set — an undated event is not a thing. */
  date: string;
  /** Minutes from local midnight. Both null together means an all-day event. */
  startMinutes: number | null;
  endMinutes: number | null;
  isArchived: boolean;
  createdAt: string;
  updatedAt: string;
}

/**
 * `work_block` draws a one-off task on a day it is planned (its data is the
 * task, with the block's times); `task_due` marks a one-off task's deadline
 * (the task, untimed). Both carry the TASK's id in data.id.
 */
export type CalendarItemType =
  | 'work_block'
  | 'task_due'
  | 'habit_instance'
  | 'goal_deadline'
  | 'event'
  | 'note'
  | 'external_google'
  | 'external_apple';

/**
 * One schedulable thing on a day. `type` is assigned by the server (or, for
 * external_apple, by the device layer) so the client never has to infer the kind
 * from the shape of `data`.
 */
export interface CalendarItem {
  type: CalendarItemType;
  /** 'YYYY-MM-DD' */
  date: string;
  data: unknown;
}

export interface GoogleCalendarStatus {
  configured: boolean;
  connected: boolean;
  syncEnabled: boolean;
  calendarId: string | null;
  lastSyncedAt: string | null;
}

export type ProgressMode = 'tasks' | 'sessions' | 'both';

/**
 * Planned focus time against an EVEN schedule from the goal's start day to its
 * deadline. A comparison, not a prediction; not the task-based pace in
 * lib/goalStats.ts. Mirrors backend/src/lib/timePace.ts.
 */
export interface GoalTimePace {
  status: 'completed' | 'no_plan' | 'reached' | 'past_due' | 'no_deadline' | 'ahead' | 'behind' | 'on_pace';
  remainingSeconds: number | null;
  expectedSeconds: number | null;
  deltaSeconds: number | null;
  perDayToFinishSeconds: number | null;
}

/** What a goal reads as before the server has computed its pace. */
export const UNKNOWN_TIME_PACE: GoalTimePace = {
  status: 'no_plan', remainingSeconds: null, expectedSeconds: null, deltaSeconds: null, perDayToFinishSeconds: null,
};

export interface TaskGoal {
  id: string;
  title: string;
  tag: string | null;
  targetSessions: number | null;
  /** Which components count toward progress. Server-normalised. */
  progressMode: ProgressMode;
  /** Calendar day, 'YYYY-MM-DD' — no time or timezone. */
  deadline: string | null;
  /** Focus time the user plans to spend, in minutes. Null = no plan. Never affects completion. */
  plannedMinutes: number | null;
  isCompleted: boolean;
  completedAt: string | null;
  isArchived: boolean;
  createdAt: string;

  // ── Server-computed. Authoritative — do not recompute these locally. ──
  // The client used to derive counts from its own task list, which excludes
  // recurring templates, giving a different answer than the server for the same
  // goal. Use these; the local store is only for optimistic UI between fetches.
  linkedTaskCount: number;
  completedTaskCount: number;
  actualSessions: number;
  /**
   * Credited focus seconds across every session logged against this goal's
   * tasks. SECONDS — note `gamificationStore.totalFocusMinutes` is minutes;
   * comparing the two without converting is wrong by a factor of 60.
   *
   * Counts sessions on ARCHIVED tasks too, unlike the task counts above (see
   * loadGoalCounts in backend/src/lib/goalProgress.ts). For a goal linked to a
   * recurring habit that means this keeps every session ever, while the habit
   * adds exactly one to `linkedTaskCount`, done when its latest scheduled day
   * was. Deliberate on the server, and the reason anything displaying it has
   * to say "all time".
   */
  totalFocusSeconds: number;
  /**
   * Wall-clock days from creation to completion, or to now while still open.
   * On an in-flight goal this is "days since you made this", which reads as an
   * accusation — only render it on a completed goal.
   */
  elapsedDays: number;
  taskProgress: number;
  /** null when the goal has no session target. */
  sessionProgress: number | null;
  /** 0..1 — what the progress bar renders. */
  overallProgress: number;
  /** Planned time against an even schedule to the deadline. Server-computed. */
  timePace: GoalTimePace;
}

/**
 * Server-computed per-task analytics from `GET /tasks/:id?tz=<IANA zone>`.
 *
 * Every day and hour bucket is resolved in the timezone the client sends. Omit
 * `tz` and the server falls back to UTC, which is what the whole app did before
 * — and why peak hour used to be wrong by a full UTC offset for everyone
 * outside it. See backend/src/lib/taskAnalytics.ts.
 */
export interface TaskAnalytics {
  totalTimeToday: number;
  totalTimeThisWeek: number;
  totalTimeThisMonth: number;
  totalTimeAllTime: number;
  timePerDayLast7: { date: string; seconds: number }[];
  mostProductiveHour: { hour: number; label: string } | null;
  avgSessionLength: number;
  sessionCount: number;

  /** Share of sessions that ran to (near) their planned length. */
  fullSessionRate: number;

  /** 100 when actual matched the estimate, falling to 0 as it deviates. */
  estimationAccuracy: number | null;
  /** actual/estimate as a percentage — uncapped, so >100 means overrun. */
  estimateUsedPct: number | null;
  /** Signed seconds: positive is over the estimate, negative is under. */
  estimateDeltaSeconds: number | null;

  /** Distinct local days with at least one session. */
  daysWorked: number;
  /** `daysWorked` over the task's age in days, capped at 1. Null if never worked. */
  consistency: number | null;
  /** ISO timestamp of the newest session, or null. */
  lastSessionAt: string | null;
}

/**
 * `GET /time-report?from=&to=&tz=` — the retrospective.
 *
 * Ordered the way the screen reads it: the answer, then goals, then tasks,
 * then patterns, with tags last. A tag says what a thing was about; a goal
 * says whether it mattered.
 *
 * Every field is aggregated from attribution frozen onto the session when it
 * was saved, so an archived task or a renamed goal cannot change what a past
 * window reports. See backend/src/lib/timeReport.ts.
 */
export type GoalStatus = 'fed' | 'starved' | 'idle';

export interface TimeReportGoal {
  goalId: string;
  title: string;
  seconds: number;
  sessions: number;
  share: number;
  previousSeconds: number;
  deadline: string | null;
  daysLeft: number | null;
  lastWorkedDate: string | null;
  status: GoalStatus;
}

export interface TimeReport {
  range: { from: string; to: string; days: number };
  totals: { seconds: number; sessions: number; activeDays: number; avgSessionSeconds: number };
  previous: { seconds: number; sessions: number };
  /** "Was that where I actually wanted my time to go?" */
  intent: {
    goalLinkedSeconds: number;
    unlinkedSeconds: number;
    /** null, not 0, when nothing was logged — no share exists to report. */
    goalLinkedShare: number | null;
    urgentShare: number | null;
  };
  goals: TimeReportGoal[];
  tasks: {
    taskId: string | null;
    title: string;
    seconds: number;
    sessions: number;
    wasRecurring: boolean;
    goalTitle: string | null;
  }[];
  patterns: {
    byWeekday: number[];
    byHour: number[];
    peakHour: { hour: number; label: string } | null;
    bestWeekday: number | null;
  };
  tags: { tag: string; seconds: number; sessions: number; share: number; previousSeconds: number }[];
  /** Time on sessions with no task attached. Free-form timer use, not a bug. */
  unattributedSeconds: number;
  /**
   * Share of time whose local day had to be recomputed because its stored
   * stamp was a UTC guess. The recomputed value is the better one; this is
   * only approximate for someone who has changed timezone since.
   */
  approxShare: number;
  /** Tasks beyond `tasks`, so the list plus this row covers all task time. */
  tasksOther: { count: number; seconds: number; sessions: number };
  /** Every day of the window, zero-filled; adds up to `totals.seconds`. */
  series: { daily: { date: string; seconds: number; sessions: number }[] };
  /** True when the window held more sessions than one report reads: totals are incomplete. */
  truncated: boolean;
}

/**
 * `GET /time-report/sessions`: the sessions behind one /time-report goal or
 * task row. `totals` equals that row for the same window and zone.
 */
export interface TimeSessionsPage {
  totals: { seconds: number; sessions: number };
  truncated: boolean;
  sessions: {
    id: string;
    completedAt: string;
    durationSeconds: number;
    /** Resolved local day, 'YYYY-MM-DD'. */
    localDate: string;
    taskId: string | null;
    /** Title as it was when the session was logged. */
    taskTitle: string | null;
    /** Current goal of the task. */
    goalId: string | null;
    primaryTag: string | null;
    wasRecurring: boolean;
    /** The day was worked out from the instant, not stamped exactly. */
    approximateDay: boolean;
  }[];
  nextCursor: string | null;
}

/**
 * One focus session placed on its local day, from the timeline mode of
 * `GET /time-report/sessions` (no `by`), or built on the phone from a session
 * still waiting in the outbox.
 */
export interface TimelineSession {
  id: string;
  /** Present for sessions sent with one; how a queued copy is matched once the server has it. */
  clientSessionId: string | null;
  durationSeconds: number;
  /** Resolved local day, 'YYYY-MM-DD'. */
  localDate: string;
  taskId: string | null;
  /** Title as it was when the session was logged. */
  taskTitle: string | null;
  /** Current goal of the task; null for queued sessions, which the server has not attributed yet. */
  goalId: string | null;
  /** Minutes after local midnight; the start is clipped at 0:00. */
  startLocalMinutes: number;
  endLocalMinutes: number;
  /** True while the session is only on this phone. */
  queued?: boolean;
}

/** `GET /time-report/sessions?from&to&tz` with no `by`: the timeline mode. */
export interface TimeTimeline {
  truncated: boolean;
  sessions: TimelineSession[];
}

/** `GET /time-report/history`: all-time focus by local day. Server-confirmed sessions only. */
export interface TimeHistory {
  timeZone: string;
  allTime: { seconds: number; sessions: number; activeDays: number; firstDate: string | null };
  /** Days with focus only, oldest first. */
  daily: { date: string; seconds: number; sessions: number }[];
  monthly: { month: string; seconds: number; sessions: number }[];
}

/**
 * `GET /time-report/goals/:id/daily`: one goal's focus by local day, all time.
 * Follows each task's current goal, so it adds up to the goal's totalFocusSeconds.
 */
export interface GoalDaily {
  goalId: string;
  timeZone: string;
  /** The goal's creation day in that zone: where the pace line starts. */
  startDay: string;
  totalSeconds: number;
  /** Days with focus only, oldest first. */
  daily: { date: string; seconds: number; sessions: number }[];
}

export interface UserSearchResult {
  id: string;
  username: string;
  avatarUrl: string | null;
  avatarEmoji: string;
  rank: string;
  isFollowing?: boolean;
}

export type PostType = 'session_recap' | 'achievement_unlock' | 'streak_milestone' | 'accountability' | 'free_post';
export type GroupColor = 'purple' | 'teal' | 'amber' | 'rose';
export type FreePostTag = 'study_tip' | 'question' | 'motivation' | 'celebration' | 'resource' | 'general';

export interface AttachedStat {
  label: string;
  value: string;
}

export interface SocialPost {
  id: string;
  authorId: string;
  authorName: string;
  authorEmoji: string;
  authorRank: string;
  type: PostType;
  caption: string | null;
  createdAt: string;
  visibility: 'public' | 'group';
  groupId: string | null;
  groupName?: string;
  sessionCount: number | null;
  focusMinutes: number | null;
  streakAtPost: number | null;
  /** Tasks finished on the post's day. Only on auto-generated daily recaps. */
  tasksCompleted?: number | null;
  /**
   * Set by the server on a daily recap it generated from finished sessions, as
   * opposed to a recap the user wrote by hand. The Ascend screen uses it to know
   * which card is already being drawn locally as "your recap today", so the
   * same day is not shown twice.
   */
  auto?: boolean;
  /** 'YYYY-MM-DD' — the local day an auto-generated recap covers. */
  localDate?: string;
  totalSessionsAtPost: number | null;
  totalFocusHoursAtPost: number | null;
  achievementId: string | null;
  achievementIcon?: string;
  achievementName?: string;
  achievementDescription?: string;
  achievementXpReward?: number;
  achievementRank?: string;
  challengeId: string | null;
  challenge?: GroupChallenge;
  photoUrl: string | null;
  contentTag: FreePostTag | null;
  attachedStats: AttachedStat[] | null;
  reactions: Record<string, string[]>;
}

export interface StudyGroup {
  id: string;
  name: string;
  /** Optional: groups created before the column existed have none. */
  description?: string | null;
  emoji: string;
  color: GroupColor;
  memberIds: string[];
  memberCount: number;
  createdBy: string;
  createdAt: string;
  isPrivate: boolean;
  isMember?: boolean;
  hasRecentActivity?: boolean;
}

/**
 * Why a group detail fetch failed. `unavailable` means the request never got a
 * real answer (offline, timeout, 5xx, or a route the deployed backend does not
 * have yet) and is worth retrying; `not-found` means the server answered and
 * the group is genuinely gone or private. Collapsing the two into one null was
 * a real debugging cost: an undeployed route reported itself as a missing group.
 */
export type GroupDetailResult =
  | { ok: true; detail: GroupDetail }
  | { ok: false; reason: 'not-found' | 'unavailable'; message?: string };

/** One row of a group's member list, as returned by GET /social/groups/:id. */
export interface GroupMember {
  id: string;
  username: string;
  avatarEmoji: string;
  avatarUrl: string | null;
  joinedAt: string;
  isCreator: boolean;
  rank: string;
}

/**
 * A group plus its member list. Only the creator may add or remove people, so
 * `isCreator` is what the detail screen gates its management controls on.
 */
export interface GroupDetail extends StudyGroup {
  isCreator: boolean;
  members: GroupMember[];
}

export interface GroupChallenge {
  id: string;
  groupId: string;
  createdBy: string;
  title: string;
  metric: 'sessions' | 'focus_hours';
  targetValue: number;
  deadline: string;
  memberProgress: Record<string, number>;
  memberEmojis?: string[];
  createdAt: string;
}

export interface FocusLeaderboardEntry {
  userId: string;
  displayName: string;
  avatarEmoji: string;
  rank: string;
  currentStreak: number;
  focusMinutes: number;
  position: number;
  positionDelta: number | null;
  isMe?: boolean;
}

export interface InAppNotification {
  id: string;
  text: string;
  link?: string;
  createdAt: string;
  isRead: boolean;
}

export interface PublicUserProfile {
  id: string;
  username: string;
  avatarUrl: string | null;
  avatarEmoji: string;
  rank: string;
  currentStreak: number;
  longestStreak: number;
  totalSessions: number;
  totalFocusTime: number;
  followerCount: number;
  followingCount: number;
  isFollowing: boolean;
  isBlocked: boolean;
  isMe: boolean;
  recentAchievements: Achievement[];
}

export interface UserSocialStats {
  userId: string;
  followerCount: number;
  followingCount: number;
}

export interface UserListItem {
  userId: string;
  displayName: string;
  handle: string;
  avatarEmoji: string;
  rank: string;
}


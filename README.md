# Azen

Formerly Ascend. Internal identifiers (bundle ID, slug, `ascend://` scheme, notification IDs, database names) keep the old name on purpose: changing them would break existing installs and links.

A focus and accountability app on the iOS App Store: timed focus sessions, tasks and habits, goals that track themselves, achievements, and a social layer with follows, groups, and leaderboards. A TypeScript/Express API on PostgreSQL, deployed on Railway, and a React Native / Expo client.

| Focus | Tasks | Social |
|:---:|:---:|:---:|
| <img src="mobile/assets/images/coverimage.png" width="240" alt="Focus timer" /> | <img src="mobile/assets/images/taskimage.png" width="240" alt="Tasks and habits" /> | <img src="mobile/assets/images/shareimage.png" width="240" alt="Social feed" /> |

**Download:** [Azen on the App Store](https://apps.apple.com/us/app/ascend-productivity-timer/id6782227765) (iOS)

## What it does

- **Focus timer** — Pomodoro and stopwatch modes with configurable focus/break lengths. Session completion is validated server-side: you can't credit more time than was planned, can't backdate more than 24 hours, and duplicate submissions are rejected via a client-generated session id.
- **Tasks and habits** — full CRUD with priority, tags, due dates, and notes. A task marked recurring becomes a template that spawns daily instances and tracks its own streak, longest streak, and lifetime focus time.
- **Goals** — progress is computed live on every read from the completed tasks and logged sessions the goal tracks. Goals auto-complete and notify exactly once when they cross 100%. Deadlines are stored as calendar days, not timestamps, so they don't drift across timezones.
- **Gamification** — XP from sessions, tasks (scaled by priority), and goals; five rank tiers (Rookie → Steady → Elite → Legend → Champion); 31 seeded achievements across five categories, with progress-toward-unlock exposed to the client.
- **Social** — follows, an activity feed, posts with reactions, study groups, and a focus leaderboard scoped to everyone, the people you follow, or a single group, over all time or the current month. Blocking and reporting are implemented.
- **Notifications** — Expo push pipeline with dead-token cleanup and four user-controllable preference categories (sessions, friends, goals, achievements).
- **Calendar** — merges tasks, habit instances, goal deadlines, and notes by date; optional Google Calendar sync via OAuth.
- **Analytics** — daily and weekly time series, a year heatmap, most-productive hour, average session length, completion rate, and planned-vs-actual estimation accuracy per task.

## Architecture

```
mobile/   React Native 0.86 + Expo SDK 57, Expo Router (file-based), Zustand, Reanimated,
          socket.io-client, expo-notifications, expo-secure-store
   │  HTTPS (REST, JSON)  +  WebSocket (Socket.IO: /timer, /social)
   ▼
backend/  Node + Express + TypeScript (strict)
          ├─ middleware/   JWT auth (access + refresh tokens), event bus
          ├─ modules/      auth · timer · tasks · taskgoals · achievements ·
          │                social · notifications · calendar · timereport
          ├─ lib/          domain logic: XP, rank, streaks, recurrence, goal progress,
          │                session attribution, time reports, Google Calendar, secret box
          └─ prisma/       schema (20 models), 8 versioned migrations, seed scripts
   │
   ▼
PostgreSQL on Railway
```

**Backend choices worth knowing about**

- **Auth:** JWT access tokens with rotating refresh tokens, bcrypt password hashing, password-reset tokens, terms-acceptance gate. Account deletion hands off owned study groups and cleans up block/report records instead of orphaning them.
- **Hardening:** Zod validation on every request body, Helmet security headers, CORS allowlist, `express-rate-limit` on auth routes, `morgan` request logging. Third-party OAuth tokens are encrypted at rest.
- **Real-time:** two Socket.IO namespaces — `/timer` for live session state across devices, `/social` for feed and cheer events.
- **Data model:** 20 Prisma models (User, Session, Task, TaskGoal, Achievement, FeedEvent, StudyGroup, Note, ExternalCalendarConnection, PostReport, UserBlock, …) evolved through 8 versioned migrations, including a perf-index migration and a moderation migration added for App Store review requirements.
- **Deployment:** Railway with a `/health` healthcheck, `prisma db push` as a pre-deploy step, and two long-lived branches (`staging` → staging environment, `main` → production). Nothing merges to `main` without a staging pass.

## Testing

Tests are split into two Vitest projects so the fast suite stays fast:

| Project | What it covers | Count |
|---|---|---|
| `unit` (backend) | pure domain logic in `lib/` — XP curve, rank drift, recurrence, goal progress, session credit, local-date math, secret box | 17 files |
| `integration` (backend) | every route, run against a **real Postgres test database** (no mocks): success path plus at least one failure path (invalid input, unauthorized, not found) | 26 files |
| mobile | stores, hooks, and components | 23 files |

House rule: a new or changed route is not done until its integration test exists and passes.

```bash
cd backend
npm test                  # unit
npm run test:integration  # needs a local test DATABASE_URL, see .env.test.example
npm run test:all
npm run lint && npm run typecheck
```

## Running locally

**Prerequisites:** Node 20+, PostgreSQL (local or Docker), Expo Go or a dev-client build for the mobile app.

```bash
# backend
cd backend
cp .env.example .env            # DATABASE_URL, JWT secrets, optional Google OAuth + email
npm install                     # runs prisma generate
npm run db:push                 # apply schema.prisma to your database
npm run db:seed                 # achievements catalogue
npm run dev                     # http://localhost:3001, healthcheck at /health

# mobile
cd ../mobile
cp .env.example .env            # API + WebSocket base URLs
npm install
npm run dev                     # expo start --dev-client
```

Schema is applied with `prisma db push`, not `migrate deploy` — the committed
migrations are history, and `schema.prisma` is the source of truth.

### Demo account for screenshots (staging only)

`npm run seed:demo-account` builds `test_user_1`: a developer's last four weeks
of work, with a 12-day streak, 3 sessions today, tasks, goals, habits and notes.
It also adds seven followed accounts with recaps, reactions and a private group.
Every number a screen shows is derived from the session rows it writes, and every
date is relative to when it runs. All the content lives in `src/lib/demoAccount/`.

```bash
cd backend
export DEMO_ACCOUNT_EMAIL=test@ascend.com          # the login; must not belong to another account
export DEMO_ACCOUNT_PASSWORD='...'                  # 8+ characters; this is the login
export DEMO_TIMEZONE=America/Chicago                # the phone's zone (default: this machine's)
export DEMO_SEED_HOST=<staging db host>             # required for any non-local database
npm run seed:demo-account                           # wipe + rebuild; safe to re-run
npm run teardown:demo-account                       # remove test_user_1 and every @ascend.invalid account
```

- The run refuses any remote database whose host doesn't match `DEMO_SEED_HOST`
  exactly. Check which database `DATABASE_URL` points at before setting it.
  **Never run it against production.**
- Each run creates fresh IDs, so sign out in the app before re-seeding and sign
  back in afterwards.
- After signing in, set the daily goal to 3h and tap the Live Activity task. Both
  are stored on the phone, so no seed can set them.
- Run it after about 05:00 local time, because today's sessions have to fit
  before "now".

### Beta report

A read-only summary of how beta testers are doing, one row per tester: whether
they have focused yet, whether they came back on a later day, sessions and
minutes, and how many sessions landed on a planned work block. Demo and seed
accounts are left out. It prints usernames and ids, never emails.

```bash
cd backend
npx tsx prisma/betaReport.ts --env staging --since 2026-12-01          # table
npx tsx prisma/betaReport.ts --env staging --since 2026-12-01 --json   # for a spreadsheet
```

`--env` must name the database `DATABASE_URL` points at. Staging and production
are checked against `BETA_REPORT_STAGING_HOST` / `BETA_REPORT_PRODUCTION_HOST`
in your local `backend/.env`, and the run refuses if they are unset or differ.

### Quick fixes without a new build (EAS Update)

Changes to screens, wording and logic can reach installed apps without a new
TestFlight or App Store build. Anything native (a new package with native code,
a permission, an app.json plugin) still needs a build.

```bash
cd mobile
npm run update:preview -- "Fix the target pill wording"      # preview builds only
npm run update:production -- "Fix the target pill wording"   # TestFlight + App Store
```

- An update only reaches builds of the **same app version**
  (`runtimeVersion` follows `version` in app.json), so it can never load on a
  build whose native code does not match.
- Phones download it on the next launch and use it on the launch after that.
- Settings → Version reads "2.1.0 (10) · update of 28 Nov" when a phone is
  running an update, and plain "2.1.0 (10)" on the code the build shipped with.
- Test the change on staging first, and publish to production only once it
  passes. Every update needs a message saying what it fixes.
- To undo one: `npx eas-cli update:rollback` (from `mobile/`) and choose the
  previous update or the build's own code, or publish the fix forward.

`EXPO_PUBLIC_SHOW_DEBUG=1` shows a Debug section in Settings. It belongs in the
EAS development and preview environments only; a production build with it set
is stopped by `scripts/check-build-env.js` (the `eas-build-pre-install` hook).

## Project layout

```
backend/
  prisma/           schema.prisma, migrations/, seed.ts
  src/
    config.ts       env parsing (fails fast on missing or placeholder values)
    index.ts        Express app, Socket.IO server, route mounting
    middleware/     auth.ts (JWT), eventBus.ts
    modules/        one folder per domain: routes.ts + handlers + *.integration.test.ts
    lib/            domain logic + unit tests
    test/           env.ts, factories.ts (integration test helpers)
mobile/
  app/              Expo Router screens: (auth)/, (tabs)/, calendar/, group/, user/
  components/ hooks/ lib/ services/ stores/
```

## Status

Live on the App Store (v2.0.0). 2.1.0 is being prepared for a TestFlight beta.

## License

MIT — see `LICENSE`.

---

Built by [Syed Rahman](https://github.com/Hafeezrahman735) · [LinkedIn](https://linkedin.com/in/hafeezrahman735) · [Portfolio](https://hafeezrahman735.github.io/)

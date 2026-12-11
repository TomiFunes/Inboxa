# Scheduled Run (Phase 4) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Inboxa sorts each Gmail-connected user's inbox and leaves the summary
once a day, 30 minutes before their work start time, without them opening the panel.

**Architecture:** cron-job.org calls `GET /api/cron/run` every 15 min with a bearer
secret. The route runs `runScheduled`, which:
- picks the due users with a pure `isDue`;
- claims each user's local day in a new `ScheduledRun` table (unique `(userId, date)`);
- runs the existing `processUserInbox` for each, one at a time, within a 60 s budget.

The panel gets a work start time and time zone form, and a notice when today's
automatic run failed.

**Tech Stack:** Next.js 16 (App Router, `cacheComponents`), strict TypeScript, Prisma 7
(`@map` to Spanish names), zod 4, Vitest, Node `crypto.timingSafeEqual`, `Intl`.

**Spec:** `docs/superpowers/specs/2026-12-11-scheduled-run-design.md`

## Global Constraints

- **Code, comments, logs, errors and commits** are in English. Visible text comes from
  `src/lib/i18n/texts/en.ts` + `es.ts` (`satisfies Texts`).
- **New database names stay Spanish** through `@map` / `@@map`: table
  `corridas_programadas`, columns `usuario_id`, `fecha`, `estado`, `tipo_fallo`,
  `iniciada_en`, `terminada_en`.
- **Status values:** `running` | `done` | `failed`. **Failure kinds:** `reconnect` |
  `config` | `generic`.
- **Constants** (named, in `src/lib/schedule/`):
  - lead `30` minutes before `workStartTime`;
  - start budget `60_000` ms;
  - stuck after `15` minutes.
- **Route** `GET /api/cron/run`:
  - requires `Authorization: Bearer <CRON_SECRET>`, compared in constant time;
  - `401` when the secret is wrong or missing;
  - `500` with no work when `CRON_SECRET` is unset;
  - the body has counts only.
- **Logging:** the `[schedule]` prefix, with user ids only. Never emails, addresses or
  mail content.
- **Secrets** only from env vars. Tests never hit Gmail, Claude, the real clock, or the
  network.
- **Every page / Server Action** that reads or changes user data calls `verifySession()`
  first. The cron route is the one documented exception.
- **Before writing Next code**, read the matching guide in `node_modules/next/dist/docs/`
  (route handlers, `maxDuration`).
- **Test commands:**
  - unit: PowerShell `$env:CI='true'; npx vitest run <path>`;
  - integration: `npm run test:integration -- <path>`;
  - migrations: `npm run db:migrate -- --name <name>`, against the local `dev` Neon branch.

## Review Focus

1. **A `CRON_SECRET` pasted with a trailing newline or space**, in Vercel or in
   cron-job.org. Expected: it still authorizes. Both sides are trimmed before
   comparing. Test in Task 4: `trims whitespace around both secrets`.
2. **A work start time that does not exist on a DST spring-forward day** (for example
   02:15 in `America/New_York` on 2027-03-14). Expected: the user still runs exactly
   once that day. Test in Task 1: `runs once on a spring-forward day`.
3. **A time zone the browser offers but the server's `Intl` rejects**, or a hand-made
   form post. Expected: a validation message, not a 500, and nothing is saved. Test in
   Task 5: `rejects an unknown time zone without saving`.
4. **The user changes their time zone after today's run**, so the new zone's local
   date is still today's. Expected: no second run that day, because the claim is per
   local date. Test in Task 3: `a user who already ran today is not run again after
   changing zone`.
5. **cron-job.org gives up waiting** (its timeout is about 30 s) while the run
   continues. Expected: the run still finishes and records its row. The next call does
   not double-run, because the row is `running` or `done`. Task 3 covers the claim. The
   final reviewer checks that the route awaits the run, so the work is not left
   detached.

---

### Task 1: Local time and `isDue`

**Files:**
- Create: `src/lib/schedule/clock.ts`, `src/lib/schedule/clock.test.ts`

**Interfaces:**
- Produces:
  - `LEAD_MINUTES = 30`
  - `localClock(now: Date, timeZone: string): { date: string; minutes: number }`.
    `date` is `YYYY-MM-DD`; `minutes` is minutes since local midnight. It throws
    `RangeError` on an invalid zone.
  - `parseWorkStartTime(value: string): number | null`. `"HH:mm"`, 00:00–23:59, gives
    minutes; anything else gives `null`.
  - `isValidTimeZone(zone: string): boolean`
  - `type ScheduleUser = { workStartTime: string; timeZone: string }`
  - `isDue(now: Date, user: ScheduleUser, lastRunDate: string | null): boolean`. It is
    due when the user's `minutes >= max(0, start − 30)` and `lastRunDate !== date`. It
    returns `false` (no throw) for an invalid zone or time.
  - `dueAt(now: Date, user: ScheduleUser): number`. The minutes since local midnight
    when the window opened. Used to order users, oldest-due first.

- [ ] **Step 1: Write the failing tests** in `clock.test.ts`. All use
  `new Date("…Z")` instants:
  - `localClock` gives the local date and minutes. For example,
    `2026-12-11T11:30:00Z` in `America/Argentina/Buenos_Aires` is
    `{ date: "2026-12-11", minutes: 510 }`. It is already the next day in
    `Pacific/Auckland`.
  - `parseWorkStartTime`:
    - `"09:00"` → 540; `"00:00"` → 0; `"23:59"` → 1439;
    - `"24:00"`, `"9:00"`, `"09:60"` and `""` → `null`.
  - `isDue` for a 09:00 user in Buenos Aires:
    - false at 08:29 local, true at 08:30, true at 15:00 (no upper cutoff);
    - false when `lastRunDate` is today; true when it is yesterday.
  - `starts at midnight for early start times`: a 00:15 user is due at 00:00 local and
    never on the previous local day at 23:45.
  - `runs once on a spring-forward day`: `America/New_York`, start 02:45, on
    2027-03-14:
    - due at `2027-03-14T07:30:00Z` (03:30 EDT);
    - not due again with `lastRunDate: "2027-03-14"`.
  - Invalid input returns false without throwing:
    `isDue(now, { workStartTime: "09:00", timeZone: "Mars/Base" }, null)` is `false`,
    and a bad time is also `false`.
  - `isValidTimeZone("America/Argentina/Buenos_Aires")` is true;
    `isValidTimeZone("Mars/Base")` is false.

- [ ] **Step 2: Run and see it fail.** Run: `$env:CI='true'; npx vitest run src/lib/schedule/clock.test.ts`.
  Expected: FAIL, the module does not exist.

- [ ] **Step 3: Implement `clock.ts`.** Use
  `Intl.DateTimeFormat("en-CA", { timeZone, year, month, day, hour: "2-digit", minute, hourCycle: "h23" })`
  `.formatToParts`. `en-CA` gives the `YYYY-MM-DD` order; see `localDate` in
  `src/lib/summary/content.ts`, and reuse it if it fits. `isValidTimeZone` tries the
  formatter in a `try`.

- [ ] **Step 4: Run and see it pass.** Same command. Expected: PASS.

- [ ] **Step 5: Commit.**
  `git add src/lib/schedule && git commit -m "feat: decide when each user's scheduled run is due"`
  (with the Co-Authored-By trailer).

### Task 2: `ScheduledRun` table and store

**Files:**
- Modify: `prisma/schema.prisma`. Add the `ScheduledRun` model and a
  `scheduledRuns ScheduledRun[]` relation on `User`.
- Create:
  - the migration, via `npm run db:migrate -- --name scheduled_runs`;
  - `src/lib/schedule/store.ts` (interface + `InMemoryScheduledRunStore`);
  - `src/lib/schedule/store-contract.ts`;
  - `src/lib/schedule/store.test.ts`;
  - `src/lib/schedule/prisma-store.ts`;
  - `src/lib/schedule/prisma-store.int.test.ts`.

**Interfaces:**
- Produces (in `store.ts`):
  - `type RunStatus = "running" | "done" | "failed"`
  - `type FailureKind = "reconnect" | "config" | "generic"`
  - `type RunOutcome = { status: "done" } | { status: "failed"; failureKind: FailureKind }`
  - `type ScheduleCandidate = { id: string; workStartTime: string; timeZone: string; language: string; lastRunDate: string | null }`
  - `interface ScheduledRunStore`:
    - `candidates(): Promise<ScheduleCandidate[]>`. Only users whose Google account
      `scope` passes `includesGmailScope`. `lastRunDate` is the date of their most
      recent row, any status.
    - `claim(userId: string, date: string, now: Date): Promise<boolean>`. It inserts
      `running`; `false` if `(userId, date)` exists. In Prisma, catch the unique
      violation (`P2002`).
    - `finish(userId: string, date: string, outcome: RunOutcome, now: Date): Promise<void>`
    - `failStuck(startedBefore: Date, now: Date): Promise<number>`. Its rows are
      `running`, started before the cut, and become `failed` / `generic`. It returns
      the count.
    - `failedToday(userId: string, date: string): Promise<FailureKind | null>`
    - `resolveToday(userId: string, date: string): Promise<void>`. That day's `failed`
      row becomes `done`. Anything else is untouched.
  - `InMemoryScheduledRunStore`:
    - `constructor({ users }: { users: Array<Omit<ScheduleCandidate, "lastRunDate"> & { gmailConnected: boolean } > })`;
    - plus a test helper `rows(): ReadonlyArray<{ userId; date; status; failureKind }>`.
- Model fields:

  | Field | Column / constraint |
  |---|---|
  | `id` | `@id @default(uuid(7))` |
  | `userId` | `@map("usuario_id")`, cascade on delete |
  | `date` | `@map("fecha")` |
  | `status` | `@map("estado")` |
  | `failureKind` | `String?` `@map("tipo_fallo")` |
  | `startedAt` | `@map("iniciada_en")` |
  | `finishedAt` | `DateTime?` `@map("terminada_en")` |
  | (model) | `@@unique([userId, date])`, `@@map("corridas_programadas")` |

- [ ] **Step 1: Write the contract** `scheduledRunStoreContract(name, create)` in
  `store-contract.ts`. It follows `src/lib/senders/store-contract.ts`. `create`
  returns `{ store, connectedUserId, disconnectedUserId }`. Tests:
  - `candidates lists only Gmail-connected users, with lastRunDate null at first`
  - `claim succeeds once per user and date`: second call `false`; another date `true`
  - `candidates reports the latest run date`
  - `finish records done and failed with its kind`. `failedToday` returns `"config"`
    after a config failure, and `null` after done.
  - `failStuck fails only running rows started before the cut`, and returns the count.
  - `resolveToday turns today's failed run into done and leaves other days alone`

- [ ] **Step 2: Wire the contract to `InMemoryScheduledRunStore`** in `store.test.ts`.
  Run `$env:CI='true'; npx vitest run src/lib/schedule/store.test.ts`. Expected: FAIL,
  the class does not exist yet.

- [ ] **Step 3: Implement `InMemoryScheduledRunStore`.** Run the same command.
  Expected: PASS.

- [ ] **Step 4: Add the model** to `prisma/schema.prisma` and run
  `npm run db:migrate -- --name scheduled_runs`. Expected: the migration is created
  and applied to the `dev` branch, and the client is regenerated.

- [ ] **Step 5: Write `prisma-store.int.test.ts`** wiring the contract to
  `PrismaScheduledRunStore`:
  - the connected user gets a Google `account` row with `scope` containing
    `GMAIL_SCOPE`;
  - the disconnected user gets none;
  - users are deleted in `afterEach` (cascade).

  Run `npm run test:integration -- src/lib/schedule/prisma-store.int.test.ts`.
  Expected: FAIL, the class does not exist yet.

- [ ] **Step 6: Implement `PrismaScheduledRunStore(db = getDb())`.** `candidates`
  makes one query: users with `accounts` (`providerId: "google"`, `scope`) and
  `scheduledRuns` (`orderBy: { date: "desc" }, take: 1`), then filters with
  `includesGmailScope`. Run the integration command. Expected: PASS.

- [ ] **Step 7: Commit.**
  `feat: record one scheduled run per user and local day`.

### Task 3: `runScheduled`

**Files:**
- Create:
  - `src/lib/schedule/run-scheduled.ts`
  - `src/lib/schedule/run-scheduled.test.ts`
  - `src/lib/schedule/create.ts` (`server-only`, real dependencies)

**Interfaces:**
- Consumes: Task 1 (`localClock`, `isDue`, `dueAt`) and Task 2 (`ScheduledRunStore`,
  `RunOutcome`, `ScheduleCandidate`); `RunResult` from
  `src/lib/summary/process-and-summarize.ts`; `MailConnectionError`
  (`@/lib/mail/types`); `AiConfigurationError` (`@/lib/ai/classifier`).
- Produces:
  - `START_BUDGET_MS = 60_000`
  - `STUCK_AFTER_MS = 15 * 60_000`
  - `type ScheduleReport = { due: number; processed: number; failed: number; skipped: number; deferred: number; stuck: number }`
  - `type ScheduleDeps = { store: ScheduledRunStore; runUser: (user: ScheduleCandidate) => Promise<RunResult | null>; clock: () => Date; startBudgetMs?: number }`
  - `runScheduled(deps: ScheduleDeps): Promise<ScheduleReport>`
  - `runScheduledNow(): Promise<ScheduleReport>` in `create.ts`. Its `runUser` calls
    `processUserInbox({ id, timeZone }, parseLanguage(language) ?? DEFAULT_LANGUAGE)`;
    its `clock` is `() => new Date()`.

**Algorithm:**
1. Read `start = clock()`.
2. Call `failStuck(start − STUCK_AFTER_MS, start)`, then `candidates()`.
3. Keep the users where `isDue(start, c, c.lastRunDate)`, sorted by `dueAt`
   (oldest first).
4. For each user:
   - if `clock() − start >= budget`, count it as `deferred` and continue;
   - `claim`; if that fails, count it as `skipped`;
   - otherwise run it and map the result with the spec table:

     | What happened | Recorded as |
     |---|---|
     | a result | `done` |
     | `null` (no connector) | `failed` / `reconnect` |
     | `MailConnectionError` | `failed` / `reconnect` |
     | `AiConfigurationError` | `failed` / `config` |
     | any other error | `failed` / `generic` |

   - `finish` with that outcome. Errors are caught per user and logged with
     `[schedule]` and the user id.

- [ ] **Step 1: Write the failing tests**, with `InMemoryScheduledRunStore`, a fake
  `runUser` and a fake `clock`:
  - `runs only due users`: three users at 08:29, 08:30 and 12:00 local, one already ran
    today. Exactly the 2 due users run; the report is `due: 2, processed: 2`.
  - `one user's failure does not stop the next`: the first throws `Error("boom")`, the
    second runs. Report `failed: 1, processed: 1`; the first row is `failed` /
    `generic`.
  - `maps each outcome to its status` (table test): result → `done`; `null` →
    `reconnect`; `MailConnectionError` → `reconnect`; `AiConfigurationError` →
    `config`.
  - `marks stuck runs failed before starting`: a `running` row claimed 16 minutes
    earlier becomes `failed` / `generic` and `stuck: 1`. That user is not re-run today.
  - `defers users once the start budget is spent`: the clock advances 61 s on each
    `runUser` call. The first user runs and the rest are `deferred`; their rows do not
    exist.
  - `a claim taken by another call is skipped`: claim the day before calling.
    `runUser` is not called and `skipped: 1`.
  - `a user who already ran today is not run again after changing zone`: the
    candidate's `lastRunDate` equals the new zone's local date, so it is not due.

- [ ] **Step 2: Run and see it fail.**
  `$env:CI='true'; npx vitest run src/lib/schedule/run-scheduled.test.ts`.
  Expected: FAIL, the module does not exist.

- [ ] **Step 3: Implement `run-scheduled.ts` and `create.ts`.**

- [ ] **Step 4: Run and see it pass.** Same command. Expected: PASS.

- [ ] **Step 5: Commit.**
  `feat: run every due user once a day within a time budget`.

### Task 4: The cron route

**Files:**
- Create:
  - `src/lib/schedule/cron-auth.ts`
  - `src/lib/schedule/cron-auth.test.ts`
  - `src/app/api/cron/run/route.ts`
  - `src/app/api/cron/run/route.test.ts`
- Modify: `.env.example`:
  - `CLAUDE_CLASSIFICATION_MODEL=claude-haiku-5-5`;
  - a new `CRON_SECRET=""` with the same generation hint as `BETTER_AUTH_SECRET` and
    a note that cron-job.org sends it as `Authorization: Bearer …`.

**Interfaces:**
- Consumes: `runScheduledNow()` from Task 3.
- Produces:
  - `type CronAuth = "ok" | "unauthorized" | "unconfigured"`
  - `checkCronAuth(authorization: string | null, secret: string | undefined): CronAuth`.
    An unset or blank secret gives `unconfigured`. It trims both sides, strips
    `Bearer `, and compares with `timingSafeEqual` on equal-length buffers; a
    different length gives `unauthorized`.
  - The route exports:
    - `GET(request: Request)`:
      - `401 {}` when unauthorized;
      - `500 {}` plus an `[schedule] CRON_SECRET is not set` log when unconfigured;
      - otherwise `200` with the `ScheduleReport`, after awaiting `runScheduledNow()`;
    - `maxDuration = 300`.

- [ ] **Step 1: Write the failing tests.**
  - `cron-auth.test.ts`:
    - `ok` for `"Bearer s3cret"` / `"s3cret"`;
    - `unauthorized` for a wrong value, for `null`, and for a different length;
    - `unconfigured` for `undefined` and for `"  "`;
    - `trims whitespace around both secrets`: `"Bearer s3cret\n"` / `" s3cret "` is
      `ok`.
  - `route.test.ts`, with `vi.mock("@/lib/schedule/create")` and
    `vi.stubEnv("CRON_SECRET", …)`:
    - `401` without a header, and `runScheduledNow` is not called;
    - `500` with `CRON_SECRET` unset, and it is not called;
    - `200` with the report when authorized, called once.

- [ ] **Step 2: Run and see it fail.** Run
  `$env:CI='true'; npx vitest run src/lib/schedule/cron-auth.test.ts src/app/api/cron`.
  Expected: FAIL.

- [ ] **Step 3: Implement both files and update `.env.example`.**

- [ ] **Step 4: Run and see it pass.** Same command, plus `npx tsc --noEmit`.
  Expected: PASS.

- [ ] **Step 5: Commit.**
  `feat: cron route that runs the scheduled users behind a secret`.

### Task 5: Schedule settings in the panel

**Files:**
- Create:
  - `src/lib/schedule/settings.ts`
  - `src/lib/schedule/settings.test.ts`
  - `src/app/panel/schedule-actions.ts`
  - `src/app/panel/schedule-actions.test.ts`
  - `src/app/panel/schedule-form.tsx` (client)
  - `src/app/panel/schedule-view.tsx`
  - `src/app/panel/schedule-view.test.tsx`
- Modify:
  - `src/lib/i18n/texts/en.ts` and `es.ts` (new `schedule` group);
  - `src/app/panel/page.tsx` (render the section inside its own `<Suspense>`).

**Interfaces:**
- Consumes: `parseWorkStartTime` and `isValidTimeZone` (Task 1).
- Produces:
  - `parseScheduleSettings(form: FormData): { workStartTime: string; timeZone: string } | { error: "time" | "zone" }`
  - `saveSchedule(previous: ScheduleState, form: FormData): Promise<ScheduleState>`,
    where `type ScheduleState = { status: "idle" } | { status: "ok" } | { status: "error"; message: string }`.
    It calls `verifySession()` first and updates only the session user's `User` row
    (`workStartTime`, `timeZone`), then `refresh()`.
  - `ScheduleView({ workStartTime, timeZone, zones, texts })`:
    - synchronous;
    - `zones` is `Intl.supportedValuesOf("timeZone")`, passed from the page;
    - it renders `<ScheduleForm>` with only its strings.
- Texts (`schedule`, en source of truth):

  | Key | Content |
  |---|---|
  | `title` | the section title |
  | `workStartTime` | the time field label |
  | `timeZone` | the zone field label |
  | `help` | says Inboxa runs 30 minutes before that time, and that a change after today's run applies tomorrow |
  | `save` / `saving` / `saved` | button and confirmation states |
  | `invalidTime` / `invalidZone` | validation messages |

- [ ] **Step 1: Write the failing tests.**
  - `settings.test.ts`:
    - valid `09:30` + `Europe/Madrid` is accepted;
    - `"25:00"` gives `{ error: "time" }`;
    - `rejects an unknown time zone without saving`: `"Mars/Base"` gives
      `{ error: "zone" }`;
    - missing fields give the matching error.
  - `schedule-actions.test.ts`, mocking `verifySession` and `getDb` like
    `sender-actions.test.ts`:
    - updates the session user's row with the parsed values;
    - for a bad zone it returns the `invalidZone` message and does not call `update`.
  - `schedule-view.test.tsx`:
    - renders the current time and the selected zone with `textsFor("en")`;
    - one render with `textsFor("es")` shows the Spanish title.

- [ ] **Step 2: Run and see it fail.**
  `$env:CI='true'; npx vitest run src/lib/schedule/settings.test.ts src/app/panel/schedule`.
  Expected: FAIL.

- [ ] **Step 3: Implement.** Follow `sender-actions.ts` / `sender-form.tsx` /
  `senders-view.tsx` for the action, client form and view split. Add the texts in en
  and es.

- [ ] **Step 4: Check.** Same command, plus `npx tsc --noEmit` and `npm run lint`.
  Expected: PASS, with no `react/jsx-no-literals` errors.

- [ ] **Step 5: Commit.**
  `feat: let users set their work start time and time zone`.

### Task 6: Failed-run notice and "Process now" resolves it

**Files:**
- Modify:
  - `src/app/panel/actions.ts`
  - `src/app/panel/actions.test.ts`
  - `src/app/panel/page.tsx`
  - `src/app/panel/panel-view.tsx` (or a new `failed-run-notice.tsx` with its test)
  - texts en + es (`schedule.failedToday`)

**Interfaces:**
- Consumes: `PrismaScheduledRunStore.failedToday` / `resolveToday` (Task 2);
  `localDate` from `src/lib/summary/content.ts`.
- Produces: `FailedRunNotice({ text })`. It shows only for `config` / `generic`;
  `reconnect` is left to the existing live check.

- [ ] **Step 1: Write the failing tests.**
  - In `actions.test.ts`: after a successful run, `resolveToday` is called with the
    session user's id and `localDate(now, user.timeZone)`. It is not called when the
    run fails or returns `null`.
  - A view test: the notice renders the `failedToday` text in en and es, and renders
    nothing for `null` and for `"reconnect"`.

- [ ] **Step 2: Run and see it fail.**
  `$env:CI='true'; npx vitest run src/app/panel`. Expected: FAIL.

- [ ] **Step 3: Implement.**
  - **`processNow`** calls `resolveToday` after a successful run. A failure of that
    call is logged and does not change the reply.
  - **The page** reads `failedToday` inside the panel's existing `<Suspense>` and
    passes the kind to the view.

- [ ] **Step 4: Run and see it pass.** Same command. Expected: PASS.

- [ ] **Step 5: Commit.**
  `feat: show when today's automatic run failed`.

### Task 7: Docs and final check

**Files:**
- Modify:
  - `src/lib/auth/auth.ts`. The comment on `accessType: "offline"` says "the 08:59
    run"; make it "the scheduled run, at each user's chosen time".
  - `CLAUDE.md`:
    - add `src/lib/schedule/` (`runScheduled(deps)`, `ScheduledRunStore` with its
      contract);
    - add the cron route and its authentication exception next to the
      `verifySession()` rule;
    - add `CRON_SECRET`.
  - `README.md` and `README.es.md`: the folder, the route, and the production setup
    (Vercel Hobby + cron-job.org every 15 min, Neon `production` / `dev` branches).

- [ ] **Step 1: Make the doc and comment changes.**
- [ ] **Step 2: Full check:**
  - `npx tsc --noEmit`
  - `npm run lint`
  - `$env:CI='true'; npx vitest run`
  - `npm run test:integration`
  - `npm run build`
  - `npx prisma migrate status`

  Expected: everything passes, and `migrate status` says the schema is up to date.
- [ ] **Step 3: Commit.**
  `docs: scheduled run, cron route and production setup`.

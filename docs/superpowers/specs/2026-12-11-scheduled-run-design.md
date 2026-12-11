# Phase 4: the scheduled run — design

## Intent

Inboxa's promise is that the user arrives at work to a sorted inbox and a summary,
without opening the panel. Today it only works when they press "Process now".
This phase makes Inboxa run on its own, once a day, a little before each user's
work start time, in their time zone.

## Goals

- Every user with Gmail connected gets one automatic run per local day, starting
  **30 minutes before** their `workStartTime`, in their `timeZone`.
- The user can set their work start time and time zone in the panel.
- A failed automatic run is visible in the panel the next time they open it.
- It runs in production (Vercel Hobby, `https://inboxa-six.vercel.app`) for free.

## Non-goals

- Choosing days (e.g. skipping weekends): it runs every day. *(Builder's default,
  stated to the author, not objected to.)*
- More than one automatic run per day.
- Emailing the user when a run fails.
- Fanning out to many users beyond one invocation's time budget (Phase 6).
- Panel visual design (Phase 5): the settings form is plain and functional.

## Anti-goals

- **Processing a user twice in the same day** from the scheduler. That doubles the
  Claude cost and could produce two summaries.
- **An endpoint anyone can call.** Each run spends money and reads mail.
- **One user's failure stopping the others.**

## Constraints

- Hosting: Vercel Hobby. Its built-in cron runs only once a day, without an exact
  time, so an **external cron** (cron-job.org, free) calls the app every 15 minutes.
  If the project later moves to Vercel Pro, Vercel Cron calls the same route and
  nothing else changes.
- Each function invocation has a maximum duration of 300 s (Hobby with fluid compute).
- Everything in CLAUDE.md still holds:
  - The core never imports Gmail specifics.
  - Secrets come only from environment variables.
  - Texts come from `src/lib/i18n/texts/` (en + es).
  - Dependencies are injected, so tests use `InMemoryConnector`, `FakeClassifier` and in-memory stores.
  - The database keeps Spanish names through `@map`.
- Server and database stay in São Paulo: the `production` branch of the São Paulo
  Neon project (`gru1` in `vercel.json`).

## Approaches considered

| | How | Trade-off |
|---|---|---|
| **A. Vercel Hobby + external cron (chosen)** | cron-job.org calls a protected route every 15 min. | Free and punctual. One more external account. |
| B. Vercel Pro + Vercel Cron | Same route, called by Vercel. | US$20/month. |
| C. Separate worker (Railway/Fly) | Always-on process with its own scheduler. | Two deploys to maintain, ~US$5/month. |

The author chose A. The route is the same code B would use.

## Design

### 1. The route: `GET /api/cron/run`

- **Authentication.** It requires `Authorization: Bearer <CRON_SECRET>`, the same
  convention Vercel Cron uses. The secret is compared in constant time.
- **Responses.**
  - Missing or wrong secret: `401`, with no work done.
  - `CRON_SECRET` not set on the server: `500`, a log line, and no work done.
    It never runs unauthenticated.
- **Session check.** This route is the one documented exception to "call
  `verifySession()` first". There is no user session: the secret authenticates
  the caller (the scheduler), and the route acts for each due user. CLAUDE.md
  gets this rule.
- **Proxy.** The route is not under the proxy matcher, and must stay out of it.
- **Response body.** A short JSON summary of counts, for example
  `{ due, processed, failed, skipped, deferred }`. It contains no email data and no user emails.

### 2. Who is due

`isDue(now, user, lastRun)` is a pure function in `src/lib/schedule/`:

- Compute the user's local date and local time from `now` and `user.timeZone`
  with `Intl` (DST included).
- A user is **due** when both of these hold:
  - local time ≥ `workStartTime − 30 min`;
  - there is no scheduled-run record for that local date.
- **No upper cutoff.** If every call missed the morning, the run happens at the
  next call that day: a late summary beats none.
- **Start times before 00:30.** The window opens at 00:00 of the same local day; it
  never crosses into the previous day. So the run, its `ScheduledRun.date` and the
  summary's date are always the same local date. *(Builder's call: avoids threading a
  "run date" into the summary core for a rare case.)*
- An invalid `timeZone` stored in the database must not break the whole run. That
  user is skipped and logged. The settings form prevents it from being stored.

### 3. Claiming the day: one run per user per local date

There is a new table, `ScheduledRun` (`@@map("corridas_programadas")`):

| Field | Meaning |
|---|---|
| `id` | Identifier of the run record. |
| `userId` | The user (cascade on delete). |
| `date` | Local `YYYY-MM-DD`. Same convention as `Summary.date`. |
| `status` | `running`, `done` or `failed`. |
| `failureKind` | `reconnect`, `config` or `generic`, only when `status` is `failed`. |
| `startedAt` / `finishedAt` | When the run started and ended. |

- There is a **unique `(userId, date)`**.
- A run **claims** the day by inserting the row first. If the insert hits the unique
  constraint, another invocation already has it, so the user is skipped. This makes
  overlapping cron calls safe.
- **Store contract.** The store has a contract, `ScheduledRunStore`, with
  `InMemoryScheduledRunStore` and `PrismaScheduledRunStore` passing the same
  battery, like the existing stores.
- **Stuck runs.** A `running` row older than 15 minutes counts as stuck. It is
  marked `failed` (`generic`) by the next call. It is **not** retried that day:
  retrying could double-process if the first run did finish.

### 4. Running the due users

`runScheduled(now, deps)` lives in `src/lib/schedule/`, with injected dependencies,
like `processInbox`.

- **Selecting users.** It lists only users with Gmail connected: their Google
  account's `scope` includes `gmail.modify`, checked with the existing
  `includesGmailScope`. With them it reads their latest scheduled run, then filters
  with `isDue`. Users without Gmail never get a row and do not spend the budget.
  *(Builder's call.)*
- **One at a time.** It processes due users sequentially, oldest-due first, with a
  **time budget**: it does not start a new user after **60 s** since the call began.
  The rest are reported as `deferred` and are picked up by the next call, 15 min
  later. A single run can itself take minutes. Starting one late would risk the
  300 s platform limit cutting it off mid-run, and the stuck rule would turn that
  into a lost day. *(Builder's call.)*
- **The run itself.** Each user goes through the existing `processAndSummarize`,
  in the user's **profile language** (`User.language`), with the real dependencies
  built the way `processUserInbox` builds them.
- **Recording the result.**

  | What happened | Recorded as |
  |---|---|
  | The run completed (`summary` is `delivered` or `no-mails`) | `done` |
  | Only the summary failed (`summary: "failed"`): the inbox is sorted | `done` (logged) |
  | `MailConnectionError` | `failed` / `reconnect` |
  | `AiConfigurationError` | `failed` / `config` |
  | Any other error | `failed` / `generic` |

- **Isolation.** Every error is caught per user. The loop always continues.
- **Logging.** Logs use the `[schedule]` prefix, with user ids only: no emails,
  no mail content.

### 5. Settings in the panel

- A small form with:
  - **Work start time** (`<input type="time">`, any `HH:mm`);
  - **Time zone** (a `<select>` of `Intl.supportedValuesOf("timeZone")`, current value selected).
- **Server Action.** It calls `verifySession()` first and validates with zod:
  `HH:mm` 00:00–23:59, and a zone `Intl` accepts. Then it updates `User`.
- **Help text.** It says, in the interface language, that Inboxa runs 30 minutes
  before that time. It also says that changing the time after today's run takes
  effect tomorrow.
- **Structure.** It follows the existing panel structure: page (async, reads the
  session, inside `<Suspense>`) + a synchronous view that gets `texts` in props.
  Client components get only their strings.

### 6. Showing a failed automatic run

- **`reconnect` failures** need no new notice. The panel already checks the Gmail
  connection live and shows its reconnect notice, which goes away once the user
  reconnects.
- **`config` / `generic` failures.** If today's (local) scheduled run is `failed`,
  the panel shows, in the interface language: "Today's automatic run failed. You can
  run it now with Process now."
- **When it goes away.** A successful "Process now" marks today's failed scheduled
  run as `done` (for example `store.resolveToday(userId, date)`). Manual runs write
  no other record and never claim a day. Tomorrow's run starts fresh.
  *(Builder's call: one table, one unique key.)*

### 7. Small corrections carried in this phase

- **`.env.example`.**
  - The model becomes `claude-haiku-5-5`, the author's current choice.
  - It adds `CRON_SECRET` with a generation hint.
- **`src/lib/auth/auth.ts`.** A comment still says the "08:59 run". It should say "the
  scheduled run, at each user's chosen time". This comes from an old commit that
  never reached `main`.
- **Docs.** CLAUDE.md and the READMEs (en + es) describe `src/lib/schedule/`, the
  route, its authentication exception and the production setup.

## Manual steps (the author)

1. Generate a `CRON_SECRET` and add it to Vercel (Production) and to the local `.env`. Redeploy.
2. Apply the migration to production:
   `npx prisma migrate deploy` with the production `DIRECT_URL`.
   - Then deploy the code in the same step.
   - The local `dev` branch gets `npm run db:migrate` as usual.
3. Create the cron-job.org job:
   - URL: `https://inboxa-six.vercel.app/api/cron/run`;
   - every 15 minutes, method GET;
   - header `Authorization: Bearer <CRON_SECRET>`;
   - enable failure notifications to the author's own email.
4. Set your own work start time in the panel. Verify the next morning, or set a time
   a few minutes ahead to watch it run.

## Testing

- **`isDue`:**
  - before, at and after the 30-minute mark;
  - already ran today;
  - ran yesterday;
  - a time zone where it is already tomorrow;
  - a DST change (`America/New_York`);
  - an early start time (00:15);
  - an invalid zone.
- **`runScheduled`, with fakes:**
  - processes only due users;
  - a failure for one user does not stop the next;
  - each outcome maps to the right status / `failureKind`;
  - a stuck `running` row becomes `failed`;
  - the time budget defers the rest (injected clock).
- **Store contract**, against `InMemoryScheduledRunStore` and `PrismaScheduledRunStore`
  (integration):
  - the unique claim;
  - latest run per user.
- **Route:**
  - `401` without or with a wrong secret;
  - `500` when `CRON_SECRET` is unset;
  - calls the runner when authorized (runner injected or mocked at the module boundary).
- **Settings action:**
  - calls `verifySession`;
  - rejects a bad time or zone;
  - saves good ones.
- **Process now:** a successful run resolves today's failed scheduled run.
- **Views**, `en` and at least one `es`:
  - the settings form;
  - the failed-run notice.
- **Integration:** the migration applies; `PrismaScheduledRunStore` passes the contract.

## Left to the builder

- Exact file split inside `src/lib/schedule/`.
- How the route gets its dependencies, as long as tests do not hit Gmail, Claude or
  the real clock.
- The query shape for "users with their latest run".
- Exact copy of the new texts (en + es), following the existing tone.

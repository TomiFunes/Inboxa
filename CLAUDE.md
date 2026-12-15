# Inboxa

AI email assistant for companies: before each user's work start time, it reads their new
emails, sorts them into folders and writes a summary.

## Stack
- Next.js (App Router) + strict TypeScript
- Tailwind CSS + shadcn/ui-style components, written by hand in `src/components/ui/` (`cn` + `cva`;
  the shadcn CLI is not used: it is interactive and would switch dark mode to a class)
- PostgreSQL + Prisma
- Claude API (classification and summaries)
- A separate worker for the scheduled run

## Architecture (mandatory rules)
- All mail provider logic lives inside a connector.
  Common interface `MailConnector` (listMailsSince, moveThreadToFolder, tagThreadWithFolder,
  ensureFolder: creates, recreates or renames, insertIntoInbox: leaves an email in the user's own
  mailbox, never sends it); every `Mail` has a `link`, built by the connector;
  implementations `GmailConnector` and `OutlookConnector`.
  The core (AI, scheduler, UI) never imports anything specific to Gmail or Outlook.
- Secrets are only read from environment variables; they are never written in the code.
- Authentication with Better Auth, Google login only. `src/lib/auth/` is the only place that
  imports `better-auth`; everything else uses `verifySession()` / `getSession()` from `src/lib/auth/session.ts`.
- Every page, Server Action or Route Handler that reads or changes a user's data calls
  `verifySession()` first. The proxy (`src/proxy.ts`) is only an optimistic cookie check.
  The one exception is `GET /api/cron/run`: no user session exists there. The scheduler
  authenticates with `CRON_SECRET` (`checkCronAuth`, constant-time), and the route acts for
  each due user. Without `CRON_SECRET` it never runs. Keep it out of the proxy matcher.
  The second exception is the public demo (`src/app/demo/`): its pages and Server Actions read
  and write nobody's data (see the demo bullet below).
- The Google login asks only for `openid email profile`; mail access goes through the connector, not the login.
- Mail in `src/lib/mail/`: `types.ts` (the `MailConnector` contract, `Mail`, `MailConnectionError`),
  `connector.ts` (`getMailConnector(userId)`, the only place that picks the provider) and `gmail/`.
  Gmail is requested separately with `linkSocial` and the `gmail.modify` scope (`src/lib/auth/scopes.ts`);
  the tokens are stored encrypted (`encryptOAuthTokens`) and the connector only gets `getToken()`.
- In Gmail, folder = label; move = `threads/{id}/modify` adding the label and removing `INBOX`
  (always by thread, never a single message).
- Labels are `Inboxa/<name>` in the PROFILE language (`User.language`); `Folder` does not store
  the name (it comes from `texts.folders`) and every run renames them if the language changed.
- AI in `src/lib/ai/`: the only place that imports `@anthropic-ai/sdk` (checked by ESLint). The model comes from
  `CLAUDE_CLASSIFICATION_MODEL` (never a model ID in the code); the SDK reads `ANTHROPIC_API_KEY`.
  The fixed instructions go in `system`, cached: never put email data in them.
  The prompt (`instructions.ts`, the folder descriptions in `DEFAULT_FOLDERS`, the labels in
  `mailAsText` and `prepare-mail.ts`) is in English, with the same folder keys and confidence values
  the app uses (`action_required`, `high`...). `ask` and `deadline` come back in the profile language
  (`User.language`). The prompt only changes after an evaluation (`npm run eval:classification`,
  before and after); then the request to Claude is pinned again by `test/golden/claude-request.test.ts`.
- `src/lib/processing/`: `processInbox(userId, language, deps)` runs everything with injected
  dependencies; `create.ts` builds the real ones. An email body is never stored in the database
  (see `docs/privacy.md`). `ensureFolders` refuses folder keys from before the English rename:
  apply the pending migrations with `npx prisma migrate deploy`.
- `src/lib/summary/`: `processAndSummarize(user, language, deps)` is the full run (sort +
  `deliverSummary`); if only the summary fails, the inbox stays sorted and the user is told. `buildSummary`
  is pure and escapes everything that comes from an email with `escapeHtml`. `Summary.content` stores data,
  not sentences: the panel shows it in the interface language. `stored-content.ts` reads it in both
  shapes (the old Spanish one and the current one).
- `src/lib/senders/`: addresses the user marks as personal. `applyPersonalSenders`
  overrides the AI (`action_required` wins; everything else goes to `personal`, high); a run reads
  the list only once. Store with a contract (`InMemorySenderStore` / `PrismaSenderStore`).
- `src/lib/schedule/`: the scheduled run (Phase 4). `isDue` (pure, `Intl` time zones) says who
  runs, from 30 min before `workStartTime`, once per local day. `runScheduled(deps)` claims the
  day in `ScheduledRun` (unique `(userId, date)`), runs users one at a time with a 60 s start
  budget and records `done` / `failed` + kind. Store with a contract
  (`InMemoryScheduledRunStore` / `PrismaScheduledRunStore`); `create.ts` wires the real ones.
  Production: cron-job.org calls the route every 15 min (Vercel Hobby has no frequent cron).
  If the database cannot be reached (`isDatabaseUnavailable` in `src/lib/db-errors.ts`, Prisma P1000–P1017), the
  route answers 503 and logs `[schedule] database unavailable (<code>)` once, never the connection string.
  Neon branches used every day (`production`, `dev`) must have no expiration.
  The panel reads a day's run with `runOn(userId, localDate)`; `runState` (pure) turns it into
  the Today page's sentence. `zones.ts` builds the time-zone options (`zoneOptions`,
  `matchZone`, `zoneChoice`): offsets in the labels, today's city names, UTC, and the stored
  zone matched to its equivalent id (engines name some zones differently).
- ESLint checks these rules (`no-restricted-imports` in `eslint.config.mjs`): do not turn them off.
- `cacheComponents` is on: whatever reads the session or the request goes inside `<Suspense>`.
  Pages are split into page (async, reads the session) + a synchronous, testable view.
- UI (Phase 5a, see `docs/superpowers/specs/2026-12-11-panel-redesign-design.md`): semantic color
  tokens in `src/app/globals.css`, each one `light-dark(light, dark)`; the theme follows the OS until the
  moon / sun button in the headers (`ThemeToggle`) switches it; the choice is per device, stored in `localStorage`
  (`src/lib/theme.ts`) and set as `<html data-theme>` by a script in `<head>` before the first
  paint (no server read, pages stay static); one type family (Schibsted
  Grotesk), primitives in `src/components/ui/` (`Button` / `buttonVariants`, `Input`, `Select`,
  `Notice`). The panel has three pages: `/panel` (Today: run status, summaries, inbox),
  `/panel/history` (Phase 5b: what Inboxa did with each email, last 30 days) and
  `/panel/settings` (schedule, folders, personal senders). `src/app/panel/layout.tsx` draws the
  header; it is NOT an auth check: every page calls `verifySession()`. Visual rules: no ALL-CAPS
  eyebrow labels, no " · " meta strings in the panel (the summary email keeps them), the `dawn`
  color only marks Inboxa's window on the morning track.
- `src/lib/history/`: `queries.ts` (`historyPage`, Prisma, scoped to the user, cursor = the last
  id, uuid v7) and `group.ts` (pure: filter, outcome, local days). `ProcessedMail.link` is the
  provider's address of the email (null before Phase 5b).
- Demo (`/demo`, `/demo/history`, `/demo/settings`, outside the proxy): the panel's own views
  with the sample data of `src/lib/demo/data.ts` (pure, dates relative to `demoNow`, a fictional
  person, `example.com` addresses) and `src/app/demo/actions.ts`, whose actions save nothing and
  answer `texts.demo.notSaved`. The language comes only from the cookie (`getCookieLanguage`), and the
  header uses `DemoControls`, whose language change is `changeCookieLanguage` (never the profile).
  ESLint forbids the demo from importing auth, `@/lib/db`, the Prisma stores, the queries and
  the mail connector, the real Server Actions and the shared header switches (types are allowed;
  `src/app/demo/eslint-rule.test.ts` pins the rule). `PanelHeader`, `PanelNav` and `HistoryView` take a
  `basePath` (`/panel` by default). A demo page calls `await io()` before reading the clock.
- Folder settings: `Folder.active` and `staysInInbox`, edited in Settings
  (`folderSettings` / `saveFolderSettings` in the processing store). The AI ALWAYS gets the 7
  folders (the request to Claude never changes); an email classified into an inactive folder is
  left untouched (no label, not moved, saved without a folder), and inactive folders get no label.

## Languages (English by default, Spanish optional)
- All visible text comes from `src/lib/i18n/texts/`: `en.ts` is the source of truth and `es.ts`
  uses `satisfies Texts` (a missing key fails the build). ESLint (`react/jsx-no-literals`)
  forbids bare text in the JSX of `src/app` (it does not see strings in braces or attributes: check those by hand).
- Texts with data are functions (`greeting: (name) => ...`). Dates use `dateLocale(language)`.
- Interface language: cookie `inboxa-language` → `User.language` → `en` (`getLanguage()` /
  `getTexts()` from `src/lib/i18n/server.ts`). On sign-in, the cookie is copied to the profile.
- `User.language` is the language of what Inboxa writes in the user's Gmail (labels, summary).
- Views get `texts` in props; their tests use `textsFor("en")` (and at least one with `"es"`).
  Client buttons get only their strings, not the whole dictionary.
- `<Suspense>` fallbacks have no words (`<Skeleton />`): they are prerendered without knowing the language.
- Code, comments, logs, internal errors, docs and commits are in English. Reply to the author in
  Spanish and explain the why of each decision: the author is learning. README in English + `README.es.md`.

## Deliberately not English
- The database: tables and columns keep their Spanish names through `@map` / `@@map`
  (renaming them would be a schema migration for no gain).
- The patterns `prepare-mail.ts` uses to cut quoted replies match Spanish and English email
  clients ("El lun, … escribió:", "-----Mensaje original-----"): they read emails, they are not prompt.
- The legacy summary reader in `src/lib/summary/stored-content.ts`: summaries saved before the
  rename keep their Spanish JSON shape.

## Commands
- `npm install` — install dependencies
- `npm run dev` — development server at http://localhost:3000
- `npm run build` — production build (also checks types)
- `npm run lint` — ESLint
- `npm test` — Vitest tests, a single run (the one CI uses)
- `npm run test:watch` — tests in watch mode while coding
- `npm run test:integration` — tests against the real database (`*.int.test.ts`, they need `.env`)
- Tests live next to the code (`file.test.tsx` next to `file.tsx`)
- Session tests: a test auth instance with the `testUtils` plugin (see `src/lib/auth/auth.int.test.ts`);
  never add `testUtils` to the production configuration
- Core tests that use mail: `InMemoryConnector` (`src/lib/mail/in-memory.ts`), never real Gmail.
  For the AI, `FakeClassifier` (`src/lib/ai/classifier.ts`), never the real API; for the database,
  `InMemoryProcessingStore`, which passes the same battery as `PrismaProcessingStore` (`store-contract.ts`), and
  `InMemorySummaryStore`, which passes the one of `PrismaSummaryStore` (`src/lib/summary/store-contract.ts`).
  `GmailConnector` is tested with an injected fake `fetch`
- `npx prisma migrate dev --name <description>` and then `npx prisma generate` — create and apply a
  migration after changing `prisma/schema.prisma` (Prisma 7 does not regenerate the client on its own).
  Do not use `npm run db:migrate -- --name …`: npm hands `--name` to `prisma generate`, and
  `migrate dev` hangs waiting for a name. Plain `npm run db:migrate` (it asks the name) is fine.
- Environments: Neon project in São Paulo, branch `production` for Vercel and `dev` for the local
  `.env`. Vercel deploys `main` on every merge, so apply a migration to production
  (`npx prisma migrate deploy` with the production `DIRECT_URL`) BEFORE merging the PR that needs it;
  write migrations so the old code still works with them (add tables or columns, do not drop them).
- `npm run db:studio` — browse the database
- `npm run eval:export -- --email <email> [--count 50] [--days 30] [--replace]` — downloads real emails to
  `evals/classification/mails.local.json` (in `.gitignore`) to label them by hand
- `npm run eval:classification -- --model <id> [--language es] [--input-price N --cache-read-price N --output-price N]` — evaluates the classifier:
  **it spends money and reads real data**, never in tests or CI. The scripts (`scripts/eval/`, with `tsx`) only
  wire pieces together; the logic is in `src/lib/evaluation/`, with tests
- Database: PostgreSQL on Neon. The app uses `DATABASE_URL` (pooled); migrations use `DIRECT_URL` (direct)
- Region: everything in São Paulo (Neon `aws-sa-east-1`, Vercel `gru1` in `vercel.json`). Server and database always in the same region
- The database client comes from `getDb()` in `src/lib/db.ts`; never create a `PrismaClient` directly in the app
- Prisma pinned to 7.x (8 is in RC); the generated client in `src/generated/` is not committed
- Next.js 16: before writing Next code, read the guide in `node_modules/next/dist/docs/` (see `AGENTS.md`)

## Workflow
- One branch per feature and a PR to `main`; never commit directly to `main` since Phase 1.
- Conventional Commits (`feat:`, `fix:`, `docs:`, `test:`, `chore:`...).
- Every change comes with tests; run tests and lint before calling something done.

## Preferences
- Reply in Spanish and explain the why of each decision: the author is learning.

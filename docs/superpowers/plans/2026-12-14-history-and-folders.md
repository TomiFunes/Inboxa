# Per-email history and folder settings (Phase 5b) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A History page that shows what Inboxa did with each email, a Folders section in Settings to turn folders off or keep them in the inbox, and the Phase 5a deferred minors.

**Architecture:** Folder `active` becomes part of `StoredFolder`; the AI always gets the 7 folders and an email classified into an inactive folder is left untouched. History reads `ProcessedMail` (plus a new nullable `link` column) through `src/lib/history/`. UI follows the existing page (async, `verifySession`) + sync view split.

**Tech Stack:** Next.js 16 (App Router, `cacheComponents`), React 19, TypeScript, Tailwind v4, Prisma 7 / PostgreSQL, Vitest + Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-14-history-and-folders-design.md`

## Global Constraints

- `test/golden/claude-request.test.ts` must stay green and untouched (never `-u`).
- No email body in the database; `link` is the only new stored field.
- The core and the UI never name Gmail: the link text is "Open email" / "Abrir el mail".
- Every page and Server Action calls `verifySession()` first; request reads go inside `<Suspense>`; fallbacks have no words.
- All visible text in `src/lib/i18n/texts/en.ts` + `es.ts` (`satisfies Texts`); views get `texts` in props; tests use `textsFor("en")` and at least one `"es"`.
- Visual rules: no ALL-CAPS eyebrows, no " · " meta strings, `dawn` only marks Inboxa's window on the morning track.
- Migration adds a nullable column only (`ProcessedMail.link`, `@map("enlace")`); create with `npx prisma migrate dev --name processed_mail_link` then `npx prisma generate`; never edit existing migrations.
- Run vitest from PowerShell with `$env:CI='true'`.

## Review Focus

1. A history `folder` filter value that is not a key (`?folder=<script>`, `?folder=`) → treated as "all", page renders.
2. A "Show more" cursor that is not an id of this user (`?before=garbage` or another user's id) → no error, no other user's rows.
3. A user with an invalid stored time zone opens History → days grouped in UTC, page renders.
4. The folder form posted with every box unchecked, or with "keep in inbox" checked on an inactive folder → saves all off / saves the value as sent; never throws.
5. A user whose folders rows don't exist yet (never ran) opens Settings → the 7 defaults are shown and saving creates them.

---

### Task 1: Folder `active` in processing, and folder settings in the store

**Files:**
- Modify: `src/lib/processing/store.ts`, `src/lib/processing/prisma-store.ts`, `src/lib/processing/store-contract.ts`, `src/lib/processing/process-inbox.ts`
- Test: `src/lib/processing/store-contract.ts` (runs in `store.test.ts` and `prisma-store.int.test.ts`), `src/lib/processing/process-inbox.test.ts`

**Interfaces:**
- Produces:
  - `StoredFolder` gains `active: boolean`.
  - `type FolderSetting = { key: FolderKey; active: boolean; staysInInbox: boolean }` (exported from `store.ts`).
  - `ProcessingStore.ensureFolders(userId)` returns **all 7** in position order, with `active`.
  - `ProcessingStore.folderSettings(userId): Promise<FolderSetting[]>` — read-only, the 7 in order; missing rows filled from `DEFAULT_FOLDERS` (`active: true`).
  - `ProcessingStore.saveFolderSettings(userId, settings: FolderSetting[]): Promise<void>` — upserts each row (creating missing ones with their default position).
  - `InMemoryProcessingStore.setActive(userId, key, active)` is NOT added: tests use `saveFolderSettings`.

- [ ] **Step 1: Contract tests** (in `processingStoreContract`)
  - `"ensureFolders returns the 7 with active true by default"`: every `active === true`.
  - `"folderSettings without rows returns the 7 defaults"`: keys in order, `active` all true, `staysInInbox` true only for `action_required` and `personal`.
  - `"saveFolderSettings is read back by folderSettings and ensureFolders"`: save `newsletters` `{active:false, staysInInbox:false}` and `fyi` `{active:true, staysInInbox:true}`; `folderSettings` reflects both; `ensureFolders` still returns 7 with `newsletters.active === false`, `fyi.staysInInbox === true`.
  - `"saveFolderSettings before any run creates the rows"`: then `ensureFolders` ids are stable across two calls.
- [ ] **Step 2: Orchestrator tests** (`process-inbox.test.ts`)
  - `"an email classified into an inactive folder is left untouched"`: newsletters off; `FakeClassifier` returns `newsletters`/high → connector has no move or tag for the thread; record saved with `folderId: null`, `moved: false`.
  - `"the AI still receives the 7 folders when one is off"`: the classifier's received folder keys equal the 7 keys.
  - `"labels are created only for active folders"`: the in-memory connector has no `Inboxa/Newsletters & promotions` label after a run with newsletters off.
- [ ] **Step 3: Run** `npx vitest run src/lib/processing` — Expected: the new tests FAIL.
- [ ] **Step 4: Implement**
  - Stores: add `active` (in-memory: stored per folder, default true); Prisma `ensureFolders` drops `active: true` from `where`; add both new methods (Prisma: `upsert` per setting inside `$transaction`, `update: { active, staysInInbox }`).
  - `process-inbox.ts`: `ensureLabels` calls `connector.ensureFolder` only for `active` folders (inactive ones are returned unchanged); `forAi` stays all 7; folder lookup is `folders.find((c) => c.key === classification.folder && c.active) ?? null`.
- [ ] **Step 5: Run** `npx vitest run src/lib/processing test/golden` and `npm run test:integration -- src/lib/processing` — Expected: PASS (golden untouched).
- [ ] **Step 6: Commit** `feat: folders can be turned off; the AI still sees all of them`

### Task 2: Store the email's link

**Files:**
- Modify: `prisma/schema.prisma` (+ new migration), `src/lib/processing/store.ts` (`ProcessedRecord.link: string`), `src/lib/processing/process-inbox.ts` (`link: mail.link`), `src/lib/processing/store-contract.ts` (fixture gets `link`), `docs/privacy.md`
- Test: `src/lib/processing/process-inbox.test.ts`

- [ ] **Step 1: Test** `"the saved record keeps the email's link"`: after a run, `store.records[0].link === mail.link` (the `InMemoryConnector` link).
- [ ] **Step 2: Run** — Expected: FAIL (type error or `undefined`).
- [ ] **Step 3: Implement** `link String? @map("enlace")` on `ProcessedMail`; `npx prisma migrate dev --name processed_mail_link` (dev branch only) + `npx prisma generate`; wire `link`. `docs/privacy.md`: one line — the link is the provider's address for the message, not its content.
- [ ] **Step 4: Run** `npx vitest run src/lib/processing` + `npm run test:integration -- src/lib/processing` — Expected: PASS.
- [ ] **Step 5: Commit** `feat: keep each processed email's link`

### Task 3: History queries and grouping

**Files:**
- Create: `src/lib/history/queries.ts`, `src/lib/history/queries.int.test.ts`, `src/lib/history/group.ts`, `src/lib/history/group.test.ts`

**Interfaces:**
- Produces:
  - `type HistoryEntry = { id: string; sender: string; subject: string; processedAt: Date; folder: FolderKey | null; confidence: Confidence; ask: string; deadline: string | null; moved: boolean; link: string | null }`
  - `type HistoryFilter = FolderKey | "none" | null`
  - `parseHistoryFilter(value: string | undefined): HistoryFilter` (in `group.ts`, pure)
  - `HISTORY_PAGE_SIZE = 50`, `HISTORY_DAYS = 30`
  - `historyPage(userId, { filter, before, now }): Promise<{ entries: HistoryEntry[]; nextCursor: string | null }>` — `before` is an id or null; rows with `processedAt >= now - 30 days`, `id < before` when given, ordered by `id desc`, take 51 to know `nextCursor`.
  - `type Outcome = "moved" | "labeled" | "untouched"`; `outcomeOf(entry): Outcome` — moved → "moved"; folder and not moved → "labeled"; else "untouched".
  - `groupByDay(entries, timeZone): { date: string /* YYYY-MM-DD */; entries: HistoryEntry[] }[]` — local day of `processedAt`; invalid zone → UTC; keeps input order.
- [ ] **Step 1: Unit tests** (`group.test.ts`): `parseHistoryFilter` for `"newsletters"`→`"newsletters"`, `"none"`→`"none"`, `undefined`/`""`/`"<x>"`→`null`; `outcomeOf` three cases; `groupByDay` splits `2026-12-14T02:00Z` and `2026-12-14T04:00Z` into two days in `America/Argentina/Buenos_Aires` (13th and 14th) and one day in UTC; invalid zone `"Mars/Base"` groups by UTC.
- [ ] **Step 2: Integration tests** (`queries.int.test.ts`, real dev DB, own test user): newest first; filter by key; `"none"` returns only folderless rows; rows older than 30 days excluded; 51 rows → 50 + `nextCursor`, second page with that cursor returns the rest; `before` = another user's id or `"garbage"` → no error, only this user's rows.
- [ ] **Step 3: Run** both — Expected: FAIL (module missing).
- [ ] **Step 4: Implement.** `before` that is not a uuid: ignore it (treat as null) rather than passing it to Postgres.
- [ ] **Step 5: Run** — Expected: PASS.
- [ ] **Step 6: Commit** `feat: per-email history queries`

### Task 4: History page

**Files:**
- Create: `src/app/panel/history/page.tsx`, `src/app/panel/history/history-view.tsx`, `src/app/panel/history/history-view.test.tsx`
- Modify: `src/app/panel/panel-nav.tsx` (+ `history` link between Today and Settings), `src/app/panel/panel-header.tsx`, `src/app/panel/panel-header.test.tsx`, `src/lib/i18n/texts/en.ts`, `es.ts`

**Interfaces:**
- Consumes: Task 3.
- Produces: texts `nav.history`; section `history` with `title`, `filterLabel`, `allFolders`, `noFolder`, `filter` (button), `showMore`, `empty`, `outcome: Record<Outcome, string>`, `confidence: { sure, unsure }`, `asks: (ask) => string`, `deadline: (d) => string`, `openEmail`.
  - EN copy: `title "History"`, `noFolder "No folder"`, `outcome.moved "Moved out of the inbox"`, `outcome.labeled "Labeled, stayed in the inbox"`, `outcome.untouched "Left untouched in the inbox"`, `confidence.sure "sure"`, `confidence.unsure "unsure"`, `openEmail "Open email"`, `empty "Nothing here yet. After Inboxa's next run, every email it handled shows up here."`, `showMore "Show more"`.
- `HistoryView` props: `{ days, filter, nextCursor, folders: FolderKey[], language, texts: Pick<Texts,"history"|"folders"> }`. The filter is a GET `<form>` with a `Select name="folder"` and a submit button; "Show more" is a link `?before=<cursor>` keeping `folder`. Day headings use `dateLocale(language)`. The link opens in a new tab with `rel="noreferrer"`.
- [ ] **Step 1: View tests** (en): renders day headings and per-row folder name, outcome sentence, confidence word; row without folder says "No folder"; row without link has no "Open email"; empty state; "Show more" href contains `before=<cursor>&folder=newsletters` when filtered; one test in `"es"` ("Abrir el mail"). Header test: nav has Today, History, Settings in that order.
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement** view, page (`verifySession`, `await searchParams` inside the Suspense child, `parseHistoryFilter`, `historyPage`, `groupByDay(user.timeZone)`), nav link, texts.
- [ ] **Step 4: Run** `npx vitest run src/app/panel` — Expected: PASS.
- [ ] **Step 5: Commit** `feat: History page`

### Task 5: Folders section in Settings

**Files:**
- Create: `src/app/panel/folder-actions.ts`, `src/app/panel/folder-actions.test.ts`, `src/app/panel/folders-form.tsx`, `src/app/panel/folders-view.tsx`, `src/app/panel/folders-view.test.tsx`
- Modify: `src/app/panel/settings/page.tsx`, texts `en.ts` / `es.ts`

**Interfaces:**
- Consumes: Task 1 (`folderSettings`, `saveFolderSettings`, `FolderSetting`).
- Produces: `saveFolders(previous: FolderFormState, form: FormData): Promise<FolderFormState>` with `type FolderFormState = { status: "idle" | "saved" | "error" }`. Form fields: `active:<key>` and `inbox:<key>` checkboxes (`"on"` when checked). Texts section `folderSettings`: `title "Folders"`, `description "Choose which folders Inboxa uses. Inboxa only takes an email out of your inbox when it is sure."`, `use "Use this folder"`, `keepInInbox "Keep in the inbox"`, `keepInInboxHint "Labeled, but not moved"`, `save`, `saving`, `saved`, `error "Couldn't save. Try again."`, `offNote "Emails the AI puts here are left untouched."`.
- [ ] **Step 1: Action tests**: no session → `verifySession` redirect (same mock pattern as `schedule-actions.test.ts`); all boxes unchecked → saves 7 with `active:false, staysInInbox:false`; `inbox:` checked on an inactive folder → saved as sent; store error → `{status:"error"}`; success → `{status:"saved"}` and `revalidatePath("/panel/settings")`.
- [ ] **Step 2: View tests**: 7 rows with translated names; checkboxes reflect props; unchecking "Use this folder" disables that row's "Keep in the inbox" and shows `offNote`; "saved" status message; one `"es"` test.
- [ ] **Step 3: Run** — Expected: FAIL.
- [ ] **Step 4: Implement**: action calls `verifySession()` first; `FoldersForm` client component (`useActionState`, local state for `active` per row; a disabled checkbox is not posted, so keep its value with a hidden input); `FoldersView` wraps it in `SettingsSection id="folders"`; Settings page reads `new PrismaProcessingStore().folderSettings(user.id)` and places the section between schedule and senders.
- [ ] **Step 5: Run** `npx vitest run src/app/panel` — Expected: PASS.
- [ ] **Step 6: Commit** `feat: folder settings`

### Task 6: Phase 5a deferred minors

**Files:** `src/app/globals.css`, `src/app/morning-track.tsx` (+ test), `src/app/theme-contrast.test.ts`, `src/lib/summary/build-summary.ts` (+ test), texts `runStatus.failedReconnect` (en/es), `src/app/panel/layout.tsx`, `src/lib/schedule/run-state.ts` (+ test), `src/app/panel/schedule-form.tsx`

- [ ] **Step 1: Tests first**: `sortedText` joins with `", "`; `runState` with `status: "weird"` returns the same as no run today; the morning-track run dot at minute 0 has `left` clamped (style contains `clamp(`); theme test reads `--dawn`.
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement**: rename token `accent`→`dawn` (`--dawn`, `--color-dawn`, classes `bg-dawn`/`border-dawn`); `sortedText` `", "`; `failedReconnect` EN `"Today's automatic run couldn't access your Gmail. Reconnect it below, then use Process now."` (ES equivalent); layout fallback `h-24 sm:h-14`; `runState` `default:` falls through to the no-run branch; `schedule-form.tsx` imports `ZoneOption` and uses `Pick<ZoneOption, "value" | "label">`; dot and window `left: clamp(0.5rem, X%, calc(100% - 0.5rem))`.
- [ ] **Step 4: Run** `npm test` — Expected: PASS.
- [ ] **Step 5: Commit** `fix: Phase 5a minors (dawn token, separators, run notice, header height)`

### Task 7: Docs and full check

**Files:** `CLAUDE.md` (UI bullet: three panel pages, `src/lib/history/`, folder off = untouched and the AI always sees the 7), `README.md`, `README.es.md` (Phase 5b done).

- [ ] **Step 1:** Update docs.
- [ ] **Step 2: Run** `npm test`, `npm run test:integration`, `npm run lint`, `npx tsc --noEmit`, `npm run build` — Expected: all green.
- [ ] **Step 3: Commit** `docs: Phase 5b`

# Phase 5b: per-email history and folder settings — design

Approved by the author on 2026-12-14 ("arrancá nomás" to the proposal below).

## Intent

Since Phase 4 Inboxa runs on its own; nobody has to open the panel for the inbox to get sorted.
The panel is now where the user goes to **see and trust** what the AI did, and to **control**
what Inboxa takes out of their inbox. It is also the portfolio's showcase.

## Goals

1. **History page** (`/panel/history`): every email Inboxa handled in the last 30 days, grouped
   by day, newest first, with a folder filter and "Show more".
   For each email: sender, subject, folder (or "No folder"), what happened to it
   ("Moved out of the inbox" / "Labeled, stayed in the inbox" / "Left untouched in the inbox"),
   the confidence in words ("sure" for high, "unsure" for medium or low), what it asks for
   and its deadline when there is one, and a link to open it at the mail provider.
2. **Folder settings** (a "Folders" section in `/panel/settings`): for each of the 7 folders,
   two switches: **Use this folder** (`active`) and **Keep in the inbox** (`staysInInbox`:
   labeled but not moved). One line explains the rule: Inboxa only takes an email out of the
   inbox when it is sure.
3. **Phase 5a deferred minors**, in the same PR:
   - rename the `accent` color token to `dawn` (shadcn uses `accent` for something else);
   - the folder counts of a summary are joined with ", " instead of " · " (visual rule);
   - the "couldn't access your Gmail" run notice says what to do next;
   - the header's Suspense fallback has the header's height on narrow screens (no jump);
   - an unknown `ScheduledRun.status` does not break the Today page;
   - one `ZoneOption` type (the form's local copy is removed);
   - the run dot on the morning track stays inside the track at 0 % and 100 %.

## Non-goals

- Correcting a classification from the history (teaching the AI): a later phase.
- Custom folders with their own names: Phase 6.
- A light / dark / auto switch: dark mode keeps following the OS.
- Showing the run status before Gmail answers (deferred minor, stays deferred).

## Anti-goals

- The request to Claude must not change: turning a folder off must not alter the prompt
  (`test/golden/claude-request.test.ts` stays green, untouched).
- No email body in the database (`docs/privacy.md`). The link is an address at the provider,
  not content.
- No Gmail-specific code or wording in the core or the UI: the link is built by the connector
  (`Mail.link`) and the UI says "Open email", not "Open in Gmail".

## Constraints

- Every page and Server Action calls `verifySession()` first; pages are async page + sync view;
  whatever reads the session or the request goes inside `<Suspense>` (`cacheComponents`).
- All visible text in `src/lib/i18n/texts/` (`en.ts` source of truth, `es.ts` `satisfies Texts`).
- The migration only adds a nullable column, so the code already in production keeps working;
  it is applied to the production branch BEFORE merging.

## Approaches considered

- **Where to apply "folder off"** (the decision that mattered):
  - *A. Do not offer inactive folders to the AI* (what the code does today, unreachable until now
    because every folder is active). The AI would send those emails to another folder: a
    request to Claude that was never evaluated, and a different email list in the prompt.
  - *B. Always offer the 7 folders; an email the AI puts in an inactive folder is left untouched*
    (no label, not moved; recorded with no folder). **Chosen**: the request stays byte for byte
    the same, and the behavior is predictable ("off" = Inboxa does not touch those emails).
- **History data**: query `ProcessedMail` directly (it already has everything but the link)
  vs. a new event table. Chosen: query it, plus one nullable `link` column.
- **Folder switches**: one form with a Save button (like the schedule form) vs. saving on every
  click. Chosen: one form; it works without JavaScript and matches Settings.

## Decided behavior

- `StoredFolder` gains `active`. `ensureFolders` returns all 7 folders (with `active`), in order.
  `processInbox` sends all 7 to the AI as today; it creates or renames labels only for active
  folders; a classification into an inactive folder is treated as "no folder" (`action: "none"`).
- Turning a folder off does not delete its label at the provider, nor take emails out of it.
- `staysInInbox` changes apply from the next run; `protectedThreads` already reads the folder's
  current value.
- History rows are ordered by `ProcessedMail.id` (uuid v7, time-ordered) descending; the
  "Show more" cursor is the last id shown; page size 50; window 30 days by `processedAt`;
  days are the user's local days (`User.timeZone`, UTC if invalid).
- Filter values: a folder key, `none` (no folder), or nothing (all). Anything else = all.
- Emails processed before this phase have no link: the row simply has no "Open email".

## Builder's calls

- Module `src/lib/history/`: `queries.ts` (Prisma, integration-tested) and `group.ts` (pure).
- Folder settings live in the processing store (`folderSettings`, `saveFolderSettings`) with
  contract tests for both stores; the in-memory store gains `active`.
- Column `link` maps to `enlace` (the database keeps Spanish names).

# Demo mode — design

Approved by the author on 2026-12-15 ("dale arrancá con las rutas /demo").

## Intent

The Google app is in Testing mode and `gmail.modify` is a restricted scope, so only listed test
users can sign in. A recruiter must still be able to see Inboxa working in one click: the Today
page after a morning run, the History and the Settings, with believable data, and with no risk
to the real app.

## Approaches

1. **`/demo` routes rendering the real views with sample data** — chosen. No session, database,
   Gmail or Claude: read-only by construction, and the recruiter sees the real interface.
2. A real demo user with a session: every action would need guarding, a free session in
   production is a security risk, and visits would dirty the data. Rejected.
3. Screenshots or a video only: nothing to click. A complement, not a demo.

## Decided

- Routes `/demo` (Today), `/demo/history`, `/demo/settings`, outside the proxy matcher.
  `src/app/demo/layout.tsx` draws a banner ("You're viewing a demo with sample data", with a link
  out) and the panel header with `basePath="/demo"` and "Exit demo" instead of "Sign out".
- The home page gets a "See the demo" button next to "Sign in with Google".
- Sample data in `src/lib/demo/` (pure), in English and Spanish by the interface language: a
  fictional person and company, made-up people, `example.com` addresses, no real organization.
  Dates are relative to today in the demo time zone (`America/Argentina/Buenos_Aires`); the demo
  shows "10:00 today" with the automatic run done at 08:31, whatever the visitor's real time.
- Today: greeting, run status (done), Process now, the latest summary plus previous ones, and the
  emails received. History: ~25 emails over the last days covering every outcome (moved, labeled,
  untouched, uncertain, one in a folder that is off), with a working folder filter. Settings:
  schedule, folders (Newsletters off) and personal senders.
- Demo Server Actions (`src/app/demo/actions.ts`) read and write nobody's data: they return
  "Nothing is saved in the demo." (Process now as an info notice; the forms as their error state).
  They are the second documented exception to "verifySession() first".
- ESLint (`no-restricted-imports`) forbids `src/app/demo/**` from importing `@/lib/auth/*`,
  `@/lib/db`, the Prisma stores and the mail connector.

## Builder's calls

- `PanelHeader` gets `basePath` and an `exit` node (the panel passes the sign-out button);
  `PanelNav` and `HistoryView` get `basePath` for their links.
- Demo texts in `texts.demo` (`banner`, `exit`, `cta`, `notSaved`).

## Tasks

1. `basePath` in `PanelNav`, `PanelHeader` (+ `exit` node) and `HistoryView` ("Show more"). Tests:
   the demo header links to `/demo…`, shows the exit node and no sign-out.
2. `src/lib/demo/data.ts`: `DEMO_TIME_ZONE`, `demoUser(language)`, `demoRunState()`,
   `demoSummaries(language, now)`, `demoMails(language, now)`, `demoHistory(language, now)`,
   `demoFolderSettings()`, `demoSenders()`. Tests: dates relative to `now` (latest summary is
   today's local date), every outcome present in the history, both languages have the same shape,
   only `example.com` addresses.
3. `src/app/demo/actions.ts` + `texts.demo`. Tests: each action returns the demo message and
   never calls `verifySession` or the database (both mocked to throw).
4. Routes, layout, banner, home button, ESLint rule. Check: `npm run lint` rejects an
   `@/lib/db` import under `src/app/demo/`.
5. CLAUDE.md (the exception, the routes), README line, full check, final review.

# Phase 5a: a panel worth opening — design

Date: 2026-12-11. Branch: `feat/panel-redesign`.
Decision owner: the author asked Claude to propose Phase 5 and start directly ("proponé vos,
arrancá directo"), so every choice below is the builder's call, stated as such.

## Intent

Since Phase 4, Inboxa works on its own: 30 minutes before each user's work start time it sorts
the inbox and leaves a summary. Nobody has to open the panel for that to happen. So the panel's
job changes: it is where you check that your morning is ready (did today's run happen, what
needs you), read the summary in the interface language, and tell Inboxa when you start and who
is personal. Today the panel is one centered column of seven stacked blocks with a utilitarian
look; it does that job poorly and is the first thing a portfolio visitor sees.

Phase 5 (README: "Dashboard: history, folder settings") is split in two PRs:

- **5a (this design):** visual identity, navigation (Today / Settings), the automatic-run status,
  the time-zone picker fixes deferred from Phase 4, home and login.
- **5b (next PR):** per-email activity (what Inboxa did with each email) and folder settings
  (active / stays in inbox). They touch processing data and deserve their own review; they build
  on the components 5a leaves.

## Goals

1. A distinct, calm visual identity grounded in what Inboxa is: an assistant that works *before
   your day begins*. One memorable element (the morning track), everything else quiet.
2. Two panel pages: **Today** (`/panel`) and **Settings** (`/panel/settings`), with a header
   (brand, navigation, language, sign out).
3. Today answers "is my morning ready?": status of today's automatic run (done at HH:mm / failed /
   running / later today / in the next few minutes) and when the next one is.
4. Settings holds the schedule form and personal senders.
5. The time-zone picker: no legacy names in labels (Calcutta → Kolkata), UTC included, sorted by
   offset with "(UTC−03:00) Buenos Aires" labels, the stored zone matched to its equivalent entry
   (no duplicate Buenos Aires), and a hint to use the browser's zone.
6. Home and login restyled with the same identity.

## Non-goals (5a)

- Per-email activity and folder settings (5b). Custom folders (Phase 6).
- A component library or the shadcn CLI (see Approaches).
- A theme switch: dark mode keeps following the operating system.
- Changing any processing, scheduling or AI behavior, or the database schema.

## Anti-goals

- The generic SaaS look: every section in an identical rounded card with a soft shadow, stat tiles
  ("12 emails sorted"), gradient washes.
- Template chrome: ALL-CAPS tracked eyebrow labels (the current panel has them), meta strings
  joined with middle dots (the current history rows use " · "), "→" in buttons, monospace labels.
- Breaking what works: the `<Suspense>` rules, `verifySession()` in every page, texts only from
  the dictionaries, client components receiving only their strings.

## Constraints

- Next.js 16 with `cacheComponents`: whatever reads the session, cookies or the request goes inside
  `<Suspense>` with a wordless fallback. Pages split into async page + synchronous, testable view.
- Every page calls `verifySession()` first; layouts do not count as an auth check.
- All visible text in `src/lib/i18n/texts/` (`en.ts` source of truth, `es.ts` `satisfies Texts`,
  Rioplatense voseo). Functions for texts with data. A function cannot be passed to a client
  component (not serializable): client components get plain strings.
- Tailwind v4 (CSS-first `@theme`). Dark mode via `prefers-color-scheme`.
- No database migration. No new runtime dependency beyond `clsx`, `tailwind-merge` and
  `class-variance-authority`.

## Approaches

**Component foundation** (builder's call: B)

- **A. Run the shadcn CLI** (`npx shadcn init` + `add`). Real shadcn components, but the CLI is
  interactive (risky in this non-interactive shell), rewrites `globals.css` to a class-based dark
  mode (`.dark`), and ships the stock shadcn look this design wants to avoid.
- **B. Hand-written components in the shadcn style** (chosen): `src/components/ui/` with `cn()`
  (clsx + tailwind-merge) and `cva` variants, semantic tokens with shadcn-compatible names
  (`background`, `foreground`, `primary`, `border`…). Same conventions as shadcn, so a component
  added later with the CLI fits; full control of the look; dark mode stays OS-driven.
- **C. A component library** (Mantine, Chakra): heavy, its own styling system fights Tailwind.

**Navigation** (builder's call: top bar)

- A top bar with two links. A sidebar is for apps with many sections; two do not justify one, and
  a single left-aligned reading column suits a summary.

## Visual design

**Subject.** A work email assistant. The audience opens the panel at the start of the workday or to
adjust settings. The defining trait is time: Inboxa works in the 30 minutes before your start
time. The visual vernacular is the hour before work: first light, the blue hour, the start time.

**Palette** ("first light"; semantic tokens in `globals.css`, mapped with `@theme inline`):

| Token | Light | Dark ("before dawn") | Use |
|---|---|---|---|
| `background` | `#F6F7FB` paper | `#10162A` night | page |
| `foreground` | `#1D2433` ink | `#E4E8F3` | text |
| `muted-foreground` | `#5E6A82` | `#9AA5BD` | secondary text (≥ 5:1) |
| `card` | `#FFFFFF` | `#161E36` | the summary sheet, inputs |
| `muted` | `#E9ECF4` | `#1C2540` | skeletons, hover |
| `border` | `#DCE1EC` | `#2A3452` | hairlines |
| `input` | `#848EA3` | `#64729A` | edges of form fields (≥ 3:1 on the page and the card); added by the final review |
| `primary` | `#3A4BB5` blue hour | `#9AABFF` | buttons, links, focus ring |
| `primary-foreground` | `#FFFFFF` | `#10162A` | text on primary |
| `accent` | `#B7791A` dawn | `#F2BE5C` | only Inboxa's window on the track (≥ 3:1) |
| `destructive` | `#B42318` | `#FF9B8F` | errors |
| `warning` / `warning-foreground` | `#FBF0DA` / `#6B4300` | `#33270F` / `#F6D48B` | failed-run state |
| `success` | `#2F7A4B` | `#7FD1A0` | "Saved." |

**Type.** One family: **Schibsted Grotesk** (next/font/google), designed for a news group, sturdy
and editorial, which suits a morning briefing. It replaces Geist and fixes a bug: `body` used
`Arial` although Geist was loaded. Scale: 13 / 14 / 16 (body, line-height 1.55) / 18 / 21 (h2) /
30–36 (h1) / 48 (home headline). Times use `tabular-nums`. Headings in sentence case, weight 600–700.

**Layout.**

```
Today (/panel)                                          max-w 720, left-aligned
┌────────────────────────────────────────────────────────────────────────────┐
│ Inboxa   Today  Settings                       English  Español    Sign out │  hairline below
└────────────────────────────────────────────────────────────────────────────┘
  Hello, Tomás                                                  h1
  Inboxa sorted your inbox today at 08:31.                      status sentence
  Next run: tomorrow from 08:30.                                muted
    Inboxa 08:30
  ───────────●▬|─────────────────────────│─────────────          morning track
               Your day 09:00                                   (00:00 → 24:00)
  [ Process now ]                                               secondary button
  Latest summary                                                h2
  ┌ sheet ───────────────────────────────────────────────┐
  │ Thursday, December 11                                 │
  │ Action required / To reply / Sorted / Uncertain        │
  └───────────────────────────────────────────────────────┘
  Previous summaries                                            h2, hairline rows:
  ▸ Wed, Dec 10                              2 need action      date left, count right
  Received in the last 24 hours                                 h2, hairline rows

Settings (/panel/settings)
  Settings                                                      h1
  ─────────────────────────────────────────────────────────────
  Automatic run          │ Work start time [09:00]
  (help text, muted)     │ Time zone [(UTC−03:00) Buenos Aires ▾]
                         │ Your browser's time zone: (UTC+01:00) Madrid [Use it]
                         │ [Save]
  ─────────────────────────────────────────────────────────────
  Personal senders       │ ana@gmail.com                    Remove
  (explanation, muted)   │ [email] [Add]
  (two columns from md, stacked on mobile)

Home (/)
  Inboxa                                         English  Español
  Your email, sorted and summarized              h1, 48px, max ~18ch
  before your day begins.
  Inboxa reads your new email, sorts it into folders and leaves you a summary
  30 minutes before you start work. It never sends anything on your behalf.
  [ Sign in ]
  (the morning track, sample: Inboxa 08:30, Your day 09:00, no "now")
```

**Principles.**
1. Time is the brand: the morning track and tabular times are the one bold element.
2. Structure through spacing and hairlines, not boxes. Only the summary sits on a sheet, because
   it is a document.
3. Sentence-case headings; no eyebrows, no middle-dot meta strings, no arrows.
4. Calm color: cool paper and ink; blue-hour indigo for actions; dawn only for Inboxa's window.
5. Quality floor: responsive to 360 px, visible focus ring (`ring`), `prefers-reduced-motion`
   respected (the only motion is the skeleton pulse, disabled under reduced motion).

**Review against generic defaults.** Cream + serif + terracotta: avoided (cool paper, one sans,
indigo + dawn). Near-black + acid accent: the dark theme is a navy night with periwinkle and dawn.
Broadsheet hairlines with zero radius and dense columns: hairlines only between list rows and
settings groups, one spacious column, radii by hierarchy (sheet 14 px, controls 8 px). SaaS cards:
one sheet. Template chrome: removed from the current panel (caps eyebrows, " · ").

## Behavior

### Shell and navigation
- Root layout: fonts and body only. The language selector leaves the root layout (today it floats
  absolutely over every page) and goes into the headers.
- `SiteHeader` (home, login): wordmark (link to `/`) + language selector.
- `src/app/panel/layout.tsx` renders `PanelHeader` (in `<Suspense>`, wordless fallback) above the
  page: wordmark (link to `/panel`), `PanelNav` (client, `usePathname`; the current link gets
  `aria-current="page"`), language selector, sign out. Pages still call `verifySession()`.
- The proxy matcher (`/panel/:path*`) already covers `/panel/settings`.

### Run status (Today)
Shown only when Gmail is connected (inside the connected branch of the mail section, as "Process
now" is today). It replaces `FailedRunNotice` and the old "Your summary will be ready before 09:00".

Pure `runState(now, user, todayRun)` in `src/lib/schedule/run-state.ts`, where `todayRun` is the
`ScheduledRun` row for the user's local date, or null:

| Condition | State | Sentence | Next line |
|---|---|---|---|
| invalid time or zone stored | `invalid` | "Check your work start time and time zone in Settings." | — |
| row `done` | `done`, `at` = finishedAt (or startedAt) as local HH:mm | "Inboxa sorted your inbox today at 08:31." | "Next run: tomorrow from 08:30." |
| row `failed`, kind `reconnect` | `failed` | "Today's automatic run couldn't access your Gmail." | idem |
| row `failed`, other kinds | `failed` | "Today's automatic run failed. You can run it now with Process now." (warning tone) | idem |
| row `running` | `running` | "Inboxa is sorting your inbox right now." | idem |
| no row, local now < run time | `later` | "Inboxa will sort your inbox today from 08:30." | — |
| no row, local now ≥ run time | `soon` | "Inboxa will sort your inbox in the next few minutes." | — |

Run time = `dueAt(user)` (start − 30 min, floored at 00:00), shown as 24 h "HH:mm" like the rest
of the app. "From" because the cron calls every 15 minutes.

Store changes (contract + in-memory + Prisma + contract tests):
- `runOn(userId, date): Promise<ScheduledRunRecord | null>` with
  `ScheduledRunRecord = { status; failureKind; startedAt; finishedAt }`. It replaces
  `failedToday`, whose only caller is the panel.
- `resolveToday(userId, date, now)` also sets `finishedAt = now`, so a failed run made up with
  "Process now" shows when the inbox was really sorted.

**Morning track** (`src/app/morning-track.tsx`, server component, `aria-hidden`; the sentence
carries the information): a 2 px line for the local day 00:00–24:00; a dawn segment from the run
time to the start time; a dot at the run time (filled when done or running, outlined when later or
soon, destructive when failed); a tick at the start time; a thin "now" line when `nowMinutes` is
given. Run label above ("Inboxa 08:30"), start label below ("Your day 09:00"); a label past 70 %
of the width anchors to its right edge. Position = minutes / 1440, as a percentage with 2 decimals.

### Today page
Order: greeting (h1); then, when Gmail is connected: run status + track, "Process now"
(secondary button; its result line as today), latest summary on the sheet, previous summaries
(hairline `<details>` rows: date left, count right, no " · "), received in the last 24 hours
(hairline rows). Not connected or reconnect: the Connect Gmail block, restyled, as today.

### Settings page
`/panel/settings`: async page (`verifySession()`, `<Suspense>`) + `SettingsView`. Sections as
two-column rows (title + description left, controls right; stacked below `md`), hairline between
them: Automatic run (schedule form), Personal senders. The Server Actions use `refresh()`, which
refreshes whatever route is on screen: no change needed.

### Time-zone picker
Pure helpers in `src/lib/schedule/zones.ts`:
- `zoneOptions(zones, now)` → `{ value, label, offsetMinutes }[]`: adds `UTC` when missing, drops
  invalid ids, label `(UTC−03:00) Buenos Aires` (real minus sign U+2212; `UTC+00:00` for zero),
  city = last path segment with `_` → space and legacy renames (Calcutta → Kolkata, Saigon → Ho Chi
  Minh, Katmandu → Kathmandu, Kiev → Kyiv, Rangoon → Yangon, Godthab → Nuuk, Faeroe → Faroe,
  Asmera → Asmara, Truk → Chuuk, Ponape → Pohnpei, Enderbury → Kanton); a repeated label gets the
  full id appended; sorted by offset, then label. Values stay the ids `Intl` returns.
- `matchZone(value, options, canonical?)` → the option value equal to `value`, else the one whose
  canonical id (`resolvedOptions().timeZone`) equals `value`'s, else null. With an old engine
  "America/Argentina/Buenos_Aires" canonicalizes to the listed "America/Buenos_Aires"; with a
  newer one the list already has the stored id. Either way, no duplicate.
- The page computes options on the server (after `verifySession()`, so `new Date()` is allowed)
  and selects `matchZone(user.timeZone) ?? user.timeZone`; an unmatched stored zone is prepended
  as its own option (today's behavior).
- `ScheduleForm` (client) makes the select controlled. After mount it reads the browser zone
  (`Intl.DateTimeFormat().resolvedOptions().timeZone`, injectable for tests), matches it to the
  options, and when it differs from the selection shows "Your browser's time zone: (UTC+01:00)
  Madrid" + "Use it", which selects it (saving is still the user's click).

### Home and login
Home: `SiteHeader`, headline, explainer, "Sign in" (a link styled with `buttonVariants`), the
morning track as a sample (run 08:30, start 09:00, no "now"). Login: `SiteHeader`, a narrow
centered column with title, subtitle, error notice and the Google button, restyled.

## Copy (exact; en / es)

- `nav`: label "Sections" / "Secciones"; today "Today" / "Hoy"; settings "Settings" / "Ajustes".
  The settings page h1 reuses `nav.settings`.
- `runStatus`:
  - doneToday(t): "Inboxa sorted your inbox today at ${t}." / "Inboxa ordenó tu bandeja hoy a las ${t}."
  - running: "Inboxa is sorting your inbox right now." / "Inboxa está ordenando tu bandeja en este momento."
  - later(t): "Inboxa will sort your inbox today from ${t}." / "Inboxa va a ordenar tu bandeja hoy desde las ${t}."
  - soon: "Inboxa will sort your inbox in the next few minutes." / "Inboxa va a ordenar tu bandeja en los próximos minutos."
  - failed: (moved from `schedule.failedToday`) "Today's automatic run failed. You can run it now
    with Process now." / "La corrida automática de hoy falló. Podés hacerla ahora con Procesar ahora."
  - failedReconnect: "Today's automatic run couldn't access your Gmail." / "La corrida automática de hoy no pudo acceder a tu Gmail."
  - nextTomorrow(t): "Next run: tomorrow from ${t}." / "Próxima corrida: mañana desde las ${t}."
  - invalid: "Check your work start time and time zone in Settings." / "Revisá tu hora de entrada y tu zona horaria en Ajustes."
  - trackStart: "Your day" / "Tu jornada". (The run label is the brand "Inboxa", not translated.)
- `schedule`: browserZone "Your browser's time zone:" / "La zona horaria de tu navegador:";
  useBrowserZone "Use it" / "Usarla". `failedToday` moves to `runStatus.failed`.
- `home`: headline "Your email, sorted and summarized before your day begins." / "Tu correo,
  ordenado y resumido antes de que empiece tu día."; explainer "Inboxa reads your new email, sorts
  it into folders and leaves you a summary 30 minutes before you start work. It never sends
  anything on your behalf." / "Inboxa lee tus mails nuevos, los ordena en carpetas y te deja un
  resumen 30 minutos antes de tu hora de entrada. Nunca envía nada en tu nombre."; `signIn` stays.
  `tagline` is removed.
- `mail.latestMails`: "Received in the last 24 hours" / "Recibidos en las últimas 24 horas".
- `panel.summaryReady` is removed.

## Testing

- Pure: `run-state.test.ts` (every row of the table, midnight floor, finishedAt fallback),
  `zones.test.ts` (UTC added, invalid dropped, offset sort, labels, legacy renames, repeated
  labels, `matchZone` with an injected canonical function), track position helpers.
- Store: contract battery gains `runOn` and `resolveToday` + `finishedAt` (in-memory in unit tests,
  Prisma in `*.int.test.ts`).
- Views (en + at least one es): `RunStatus`, `MorningTrack`, `PanelNav` (aria-current with a mocked
  `usePathname`), `PanelHeader`, `SettingsView`, `ScheduleForm` browser hint, `HomeView`,
  `LoginView`, restyled `SummariesView` (no " · "), primitives (`cn` merge, `Button` default
  `type="button"`, `Notice` role by tone).
- Full `npm test`, `npm run lint`, `npm run build`, `npm run test:integration`.

## Left to the builder

Exact spacing and class names; component file split inside `src/components/ui/`; skeleton shapes;
whether `Notice` covers the Connect Gmail errors; minor copy for wordless states.

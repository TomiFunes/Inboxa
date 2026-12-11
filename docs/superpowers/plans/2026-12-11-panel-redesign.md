# Panel Redesign (Phase 5a) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give the panel its own visual identity and two pages (Today, Settings), show the
automatic-run status, fix the time-zone picker, and restyle home and login.

**Architecture:** Semantic color tokens in `globals.css` + hand-written shadcn-style primitives in
`src/components/ui/` (`cn`, `cva`). A panel layout with a header; pages keep `verifySession()` and
the page (async) + view (sync, tested) split. Run status is a pure `runState()` over the Phase 4
`ScheduledRun` row (new store method `runOn`). Time-zone options are pure helpers in
`src/lib/schedule/zones.ts`.

**Tech Stack:** Next.js 16 (App Router, cacheComponents), React 19, Tailwind v4, Vitest + Testing
Library (jsdom), Prisma 7.

**Spec:** `docs/superpowers/specs/2026-12-11-panel-redesign-design.md`

## Global Constraints

- Palette, type, layout and principles: exactly the spec's "Visual design" section (token names and
  hex values from its table). One family: Schibsted Grotesk. Dark mode via `prefers-color-scheme`.
- No ALL-CAPS eyebrow labels, no " · " meta strings, no "→" in buttons, no monospace labels.
- Copy: exactly the spec's "Copy" section, en and es (`es.ts` `satisfies Texts`, voseo).
- Every page calls `verifySession()` first; request reads go inside `<Suspense>` with a wordless
  fallback; views are synchronous and get `texts` in props; client components get plain strings.
- New runtime dependencies: only `clsx`, `tailwind-merge`, `class-variance-authority`.
- No schema change, no migration. No change to processing, scheduling or AI behavior.
- Tests run with `CI=true`; from PowerShell: `$env:CI='true'; npx vitest run <files>`.
- Commits: English Conventional Commits ending with
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. A stored time zone `Intl` rejects (written before validation existed): Settings and Today must
   render, not throw. `zoneChoice` keeps it as a raw option; `runState` returns `invalid`. (Tasks 3, 6)
2. Alias zones: browser "America/Buenos_Aires" vs stored "America/Argentina/Buenos_Aires" must
   match as the same zone (no duplicate option, no pointless hint). (Task 6)
3. Yesterday's run must never show as today's: `runOn` is keyed by the user's local date. (Task 3)
4. Midnight edges on the track: start 00:10 floors the run to 00:00 (0 %); a start at 23:50 anchors
   its label to the right so it does not overflow. (Tasks 3, 4)
5. The browser-zone hint must not be in the server HTML (it would break hydration): it appears only
   after mount. (Task 6)

---

### Task 1: Design foundation (tokens, font, primitives)

**Files:**
- Modify: `package.json` (`npm install clsx tailwind-merge class-variance-authority`)
- Modify: `src/app/globals.css`, `src/app/layout.tsx` (font only; the selector moves in Task 2)
- Create: `src/lib/utils.ts`, `src/components/ui/button.tsx`, `src/components/ui/field.tsx`,
  `src/components/ui/notice.tsx`
- Test: `src/lib/utils.test.ts`, `src/components/ui/ui.test.tsx`

**Interfaces:**
- Produces: `cn(...inputs: ClassValue[]): string`;
  `buttonVariants({ variant?: "primary" | "secondary" | "ghost" | "link", size?: "md" | "sm" }): string`;
  `Button(props: ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof buttonVariants>)`;
  `Input(props: InputHTMLAttributes<HTMLInputElement>)`, `Select(props: SelectHTMLAttributes<HTMLSelectElement>)`;
  `Notice({ tone: "info" | "warning" | "error" | "success"; children; className? })`.

- [ ] **Step 1: Write the failing tests**

```ts
// src/lib/utils.test.ts
test("cn joins classes and the last conflicting Tailwind class wins", () => {
  expect(cn("px-2 text-sm", false && "hidden", "px-4")).toBe("text-sm px-4");
});
```
```tsx
// src/components/ui/ui.test.tsx
test("Button is type=button by default and keeps an explicit submit", () => {
  render(<><Button>A</Button><Button type="submit">B</Button></>);
  expect(screen.getByRole("button", { name: "A" }).getAttribute("type")).toBe("button");
  expect(screen.getByRole("button", { name: "B" }).getAttribute("type")).toBe("submit");
});
test("buttonVariants: secondary has a border and a custom class wins a conflict", () => {
  expect(buttonVariants({ variant: "secondary" })).toContain("border");
  render(<Button className="px-9">C</Button>);
  expect(screen.getByRole("button", { name: "C" }).className).toContain("px-9");
});
test.each([["error", "alert"], ["warning", "status"], ["info", "status"], ["success", "status"]] as const)(
  "Notice %s has role %s", (tone, role) => {
    render(<Notice tone={tone}>Hi</Notice>);
    expect(screen.getByRole(role).textContent).toBe("Hi");
  });
```

- [ ] **Step 2: Run them; expect FAIL** (modules not found)

Run: `$env:CI='true'; npx vitest run src/lib/utils.test.ts src/components/ui/ui.test.tsx`

- [ ] **Step 3: Implement**
  - `npm install clsx tailwind-merge class-variance-authority` (no install scripts to approve).
  - `globals.css`: the spec's tokens as CSS variables in `:root` and in
    `@media (prefers-color-scheme: dark) { :root { … } }`; `@theme inline` maps each to
    `--color-<token>` and `--font-sans: var(--font-schibsted)`; base: `body` uses the tokens (no
    `Arial`), `:focus-visible` outline 2px `var(--ring)` offset 2px; under
    `prefers-reduced-motion: reduce`, `animation: none` for `.animate-pulse`.
  - `layout.tsx`: `Schibsted_Grotesk({ variable: "--font-schibsted", subsets: ["latin"] })`
    replaces Geist and Geist Mono; `<body className="… font-sans bg-background text-foreground">`.
  - `button.tsx`: rounded-lg, `font-medium`, primary = `bg-primary text-primary-foreground`,
    secondary = `border border-border bg-card`, ghost = hover `bg-muted`, link = `text-primary`
    underline on hover; `disabled:opacity-60`. `field.tsx`: one shared class string (rounded-lg
    border-border bg-card px-3 py-2 text-sm). `notice.tsx`: warning = `bg-warning
    text-warning-foreground`, error = `text-destructive`, success = `text-success`, info = muted.

- [ ] **Step 4: Run them; expect PASS**, then `npx tsc --noEmit` clean.

- [ ] **Step 5: Commit** `feat: design tokens, Schibsted Grotesk and base UI components`

---

### Task 2: App shell (headers and navigation)

**Files:**
- Create: `src/app/language-switch.tsx` (async server component: the root layout's `Selector`, moved)
- Create: `src/app/site-header.tsx` (wordmark link to `/` + `<Suspense fallback={null}><LanguageSwitch/></Suspense>`)
- Create: `src/app/panel/layout.tsx`, `src/app/panel/panel-header.tsx`, `src/app/panel/panel-nav.tsx`
- Modify: `src/app/layout.tsx` (drop the absolute selector), `src/app/page.tsx` and
  `src/app/login/page.tsx` (render `<SiteHeader />` above their `<Suspense>`),
  `src/app/panel/panel-view.tsx` (drop `SignOutButton`), `src/lib/i18n/texts/en.ts`, `es.ts` (`nav`)
- Test: `src/app/panel/panel-header.test.tsx`; modify `src/app/panel/panel.test.tsx` (the sign-out
  test moves to the header test)

**Interfaces:**
- Produces: `PanelNav({ label: string; today: string; settings: string })` (client; links `/panel`
  and `/panel/settings`, `aria-current="page"` on the exact current path);
  `PanelHeader({ texts: Pick<Texts, "nav" | "panel">; languageSelector: ReactNode })`.
  `layout.tsx` renders `<Suspense fallback={<HeaderSkeleton/>}><PanelHeaderSection/></Suspense>`
  + `{children}`; `PanelHeaderSection` reads language and texts and passes a `LanguageSelector`.

- [ ] **Step 1: Write the failing tests** (mock `next/navigation`: `usePathname`, `useRouter`; mock
  `@/lib/auth/client` as `panel.test.tsx` does)

```tsx
test("links Today and Settings and marks the current page", () => {
  pathname.mockReturnValue("/panel/settings");
  render(<PanelHeader texts={en} languageSelector={null} />);
  const nav = screen.getByRole("navigation", { name: en.nav.label });
  expect(within(nav).getByRole("link", { name: en.nav.today }).getAttribute("href")).toBe("/panel");
  expect(within(nav).getByRole("link", { name: en.nav.settings }).getAttribute("aria-current")).toBe("page");
  expect(within(nav).getByRole("link", { name: en.nav.today }).getAttribute("aria-current")).toBeNull();
});
test("in Spanish", () => { /* es: links "Hoy" and "Ajustes" */ });
test("signing out deletes the session and goes back to /login", async () => { /* moved from panel.test.tsx */ });
```

- [ ] **Step 2: Run; expect FAIL** — `$env:CI='true'; npx vitest run src/app/panel/panel-header.test.tsx`
- [ ] **Step 3: Implement** the files above; header: hairline bottom border, inner container
  `max-w-3xl px-6`, wordmark `{"Inboxa"}` bold, nav links muted with the current one in
  `text-foreground` + 2px `primary` underline, sign out as `ghost` `sm`; wraps on narrow screens.
- [ ] **Step 4: Run; expect PASS** (header + `panel.test.tsx` + `language-selector.test.tsx`), `npx tsc --noEmit`.
- [ ] **Step 5: Commit** `feat: panel header with Today/Settings navigation; language selector in the headers`

---

### Task 3: Run status data (`runOn`, `runState`)

**Files:**
- Modify: `src/lib/schedule/store.ts`, `prisma-store.ts`, `store-contract.ts`, `clock.ts`
- Create: `src/lib/schedule/run-state.ts`
- Modify: `src/app/panel/actions.ts` (`resolveToday(..., now)`), `src/app/panel/page.tsx`
  (`FailedRunSection` reads `runOn` until Task 4 replaces it)
- Test: `src/lib/schedule/run-state.test.ts`, contract battery (in-memory via `store.test.ts`,
  Prisma via `prisma-store.int.test.ts`), `clock.test.ts`

**Interfaces:**
- Produces: `type ScheduledRunRecord = { status: RunStatus; failureKind: FailureKind | null; startedAt: Date; finishedAt: Date | null }`;
  `ScheduledRunStore.runOn(userId: string, date: string): Promise<ScheduledRunRecord | null>`
  (replaces `failedToday`; Prisma maps an unknown stored kind to `"generic"` as `failedToday` did);
  `resolveToday(userId: string, date: string, now: Date): Promise<void>` (also `finishedAt = now`);
  `formatMinutes(minutes: number): string` ("08:30");
  `type RunState = { kind: "invalid" } | ({ kind: "done"; at: string } & TrackClock) | ({ kind: "failed"; failureKind: FailureKind } & TrackClock) | ({ kind: "running" | "later" | "soon" } & TrackClock)`
  with `TrackClock = { runMinutes: number; startMinutes: number; nowMinutes: number }`;
  `runState(now: Date, user: ScheduleUser, today: ScheduledRunRecord | null): RunState`.

- [ ] **Step 1: Write the failing tests**

Contract (replace the `failedToday` expectations; `NOW`/`LATER` as in the file):
```ts
test("runOn is null without a run and returns that day's row only", async () => {
  // claim 2026-12-11 → runOn(…, "2026-12-11") matches { status: "running", finishedAt: null, startedAt: NOW };
  // runOn(…, "2026-12-10") is null; after finish(failed, config) → { status: "failed", failureKind: "config" }
});
test("resolveToday turns today's failed run into done at `now` and leaves other days alone", …)
// → runOn(today) matches { status: "done", failureKind: null, finishedAt: LATER }
```
`run-state.test.ts` (user `{ workStartTime: "09:00", timeZone: "America/Argentina/Buenos_Aires" }`, UTC−3):
```ts
test("later: before the run time, no row", () =>
  expect(runState(new Date("2026-12-11T10:00:00Z"), user, null))
    .toEqual({ kind: "later", runMinutes: 510, startMinutes: 540, nowMinutes: 420 }));
test("soon: past the run time, no row", …)          // 11:40Z → kind "soon", nowMinutes 520
test("done: at = finishedAt in the user's zone", …)  // finishedAt 11:31Z → at "08:31"
test("done without finishedAt uses startedAt", …)    // startedAt 11:30Z → at "08:30"
test("failed keeps its kind; running", …)
test.each(["9am", ""])("invalid start time %s", …)   // → { kind: "invalid" }
test("invalid zone", …)                               // "Mars/Base" → { kind: "invalid" }
test("a start at 00:10 floors the run to 00:00", …)   // runMinutes 0
```
`clock.test.ts`: `formatMinutes(0) === "00:00"`, `formatMinutes(510) === "08:30"`, `formatMinutes(1439) === "23:59"`.

- [ ] **Step 2: Run; expect FAIL** — `$env:CI='true'; npx vitest run src/lib/schedule`
- [ ] **Step 3: Implement** the interfaces; `runState` uses `parseWorkStartTime`, `isValidTimeZone`,
  `dueAt`, `localClock`; a row decides done/failed/running; with no row, `nowMinutes < runMinutes`
  → later, else soon.
- [ ] **Step 4: Run; expect PASS**, then the Prisma battery:
  `npx vitest run --config vitest.integration.config.mts src/lib/schedule/prisma-store.int.test.ts` → PASS.
- [ ] **Step 5: Commit** `feat: runOn and runState for the automatic-run status`

---

### Task 4: Today page (run status, track, restyled sections)

**Files:**
- Create: `src/app/morning-track.tsx`, `src/app/panel/run-status.tsx`
- Modify: `src/app/panel/page.tsx`, `panel-view.tsx`, `summaries-view.tsx`, `mail-view.tsx`,
  `process-button.tsx`, `connect-gmail-button.tsx`; texts (`runStatus`; remove
  `panel.summaryReady` and `schedule.failedToday`; new `mail.latestMails`)
- Delete: `src/app/panel/failed-run-notice.tsx`, `failed-run-notice.test.tsx`
- Test: `src/app/morning-track.test.tsx`, `src/app/panel/run-status.test.tsx`; update
  `panel.test.tsx`, `summaries-view.test.tsx`, `mail-view.test.tsx`, `process-button.test.tsx`

**Interfaces:**
- Consumes: `RunState`, `formatMinutes` (Task 3); `Button`, `Notice`, `cn` (Task 1).
- Produces: `trackPercent(minutes: number): number` (minutes / 1440 × 100, 2 decimals);
  `labelAnchor(percent: number): "start" | "end"` ("end" above 70);
  `MorningTrack({ runMinutes, startMinutes, nowMinutes?, state: "done" | "running" | "failed" | "pending", startLabel: string })`
  (root `aria-hidden="true"`; marks carry `data-mark="run" | "start" | "now"`);
  `RunStatus({ state: RunState; texts: Texts["runStatus"] })`.
  Page: inside the connected branch, `<Suspense><RunStatusSection/></Suspense>` before
  `ProcessButton`; it reads `runOn(user.id, localDate(now, tz))` and `runState`.

- [ ] **Step 1: Write the failing tests**

```tsx
// morning-track.test.tsx
test("positions are minutes of the day as percentages", () => {
  expect(trackPercent(0)).toBe(0); expect(trackPercent(510)).toBe(35.42); expect(trackPercent(1440)).toBe(100);
});
test("labels past 70% anchor to the right", () => { expect(labelAnchor(70)).toBe("start"); expect(labelAnchor(98.96)).toBe("end"); });
test("draws the run and start labels, hidden from screen readers, and no 'now' without it", () => {
  const { container } = render(<MorningTrack runMinutes={510} startMinutes={540} state="pending" startLabel="Your day" />);
  expect(container.firstElementChild?.getAttribute("aria-hidden")).toBe("true");
  expect(container.textContent).toContain("Inboxa 08:30");
  expect(container.textContent).toContain("Your day 09:00");
  expect(container.querySelector('[data-mark="now"]')).toBeNull();
});
```
```tsx
// run-status.test.tsx (texts = textsFor("en").runStatus; clock = { runMinutes: 510, startMinutes: 540, nowMinutes: 600 })
test("done: when it sorted today, and the next run", …)       // doneToday("08:31") + nextTomorrow("08:30")
test("failed (generic) is a warning with the way out", …)     // getByRole("status") has texts.failed
test("failed (reconnect) says it couldn't access Gmail", …)
test("running, later and soon", …)                             // later("08:30"); soon; no nextTomorrow for later/soon
test("invalid asks to check Settings and draws no track", …)
test("in Spanish", …)                                          // "Inboxa ordenó tu bandeja hoy a las 08:31."
```
`summaries-view.test.tsx`: add `expect(history.textContent).not.toContain("·")`.
`panel.test.tsx`: the greeting is the h1 (en, es); no `summaryReady`.

- [ ] **Step 2: Run; expect FAIL** — `$env:CI='true'; npx vitest run src/app`
- [ ] **Step 3: Implement** per the spec (Today page order, track drawing, sheet for the latest
  summary, hairline rows; `failed` non-reconnect inside `Notice tone="warning"`).
- [ ] **Step 4: Run; expect PASS** (`npx vitest run src/app`), `npx tsc --noEmit`, `npm run lint`.
- [ ] **Step 5: Commit** `feat: Today page with the automatic-run status and the morning track`

---

### Task 5: Settings page

**Files:**
- Create: `src/app/panel/settings/page.tsx`, `src/app/panel/settings/settings-view.tsx`,
  `src/app/panel/settings-section.tsx`
- Modify: `src/app/panel/page.tsx` (remove senders and schedule), `schedule-view.tsx`,
  `schedule-form.tsx`, `senders-view.tsx`, `sender-form.tsx` (use `SettingsSection` and the primitives)
- Test: `src/app/panel/settings/settings-view.test.tsx`; existing `schedule-view` and
  `senders-view` tests keep passing

**Interfaces:**
- Produces: `SettingsSection({ id: string; title: string; description: string; children })`
  (`<section aria-labelledby>`, h2 = title, two columns from `md`, hairline top);
  `SettingsView({ title: string; children })` (h1 = `nav.settings`).
  Page: `verifySession()` inside `<Suspense fallback={<Skeleton/>}>`; senders from
  `PrismaSenderStore`; schedule as today (zones list until Task 6).

- [ ] **Step 1: Write the failing test**

```tsx
test("titles the page and shows its sections", () => {
  render(<SettingsView title={en.nav.settings}><p>child</p></SettingsView>);
  expect(screen.getByRole("heading", { level: 1, name: "Settings" })).toBeDefined();
  expect(screen.getByText("child")).toBeDefined();
});
test("in Spanish", …) // h1 "Ajustes"
```
- [ ] **Step 2: Run; expect FAIL** — `$env:CI='true'; npx vitest run src/app/panel`
- [ ] **Step 3: Implement**; schedule and senders views render inside `SettingsSection`
  (their h2 names stay `schedule.title` and `senders.title`).
- [ ] **Step 4: Run; expect PASS** (`npx vitest run src/app`), `npx tsc --noEmit`.
- [ ] **Step 5: Commit** `feat: Settings page with the schedule and personal senders`

---

### Task 6: Time-zone picker

**Files:**
- Create: `src/lib/schedule/zones.ts`
- Modify: `src/app/panel/schedule-form.tsx`, `schedule-view.tsx`, `settings/page.tsx`; texts
  (`schedule.browserZone`, `schedule.useBrowserZone`)
- Test: `src/lib/schedule/zones.test.ts`, `src/app/panel/schedule-form.test.tsx`; update
  `schedule-view.test.tsx`

**Interfaces:**
- Produces: `type ZoneOption = { value: string; label: string; offsetMinutes: number }`;
  `zoneOptions(zones: readonly string[], now: Date): ZoneOption[]`;
  `matchZone(value: string, options: readonly ZoneOption[], canonical?: (zone: string) => string): string | null`
  (never throws: an invalid zone is null);
  `zoneChoice(current: string, options: ZoneOption[], now: Date, canonical?): { options: ZoneOption[]; selected: string }`
  (unmatched current is prepended, labeled like the others when valid, else its raw id).
  `ScheduleForm` props: `options: { value: string; label: string }[]`, `selected: string`, its
  texts + `browserZone` + `useBrowserZone`, optional `detectZone?: () => string`.

- [ ] **Step 1: Write the failing tests**

```ts
const NOW = new Date("2026-12-11T12:00:00Z");
test("adds UTC, sorts by offset and uses modern city names", () => {
  expect(zoneOptions(["Asia/Calcutta", "Europe/Madrid", "America/Buenos_Aires"], NOW).map((o) => [o.value, o.label])).toEqual([
    ["America/Buenos_Aires", "(UTC−03:00) Buenos Aires"], ["UTC", "(UTC+00:00) UTC"],
    ["Europe/Madrid", "(UTC+01:00) Madrid"], ["Asia/Calcutta", "(UTC+05:30) Kolkata"]]);
});
test("drops invalid ids and keeps a single UTC", …)          // ["Mars/Olympus", "UTC"] → only UTC
test("a repeated label gets the full id", …)                  // America/Cordoba + America/Argentina/Cordoba
test("matchZone: exact, then canonical, else null; never throws", …)
  // canonical injected: "America/Argentina/Buenos_Aires" → "America/Buenos_Aires"; "Nope/Zone" → null
test("zoneChoice keeps an unmatched or invalid stored zone as its own option", …)
```
```tsx
// schedule-form.test.tsx (options: Buenos Aires + Madrid; selected Buenos Aires)
test("offers the browser's zone when it differs, and Use it selects it", …)
  // detectZone → "Europe/Madrid": shows browserZone + "(UTC+01:00) Madrid"; click useBrowserZone → select value "Europe/Madrid"
test("no hint when the browser is already on the selected zone or on an unknown one", …)
test("the server HTML has no hint", () => {
  const html = renderToString(<ScheduleForm … detectZone={() => "Europe/Madrid"} />);
  expect(html).not.toContain(texts.useBrowserZone);
});
```
- [ ] **Step 2: Run; expect FAIL** — `$env:CI='true'; npx vitest run src/lib/schedule/zones.test.ts src/app/panel`
- [ ] **Step 3: Implement**: offset from `formatToParts` with `timeZoneName: "longOffset"`
  ("GMT-03:00" → −180, "GMT" → 0); label minus sign U+2212; legacy renames per the spec; default
  `canonical` = `new Intl.DateTimeFormat("en-US", { timeZone }).resolvedOptions().timeZone` inside
  try/catch. The form keeps the selection in state; the hint is set in `useEffect`.
- [ ] **Step 4: Run; expect PASS**, `npx tsc --noEmit`, `npm run lint`.
- [ ] **Step 5: Commit** `feat: time-zone picker with offsets, modern names, UTC and the browser's zone`

---

### Task 7: Home and login

**Files:**
- Modify: `src/app/home-view.tsx`, `src/app/page.tsx`, `src/app/login/login-view.tsx`,
  `src/app/login/google-button.tsx`, `src/app/skeleton.tsx`; texts (`home.headline`,
  `home.explainer`; remove `home.tagline`)
- Test: update `src/app/home-view.test.tsx`, `src/app/login/login.test.tsx`

**Interfaces:**
- Consumes: `buttonVariants`, `Button`, `Notice` (Task 1); `MorningTrack` (Task 4).
- Produces: `HomeView({ texts: Texts["home"]; trackStart: string })`.

- [ ] **Step 1: Update the tests first**

```tsx
test("in English: the headline, the explainer, sign in and a sample morning", () => {
  render(<HomeView texts={home} trackStart={en.runStatus.trackStart} />);
  expect(screen.getByRole("heading", { level: 1, name: home.headline })).toBeDefined();
  expect(screen.getByText(home.explainer)).toBeDefined();
  expect(screen.getByRole("link", { name: home.signIn }).getAttribute("href")).toBe("/login");
  expect(document.body.textContent).toContain("Your day 09:00");
});
test("in Spanish", …) // "Tu correo, ordenado y resumido…", link "Entrar"
```
- [ ] **Step 2: Run; expect FAIL** — `$env:CI='true'; npx vitest run src/app/home-view.test.tsx src/app/login`
- [ ] **Step 3: Implement** per the spec's home and login layout; skeleton uses `bg-muted`.
- [ ] **Step 4: Run; expect PASS** (`npx vitest run src/app`), `npx tsc --noEmit`, `npm run lint`.
- [ ] **Step 5: Commit** `feat: home and login with the new identity`

---

### Task 8: Docs and full verification

**Files:**
- Modify: `CLAUDE.md` (stack line: hand-written shadcn-style components in `src/components/ui/`
  with `cn`/`cva` and semantic tokens in `globals.css`, OS dark mode; panel routes Today/Settings;
  `runOn`/`runState`, `zones.ts`; visual rules: no caps eyebrows, no " · " meta strings),
  `README.md`, `README.es.md` (Phase 5a status)

- [ ] **Step 1:** Update the docs.
- [ ] **Step 2:** `npm test` → all pass; `npm run lint` → clean; `npm run build` → success;
  `npm run test:integration` → all pass.
- [ ] **Step 3: Commit** `docs: panel redesign (Phase 5a)`

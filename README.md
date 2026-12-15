English · [Español](README.es.md)

# Inboxa

**Your email read, sorted and summarized before your day begins.**

Inboxa is an AI email assistant for companies. Before each person's start time, it reads
their new emails, sorts them into folders and writes a short summary of what needs attention
today. It only moves emails it classifies with high confidence; anything uncertain stays in
the inbox.

> A portfolio project, built step by step with one pull request per feature. Phases 0 to 5
> are done and running in production; Phase 6 is the planned next step.

**Try it without an account:** the [demo](https://inboxa-six.vercel.app/demo) shows the panel
with sample data (Today, History and Settings). Nothing is saved.

## Status

| Phase | What | State |
|---|---|---|
| 0 | Project setup (Next.js, TypeScript, Tailwind, tests, lint rules) | ✅ |
| 1 | Database (PostgreSQL on Neon) and Google sign-in | ✅ |
| 2 | Gmail connector: read, label and move emails | ✅ |
| — | English / Spanish interface | ✅ |
| 3 | AI classification, morning summary and model evaluation with the Claude API | ✅ |
| 4 | Scheduled processing before each user's start time | ✅ |
| 5a | Panel redesign: Today (automatic-run status, summaries) and Settings | ✅ |
| 5b | Per-email history and folder settings | ✅ |
| — | Public demo with sample data | ✅ |
| 6 | Multi-company, Outlook, billing | Next steps |

**Next steps (Phase 6).** Companies with an admin who invites their team, an `OutlookConnector`
behind the same `MailConnector` interface, billing, and Google's verification of the
`gmail.modify` scope so anyone can connect their Gmail. Smaller items: keeping a day's history
together near midnight, a way back from "Show more", and protecting threads saved while their
folder was off.

## Architecture

The core of the app never talks to Gmail directly. Every email provider sits behind one
interface, `MailConnector`, so Outlook can be added later without touching the core.

```
src/
├── app/                 Pages (Next.js App Router): async page + synchronous, testable view
├── components/ui/       Shared UI primitives in the shadcn/ui style (cn + cva), written by hand
├── lib/
│   ├── auth/            The only place that imports Better Auth (sign-in, sessions, tokens)
│   ├── mail/            MailConnector contract, in-memory fake, and the Gmail implementation
│   │   └── gmail/       Gmail REST API via fetch (injected in tests)
│   ├── ai/              The only place that imports the Anthropic SDK (the classifier)
│   ├── processing/      Sorts the inbox: folders, classification, moving threads
│   ├── summary/         The summary email and its history
│   ├── senders/         Addresses the user marks as personal
│   ├── schedule/        The daily automatic run: who is due, claiming the day, the cron secret
│   ├── evaluation/      Logic of the classifier evaluation scripts
│   ├── i18n/            Typed English/Spanish dictionaries and the language selector
│   └── db.ts            Prisma client
└── proxy.ts             Optimistic session-cookie check
```

These boundaries are not just conventions: **ESLint enforces them** (`no-restricted-imports`
in `eslint.config.mjs`). Importing Gmail code outside `src/lib/mail/`, Better Auth
outside `src/lib/auth/`, or the Anthropic SDK outside `src/lib/ai/`, fails the lint.

## Tech stack

- **Next.js 16** (App Router, Cache Components, Server Actions) + **TypeScript** (strict)
- **Tailwind CSS 4**
- **PostgreSQL** on Neon + **Prisma 7**
- **Better Auth**: Google sign-in only
- **Gmail REST API**: called with `fetch`, no SDK
- **Claude API** for classification and summaries (Phase 3)
- **Vitest** + Testing Library

## Notable decisions

- **Gmail access is separate from sign-in.** Signing in asks only for `openid email profile`.
  Mail access (`gmail.modify`) is requested later with its own button. `gmail.modify` can
  read, label and move emails, but cannot permanently delete them.
- **OAuth tokens are encrypted** in the database (`encryptOAuthTokens`), so database access
  alone does not give access to anyone's email.
- **Server and database in the same region** (São Paulo) to keep latency low.
- **A free scheduler.** The app runs on Vercel Hobby, whose own cron runs only once a day.
  cron-job.org calls `/api/cron/run` every 15 minutes with a bearer secret instead. Each user
  runs once per local day, 30 minutes before their work start time. A unique
  `(user, date)` row makes overlapping calls safe.
- **Two database branches.** The Neon project (São Paulo) has a `production` branch for
  Vercel and a `dev` branch for local work. Vercel deploys `main` on every merge, so a
  migration is applied to `production` before merging the code that needs it.
- **Translations checked by TypeScript.** `en.ts` is the source of truth and `es.ts` must
  satisfy its type, so a missing translation fails the build. An ESLint rule
  (`react/jsx-no-literals`) blocks bare text written directly into the JSX.
- **A demo that touches no data.** Google lets an unverified app with the `gmail.modify`
  scope sign in only its test users, so `/demo` shows the real panel views with sample data
  and actions that save nothing. An ESLint rule keeps auth, the database and the mail
  connector out of the demo's code.
- **Tests without network.** The core is tested with an in-memory connector
  (`InMemoryConnector`); the Gmail connector with an injected fake `fetch`. Integration
  tests run against a real database.

## Getting started

Requirements: Node.js 20.9+ (required by Next.js 16), a PostgreSQL database (e.g. a free Neon project) and a Google
Cloud OAuth client.

```bash
npm install
cp .env.example .env      # fill in the values; .env is never committed
npm run db:migrate        # create the tables
npm run dev               # http://localhost:3000
```

## Testing

```bash
npm test                  # unit and component tests
npm run test:integration # against the real database (needs .env)
npm run lint              # includes the architecture rules
npm run build             # production build + type check
```

## Evaluating the classifier

Before Inboxa runs unattended every morning, the model is chosen with data, not by feel.

```bash
npm run eval:export -- --email you@gmail.com [--count 50] [--days 30] [--replace]   # your recent emails → evals/classification/mails.local.json
# label each one by hand: set "expectedFolder" to the right folder
npm run eval:classification -- --model <model-id> [--language es] --input-price <usd/MTok> --cache-read-price <usd/MTok> --output-price <usd/MTok>
```

- The exported file holds real emails, so it is git-ignored and never leaves your machine.
- It starts **unlabeled** on purpose: pre-filling the AI's answer would anchor the labeler and inflate accuracy.
- The report shows **wrongly moved** (should have stayed in the inbox — action required or personal — but left it with high confidence — the target is 0),
  precision of what would be moved, accuracy overall and per folder, the share of uncertain emails, tokens and cost.
- It calls the real API and costs a few cents per run, so it is run by hand, never in CI.

## A note on language

The interface is available in English and Spanish. The source code, comments and commit
messages are in English. A few things stay in Spanish on purpose: the classifier prompt
(it only changes after an evaluation), the database table and column names, and summaries
saved before the rename (see "Deliberately not English" in `CLAUDE.md`).

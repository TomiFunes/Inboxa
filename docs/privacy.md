# Privacy: what Inboxa does with your email

*[Leer en español](privacy.es.md)*

This document answers the usual questions a customer asks before connecting their
team's email. It describes what the code does today (Phase 3: classify, sort and
leave a summary).

## Which permissions it asks for

- The Google login asks only for `openid email profile`.
- Mail access is requested separately, with the `gmail.modify` permission: read, label
  and move, and leave the summary in your own inbox. **Inboxa never sends or deletes emails.**
- The access tokens are stored encrypted in the database.

## What is sent to the AI

To classify each thread, **only** the minimum of the newest message is sent to the
Claude API (Anthropic):

- Sender, subject and date.
- The body text, **cleaned**: without the quoted previous replies
  ("On Monday, Ana wrote:…", lines starting with `>`) and without the signature.
- Capped at **4000 characters**; anything longer is cut.

Attachments, images, the other recipients and the earlier messages of the thread are
**not** sent. The code that builds what is sent is in `src/lib/ai/prepare-mail.ts`.

## What is stored in the database

For each classified email (table `mails_procesados`):

- IDs of the message and of the thread in Gmail.
- Sender, subject and date received.
- The folder, the confidence, whether it was moved, and what the AI summarized the email
  asks for ("Approve the budget"), with its deadline if it mentions one.
- The link to open the email in Gmail, for the panel's history. It is an address that
  contains the message id, not any of its content.

For each summary (table `resumenes`): the day, the id of the summary email in Gmail,
the label used and its sections with, for each email, the sender's name, the
subject, what it asks for, the deadline and the link to open it in Gmail.

The **personal senders** (table `remitentes_personales`): only the addresses the user
added by hand in the panel, in lowercase. Nothing from the emails is stored.

**The email body is never stored.** If a customer leaves Inboxa, deleting their user
deletes, in cascade, their folders, summaries, personal senders and these records.

## What changes in Gmail

- It creates labels under `Inboxa/` (for example `Inboxa/Admin`), in the profile language.
- It only takes out of the inbox what it classified with **high confidence**. Uncertain
  emails stay in the inbox, with the label as a suggestion.
- "Action required" or "personal" emails never leave the inbox, and neither does
  a thread that ever went through those folders.
- Emails from personal senders go to "personal" even if the AI is unsure, unless
  they ask for something today (then they go to "action required").
- After each run with new emails, it leaves a summary email in the user's own
  inbox, with the label `Inboxa/Summaries` (or `Inboxa/Resúmenes`). It is
  **inserted** in their mailbox with `messages.insert`: it is not sent, it does not go
  through any outgoing server and nobody else gets it.
- In the summary, everything that comes from the emails is escaped before building the
  HTML: a malicious sender cannot inject links or code into it.

## Where it runs

- Application (Vercel) and database (Neon, PostgreSQL): São Paulo region, Brazil.
- Classification: the Claude API, by Anthropic, which processes the data on its own
  infrastructure. Before a contract with a customer, review Anthropic's current terms
  on API data use and retention.

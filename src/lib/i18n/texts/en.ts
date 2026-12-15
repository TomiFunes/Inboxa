// English texts: the SOURCE OF TRUTH. The `Texts` type comes from this object,
// so adding a key here forces translating it in es.ts (otherwise the build
// fails). Texts with data are functions: TypeScript checks the parameters.

import type { Outcome } from "@/lib/history/group";
import type { FolderKey } from "@/lib/processing/folders";
import type { Theme } from "@/lib/theme";

export const en = {
  home: {
    headline: "Your email, sorted and summarized before your day begins.",
    explainer:
      "Inboxa reads your new email, sorts it into folders and leaves you a summary 30 minutes before you start work. It never sends anything on your behalf.",
    signIn: "Sign in",
    seeDemo: "See the demo",
  },
  login: {
    title: "Sign in to Inboxa",
    subtitle: "Use your work Google account.",
    googleError: "Signing in with Google didn't finish. Please try again.",
    continueWithGoogle: "Continue with Google",
    redirecting: "Redirecting to Google…",
    couldNotConnect: "We couldn't connect to Google. Please try again.",
  },
  panel: {
    greeting: (name: string) => `Hello, ${name}`,
    signOut: "Sign out",
    signingOut: "Signing out…",
  },
  nav: {
    label: "Sections",
    today: "Today",
    history: "History",
    settings: "Settings",
  },
  // The History page: what Inboxa did with each email.
  history: {
    title: "History",
    description: "Every email Inboxa handled in the last 30 days.",
    filterLabel: "Folder",
    allFolders: "All folders",
    noFolder: "No folder",
    filter: "Filter",
    showMore: "Show more",
    empty: "Nothing here yet. After Inboxa's next run, every email it handled shows up here.",
    outcome: {
      moved: "Moved out of the inbox",
      labeled: "Labeled, stayed in the inbox",
      untouched: "Left untouched in the inbox",
    } satisfies Record<Outcome, string>,
    confidence: { sure: "Sure", unsure: "Unsure" },
    asks: (ask: string, deadline: string | null) => (deadline ? `Asks: ${ask} (by ${deadline})` : `Asks: ${ask}`),
    openEmail: "Open email",
    /** Accessible name of the link: which email, and that it opens a new tab. */
    openEmailLabel: (subject: string) => `Open email "${subject}" (opens in a new tab)`,
  },
  runStatus: {
    doneToday: (time: string) => `Inboxa sorted your inbox today at ${time}.`,
    running: "Inboxa is sorting your inbox right now.",
    later: (time: string) => `Inboxa will sort your inbox today from ${time}.`,
    soon: "Inboxa will sort your inbox in the next few minutes.",
    failed: "Today's automatic run failed. You can run it now with Process now.",
    failedReconnect: "Today's automatic run couldn't access your Gmail. Reconnect it below, then use Process now.",
    nextTomorrow: (time: string) => `Next run: tomorrow from ${time}.`,
    invalid: "Check your work start time and time zone in Settings.",
    // The run's label on the morning track is the brand ("Inboxa"): not translated.
    trackStart: "Your day",
  },
  mail: {
    connectNotice: "Connect your Gmail so Inboxa can sort your email every morning.",
    reconnectNotice: "We lost access to your Gmail. Reconnect it to continue.",
    reconnectWhy: "While Inboxa is in Google's testing mode, Gmail access expires after 7 days.",
    errorNotice: "The Gmail connection didn't finish. Please try again.",
    connectGmail: "Connect Gmail",
    reconnectGmail: "Reconnect Gmail",
    permissions: "Inboxa can read, label and move your emails. It never sends or deletes.",
    latestMails: "Received in the last 24 hours",
    noMails: "You didn't get any emails in the last 24 hours.",
    unknownSender: "(unknown sender)",
  },
  // The panel's "Process now" button and its result.
  processNow: {
    button: "Process now",
    processing: "Processing…",
    nothingNew: "There were no new emails to sort.",
    sortedCount: (n: number) => (n === 1 ? "Sorted 1 email" : `Sorted ${n} emails`),
    uncertain: (n: number) => `${n} uncertain (left in your inbox)`,
    failed: (n: number) =>
      n === 1
        ? "1 couldn't be processed; it'll be retried next run."
        : `${n} couldn't be processed; they'll be retried next run.`,
    configError: "The AI isn't configured. Check the server settings.",
    genericError: "Couldn't process right now. Try again in a few minutes.",
  },
  // Folder names (and of the "Inboxa/…" labels in Gmail).
  // Settings → Folders: which folders Inboxa uses and which keep emails in the inbox.
  folderSettings: {
    title: "Folders",
    description: "Choose which folders Inboxa uses. Inboxa only takes an email out of your inbox when it is sure.",
    use: "Use this folder",
    keepInInbox: "Keep in the inbox",
    keepInInboxHint: "Labeled, but not moved",
    offNote: "Emails the AI puts here are left untouched.",
    save: "Save",
    saving: "Saving…",
    saved: "Saved.",
    error: "Couldn't save. Try again.",
  },
  folders: {
    action_required: "Action required",
    to_reply: "To reply",
    fyi: "FYI",
    admin: "Admin",
    notifications: "Notifications",
    newsletters: "Newsletters & promotions",
    personal: "Personal",
  } satisfies Record<FolderKey, string>,
  // The summary Inboxa leaves in the inbox (profile language) and its history in the panel.
  summary: {
    label: "Summaries",
    subject: (n: number, date: string) => `Inboxa — ${n} to act on today · ${date}`,
    subjectNothingUrgent: (date: string) => `Inboxa — nothing urgent · ${date}`,
    actionRequired: "Requires action today",
    toReply: "To reply (no rush)",
    sorted: "Sorted automatically",
    uncertain: "Not sure (left in your inbox)",
    nothingUrgent: "Nothing urgent today.",
    open: "open",
    latest: "Latest summary",
    history: "Previous summaries",
    noSummaries: "No summaries yet. Process your inbox to get the first one.",
    shortSummary: (n: number) => (n === 0 ? "nothing urgent" : `${n} to act on`),
    couldNotDeliver: "I sorted your inbox, but couldn't leave the summary.",
  },
  // Addresses the user marks as personal (panel section).
  senders: {
    title: "Personal senders",
    explanation:
      "Emails from these addresses always go to Personal and stay in your inbox, unless they need action today.",
    placeholder: "Email address",
    add: "Add",
    adding: "Adding…",
    remove: "Remove",
    empty: "You haven't added anyone yet.",
    invalidEmail: "That doesn't look like an email address.",
    limit: "You've reached the limit of 200 addresses.",
  },
  schedule: {
    title: "Automatic run",
    workStartTime: "Work start time",
    timeZone: "Time zone",
    help: "Inboxa sorts your inbox and leaves the summary 30 minutes before this time, every day. A change made after today's run applies from tomorrow.",
    save: "Save",
    saving: "Saving…",
    saved: "Saved.",
    browserZone: "Your browser's time zone:",
    useBrowserZone: "Use it",
    invalidTime: "Enter a time like 09:00.",
    invalidZone: "Choose a time zone from the list.",
  },
  theme: {
    label: "Theme",
    names: { system: "Automatic", light: "Light", dark: "Dark" } satisfies Record<Theme, string>,
  },
  demo: {
    banner: "You're viewing a demo with sample data.",
    exit: "Exit demo",
    notSaved: "Nothing is saved in the demo.",
  },
  selector: {
    label: "Language",
    // Each language is named in its own language: not translated.
    names: { en: "English", es: "Español" },
  },
};

export type Texts = typeof en;

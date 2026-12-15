import { MailConnectionError, type Mail, type MailConnector } from "@/lib/mail/types";
import {
  AiConfigurationError,
  type Classification,
  type Classifier,
  type Confidence,
} from "@/lib/ai/classifier";
import { prepareMail } from "@/lib/ai/prepare-mail";
import type { Language } from "@/lib/i18n/languages";
import type { SenderStore } from "@/lib/senders/store";
import { applyPersonalSenders } from "@/lib/senders/rule";
import type { ProcessingStore, StoredFolder } from "./store";
import { labelName, type FolderKey } from "./folders";
import { inParallel } from "./in-parallel";

/** Only the emails from the last 72 h are looked at (fixed window, no cursor). */
export const RECENT_WINDOW_HOURS = 72;
/** Cap on emails per run: whatever goes over is left for the next one. */
export const MAX_MAILS_PER_RUN = 200;
/** Calls to the AI in parallel (after the first one). */
export const CONCURRENCY = 5;

export type ProcessingDeps = {
  connector: MailConnector;
  classifier: Classifier;
  store: ProcessingStore;
  /** The addresses the user marked as personal. Without it, there are none. */
  senders?: Pick<SenderStore, "list">;
  now?: () => Date;
};

export type ProcessingResult = {
  /** Emails classified and saved in this run. */
  processed: number;
  /** Threads that left the inbox. */
  moved: number;
  /** Classified without high confidence or without a folder: they stayed in the inbox.
   *  Emails sent to a folder the user turned off are not counted here. */
  uncertain: number;
  /** Failed (for example, the AI did not answer): retried on the next run. */
  failed: number;
  /** Emails classified with high confidence, by folder. The interface translates the key. */
  byFolder: Partial<Record<FolderKey, number>>;
  /** The emails saved in this run, newest first, except those in a folder that is off. */
  mails: RunMail[];
};

/** What is needed from each email of the run to build the summary. */
export type RunMail = {
  mailId: string;
  sender: string;
  subject: string;
  folder: FolderKey | null;
  confidence: Confidence;
  ask: string;
  deadline: string | null;
  link: string;
};

type Action = "move" | "tag" | "none";

/**
 * Classifies the new inbox emails with AI and sorts them.
 * `language` is the PROFILE's: it sets the label names and the language of
 * "what it asks". Connection or configuration errors stop the run; an
 * error on one email only leaves it for the next run.
 */
export async function processInbox(
  userId: string,
  language: Language,
  { connector, classifier, store, senders, now = () => new Date() }: ProcessingDeps,
): Promise<ProcessingResult> {
  const folders = await ensureLabels(userId, language, connector, store);
  const pending = await toClassify(userId, connector, store, now());
  const result: ProcessingResult = {
    processed: 0,
    moved: 0,
    uncertain: 0,
    failed: 0,
    byFolder: {},
    mails: [],
  };
  if (pending.length === 0) return result;

  const protectedThreads = await store.protectedThreads(
    userId,
    pending.map((m) => m.threadId),
  );
  const forAi = folders.map(({ key, description }) => ({ key, description }));
  // A single read per run, not one per email.
  const personalSenders = new Set(
    (await senders?.list(userId))?.map((r) => r.email) ?? [],
  );

  const processNow = async (mail: Mail) => {
    const classification = applyPersonalSenders(
      await classifier.classify(prepareMail(mail), forAi, language),
      mail.from,
      personalSenders,
    );
    // An inactive folder is offered to the AI (the request stays the same) but
    // never applied: those emails are left untouched.
    const folder =
      folders.find((c) => c.key === classification.folder && c.active) ?? null;
    // The user turned this folder off: the email is left alone and kept out of the summary.
    const folderOff = folder === null && folders.some((c) => c.key === classification.folder);
    const action = decideAction(classification, folder, protectedThreads.has(mail.threadId));
    await applyAndSave(userId, mail, classification, folder, action, connector, store);
    return { classification, folder, action, folderOff };
  };

  // The first one goes alone: it writes the instructions cache, so the others
  // already read it. If they all went together, each one would pay for the full prompt.
  const [first, ...rest] = pending;
  const firstResult = await inParallel([first], 1, processNow);
  // If the first one already showed missing configuration or connection, there is no
  // point in trying the others.
  if (firstResult[0].status === "rejected" && abortsRun(firstResult[0].reason)) {
    throw firstResult[0].reason;
  }
  const results = [
    ...firstResult,
    ...(await inParallel(rest, CONCURRENCY, processNow)),
  ];

  results.forEach((r, i) => {
    if (r.status === "rejected") {
      if (abortsRun(r.reason)) throw r.reason;
      result.failed++;
      console.warn("[processing] failed", pending[i].id, r.reason);
      return;
    }
    const { classification, folder, action, folderOff } = r.value;
    const mail = pending[i];
    result.processed++;
    // Not uncertain and not in the summary: the user asked Inboxa to leave these alone.
    if (folderOff) return;
    result.mails.push({
      mailId: mail.id,
      sender: mail.from,
      subject: mail.subject,
      folder: folder?.key ?? null,
      confidence: classification.confidence,
      ask: classification.ask,
      deadline: classification.deadline,
      link: mail.link,
    });
    if (action === "move") result.moved++;
    if (folder === null || classification.confidence !== "high") {
      result.uncertain++;
    } else {
      result.byFolder[folder.key] = (result.byFolder[folder.key] ?? 0) + 1;
    }
  });
  return result;
}

/**
 * Creates the folders in the database and the labels at the provider. Done on
 * every run: that way a label deleted by hand is created again and all of them
 * are renamed if the profile language changed.
 */
async function ensureLabels(
  userId: string,
  language: Language,
  connector: MailConnector,
  store: ProcessingStore,
): Promise<StoredFolder[]> {
  const folders = await store.ensureFolders(userId);
  const result: StoredFolder[] = [];
  // One by one: the provider can clash if two labels are created at once.
  for (const folder of folders) {
    // Inactive folders keep their label as it is: Inboxa does not use it.
    if (!folder.active) {
      result.push(folder);
      continue;
    }
    const externalFolder = await connector.ensureFolder({
      id: folder.externalId,
      name: labelName(folder.key, language),
    });
    if (externalFolder.id !== folder.externalId) {
      await store.saveExternalId(folder.id, externalFolder.id);
    }
    result.push({ ...folder, externalId: externalFolder.id });
  }
  return result;
}

/** Emails in the window, the newest of each thread, without the ones already processed. */
async function toClassify(
  userId: string,
  connector: MailConnector,
  store: ProcessingStore,
  now: Date,
): Promise<Mail[]> {
  const since = new Date(now.getTime() - RECENT_WINDOW_HOURS * 3_600_000);
  const mails = await connector.listMailsSince(since, { limit: MAX_MAILS_PER_RUN });

  // The thread gets a single action: the newest message decides.
  const newestByThread = new Map<string, Mail>();
  for (const mail of mails) {
    const current = newestByThread.get(mail.threadId);
    if (!current || mail.date > current.date) newestByThread.set(mail.threadId, mail);
  }
  const candidates = [...newestByThread.values()].sort(
    (a, b) => b.date.getTime() - a.date.getTime(),
  );
  const alreadyProcessed = await store.alreadyProcessedIds(
    userId,
    candidates.map((m) => m.id),
  );
  return candidates.filter((m) => !alreadyProcessed.has(m.id));
}

/**
 * Only what is safe leaves the inbox: high confidence, in a folder that
 * does not stay in the inbox, and in a thread that never went through a folder that stays in the inbox.
 */
function decideAction(
  classification: Classification,
  folder: StoredFolder | null,
  threadIsProtected: boolean,
): Action {
  if (folder === null) return "none";
  const shouldMove =
    classification.confidence === "high" && !folder.staysInInbox && !threadIsProtected;
  return shouldMove ? "move" : "tag";
}

async function applyAndSave(
  userId: string,
  mail: Mail,
  classification: Classification,
  folder: StoredFolder | null,
  action: Action,
  connector: MailConnector,
  store: ProcessingStore,
) {
  // First the provider and then the record: if the provider fails, the email
  // is not saved and the next run retries it.
  if (folder?.externalId) {
    if (action === "move") {
      await connector.moveThreadToFolder(mail.threadId, folder.externalId);
    } else if (action === "tag") {
      await connector.tagThreadWithFolder(mail.threadId, folder.externalId);
    }
  }
  await store.saveProcessed(userId, {
    mailId: mail.id,
    threadId: mail.threadId,
    folderId: folder?.id ?? null,
    confidence: classification.confidence,
    ask: classification.ask,
    deadline: classification.deadline,
    moved: action === "move",
    sender: mail.from,
    subject: mail.subject,
    receivedAt: mail.date,
    link: mail.link,
  });
}

function abortsRun(error: unknown): boolean {
  return error instanceof MailConnectionError || error instanceof AiConfigurationError;
}

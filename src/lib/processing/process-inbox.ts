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

/** Solo se miran los mails de las últimas 72 h (ventana fija, sin cursor). */
export const RECENT_WINDOW_HOURS = 72;
/** Tope de mails por corrida: lo que exceda queda para la próxima. */
export const MAX_MAILS_PER_RUN = 200;
/** Llamadas a la IA en paralelo (después de la primera). */
export const CONCURRENCY = 5;

export type ProcessingDeps = {
  connector: MailConnector;
  classifier: Classifier;
  store: ProcessingStore;
  /** Las direcciones que el usuario marcó como personales. Sin él, no hay ninguna. */
  senders?: Pick<SenderStore, "list">;
  now?: () => Date;
};

export type ProcessingResult = {
  /** Mails clasificados y registrados en esta corrida. */
  processed: number;
  /** Conversaciones que salieron de la bandeja de entrada. */
  moved: number;
  /** Clasificados sin confianza alta o sin carpeta: quedaron en la bandeja. */
  uncertain: number;
  /** Fallaron (por ejemplo, la IA no respondió): se reintentan en la próxima corrida. */
  failed: number;
  /** Mails clasificados con confianza alta, por carpeta. La interfaz traduce la clave. */
  byFolder: Partial<Record<FolderKey, number>>;
  /** Los mails registrados en esta corrida, el más nuevo primero. */
  mails: RunMail[];
};

/** Lo que hace falta de cada mail de la corrida para armar el resumen. */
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

type Action = "mover" | "marcar" | "nada";

/**
 * Clasifica con IA los mails nuevos de la bandeja de entrada y los ordena.
 * `idioma` es el del PERFIL: define el nombre de las etiquetas y el idioma de
 * "qué pide". Errores de conexión o de configuración cortan la corrida; un
 * error en un mail solo lo deja para la próxima.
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
  // Una sola lectura por corrida, no una por mail.
  const personalSenders = new Set(
    (await senders?.list(userId))?.map((r) => r.email) ?? [],
  );

  const processNow = async (mail: Mail) => {
    const classification = applyPersonalSenders(
      await classifier.classify(prepareMail(mail), forAi, language),
      mail.from,
      personalSenders,
    );
    const folder = folders.find((c) => c.key === classification.folder) ?? null;
    const action = decideAction(classification, folder, protectedThreads.has(mail.threadId));
    await applyAndSave(userId, mail, classification, folder, action, connector, store);
    return { classification, folder, action };
  };

  // El primero va solo: escribe el caché de las instrucciones, así los demás
  // ya lo leen. Si fueran todos juntos, cada uno pagaría el prompt completo.
  const [first, ...rest] = pending;
  const firstResult = await inParallel([first], 1, processNow);
  // Si el primero ya mostró que falta configuración o conexión, no tiene
  // sentido intentar con los demás.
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
      console.warn("[procesamiento] falló", pending[i].id, r.reason);
      return;
    }
    const { classification, folder, action } = r.value;
    const mail = pending[i];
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
    result.processed++;
    if (action === "mover") result.moved++;
    if (folder === null || classification.confidence !== "alta") {
      result.uncertain++;
    } else {
      result.byFolder[folder.key] = (result.byFolder[folder.key] ?? 0) + 1;
    }
  });
  return result;
}

/**
 * Crea las carpetas en la base y las etiquetas en el proveedor. Se hace en
 * cada corrida: así se recrea una etiqueta borrada a mano y se renombran
 * todas si cambió el idioma del perfil.
 */
async function ensureLabels(
  userId: string,
  language: Language,
  connector: MailConnector,
  store: ProcessingStore,
): Promise<StoredFolder[]> {
  const folders = await store.ensureFolders(userId);
  const result: StoredFolder[] = [];
  // Una por una: el proveedor puede chocar si se crean dos etiquetas a la vez.
  for (const folder of folders) {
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

/** Mails de la ventana, el más nuevo de cada conversación, sin los ya procesados. */
async function toClassify(
  userId: string,
  connector: MailConnector,
  store: ProcessingStore,
  now: Date,
): Promise<Mail[]> {
  const since = new Date(now.getTime() - RECENT_WINDOW_HOURS * 3_600_000);
  const mails = await connector.listMailsSince(since, { limit: MAX_MAILS_PER_RUN });

  // La conversación recibe una sola acción: decide el mensaje más nuevo.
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
 * Solo sale de la bandeja lo que es seguro: confianza alta, en una carpeta que
 * no se queda en la bandeja, y en una conversación que nunca pasó por una carpeta que queda en la bandeja.
 */
function decideAction(
  classification: Classification,
  folder: StoredFolder | null,
  threadIsProtected: boolean,
): Action {
  if (folder === null) return "nada";
  const shouldMove =
    classification.confidence === "alta" && !folder.staysInInbox && !threadIsProtected;
  return shouldMove ? "mover" : "marcar";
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
  // Primero el proveedor y después el registro: si el proveedor falla, el mail
  // no queda registrado y la próxima corrida lo reintenta.
  if (folder?.externalId) {
    if (action === "mover") {
      await connector.moveThreadToFolder(mail.threadId, folder.externalId);
    } else if (action === "marcar") {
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
    moved: action === "mover",
    sender: mail.from,
    subject: mail.subject,
    receivedAt: mail.date,
  });
}

function abortsRun(error: unknown): boolean {
  return error instanceof MailConnectionError || error instanceof AiConfigurationError;
}

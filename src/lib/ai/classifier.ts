import type { Language } from "@/lib/i18n/languages";
import type { AiMail } from "./prepare-mail";

export type Confidence = "high" | "medium" | "low";

/** Lo que decide la IA sobre un mail. */
export type Classification = {
  /** Clave de la carpeta, o null si no se pudo clasificar (cuenta como dudoso). */
  folder: string | null;
  confidence: Confidence;
  /** Una línea con lo que pide el mail, en el idioma del perfil; vacía si no pide nada. */
  ask: string;
  /** El plazo, solo si el mail lo menciona. */
  deadline: string | null;
};

/** Lo que la IA necesita saber de cada carpeta. Sin el nombre: decide por clave. */
export type AiFolder = { key: string; description: string };

export interface Classifier {
  /** `idioma` es el idioma en el que se escriben `quePide` y `plazo`. */
  classify(
    mail: AiMail,
    folders: AiFolder[],
    language: Language,
  ): Promise<Classification>;
}

/**
 * La IA no está bien configurada: falta el modelo, o la API key falta, es
 * inválida o no tiene permiso. Reintentar no sirve: hay que arreglar el
 * servidor, así que la corrida se corta en vez de fallar mail por mail.
 */
export class AiConfigurationError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "AiConfigurationError";
  }
}

/** Clasificador de mentira para testear el núcleo sin llamar a la IA. */
export class FakeClassifier implements Classifier {
  readonly calls: AiMail[] = [];
  readonly languages: Language[] = [];

  constructor(
    private readonly respond: (
      mail: AiMail,
    ) => Classification | Promise<Classification>,
  ) {}

  async classify(mail: AiMail, _folders: AiFolder[], language: Language) {
    this.calls.push(mail);
    this.languages.push(language);
    return this.respond(mail);
  }
}

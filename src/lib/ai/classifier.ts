import type { Language } from "@/lib/i18n/languages";
import type { AiMail } from "./prepare-mail";

export type Confidence = "high" | "medium" | "low";

/** What the AI decides about an email. */
export type Classification = {
  /** The folder key, or null if it could not be classified (counts as uncertain). */
  folder: string | null;
  confidence: Confidence;
  /** One line with what the email asks for, in the profile language; empty if it asks for nothing. */
  ask: string;
  /** The deadline, only if the email mentions one. */
  deadline: string | null;
};

/** What the AI needs to know about each folder. No name: it decides by key. */
export type AiFolder = { key: string; description: string };

export interface Classifier {
  /** `language` is the language `ask` and `deadline` are written in. */
  classify(
    mail: AiMail,
    folders: AiFolder[],
    language: Language,
  ): Promise<Classification>;
}

/**
 * The AI is not configured properly: the model is missing, or the API key is
 * missing, invalid or not allowed. Retrying does not help: the server has to be
 * fixed, so the run stops instead of failing email by email.
 */
export class AiConfigurationError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "AiConfigurationError";
  }
}

/** Fake classifier to test the core without calling the AI. */
export class FakeClassifier implements Classifier {
  readonly calls: AiMail[] = [];
  readonly languages: Language[] = [];
  /** The folder keys each call received, in order. */
  readonly folderKeys: string[][] = [];

  constructor(
    private readonly respond: (
      mail: AiMail,
    ) => Classification | Promise<Classification>,
  ) {}

  async classify(mail: AiMail, folders: AiFolder[], language: Language) {
    this.calls.push(mail);
    this.folderKeys.push(folders.map((c) => c.key));
    this.languages.push(language);
    return this.respond(mail);
  }
}

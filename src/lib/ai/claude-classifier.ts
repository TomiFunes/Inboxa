import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import type { Language } from "@/lib/i18n/languages";
import {
  AiConfigurationError,
  type AiFolder,
  type Classification,
  type Classifier,
} from "./classifier";
import { instructions, mailAsText } from "./instructions";
import type { AiMail } from "./prepare-mail";
import {
  WIRE_CONFIDENCES,
  fromWireConfidence,
  fromWireFolderKey,
  toWireFolderKey,
} from "./wire";

/** Tokens used, split by how they are billed. */
export type TokenUsage = {
  input: number;
  cacheRead: number;
  cacheWrite: number;
  output: number;
};

const UNCERTAIN: Classification = { folder: null, confidence: "low", ask: "", deadline: null };

/**
 * Classifies with the Claude API, one call per email, with structured
 * output (the SDK validates the answer against a zod schema).
 */
export class ClaudeClassifier implements Classifier {
  private readonly model: string;
  private readonly client: Anthropic;
  /** Sum of every call of this instance (to measure the cost). */
  readonly tokenUsage: TokenUsage = { input: 0, cacheRead: 0, cacheWrite: 0, output: 0 };

  constructor({ model, client }: { model?: string; client?: Anthropic } = {}) {
    // The model is chosen by environment (there is no model ID in the code)
    // so Opus and Haiku can be compared without changing anything.
    const chosen = model ?? process.env.CLAUDE_CLASSIFICATION_MODEL;
    if (!chosen) {
      throw new AiConfigurationError(
        "Missing CLAUDE_CLASSIFICATION_MODEL (it used to be called CLAUDE_MODELO_CLASIFICACION; see .env.example).",
      );
    }
    this.model = chosen;
    // Without options, the SDK reads ANTHROPIC_API_KEY from the environment.
    this.client = client ?? new Anthropic();
  }

  async classify(
    mail: AiMail,
    folders: AiFolder[],
    language: Language,
  ): Promise<Classification> {
    // Claude sees the folders with their wire keys (see wire.ts).
    const wireFolders = folders.map((c) => ({ ...c, key: toWireFolderKey(c.key) }));
    const wireKeys = wireFolders.map((c) => c.key);
    // The enum is built from this call's folders: that way the API can only
    // return keys that exist.
    // The schema keys are strings on purpose: they are part of what Claude
    // sees, so renaming the code must not rename them.
    const schema = z.object({
      "carpeta": z.enum(wireKeys as [string, ...string[]]),
      "confianza": z.enum(WIRE_CONFIDENCES),
      "quePide": z.string(),
      "plazo": z.string().nullable(),
    });

    let response;
    try {
      response = await this.client.messages.parse({
        model: this.model,
        max_tokens: 2000,
        system: [
          {
            type: "text",
            text: instructions(wireFolders, language),
            // The instructions are the same for every email: with the cache,
            // from the second email on they are billed at a fraction of the price.
            cache_control: { type: "ephemeral" },
          },
        ],
        messages: [{ role: "user", content: mailAsText(mail) }],
        // Classifying does not need much thinking: less effort, fewer tokens.
        output_config: { effort: "low", format: zodOutputFormat(schema) },
      });
    } catch (error) {
      if (
        error instanceof Anthropic.AuthenticationError ||
        error instanceof Anthropic.PermissionDeniedError ||
        error instanceof Anthropic.CredentialsError
      ) {
        throw new AiConfigurationError(
          "The Claude API rejected the credential (check ANTHROPIC_API_KEY).",
          { cause: error },
        );
      }
      throw error;
    }

    const { usage } = response;
    this.tokenUsage.input += usage.input_tokens;
    this.tokenUsage.cacheRead += usage.cache_read_input_tokens ?? 0;
    this.tokenUsage.cacheWrite += usage.cache_creation_input_tokens ?? 0;
    this.tokenUsage.output += usage.output_tokens;
    console.info(
      "[ai] cache:",
      usage.cache_read_input_tokens ?? 0,
      "tokens read,",
      usage.cache_creation_input_tokens ?? 0,
      "written,",
      usage.input_tokens,
      "uncached",
    );

    // Cut-off or refused answer: better to leave the email in the inbox.
    if (response.stop_reason === "refusal" || response.stop_reason === "max_tokens") {
      return { ...UNCERTAIN };
    }
    const output = response.parsed_output;
    if (!output || !wireKeys.includes(output["carpeta"])) return { ...UNCERTAIN };
    return {
      folder: fromWireFolderKey(output["carpeta"]),
      confidence: fromWireConfidence(output["confianza"]),
      ask: output["quePide"],
      deadline: output["plazo"],
    };
  }
}

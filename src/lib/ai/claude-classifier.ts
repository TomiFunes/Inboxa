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

/** Tokens usados, separados por cómo se cobran. */
export type TokenUsage = {
  input: number;
  cacheRead: number;
  cacheWrite: number;
  output: number;
};

const UNCERTAIN: Classification = { folder: null, confidence: "low", ask: "", deadline: null };

/**
 * Clasifica con la API de Claude, una llamada por mail, con salida
 * estructurada (el SDK valida la respuesta contra un esquema de zod).
 */
export class ClaudeClassifier implements Classifier {
  private readonly model: string;
  private readonly client: Anthropic;
  /** Suma de todas las llamadas de esta instancia (para medir el costo). */
  readonly tokenUsage: TokenUsage = { input: 0, cacheRead: 0, cacheWrite: 0, output: 0 };

  constructor({ model, client }: { model?: string; client?: Anthropic } = {}) {
    // El modelo se elige por entorno (no hay ningún ID de modelo en el código)
    // para poder comparar Opus y Haiku sin tocar nada.
    const chosen = model ?? process.env.CLAUDE_CLASSIFICATION_MODEL;
    if (!chosen) {
      throw new AiConfigurationError(
        "Missing CLAUDE_CLASSIFICATION_MODEL (it used to be called CLAUDE_MODELO_CLASIFICACION; see .env.example).",
      );
    }
    this.model = chosen;
    // Sin opciones, el SDK lee ANTHROPIC_API_KEY del entorno.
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
    // El enum se arma con las carpetas de esta llamada: así la API solo puede
    // devolver claves que existen.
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
            // Las instrucciones son iguales para todos los mails: con caché,
            // desde el segundo mail se cobran a una fracción del precio.
            cache_control: { type: "ephemeral" },
          },
        ],
        messages: [{ role: "user", content: mailAsText(mail) }],
        // Clasificar no necesita pensar mucho: menos effort, menos tokens.
        output_config: { effort: "low", format: zodOutputFormat(schema) },
      });
    } catch (error) {
      if (
        error instanceof Anthropic.AuthenticationError ||
        error instanceof Anthropic.PermissionDeniedError ||
        error instanceof Anthropic.CredentialsError
      ) {
        throw new AiConfigurationError(
          "La API de Claude rechazó la credencial (revisá ANTHROPIC_API_KEY).",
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
      "[ia] caché:",
      usage.cache_read_input_tokens ?? 0,
      "tokens leídos,",
      usage.cache_creation_input_tokens ?? 0,
      "escritos,",
      usage.input_tokens,
      "sin caché",
    );

    // Respuesta cortada o rechazada: mejor dejar el mail en la bandeja.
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

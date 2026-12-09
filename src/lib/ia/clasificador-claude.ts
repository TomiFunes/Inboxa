import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import type { Idioma } from "@/lib/idioma/idiomas";
import {
  ErrorDeConfiguracionIA,
  type CarpetaParaIA,
  type Clasificacion,
  type Clasificador,
} from "./clasificador";
import { instrucciones, mailComoTexto } from "./instrucciones";
import type { MailParaIA } from "./preparar-mail";

/** Tokens usados, separados por cómo se cobran. */
export type ConsumoTokens = {
  entrada: number;
  cacheLeida: number;
  cacheEscrita: number;
  salida: number;
};

const DUDOSO: Clasificacion = { carpeta: null, confianza: "baja", quePide: "", plazo: null };

/**
 * Clasifica con la API de Claude, una llamada por mail, con salida
 * estructurada (el SDK valida la respuesta contra un esquema de zod).
 */
export class ClasificadorClaude implements Clasificador {
  private readonly modelo: string;
  private readonly cliente: Anthropic;
  /** Suma de todas las llamadas de esta instancia (para medir el costo). */
  readonly consumo: ConsumoTokens = { entrada: 0, cacheLeida: 0, cacheEscrita: 0, salida: 0 };

  constructor({ modelo, cliente }: { modelo?: string; cliente?: Anthropic } = {}) {
    // El modelo se elige por entorno (no hay ningún ID de modelo en el código)
    // para poder comparar Opus y Haiku sin tocar nada.
    const elegido = modelo ?? process.env.CLAUDE_MODELO_CLASIFICACION;
    if (!elegido) {
      throw new ErrorDeConfiguracionIA(
        "Falta la variable de entorno CLAUDE_MODELO_CLASIFICACION (ver .env.example).",
      );
    }
    this.modelo = elegido;
    // Sin opciones, el SDK lee ANTHROPIC_API_KEY del entorno.
    this.cliente = cliente ?? new Anthropic();
  }

  async clasificar(
    mail: MailParaIA,
    carpetas: CarpetaParaIA[],
    idioma: Idioma,
  ): Promise<Clasificacion> {
    const claves = carpetas.map((c) => c.clave);
    // El enum se arma con las carpetas de esta llamada: así la API solo puede
    // devolver claves que existen.
    // The schema keys are strings on purpose: they are part of what Claude
    // sees, so renaming the code must not rename them.
    const esquema = z.object({
      "carpeta": z.enum(claves as [string, ...string[]]),
      "confianza": z.enum(["alta", "media", "baja"]),
      "quePide": z.string(),
      "plazo": z.string().nullable(),
    });

    let respuesta;
    try {
      respuesta = await this.cliente.messages.parse({
        model: this.modelo,
        max_tokens: 2000,
        system: [
          {
            type: "text",
            text: instrucciones(carpetas, idioma),
            // Las instrucciones son iguales para todos los mails: con caché,
            // desde el segundo mail se cobran a una fracción del precio.
            cache_control: { type: "ephemeral" },
          },
        ],
        messages: [{ role: "user", content: mailComoTexto(mail) }],
        // Clasificar no necesita pensar mucho: menos effort, menos tokens.
        output_config: { effort: "low", format: zodOutputFormat(esquema) },
      });
    } catch (error) {
      if (
        error instanceof Anthropic.AuthenticationError ||
        error instanceof Anthropic.PermissionDeniedError ||
        error instanceof Anthropic.CredentialsError
      ) {
        throw new ErrorDeConfiguracionIA(
          "La API de Claude rechazó la credencial (revisá ANTHROPIC_API_KEY).",
          { cause: error },
        );
      }
      throw error;
    }

    const { usage } = respuesta;
    this.consumo.entrada += usage.input_tokens;
    this.consumo.cacheLeida += usage.cache_read_input_tokens ?? 0;
    this.consumo.cacheEscrita += usage.cache_creation_input_tokens ?? 0;
    this.consumo.salida += usage.output_tokens;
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
    if (respuesta.stop_reason === "refusal" || respuesta.stop_reason === "max_tokens") {
      return { ...DUDOSO };
    }
    const salida = respuesta.parsed_output;
    if (!salida || !claves.includes(salida["carpeta"])) return { ...DUDOSO };
    return {
      carpeta: salida["carpeta"],
      confianza: salida["confianza"],
      quePide: salida["quePide"],
      plazo: salida["plazo"],
    };
  }
}

import Anthropic from "@anthropic-ai/sdk";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { CarpetaParaIA } from "./clasificador";
import { ErrorDeConfiguracionIA } from "./clasificador";
import { ClasificadorClaude } from "./clasificador-claude";
import type { MailParaIA } from "./preparar-mail";

const carpetas: CarpetaParaIA[] = [
  { clave: "administracion", descripcion: "facturas, pagos, RR. HH." },
  { clave: "newsletters", descripcion: "boletines y promociones" },
];

const mail = (asunto: string, cuerpo = "Te adjunto la factura de noviembre."): MailParaIA => ({
  de: "Ana <ana@empresa.com>",
  asunto,
  fecha: new Date("2026-12-07T08:00:00Z"),
  cuerpo,
});

type Pedido = Record<string, unknown> & {
  system: { type: string; text: string; cache_control?: unknown }[];
  messages: { role: string; content: string }[];
};

/** Cliente falso: guarda los pedidos y responde lo que le digamos. */
function clienteFalso(respuesta: () => unknown) {
  const pedidos: Pedido[] = [];
  const cliente = {
    messages: {
      parse: vi.fn(async (pedido: Pedido) => {
        pedidos.push(pedido);
        return respuesta();
      }),
    },
  };
  return { cliente: cliente as unknown as Anthropic, pedidos };
}

const respuesta = (parsed_output: unknown, stop_reason = "end_turn") => ({
  parsed_output,
  stop_reason,
  usage: { input_tokens: 10, output_tokens: 5, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 },
});

const VALIDA = {
  carpeta: "administracion",
  confianza: "alta",
  quePide: "Pagar la factura",
  plazo: "15/12",
};
const DUDOSO = { carpeta: null, confianza: "baja", quePide: "", plazo: null };

beforeEach(() => {
  vi.stubEnv("CLAUDE_MODELO_CLASIFICACION", "modelo-x");
  vi.spyOn(console, "info").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("ClasificadorClaude", () => {
  test("usa el modelo de la variable de entorno", async () => {
    const { cliente, pedidos } = clienteFalso(() => respuesta(VALIDA));
    await new ClasificadorClaude({ cliente }).clasificar(mail("Factura"), carpetas, "es");
    expect(pedidos[0].model).toBe("modelo-x");
  });

  test("sin variable de entorno lanza ErrorDeConfiguracionIA", () => {
    vi.stubEnv("CLAUDE_MODELO_CLASIFICACION", "");
    const { cliente } = clienteFalso(() => respuesta(VALIDA));
    expect(() => new ClasificadorClaude({ cliente })).toThrow(ErrorDeConfiguracionIA);
    expect(() => new ClasificadorClaude({ cliente })).toThrow(/CLAUDE_MODELO_CLASIFICACION/);
  });

  test("el error por falta de modelo remite a .env.example, sin IDs de modelo", () => {
    vi.stubEnv("CLAUDE_MODELO_CLASIFICACION", "");
    const { cliente } = clienteFalso(() => respuesta(VALIDA));
    expect(() => new ClasificadorClaude({ cliente })).toThrow(/.env.example/);
    expect(() => new ClasificadorClaude({ cliente })).not.toThrow(/claude-/);
  });

  test("pide effort low y no manda thinking ni temperature", async () => {
    const { cliente, pedidos } = clienteFalso(() => respuesta(VALIDA));
    await new ClasificadorClaude({ cliente }).clasificar(mail("Factura"), carpetas, "es");
    expect(pedidos[0].output_config).toMatchObject({ effort: "low" });
    expect(pedidos[0]).not.toHaveProperty("thinking");
    expect(pedidos[0]).not.toHaveProperty("temperature");
  });

  test("las instrucciones van en system con cache_control y el mail en el mensaje", async () => {
    const { cliente, pedidos } = clienteFalso(() => respuesta(VALIDA));
    await new ClasificadorClaude({ cliente }).clasificar(
      mail("Factura noviembre", "Cuerpo único 123"),
      carpetas,
      "es",
    );
    const { system, messages } = pedidos[0];
    expect(system[0].cache_control).toEqual({ type: "ephemeral" });
    expect(system[0].text).toContain("administracion");
    expect(system[0].text).toContain("facturas, pagos, RR. HH.");
    expect(system[0].text).toContain("newsletters");
    expect(messages).toHaveLength(1);
    expect(messages[0].role).toBe("user");
    expect(messages[0].content).toContain("Factura noviembre");
    expect(messages[0].content).toContain("Cuerpo único 123");
    expect(system[0].text).not.toContain("Cuerpo único 123");
  });

  test("el system no cambia entre mails", async () => {
    const { cliente, pedidos } = clienteFalso(() => respuesta(VALIDA));
    const clasificador = new ClasificadorClaude({ cliente });
    await clasificador.clasificar(mail("Uno", "a"), carpetas, "en");
    await clasificador.clasificar(mail("Dos", "b"), carpetas, "en");
    expect(pedidos[1].system).toEqual(pedidos[0].system);
  });

  test("pide quePide y plazo en el idioma del usuario", async () => {
    const { cliente, pedidos } = clienteFalso(() => respuesta(VALIDA));
    const clasificador = new ClasificadorClaude({ cliente });
    await clasificador.clasificar(mail("Uno"), carpetas, "en");
    await clasificador.clasificar(mail("Uno"), carpetas, "es");
    expect(pedidos[0].system[0].text).toContain("in English");
    expect(pedidos[1].system[0].text).toContain("en español");
  });

  test("devuelve la clasificación parseada", async () => {
    const { cliente } = clienteFalso(() => respuesta(VALIDA));
    expect(
      await new ClasificadorClaude({ cliente }).clasificar(mail("Factura"), carpetas, "es"),
    ).toEqual(VALIDA);
  });

  test("una clave inventada se trata como dudosa", async () => {
    const { cliente } = clienteFalso(() =>
      respuesta({ ...VALIDA, carpeta: "inventada" }),
    );
    expect(
      await new ClasificadorClaude({ cliente }).clasificar(mail("X"), carpetas, "es"),
    ).toEqual(DUDOSO);
  });

  test.each([
    ["refusal", respuesta(VALIDA, "refusal")],
    ["max_tokens", respuesta(VALIDA, "max_tokens")],
    ["parsed_output null", respuesta(null)],
  ])("%s → dudoso", async (_caso, r) => {
    const { cliente } = clienteFalso(() => r);
    expect(
      await new ClasificadorClaude({ cliente }).clasificar(mail("X"), carpetas, "es"),
    ).toEqual(DUDOSO);
  });

  test("AuthenticationError y PermissionDeniedError se convierten en ErrorDeConfiguracionIA", async () => {
    for (const error of [
      new Anthropic.AuthenticationError(401, undefined, "clave inválida", new Headers()),
      new Anthropic.PermissionDeniedError(403, undefined, "sin permiso", new Headers()),
      new Anthropic.CredentialsError("sin credenciales"),
    ]) {
      const { cliente } = clienteFalso(() => {
        throw error;
      });
      await expect(
        new ClasificadorClaude({ cliente }).clasificar(mail("X"), carpetas, "es"),
      ).rejects.toBeInstanceOf(ErrorDeConfiguracionIA);
    }
  });

  test("cualquier otro error se relanza tal cual", async () => {
    const error = new Anthropic.RateLimitError(429, undefined, "despacio", new Headers());
    const { cliente } = clienteFalso(() => {
      throw error;
    });
    await expect(
      new ClasificadorClaude({ cliente }).clasificar(mail("X"), carpetas, "es"),
    ).rejects.toBe(error);
  });
});

describe("consumo de tokens", () => {
  test("acumula los tokens de todas las llamadas; null en caché cuenta como 0", async () => {
    const usos = [
      { input_tokens: 10, output_tokens: 5, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 },
      { input_tokens: 10, output_tokens: 5, cache_read_input_tokens: 900, cache_creation_input_tokens: null },
    ];
    let llamada = 0;
    const { cliente } = clienteFalso(() => ({
      parsed_output: VALIDA,
      stop_reason: "end_turn",
      usage: usos[llamada++],
    }));
    const clasificador = new ClasificadorClaude({ cliente });

    expect(clasificador.consumo).toEqual({ entrada: 0, cacheLeida: 0, cacheEscrita: 0, salida: 0 });
    await clasificador.clasificar(mail("Factura"), carpetas, "es");
    await clasificador.clasificar(mail("Factura 2"), carpetas, "es");

    expect(clasificador.consumo).toEqual({ entrada: 20, cacheLeida: 900, cacheEscrita: 0, salida: 10 });
  });
});

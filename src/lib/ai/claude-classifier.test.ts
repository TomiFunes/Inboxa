import Anthropic from "@anthropic-ai/sdk";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { AiFolder } from "./classifier";
import { AiConfigurationError } from "./classifier";
import { ClaudeClassifier } from "./claude-classifier";
import type { AiMail } from "./prepare-mail";

const folders: AiFolder[] = [
  { key: "admin", description: "facturas, pagos, RR. HH." },
  { key: "newsletters", description: "boletines y promociones" },
];

const mail = (subject: string, body = "Te adjunto la factura de noviembre."): AiMail => ({
  from: "Ana <ana@empresa.com>",
  subject,
  date: new Date("2026-12-07T08:00:00Z"),
  body,
});

type CapturedRequest = Record<string, unknown> & {
  system: { type: string; text: string; cache_control?: unknown }[];
  messages: { role: string; content: string }[];
};

/** Fake client: stores the requests and answers whatever we tell it. */
function fakeClient(response: () => unknown) {
  const requests: CapturedRequest[] = [];
  const client = {
    messages: {
      parse: vi.fn(async (request: CapturedRequest) => {
        requests.push(request);
        return response();
      }),
    },
  };
  return { client: client as unknown as Anthropic, requests };
}

const response = (parsed_output: unknown, stop_reason = "end_turn") => ({
  parsed_output,
  stop_reason,
  usage: { input_tokens: 10, output_tokens: 5, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 },
});

// What Claude answers: the wire keys are pinned (see wire.ts).
const VALID_WIRE = {
  "carpeta": "administracion",
  "confianza": "alta",
  "quePide": "Pagar la factura",
  "plazo": "15/12",
};
// What the classifier returns.
const VALID = {
  folder: "admin",
  confidence: "high",
  ask: "Pagar la factura",
  deadline: "15/12",
};
const UNCERTAIN = { folder: null, confidence: "low", ask: "", deadline: null };

beforeEach(() => {
  vi.stubEnv("CLAUDE_CLASSIFICATION_MODEL", "modelo-x");
  vi.spyOn(console, "info").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("ClaudeClassifier", () => {
  test("uses the model from the environment variable", async () => {
    const { client, requests } = fakeClient(() => response(VALID_WIRE));
    await new ClaudeClassifier({ client }).classify(mail("Factura"), folders, "es");
    expect(requests[0].model).toBe("modelo-x");
  });

  test("without the environment variable it throws AiConfigurationError", () => {
    vi.stubEnv("CLAUDE_CLASSIFICATION_MODEL", "");
    const { client } = fakeClient(() => response(VALID_WIRE));
    expect(() => new ClaudeClassifier({ client })).toThrow(AiConfigurationError);
    expect(() => new ClaudeClassifier({ client })).toThrow(/CLAUDE_CLASSIFICATION_MODEL/);
  });

  test("the missing-model error points to .env.example, with no model IDs", () => {
    vi.stubEnv("CLAUDE_CLASSIFICATION_MODEL", "");
    const { client } = fakeClient(() => response(VALID_WIRE));
    expect(() => new ClaudeClassifier({ client })).toThrow(/.env.example/);
    expect(() => new ClaudeClassifier({ client })).not.toThrow(/claude-/);
  });

  test("asks for low effort and sends neither thinking nor temperature", async () => {
    const { client, requests } = fakeClient(() => response(VALID_WIRE));
    await new ClaudeClassifier({ client }).classify(mail("Factura"), folders, "es");
    expect(requests[0].output_config).toMatchObject({ effort: "low" });
    expect(requests[0]).not.toHaveProperty("thinking");
    expect(requests[0]).not.toHaveProperty("temperature");
  });

  test("the instructions go in system with cache_control and the email in the message", async () => {
    const { client, requests } = fakeClient(() => response(VALID_WIRE));
    await new ClaudeClassifier({ client }).classify(
      mail("Factura noviembre", "Cuerpo único 123"),
      folders,
      "es",
    );
    const { system, messages } = requests[0];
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

  test("the system prompt does not change between emails", async () => {
    const { client, requests } = fakeClient(() => response(VALID_WIRE));
    const classifier = new ClaudeClassifier({ client });
    await classifier.classify(mail("Uno", "a"), folders, "en");
    await classifier.classify(mail("Dos", "b"), folders, "en");
    expect(requests[1].system).toEqual(requests[0].system);
  });

  test("asks for quePide and plazo in the user's language", async () => {
    const { client, requests } = fakeClient(() => response(VALID_WIRE));
    const classifier = new ClaudeClassifier({ client });
    await classifier.classify(mail("Uno"), folders, "en");
    await classifier.classify(mail("Uno"), folders, "es");
    expect(requests[0].system[0].text).toContain("in English");
    expect(requests[1].system[0].text).toContain("en español");
  });

  test("returns the parsed classification", async () => {
    const { client } = fakeClient(() => response(VALID_WIRE));
    expect(
      await new ClaudeClassifier({ client }).classify(mail("Factura"), folders, "es"),
    ).toEqual(VALID);
  });

  test("a made-up key is treated as uncertain", async () => {
    const { client } = fakeClient(() =>
      response({ ...VALID_WIRE, "carpeta": "inventada" }),
    );
    expect(
      await new ClaudeClassifier({ client }).classify(mail("X"), folders, "es"),
    ).toEqual(UNCERTAIN);
  });

  test("explains the renamed model variable", () => {
    vi.stubEnv("CLAUDE_CLASSIFICATION_MODEL", "");
    // The old name is not read anymore, even when it is still set.
    vi.stubEnv("CLAUDE_MODELO_CLASIFICACION", "modelo-viejo");
    const { client } = fakeClient(() => response(VALID_WIRE));
    expect(() => new ClaudeClassifier({ client })).toThrow(/CLAUDE_CLASSIFICATION_MODEL/);
    expect(() => new ClaudeClassifier({ client })).toThrow(/CLAUDE_MODELO_CLASIFICACION/);
  });

  test("maps every wire answer", async () => {
    const keys = [
      ["action_required", "requiere_accion"],
      ["to_reply", "por_responder"],
      ["fyi", "informativo"],
      ["admin", "administracion"],
      ["notifications", "notificaciones"],
      ["newsletters", "newsletters"],
      ["personal", "personal"],
    ] as const;
    const confidences = [
      ["high", "alta"],
      ["medium", "media"],
      ["low", "baja"],
    ] as const;
    const all: AiFolder[] = keys.map(([key]) => ({ key, description: "d" }));
    for (const [key, wireKey] of keys) {
      for (const [confidence, wireConfidence] of confidences) {
        const { client } = fakeClient(() =>
          response({ "carpeta": wireKey, "confianza": wireConfidence, "quePide": "a", "plazo": "p" }),
        );
        expect(await new ClaudeClassifier({ client }).classify(mail("X"), all, "es")).toEqual({
          folder: key,
          confidence,
          ask: "a",
          deadline: "p",
        });
      }
    }
  });

  test("a wire key outside the requested folders is uncertain", async () => {
    const { client } = fakeClient(() => response({ ...VALID_WIRE, "carpeta": "personal" }));
    expect(
      await new ClaudeClassifier({ client }).classify(mail("X"), folders, "es"),
    ).toEqual({ folder: null, confidence: "low", ask: "", deadline: null });
  });

  test.each([
    ["refusal", response(VALID_WIRE, "refusal")],
    ["max_tokens", response(VALID_WIRE, "max_tokens")],
    ["parsed_output null", response(null)],
  ])("%s → uncertain", async (_evalCase, r) => {
    const { client } = fakeClient(() => r);
    expect(
      await new ClaudeClassifier({ client }).classify(mail("X"), folders, "es"),
    ).toEqual(UNCERTAIN);
  });

  test("AuthenticationError and PermissionDeniedError become AiConfigurationError", async () => {
    for (const error of [
      new Anthropic.AuthenticationError(401, undefined, "invalid key", new Headers()),
      new Anthropic.PermissionDeniedError(403, undefined, "no permission", new Headers()),
      new Anthropic.CredentialsError("no credentials"),
    ]) {
      const { client } = fakeClient(() => {
        throw error;
      });
      await expect(
        new ClaudeClassifier({ client }).classify(mail("X"), folders, "es"),
      ).rejects.toBeInstanceOf(AiConfigurationError);
    }
  });

  test("any other error is rethrown as it is", async () => {
    const error = new Anthropic.RateLimitError(429, undefined, "slow down", new Headers());
    const { client } = fakeClient(() => {
      throw error;
    });
    await expect(
      new ClaudeClassifier({ client }).classify(mail("X"), folders, "es"),
    ).rejects.toBe(error);
  });
});

describe("token usage", () => {
  test("adds up the tokens of every call; null cache counts as 0", async () => {
    const uses = [
      { input_tokens: 10, output_tokens: 5, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 },
      { input_tokens: 10, output_tokens: 5, cache_read_input_tokens: 900, cache_creation_input_tokens: null },
    ];
    let call = 0;
    const { client } = fakeClient(() => ({
      parsed_output: VALID_WIRE,
      stop_reason: "end_turn",
      usage: uses[call++],
    }));
    const classifier = new ClaudeClassifier({ client });

    expect(classifier.tokenUsage).toEqual({ input: 0, cacheRead: 0, cacheWrite: 0, output: 0 });
    await classifier.classify(mail("Factura"), folders, "es");
    await classifier.classify(mail("Factura 2"), folders, "es");

    expect(classifier.tokenUsage).toEqual({ input: 20, cacheRead: 900, cacheWrite: 0, output: 10 });
  });
});

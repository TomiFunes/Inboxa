// Golden: the exact request Inboxa sends to Claude. It must not change by a
// single byte unless the prompt is changed on purpose (and evaluated again).
import type Anthropic from "@anthropic-ai/sdk";
import { expect, it, vi } from "vitest";
import { ClasificadorClaude } from "@/lib/ia/clasificador-claude";
import { LARGO_MAXIMO_CUERPO, prepararMail } from "@/lib/ia/preparar-mail";
import { descripcionDe } from "@/lib/procesamiento/almacen";
import { CARPETAS_POR_DEFECTO } from "@/lib/procesamiento/carpetas";
import { sampleMail } from "./fixtures";

/** One mail per case the prompt content depends on. */
const MAILS = [
  sampleMail({
    cuerpoTexto:
      "Hola Tomás,\n> esto es una cita suelta\n¿Podés aprobar el presupuesto antes del viernes?\n\n" +
      "El lun, 1 dic 2026 a las 10:00, Juan <juan@ejemplo.com> escribió:\n> mensaje anterior\n-- \nAna",
  }),
  sampleMail({ id: "m2", hiloId: "t2", asunto: "", cuerpoTexto: "" }),
  sampleMail({ id: "m3", hiloId: "t3", cuerpoTexto: "x".repeat(LARGO_MAXIMO_CUERPO + 100) }),
];

it.each(["es", "en"] as const)("request sent to Claude (%s)", async (language) => {
  vi.spyOn(console, "info").mockImplementation(() => {});
  const calls: unknown[] = [];
  const client = {
    messages: {
      parse: async (params: unknown) => {
        calls.push(params);
        return {
          parsed_output: { carpeta: "requiere_accion", confianza: "alta", quePide: "x", plazo: null },
          stop_reason: "end_turn",
          usage: { input_tokens: 1, output_tokens: 1, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 },
        };
      },
    },
  } as unknown as Anthropic;
  const folders = CARPETAS_POR_DEFECTO.map((c) => ({ clave: c.clave, descripcion: descripcionDe(c.clave) }));
  const classifier = new ClasificadorClaude({ modelo: "golden-model", cliente: client });

  for (const mail of MAILS) await classifier.clasificar(prepararMail(mail), folders, language);

  await expect(JSON.stringify(calls, null, 2) + "\n").toMatchFileSnapshot(
    `./snapshots/claude-request.${language}.json`,
  );
});

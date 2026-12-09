import { describe, expect, test } from "vitest";
import type { Mail } from "@/lib/mail/types";
import {
  buildEvalFile,
  EvalFileError,
  readEvalFile,
  selectForEvaluation,
} from "./eval-file";

const mail = (id: string, hour: number, options: Partial<Mail> = {}): Mail => ({
  id,
  threadId: `h-${id}`,
  from: "Ana <ana@x.com>",
  subject: `Asunto ${id}`,
  date: new Date(Date.UTC(2026, 11, 8, hour)),
  snippet: "",
  bodyText: `Cuerpo ${id}`,
  folders: ["INBOX"],
  link: `https://correo.test/${id}`,
  ...options,
});

describe("seleccionarParaEvaluar", () => {
  test("se queda con el más nuevo de cada conversación, los más nuevos primero", () => {
    const selected = selectForEvaluation(
      [
        mail("viejo", 8, { threadId: "h1" }),
        mail("nuevo", 10, { threadId: "h1" }),
        mail("otro", 9),
      ],
      new Set(),
      10,
    );
    expect(selected.map((m) => m.id)).toEqual(["nuevo", "otro"]);
  });

  test("excluye los ids indicados (los resúmenes de Inboxa)", () => {
    const selected = selectForEvaluation([mail("a", 8), mail("resumen", 9)], new Set(["resumen"]), 10);
    expect(selected.map((m) => m.id)).toEqual(["a"]);
  });

  test("respeta la cantidad", () => {
    const selected = selectForEvaluation([mail("a", 8), mail("b", 9), mail("c", 10)], new Set(), 2);
    expect(selected.map((m) => m.id)).toEqual(["c", "b"]);
  });
});

describe("armarArchivo", () => {
  test("trae las carpetas con su descripción y cada mail sin etiquetar", () => {
    const evalFile = buildEvalFile([mail("a", 8)]);

    expect(evalFile.folders.map((c) => c.key)).toEqual([
      "requiere_accion",
      "por_responder",
      "informativo",
      "administracion",
      "notificaciones",
      "newsletters",
      "personal",
    ]);
    expect(evalFile.folders[3].description).toContain("facturas");
    expect(evalFile.mails).toEqual([
      {
        id: "a",
        from: "Ana <ana@x.com>",
        subject: "Asunto a",
        date: "2026-12-08T08:00:00.000Z",
        body: "Cuerpo a",
        expectedFolder: null,
      },
    ]);
  });

  test("el cuerpo es lo que vería la IA: sin la respuesta citada", () => {
    const evalFile = buildEvalFile([
      mail("a", 8, { bodyText: "Dale, nos vemos.\n\nEl lun, Ana escribió:\n> hola" }),
    ]);
    expect(evalFile.mails[0].body).toBe("Dale, nos vemos.");
  });
});

describe("leerArchivo", () => {
  const evalFile = (mails: unknown) =>
    JSON.stringify({ ...buildEvalFile([]), mails });
  const evaluated = (id: string, expectedFolder: string | null) => ({
    id,
    from: "Ana <ana@x.com>",
    subject: `Asunto ${id}`,
    date: "2026-12-08T08:00:00.000Z",
    body: "Hola",
    expectedFolder,
  });

  test("separa los etiquetados y cuenta los que faltan", () => {
    const { cases, unlabeled } = readEvalFile(
      evalFile([evaluated("m1", "newsletters"), evaluated("m2", null), evaluated("m3", "personal")]),
    );
    expect(cases.map((c) => [c.id, c.expectedFolder])).toEqual([
      ["m1", "newsletters"],
      ["m3", "personal"],
    ]);
    expect(unlabeled).toBe(1);
  });

  test("un JSON roto da un error que lo dice", () => {
    expect(() => readEvalFile("{ mails: [")).toThrow(EvalFileError);
    expect(() => readEvalFile("{ mails: [")).toThrow(/JSON/);
  });

  test("sin la lista de mails, error", () => {
    expect(() => readEvalFile(JSON.stringify({ folders: [] }))).toThrow(EvalFileError);
  });

  test("un campo que falta dice en qué mail, con su id", () => {
    const noFolder: Partial<ReturnType<typeof evaluated>> = evaluated("m4", "newsletters");
    delete noFolder.expectedFolder;
    const read = () => readEvalFile(evalFile([evaluated("m1", null), noFolder]));
    expect(read).toThrow(EvalFileError);
    expect(read).toThrow(/mail #2/);
    expect(read).toThrow(/m4/);
    expect(read).toThrow(/expectedFolder/);
  });

  test("una fecha inválida se rechaza al leer, no como falla de la API", () => {
    const read = () =>
      readEvalFile(evalFile([{ ...evaluated("m5", "newsletters"), date: "ayer" }]));
    expect(read).toThrow(EvalFileError);
    expect(read).toThrow(/m5/);
    expect(read).toThrow(/fecha/);
  });

  test("una carpeta inválida dice en qué mail está y cuáles valen", () => {
    const read = () => readEvalFile(evalFile([evaluated("m7", "facturas")]));
    expect(read).toThrow(EvalFileError);
    expect(read).toThrow(/m7/);
    expect(read).toThrow(/facturas/);
    expect(read).toThrow(/requiere_accion/);
  });
});

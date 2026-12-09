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
  link: `https://mail.test/${id}`,
  ...options,
});

describe("selectForEvaluation", () => {
  test("keeps the newest of each thread, newest first", () => {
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

  test("excludes the given ids (Inboxa's summaries)", () => {
    const selected = selectForEvaluation([mail("a", 8), mail("resumen", 9)], new Set(["resumen"]), 10);
    expect(selected.map((m) => m.id)).toEqual(["a"]);
  });

  test("respects the count", () => {
    const selected = selectForEvaluation([mail("a", 8), mail("b", 9), mail("c", 10)], new Set(), 2);
    expect(selected.map((m) => m.id)).toEqual(["c", "b"]);
  });
});

describe("buildEvalFile", () => {
  test("brings the folders with their description and every email unlabeled", () => {
    const evalFile = buildEvalFile([mail("a", 8)]);

    expect(evalFile.folders.map((c) => c.key)).toEqual([
      "action_required",
      "to_reply",
      "fyi",
      "admin",
      "notifications",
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

  test("the body is what the AI would see: without the quoted reply", () => {
    const evalFile = buildEvalFile([
      mail("a", 8, { bodyText: "Dale, nos vemos.\n\nEl lun, Ana escribió:\n> hola" }),
    ]);
    expect(evalFile.mails[0].body).toBe("Dale, nos vemos.");
  });
});

describe("readEvalFile", () => {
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

  test("splits the labeled ones and counts the missing ones", () => {
    const { cases, unlabeled } = readEvalFile(
      evalFile([evaluated("m1", "newsletters"), evaluated("m2", null), evaluated("m3", "personal")]),
    );
    expect(cases.map((c) => [c.id, c.expectedFolder])).toEqual([
      ["m1", "newsletters"],
      ["m3", "personal"],
    ]);
    expect(unlabeled).toBe(1);
  });

  test("broken JSON gives an error that says so", () => {
    expect(() => readEvalFile("{ mails: [")).toThrow(EvalFileError);
    expect(() => readEvalFile("{ mails: [")).toThrow(/JSON/);
  });

  test("without the list of emails, an error", () => {
    expect(() => readEvalFile(JSON.stringify({ folders: [] }))).toThrow(EvalFileError);
  });

  test("a missing field says in which email, with its id", () => {
    const noFolder: Partial<ReturnType<typeof evaluated>> = evaluated("m4", "newsletters");
    delete noFolder.expectedFolder;
    const read = () => readEvalFile(evalFile([evaluated("m1", null), noFolder]));
    expect(read).toThrow(EvalFileError);
    expect(read).toThrow(/mail #2/);
    expect(read).toThrow(/m4/);
    expect(read).toThrow(/expectedFolder/);
  });

  test("an invalid date is rejected when reading, not as an API failure", () => {
    const read = () =>
      readEvalFile(evalFile([{ ...evaluated("m5", "newsletters"), date: "ayer" }]));
    expect(read).toThrow(EvalFileError);
    expect(read).toThrow(/m5/);
    expect(read).toThrow(/valid date/);
  });

  test("an invalid folder says which email it is in and which ones are valid", () => {
    const read = () => readEvalFile(evalFile([evaluated("m7", "facturas")]));
    expect(read).toThrow(EvalFileError);
    expect(read).toThrow(/m7/);
    expect(read).toThrow(/facturas/);
    expect(read).toThrow(/action_required/);
  });
});

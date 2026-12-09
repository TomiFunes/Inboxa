import { describe, expect, test } from "vitest";
import { resultMessage } from "./result-message";
import type { ProcessingResult } from "./process-inbox";

const result = (r: Partial<ProcessingResult>): ProcessingResult => ({
  processed: 0,
  moved: 0,
  uncertain: 0,
  failed: 0,
  byFolder: {},
  mails: [],
  ...r,
});

describe("mensajeDeResultado", () => {
  test("sin mails procesados", () => {
    expect(resultMessage(result({}), "en")).toBe("There were no new emails to sort.");
    expect(resultMessage(result({}), "es")).toBe("No había mails nuevos para ordenar.");
  });

  test("un mail", () => {
    expect(
      resultMessage(result({ processed: 1, byFolder: { administracion: 1 } }), "en"),
    ).toBe("Sorted 1 email: 1 Admin");
  });

  test("varios mails, en el orden de las carpetas", () => {
    expect(
      resultMessage(
        result({ processed: 3, byFolder: { newsletters: 2, administracion: 1 } }),
        "en",
      ),
    ).toBe("Sorted 3 emails: 1 Admin, 2 Newsletters & promotions");
  });

  test("en español", () => {
    expect(
      resultMessage(
        result({ processed: 3, byFolder: { administracion: 1, newsletters: 2 } }),
        "es",
      ),
    ).toBe("Ordené 3 mails: 1 Administración, 2 Newsletters y promociones");
  });

  test("con dudosos", () => {
    expect(
      resultMessage(
        result({ processed: 3, uncertain: 1, byFolder: { informativo: 2 } }),
        "en",
      ),
    ).toBe("Sorted 3 emails: 2 FYI, 1 uncertain (left in your inbox)");
    expect(resultMessage(result({ processed: 1, uncertain: 1 }), "es")).toBe(
      "Ordené 1 mail: 1 dudoso (quedó en tu bandeja)",
    );
  });

  test("con fallidos", () => {
    expect(
      resultMessage(
        result({ processed: 1, failed: 2, byFolder: { informativo: 1 } }),
        "en",
      ),
    ).toBe("Sorted 1 email: 1 FYI. 2 couldn't be processed; they'll be retried next run.");
  });

  test("solo fallidos", () => {
    expect(resultMessage(result({ failed: 1 }), "es")).toBe(
      "1 no se pudo procesar; se reintenta en la próxima corrida.",
    );
  });
});

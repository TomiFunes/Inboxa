import { describe, expect, test } from "vitest";
import { mensajeDeResultado } from "./mensaje-resultado";
import type { ResultadoProcesamiento } from "./procesar-bandeja";

const resultado = (r: Partial<ResultadoProcesamiento>): ResultadoProcesamiento => ({
  procesados: 0,
  movidos: 0,
  dudosos: 0,
  fallidos: 0,
  porCarpeta: {},
  mails: [],
  ...r,
});

describe("mensajeDeResultado", () => {
  test("sin mails procesados", () => {
    expect(mensajeDeResultado(resultado({}), "en")).toBe("There were no new emails to sort.");
    expect(mensajeDeResultado(resultado({}), "es")).toBe("No había mails nuevos para ordenar.");
  });

  test("un mail", () => {
    expect(
      mensajeDeResultado(resultado({ procesados: 1, porCarpeta: { administracion: 1 } }), "en"),
    ).toBe("Sorted 1 email: 1 Admin");
  });

  test("varios mails, en el orden de las carpetas", () => {
    expect(
      mensajeDeResultado(
        resultado({ procesados: 3, porCarpeta: { newsletters: 2, administracion: 1 } }),
        "en",
      ),
    ).toBe("Sorted 3 emails: 1 Admin, 2 Newsletters & promotions");
  });

  test("en español", () => {
    expect(
      mensajeDeResultado(
        resultado({ procesados: 3, porCarpeta: { administracion: 1, newsletters: 2 } }),
        "es",
      ),
    ).toBe("Ordené 3 mails: 1 Administración, 2 Newsletters y promociones");
  });

  test("con dudosos", () => {
    expect(
      mensajeDeResultado(
        resultado({ procesados: 3, dudosos: 1, porCarpeta: { informativo: 2 } }),
        "en",
      ),
    ).toBe("Sorted 3 emails: 2 FYI, 1 uncertain (left in your inbox)");
    expect(mensajeDeResultado(resultado({ procesados: 1, dudosos: 1 }), "es")).toBe(
      "Ordené 1 mail: 1 dudoso (quedó en tu bandeja)",
    );
  });

  test("con fallidos", () => {
    expect(
      mensajeDeResultado(
        resultado({ procesados: 1, fallidos: 2, porCarpeta: { informativo: 1 } }),
        "en",
      ),
    ).toBe("Sorted 1 email: 1 FYI. 2 couldn't be processed; they'll be retried next run.");
  });

  test("solo fallidos", () => {
    expect(mensajeDeResultado(resultado({ fallidos: 1 }), "es")).toBe(
      "1 no se pudo procesar; se reintenta en la próxima corrida.",
    );
  });
});

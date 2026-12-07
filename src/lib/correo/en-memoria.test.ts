import { describe, expect, test } from "vitest";
import { ConectorEnMemoria } from "./en-memoria";
import type { Mail } from "./tipos";

const mail = (id: string, fecha: string, carpetas = ["INBOX"]): Mail => ({
  id,
  hiloId: `h-${id}`,
  de: "ana@empresa.com",
  asunto: `Asunto ${id}`,
  fecha: new Date(fecha),
  extracto: "",
  cuerpoTexto: "",
  carpetas,
});

describe("ConectorEnMemoria", () => {
  test("lista solo la bandeja de entrada desde la fecha, más recientes primero", async () => {
    const conector = new ConectorEnMemoria([
      mail("viejo", "2026-12-01T08:00:00Z"),
      mail("nuevo", "2026-12-07T08:00:00Z"),
      mail("medio", "2026-12-06T08:00:00Z"),
      mail("archivado", "2026-12-07T09:00:00Z", ["Label_1"]),
    ]);

    const mails = await conector.listarMailsDesde(new Date("2026-12-05T00:00:00Z"));

    expect(mails.map((m) => m.id)).toEqual(["nuevo", "medio"]);
  });

  test("respeta el límite", async () => {
    const conector = new ConectorEnMemoria([
      mail("a", "2026-12-07T08:00:00Z"),
      mail("b", "2026-12-07T09:00:00Z"),
    ]);
    const mails = await conector.listarMailsDesde(new Date(0), { limite: 1 });
    expect(mails.map((m) => m.id)).toEqual(["b"]);
  });

  test("crearCarpeta es idempotente y mover saca el mail de la bandeja", async () => {
    const conector = new ConectorEnMemoria([mail("a", "2026-12-07T08:00:00Z")]);

    const facturas = await conector.crearCarpeta("Facturas");
    expect(await conector.crearCarpeta("Facturas")).toEqual(facturas);

    await conector.moverACarpeta("a", facturas.id);

    expect(conector.carpetasDe("a")).toEqual([facturas.id]);
    expect(await conector.listarMailsDesde(new Date(0))).toEqual([]);
  });

  test("no deja mover a una carpeta que no existe", async () => {
    const conector = new ConectorEnMemoria([mail("a", "2026-12-07T08:00:00Z")]);
    await expect(conector.moverACarpeta("a", "inventada")).rejects.toThrow(
      /carpeta/,
    );
  });

  test("lo que devuelve es una copia: modificarlo no cambia el conector", async () => {
    const conector = new ConectorEnMemoria([mail("a", "2026-12-07T08:00:00Z")]);
    const [copia] = await conector.listarMailsDesde(new Date(0));
    copia.carpetas.push("trampa");
    expect(conector.carpetasDe("a")).toEqual(["INBOX"]);
  });
});

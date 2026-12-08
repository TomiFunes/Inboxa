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
  enlace: `https://correo.test/h-${id}`,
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

  test("moverConversacionACarpeta mueve todos los mensajes del hilo", async () => {
    const conector = new ConectorEnMemoria([
      { ...mail("a", "2026-12-07T08:00:00Z"), hiloId: "h1" },
      { ...mail("b", "2026-12-07T09:00:00Z"), hiloId: "h1" },
      { ...mail("c", "2026-12-07T10:00:00Z"), hiloId: "h2" },
    ]);
    const carpeta = await conector.asegurarCarpeta({ id: null, nombre: "Facturas" });

    await conector.moverConversacionACarpeta("h1", carpeta.id);

    expect(conector.carpetasDe("a")).toEqual([carpeta.id]);
    expect(conector.carpetasDe("b")).toEqual([carpeta.id]);
    expect(conector.carpetasDe("c")).toEqual(["INBOX"]);
  });

  test("marcarConversacionConCarpeta deja el hilo en la bandeja", async () => {
    const conector = new ConectorEnMemoria([mail("a", "2026-12-07T08:00:00Z")]);
    const carpeta = await conector.asegurarCarpeta({ id: null, nombre: "Urgente" });

    await conector.marcarConversacionConCarpeta("h-a", carpeta.id);
    await conector.marcarConversacionConCarpeta("h-a", carpeta.id);

    expect(conector.carpetasDe("a")).toEqual(["INBOX", carpeta.id]);
  });

  test("falla con un hilo inexistente", async () => {
    const conector = new ConectorEnMemoria([mail("a", "2026-12-07T08:00:00Z")]);
    const carpeta = await conector.asegurarCarpeta({ id: null, nombre: "X" });
    await expect(
      conector.moverConversacionACarpeta("inventado", carpeta.id),
    ).rejects.toThrow();
    await expect(
      conector.marcarConversacionConCarpeta("inventado", carpeta.id),
    ).rejects.toThrow();
  });

  test("no deja mover a una carpeta que no existe", async () => {
    const conector = new ConectorEnMemoria([mail("a", "2026-12-07T08:00:00Z")]);
    await expect(
      conector.moverConversacionACarpeta("h-a", "inventada"),
    ).rejects.toThrow(/carpeta/);
  });

  describe("asegurarCarpeta", () => {
    test("sin id, crea la carpeta", async () => {
      const conector = new ConectorEnMemoria();
      const carpeta = await conector.asegurarCarpeta({ id: null, nombre: "Facturas" });
      expect(carpeta.nombre).toBe("Facturas");
      expect(conector.carpetas()).toEqual([carpeta]);
    });

    test("sin id, devuelve la existente con el mismo nombre (sin distinguir mayúsculas)", async () => {
      const conector = new ConectorEnMemoria();
      const facturas = await conector.asegurarCarpeta({ id: null, nombre: "Facturas" });
      expect(
        await conector.asegurarCarpeta({ id: null, nombre: "facturas" }),
      ).toEqual(facturas);
      expect(conector.carpetas()).toHaveLength(1);
    });

    test("con id y otro nombre, la renombra y conserva el id y los mails", async () => {
      const conector = new ConectorEnMemoria([mail("a", "2026-12-07T08:00:00Z")]);
      const vieja = await conector.asegurarCarpeta({ id: null, nombre: "Informativo" });
      await conector.moverConversacionACarpeta("h-a", vieja.id);

      const nueva = await conector.asegurarCarpeta({ id: vieja.id, nombre: "FYI" });

      expect(nueva).toEqual({ id: vieja.id, nombre: "FYI" });
      expect(conector.carpetas()).toEqual([nueva]);
      expect(conector.carpetasDe("a")).toEqual([vieja.id]);
    });

    test("con id y un nombre que ya usa otra carpeta, devuelve esa otra", async () => {
      const conector = new ConectorEnMemoria();
      const vieja = await conector.asegurarCarpeta({ id: null, nombre: "Informativo" });
      const otra = await conector.asegurarCarpeta({ id: null, nombre: "FYI" });

      expect(await conector.asegurarCarpeta({ id: vieja.id, nombre: "fyi" })).toEqual(otra);
      expect(conector.carpetas()).toEqual([vieja, otra]);
    });

    test("con un id borrado, la recrea", async () => {
      const conector = new ConectorEnMemoria();
      const vieja = await conector.asegurarCarpeta({ id: null, nombre: "Facturas" });
      conector.borrarCarpeta(vieja.id);

      const nueva = await conector.asegurarCarpeta({ id: vieja.id, nombre: "Facturas" });

      expect(nueva.id).not.toBe(vieja.id);
      expect(conector.carpetas()).toEqual([nueva]);
    });
  });

  test("lo que devuelve es una copia: modificarlo no cambia el conector", async () => {
    const conector = new ConectorEnMemoria([mail("a", "2026-12-07T08:00:00Z")]);
    const [copia] = await conector.listarMailsDesde(new Date(0));
    copia.carpetas.push("trampa");
    expect(conector.carpetasDe("a")).toEqual(["INBOX"]);
  });
});

describe("ConectorEnMemoria: enlaces e inserción", () => {
  test("cada mail tiene un enlace a su conversación", async () => {
    const conector = new ConectorEnMemoria([mail("a", "2026-12-07T08:00:00Z")]);
    const [listado] = await conector.listarMailsDesde(new Date(0));
    expect(listado.enlace).toBe("https://correo.test/h-a");
  });

  test("insertarEnBandeja devuelve un id y queda en insertados()", async () => {
    const conector = new ConectorEnMemoria();
    const datos = { asunto: "Resumen", texto: "t", html: "<p>h</p>", carpetaId: "c-1" };

    const id = await conector.insertarEnBandeja(datos);

    expect(id).toEqual(expect.any(String));
    expect(conector.insertados()).toEqual([{ ...datos, id }]);
  });
});

describe("ConectorEnMemoria: archivados", () => {
  test("con incluirArchivados lista también lo que no está en la bandeja", async () => {
    const conector = new ConectorEnMemoria([
      mail("bandeja", "2026-12-07T08:00:00Z"),
      mail("archivado", "2026-12-07T09:00:00Z", ["Label_1"]),
    ]);

    const todos = await conector.listarMailsDesde(new Date(0), { incluirArchivados: true });
    const bandeja = await conector.listarMailsDesde(new Date(0));

    expect(todos.map((m) => m.id)).toEqual(["archivado", "bandeja"]);
    expect(bandeja.map((m) => m.id)).toEqual(["bandeja"]);
  });
});

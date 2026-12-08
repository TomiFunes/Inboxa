import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { ConectorEnMemoria } from "@/lib/correo/en-memoria";
import type { Mail } from "@/lib/correo/tipos";
import {
  ClasificadorFalso,
  ErrorDeConfiguracionIA,
  type Clasificacion,
} from "@/lib/ia/clasificador";
import type { MailParaIA } from "@/lib/ia/preparar-mail";
import { AlmacenRemitentesEnMemoria } from "@/lib/remitentes/almacen";
import { AlmacenEnMemoria } from "./almacen";
import { procesarBandeja } from "./procesar-bandeja";

const USUARIO = "usuario-1";
const ahora = () => new Date("2026-12-08T11:59:00Z");
const haceHoras = (h: number) => new Date(ahora().getTime() - h * 3_600_000);

const mail = (id: string, opciones: Partial<Mail> = {}): Mail => ({
  id,
  hiloId: `h-${id}`,
  de: "Ana <ana@empresa.com>",
  asunto: id,
  fecha: haceHoras(1),
  extracto: "",
  cuerpoTexto: `Cuerpo de ${id}`,
  carpetas: ["INBOX"],
  enlace: `https://correo.test/h-${id}`,
  ...opciones,
});

const como = (
  carpeta: string | null,
  confianza: Clasificacion["confianza"] = "alta",
): Clasificacion => ({ carpeta, confianza, quePide: "", plazo: null });

/** Clasifica según el asunto: "news…" → newsletters, "accion…" → requiere_accion. */
function clasificadorPorAsunto(
  reglas: Record<string, Clasificacion> = {},
): ClasificadorFalso {
  return new ClasificadorFalso((m: MailParaIA) => {
    if (reglas[m.asunto]) return reglas[m.asunto];
    if (m.asunto.startsWith("news")) return como("newsletters");
    if (m.asunto.startsWith("accion")) return como("requiere_accion");
    return como("informativo");
  });
}

function preparar(mails: Mail[], clasificador = clasificadorPorAsunto()) {
  const conector = new ConectorEnMemoria(mails);
  const almacen = new AlmacenEnMemoria();
  const deps = { conector, clasificador, almacen, ahora };
  return { conector, almacen, clasificador, deps };
}

const idDeEtiqueta = (conector: ConectorEnMemoria, nombre: string) =>
  conector.carpetas().find((c) => c.nombre === nombre)!.id;

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe("procesarBandeja", () => {
  test("crea las etiquetas Inboxa/… en el idioma del perfil", async () => {
    const es = preparar([]);
    await procesarBandeja(USUARIO, "es", es.deps);
    expect(es.conector.carpetas().map((c) => c.nombre)).toEqual([
      "Inboxa/Requiere acción",
      "Inboxa/Por responder",
      "Inboxa/Informativo",
      "Inboxa/Administración",
      "Inboxa/Notificaciones",
      "Inboxa/Newsletters y promociones",
      "Inboxa/Personal",
    ]);

    const en = preparar([]);
    await procesarBandeja(USUARIO, "en", en.deps);
    expect(en.conector.carpetas().map((c) => c.nombre)).toEqual([
      "Inboxa/Action required",
      "Inboxa/To reply",
      "Inboxa/FYI",
      "Inboxa/Admin",
      "Inboxa/Notifications",
      "Inboxa/Newsletters & promotions",
      "Inboxa/Personal",
    ]);
  });

  test("si cambia el idioma, renombra las etiquetas y los mails siguen etiquetados", async () => {
    const { conector, deps } = preparar([mail("news1")]);
    await procesarBandeja(USUARIO, "es", deps);
    const antes = conector.carpetas();
    const idNews = idDeEtiqueta(conector, "Inboxa/Newsletters y promociones");

    await procesarBandeja(USUARIO, "en", deps);

    const despues = conector.carpetas();
    expect(despues).toHaveLength(7);
    expect(despues.map((c) => c.id)).toEqual(antes.map((c) => c.id));
    expect(despues.map((c) => c.nombre)).toContain("Inboxa/Newsletters & promotions");
    expect(conector.carpetasDe("news1")).toEqual([idNews]);
  });

  test("si el nombre nuevo ya lo tiene otra etiqueta, la corrida sigue y la adopta", async () => {
    const { conector, almacen, deps } = preparar([]);
    await procesarBandeja(USUARIO, "es", deps);
    // Quedó una etiqueta en inglés de antes (por ejemplo, la base se reinició).
    const vieja = await conector.asegurarCarpeta({ id: null, nombre: "Inboxa/FYI" });

    const resultado = await procesarBandeja(USUARIO, "en", deps);

    expect(resultado.fallidos).toBe(0);
    const informativo = (await almacen.asegurarCarpetas(USUARIO)).find(
      (c) => c.clave === "informativo",
    );
    expect(informativo?.idEnProveedor).toBe(vieja.id);
  });

  test("el clasificador recibe el idioma del perfil", async () => {
    const { clasificador, deps } = preparar([mail("a")]);
    await procesarBandeja(USUARIO, "es", deps);
    expect(clasificador.idiomas).toEqual(["es"]);
  });

  test("mueve lo clasificado con confianza alta", async () => {
    const { conector, deps } = preparar([mail("news1")]);
    const resultado = await procesarBandeja(USUARIO, "en", deps);
    expect(conector.carpetasDe("news1")).toEqual([
      idDeEtiqueta(conector, "Inboxa/Newsletters & promotions"),
    ]);
    expect(resultado).toMatchObject({ procesados: 1, movidos: 1, dudosos: 0, fallidos: 0 });
  });

  test("requiere acción nunca sale de la bandeja, aunque la confianza sea alta", async () => {
    const { conector, deps } = preparar([mail("accion1")]);
    const resultado = await procesarBandeja(USUARIO, "en", deps);
    expect(conector.carpetasDe("accion1")).toEqual([
      "INBOX",
      idDeEtiqueta(conector, "Inboxa/Action required"),
    ]);
    expect(resultado).toMatchObject({ movidos: 0, dudosos: 0 });
  });

  test("un mail personal se etiqueta y no sale de la bandeja, aunque la confianza sea alta", async () => {
    const clasificador = clasificadorPorAsunto({ cv: como("personal") });
    const { conector, deps } = preparar([mail("cv")], clasificador);
    const resultado = await procesarBandeja(USUARIO, "en", deps);
    expect(conector.carpetasDe("cv")).toEqual(["INBOX", idDeEtiqueta(conector, "Inboxa/Personal")]);
    expect(resultado).toMatchObject({ movidos: 0, dudosos: 0, porCarpeta: { personal: 1 } });
  });

  describe("remitentes personales", () => {
    const deMili = (id: string) => mail(id, { de: "Milagros <Mili@gmail.com>" });

    async function conRemitentes(mails: Mail[], clasificador = clasificadorPorAsunto()) {
      const base = preparar(mails, clasificador);
      const remitentes = new AlmacenRemitentesEnMemoria();
      await remitentes.agregar(USUARIO, "mili@gmail.com");
      return { ...base, remitentes, deps: { ...base.deps, remitentes } };
    }

    test("un mail de la lista va a Personal y queda en la bandeja, aunque la IA dijera otra cosa", async () => {
      const { conector, almacen, deps } = await conRemitentes([deMili("cv")]);
      const resultado = await procesarBandeja(USUARIO, "en", deps);
      expect(conector.carpetasDe("cv")).toEqual(["INBOX", idDeEtiqueta(conector, "Inboxa/Personal")]);
      expect(resultado.porCarpeta).toEqual({ personal: 1 });
      const carpetaPersonal = (await almacen.asegurarCarpetas(USUARIO)).find(
        (c) => c.clave === "personal",
      )!;
      expect(almacen.registros[0]).toMatchObject({ carpetaId: carpetaPersonal.id, confianza: "alta" });
    });

    test("si la IA dice requiere_accion, gana la IA", async () => {
      const { conector, deps } = await conRemitentes([deMili("accion-cv")]);
      await procesarBandeja(USUARIO, "en", deps);
      expect(conector.carpetasDe("accion-cv")).toEqual([
        "INBOX",
        idDeEtiqueta(conector, "Inboxa/Action required"),
      ]);
    });

    test("la lista se lee una sola vez por corrida", async () => {
      const { remitentes, deps } = await conRemitentes([deMili("a"), deMili("b"), mail("news1")]);
      const listar = vi.spyOn(remitentes, "listar");
      await procesarBandeja(USUARIO, "en", deps);
      expect(listar).toHaveBeenCalledTimes(1);
    });

    test("sin almacén de remitentes, todo sigue como antes", async () => {
      const { conector, deps } = preparar([deMili("news2")]);
      await procesarBandeja(USUARIO, "en", deps);
      expect(conector.carpetasDe("news2")).toEqual([
        idDeEtiqueta(conector, "Inboxa/Newsletters & promotions"),
      ]);
    });
  });

  test("confianza media queda en la bandeja con la etiqueta", async () => {
    const { conector, deps } = preparar(
      [mail("dudosa")],
      clasificadorPorAsunto({ dudosa: como("administracion", "media") }),
    );
    const resultado = await procesarBandeja(USUARIO, "en", deps);
    expect(conector.carpetasDe("dudosa")).toEqual([
      "INBOX",
      idDeEtiqueta(conector, "Inboxa/Admin"),
    ]);
    expect(resultado).toMatchObject({ procesados: 1, movidos: 0, dudosos: 1 });
    expect(resultado.porCarpeta).toEqual({});
  });

  test("carpeta null no toca Gmail y se registra como dudoso", async () => {
    const { conector, almacen, deps } = preparar(
      [mail("rara")],
      clasificadorPorAsunto({ rara: como(null, "baja") }),
    );
    const resultado = await procesarBandeja(USUARIO, "en", deps);
    expect(conector.carpetasDe("rara")).toEqual(["INBOX"]);
    expect(almacen.registros).toHaveLength(1);
    expect(almacen.registros[0]).toMatchObject({ mailId: "rara", carpetaId: null, movido: false });
    expect(resultado.dudosos).toBe(1);
  });

  test("un hilo personal no sale de la bandeja aunque el mensaje nuevo sea una promo", async () => {
    const { conector, almacen, deps } = preparar([mail("news3", { hiloId: "familia" })]);
    const carpetas = await almacen.asegurarCarpetas(USUARIO);
    await almacen.guardarProcesado(USUARIO, {
      mailId: "viejo-familia",
      hiloId: "familia",
      carpetaId: carpetas.find((c) => c.clave === "personal")!.id,
      confianza: "alta",
      quePide: "",
      plazo: null,
      movido: false,
      remitente: "x",
      asunto: "x",
      recibidoEn: haceHoras(100),
    });

    const resultado = await procesarBandeja(USUARIO, "en", deps);

    expect(conector.carpetasDe("news3")).toContain("INBOX");
    expect(resultado.movidos).toBe(0);
  });

  test("un hilo con requiere_accion previo no sale de la bandeja", async () => {
    const { conector, almacen, deps } = preparar([mail("news2", { hiloId: "h1" })]);
    const carpetas = await almacen.asegurarCarpetas(USUARIO);
    await almacen.guardarProcesado(USUARIO, {
      mailId: "viejo",
      hiloId: "h1",
      carpetaId: carpetas.find((c) => c.clave === "requiere_accion")!.id,
      confianza: "alta",
      quePide: "Aprobar",
      plazo: null,
      movido: false,
      remitente: "x",
      asunto: "x",
      recibidoEn: haceHoras(100),
    });

    await procesarBandeja(USUARIO, "en", deps);

    expect(conector.carpetasDe("news2")).toContain("INBOX");
  });

  test("varios mensajes del mismo hilo: se clasifica solo el más nuevo", async () => {
    const { clasificador, almacen, deps } = preparar([
      mail("viejo", { hiloId: "h1", fecha: haceHoras(5) }),
      mail("nuevo", { hiloId: "h1", fecha: haceHoras(2) }),
    ]);
    await procesarBandeja(USUARIO, "en", deps);
    expect(clasificador.llamadas.map((m) => m.asunto)).toEqual(["nuevo"]);
    expect(almacen.registros.map((r) => r.mailId)).toEqual(["nuevo"]);
  });

  test("segunda corrida no vuelve a clasificar", async () => {
    const { clasificador, deps } = preparar([mail("accion1"), mail("b")]);
    await procesarBandeja(USUARIO, "en", deps);
    const llamadas = clasificador.llamadas.length;

    const segunda = await procesarBandeja(USUARIO, "en", deps);

    expect(clasificador.llamadas).toHaveLength(llamadas);
    expect(segunda).toEqual({
      procesados: 0,
      movidos: 0,
      dudosos: 0,
      fallidos: 0,
      porCarpeta: {},
      mails: [],
    });
  });

  test("ignora mails fuera de la ventana de 72 h", async () => {
    const { clasificador, deps } = preparar([
      mail("viejo", { fecha: haceHoras(73) }),
      mail("nuevo", { fecha: haceHoras(71) }),
    ]);
    await procesarBandeja(USUARIO, "en", deps);
    expect(clasificador.llamadas.map((m) => m.asunto)).toEqual(["nuevo"]);
  });

  test("si falla un mail, los demás siguen y el fallido se reintenta", async () => {
    let sano = false;
    const clasificador = new ClasificadorFalso((m) => {
      if (m.asunto === "b" && !sano) throw new Error("529");
      return como("informativo");
    });
    const { almacen, deps } = preparar(
      [
        mail("a", { fecha: haceHoras(3) }),
        mail("b", { fecha: haceHoras(2) }),
        mail("c", { fecha: haceHoras(1) }),
      ],
      clasificador,
    );

    const primera = await procesarBandeja(USUARIO, "en", deps);
    expect(primera).toMatchObject({ procesados: 2, fallidos: 1 });
    expect(almacen.registros).toHaveLength(2);

    sano = true;
    const antes = clasificador.llamadas.length;
    await procesarBandeja(USUARIO, "en", deps);
    expect(clasificador.llamadas.slice(antes).map((m) => m.asunto)).toEqual(["b"]);
  });

  test("ErrorDeConfiguracionIA corta la corrida", async () => {
    const { deps } = preparar(
      [mail("a"), mail("b")],
      new ClasificadorFalso(() => {
        throw new ErrorDeConfiguracionIA("sin modelo");
      }),
    );
    await expect(procesarBandeja(USUARIO, "en", deps)).rejects.toBeInstanceOf(
      ErrorDeConfiguracionIA,
    );
  });

  test("si el primer mail muestra un error de configuración, no se intenta con los demás", async () => {
    const clasificador = new ClasificadorFalso(() => {
      throw new ErrorDeConfiguracionIA("clave inválida");
    });
    const { deps } = preparar([mail("a"), mail("b"), mail("c")], clasificador);
    await expect(procesarBandeja(USUARIO, "en", deps)).rejects.toBeInstanceOf(
      ErrorDeConfiguracionIA,
    );
    expect(clasificador.llamadas).toHaveLength(1);
  });

    test("etiqueta borrada a mano se recrea", async () => {
    const { conector, almacen, deps } = preparar([]);
    await procesarBandeja(USUARIO, "en", deps);
    const idViejo = idDeEtiqueta(conector, "Inboxa/FYI");
    conector.borrarCarpeta(idViejo);

    await procesarBandeja(USUARIO, "en", deps);

    const idNuevo = idDeEtiqueta(conector, "Inboxa/FYI");
    expect(idNuevo).not.toBe(idViejo);
    const guardada = (await almacen.asegurarCarpetas(USUARIO)).find(
      (c) => c.clave === "informativo",
    );
    expect(guardada?.idEnProveedor).toBe(idNuevo);
  });

  test("el primer mail se clasifica antes que el resto", async () => {
    const eventos: string[] = [];
    const clasificador = new ClasificadorFalso(async (m) => {
      eventos.push(`inicio ${m.asunto}`);
      await new Promise((r) => setTimeout(r, 5));
      eventos.push(`fin ${m.asunto}`);
      return como("informativo");
    });
    const { deps } = preparar(
      [
        mail("a", { fecha: haceHoras(1) }),
        mail("b", { fecha: haceHoras(2) }),
        mail("c", { fecha: haceHoras(3) }),
      ],
      clasificador,
    );

    await procesarBandeja(USUARIO, "en", deps);

    expect(eventos.slice(0, 2)).toEqual(["inicio a", "fin a"]);
    expect(eventos).toHaveLength(6);
  });

  test("porCarpeta cuenta por clave", async () => {
    const { deps } = preparar([mail("news1"), mail("news2"), mail("accion1"), mail("info")]);
    const resultado = await procesarBandeja(USUARIO, "en", deps);
    expect(resultado.porCarpeta).toEqual({
      newsletters: 2,
      requiere_accion: 1,
      informativo: 1,
    });
    expect(resultado).toMatchObject({ procesados: 4, movidos: 3, dudosos: 0 });
  });

  test("registra remitente, asunto, fecha y lo que pide, sin el cuerpo", async () => {
    const { almacen, deps } = preparar(
      [mail("accion1")],
      clasificadorPorAsunto({
        accion1: { carpeta: "requiere_accion", confianza: "alta", quePide: "Aprobar", plazo: "hoy" },
      }),
    );
    await procesarBandeja(USUARIO, "en", deps);
    expect(almacen.registros[0]).toMatchObject({
      mailId: "accion1",
      hiloId: "h-accion1",
      remitente: "Ana <ana@empresa.com>",
      asunto: "accion1",
      recibidoEn: haceHoras(1),
      quePide: "Aprobar",
      plazo: "hoy",
      movido: false,
    });
    expect(JSON.stringify(almacen.registros[0])).not.toContain("Cuerpo de");
  });

  describe("mails de la corrida", () => {
    test("devuelve cada mail registrado con su clasificación y su enlace", async () => {
      const clasificador = new ClasificadorFalso((m) =>
        m.asunto === "accion"
          ? { carpeta: "requiere_accion", confianza: "media", quePide: "Aprobar", plazo: "viernes" }
          : como("informativo"),
      );
      const { deps } = preparar(
        [
          mail("info", { fecha: haceHoras(2), de: "Boletín <b@x.com>" }),
          mail("accion", { fecha: haceHoras(1), de: "Ana <ana@x.com>" }),
        ],
        clasificador,
      );

      const resultado = await procesarBandeja(USUARIO, "en", deps);

      expect(resultado.mails).toEqual([
        {
          mailId: "accion",
          remitente: "Ana <ana@x.com>",
          asunto: "accion",
          carpeta: "requiere_accion",
          confianza: "media",
          quePide: "Aprobar",
          plazo: "viernes",
          enlace: "https://correo.test/h-accion",
        },
        {
          mailId: "info",
          remitente: "Boletín <b@x.com>",
          asunto: "info",
          carpeta: "informativo",
          confianza: "alta",
          quePide: "",
          plazo: null,
          enlace: "https://correo.test/h-info",
        },
      ]);
    });

    test("un mail que falló no aparece", async () => {
      const clasificador = new ClasificadorFalso((m) => {
        if (m.asunto === "b") throw new Error("529");
        return como("informativo");
      });
      const { deps } = preparar(
        [mail("a", { fecha: haceHoras(2) }), mail("b", { fecha: haceHoras(1) })],
        clasificador,
      );

      const resultado = await procesarBandeja(USUARIO, "en", deps);

      expect(resultado.mails.map((m) => m.mailId)).toEqual(["a"]);
    });

    test("sin pendientes, la lista está vacía", async () => {
      const { deps } = preparar([]);
      expect((await procesarBandeja(USUARIO, "en", deps)).mails).toEqual([]);
    });
  });
});

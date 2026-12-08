// Batería compartida: la misma corre contra AlmacenResumenesEnMemoria
// (almacen.test.ts) y contra AlmacenResumenesPrisma con la base real
// (almacen-prisma.int.test.ts). Así el doble en memoria se comporta como la base.
import { describe, expect, test } from "vitest";
import type { AlmacenResumenes, ContenidoResumen } from "./almacen";

export type CrearAlmacenResumenes = () => Promise<{
  almacen: AlmacenResumenes;
  usuarioId: string;
  /** Registra un MailProcesado del usuario, para poder vincularlo a un resumen. */
  registrarMail: (mailId: string) => Promise<void>;
  /** Resumen al que quedó vinculado un MailProcesado del usuario (null si ninguno). */
  resumenDeMail: (mailId: string) => Promise<string | null>;
}>;

const contenido = (quePide: string): ContenidoResumen => ({
  requiereAccion: [
    {
      mailId: "m1",
      remitente: "Ana López",
      asunto: "Presupuesto",
      quePide,
      plazo: "viernes",
      carpeta: "requiere_accion",
      enlace: "https://correo.test/h1",
    },
  ],
  porResponder: [],
  ordenados: { notificaciones: 2 },
  dudosos: [],
});

const datos = (fecha: string, etiquetaId: string, quePide = "Aprobar") => ({
  fecha,
  contenido: contenido(quePide),
  mailInsertadoId: `insertado-${etiquetaId}-${fecha}`,
  etiquetaId,
});

export function contratoDeAlmacenResumenes(nombre: string, crear: CrearAlmacenResumenes) {
  describe(`contrato de AlmacenResumenes: ${nombre}`, () => {
    test("ultimaEtiqueta es null sin resúmenes y la del más nuevo después", async () => {
      const { almacen, usuarioId } = await crear();
      expect(await almacen.ultimaEtiqueta(usuarioId)).toBeNull();

      await almacen.guardar(usuarioId, datos("2026-12-07", "et-1"), []);
      await almacen.guardar(usuarioId, datos("2026-12-08", "et-2"), []);

      expect(await almacen.ultimaEtiqueta(usuarioId)).toBe("et-2");
    });

    test("guardar devuelve un id y ultimos lo trae con fecha y contenido", async () => {
      const { almacen, usuarioId } = await crear();
      const id = await almacen.guardar(usuarioId, datos("2026-12-08", "et-1"), []);

      const [guardado] = await almacen.ultimos(usuarioId, 10);
      expect(guardado.id).toBe(id);
      expect(guardado.fecha).toBe("2026-12-08");
      expect(guardado.contenido).toEqual(contenido("Aprobar"));
      expect(guardado.creadoEn).toBeInstanceOf(Date);
    });

    test("ultimos va del más nuevo al más viejo y respeta la cantidad", async () => {
      const { almacen, usuarioId } = await crear();
      await almacen.guardar(usuarioId, datos("2026-12-06", "et", "uno"), []);
      await almacen.guardar(usuarioId, datos("2026-12-07", "et", "dos"), []);
      await almacen.guardar(usuarioId, datos("2026-12-08", "et", "tres"), []);

      const ultimos = await almacen.ultimos(usuarioId, 2);
      expect(ultimos.map((r) => r.contenido.requiereAccion[0].quePide)).toEqual([
        "tres",
        "dos",
      ]);
    });

    test("ultimos no ve los resúmenes de otro usuario", async () => {
      const uno = await crear();
      const otro = await crear();
      await uno.almacen.guardar(uno.usuarioId, datos("2026-12-08", "et"), []);

      expect(await otro.almacen.ultimos(otro.usuarioId, 10)).toEqual([]);
    });

    test("guardar vincula al resumen solo los mails indicados del usuario", async () => {
      const uno = await crear();
      const otro = await crear();
      for (const id of ["m1", "m2", "m3"]) await uno.registrarMail(id);
      await otro.registrarMail("m1");

      const id = await uno.almacen.guardar(uno.usuarioId, datos("2026-12-08", "et"), ["m1", "m2"]);

      expect(await uno.resumenDeMail("m1")).toBe(id);
      expect(await uno.resumenDeMail("m2")).toBe(id);
      expect(await uno.resumenDeMail("m3")).toBeNull();
      // El mismo mailId de otro usuario no se toca.
      expect(await otro.resumenDeMail("m1")).toBeNull();
    });

    test("mailsInsertados reconoce los mails de resumen que dejó Inboxa", async () => {
      const { almacen, usuarioId } = await crear();
      const otro = await crear();
      await almacen.guardar(usuarioId, { ...datos("2026-12-08", "et"), mailInsertadoId: "ins-1" }, []);

      expect(await almacen.mailsInsertados(usuarioId, ["ins-1", "real-1"])).toEqual(
        new Set(["ins-1"]),
      );
      expect(await otro.almacen.mailsInsertados(otro.usuarioId, ["ins-1"])).toEqual(new Set());
      expect(await almacen.mailsInsertados(usuarioId, [])).toEqual(new Set());
    });
  });
}

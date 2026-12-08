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

    test("guardar acepta mailIds de mails registrados", async () => {
      const { almacen, usuarioId, registrarMail } = await crear();
      await registrarMail("m1");
      await registrarMail("m2");

      await expect(
        almacen.guardar(usuarioId, datos("2026-12-08", "et"), ["m1", "m2"]),
      ).resolves.toEqual(expect.any(String));
    });
  });
}

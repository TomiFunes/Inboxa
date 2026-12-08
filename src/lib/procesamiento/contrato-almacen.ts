// Batería de tests compartida: la misma se corre contra AlmacenEnMemoria
// (almacen.test.ts) y contra AlmacenPrisma con la base real
// (almacen-prisma.int.test.ts). Si las dos pasan, el doble en memoria que
// usan los tests del orquestador se comporta como la base.
import { describe, expect, test } from "vitest";
import type { AlmacenProcesamiento, RegistroProcesado } from "./almacen";

export type CrearAlmacen = () => Promise<{
  almacen: AlmacenProcesamiento;
  usuarioId: string;
}>;

const registro = (
  mailId: string,
  hiloId: string,
  carpetaId: string | null,
): RegistroProcesado => ({
  mailId,
  hiloId,
  carpetaId,
  confianza: "alta",
  quePide: "",
  plazo: null,
  movido: false,
  remitente: "Ana <ana@empresa.com>",
  asunto: `Asunto ${mailId}`,
  recibidoEn: new Date("2026-12-07T08:00:00Z"),
});

export function contratoDeAlmacen(nombre: string, crear: CrearAlmacen) {
  describe(`contrato de AlmacenProcesamiento: ${nombre}`, () => {
    test("asegurarCarpetas crea las 7 y es idempotente", async () => {
      const { almacen, usuarioId } = await crear();
      const primera = await almacen.asegurarCarpetas(usuarioId);
      const segunda = await almacen.asegurarCarpetas(usuarioId);

      expect(primera.map((c) => c.clave)).toEqual([
        "requiere_accion",
        "por_responder",
        "informativo",
        "administracion",
        "notificaciones",
        "newsletters",
        "personal",
      ]);
      expect(segunda.map((c) => c.id)).toEqual(primera.map((c) => c.id));
      expect(primera[0]).toMatchObject({ quedaEnBandeja: true, idEnProveedor: null });
      expect(primera[3].descripcion).toContain("facturas");
    });

    test("mailsYaProcesados devuelve solo los guardados", async () => {
      const { almacen, usuarioId } = await crear();
      await almacen.guardarProcesado(usuarioId, registro("m1", "h1", null));

      expect(await almacen.mailsYaProcesados(usuarioId, ["m1", "m2"])).toEqual(
        new Set(["m1"]),
      );
      expect(await almacen.mailsYaProcesados(usuarioId, [])).toEqual(new Set());
    });

    test("guardarProcesado dos veces el mismo mail no falla ni duplica", async () => {
      const { almacen, usuarioId } = await crear();
      await almacen.guardarProcesado(usuarioId, registro("m1", "h1", null));
      await almacen.guardarProcesado(usuarioId, registro("m1", "h1", null));

      expect(await almacen.mailsYaProcesados(usuarioId, ["m1"])).toEqual(new Set(["m1"]));
    });

    test("hilosProtegidos: conversaciones que pasaron por una carpeta que queda en la bandeja", async () => {
      const { almacen, usuarioId } = await crear();
      const carpetas = await almacen.asegurarCarpetas(usuarioId);
      const id = (clave: string) => carpetas.find((c) => c.clave === clave)!.id;
      await almacen.guardarProcesado(usuarioId, registro("m1", "h1", id("requiere_accion")));
      await almacen.guardarProcesado(usuarioId, registro("m2", "h2", id("informativo")));
      await almacen.guardarProcesado(usuarioId, registro("m3", "h3", null));
      await almacen.guardarProcesado(usuarioId, registro("m5", "h5", id("personal")));

      expect(
        await almacen.hilosProtegidos(usuarioId, ["h1", "h2", "h3", "h4", "h5"]),
      ).toEqual(new Set(["h1", "h5"]));
    });

    test("guardarIdEnProveedor se ve en la próxima asegurarCarpetas", async () => {
      const { almacen, usuarioId } = await crear();
      const [primera] = await almacen.asegurarCarpetas(usuarioId);
      await almacen.guardarIdEnProveedor(primera.id, "Label_1");

      const [otraVez] = await almacen.asegurarCarpetas(usuarioId);
      expect(otraVez.idEnProveedor).toBe("Label_1");
    });
  });
}

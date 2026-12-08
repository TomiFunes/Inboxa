// Batería compartida: la misma corre contra AlmacenRemitentesEnMemoria
// (almacen.test.ts) y contra AlmacenRemitentesPrisma con la base real
// (almacen-prisma.int.test.ts). Así el doble en memoria se comporta como la base.
import { describe, expect, test } from "vitest";
import type { AlmacenRemitentes } from "./almacen";

export type CrearAlmacenRemitentes = (opciones?: { tope?: number }) => Promise<{
  almacen: AlmacenRemitentes;
  usuarioId: string;
  otroUsuarioId: string;
}>;

export function contratoDeAlmacenRemitentes(nombre: string, crear: CrearAlmacenRemitentes) {
  describe(`contrato de AlmacenRemitentes: ${nombre}`, () => {
    test("sin remitentes, la lista está vacía", async () => {
      const { almacen, usuarioId } = await crear();
      expect(await almacen.listar(usuarioId)).toEqual([]);
    });

    test("agrega y lista ordenado por email", async () => {
      const { almacen, usuarioId } = await crear();
      expect(await almacen.agregar(usuarioId, "zoe@x.com")).toBe("agregado");
      expect(await almacen.agregar(usuarioId, "ana@x.com")).toBe("agregado");
      expect((await almacen.listar(usuarioId)).map((r) => r.email)).toEqual([
        "ana@x.com",
        "zoe@x.com",
      ]);
    });

    test("uno repetido no se duplica", async () => {
      const { almacen, usuarioId } = await crear();
      await almacen.agregar(usuarioId, "ana@x.com");
      expect(await almacen.agregar(usuarioId, "ana@x.com")).toBe("ya-estaba");
      expect(await almacen.listar(usuarioId)).toHaveLength(1);
    });

    test("dos agregados iguales a la vez dejan una sola fila y ninguno falla", async () => {
      const { almacen, usuarioId } = await crear();
      const resultados = await Promise.all([
        almacen.agregar(usuarioId, "ana@x.com"),
        almacen.agregar(usuarioId, "ana@x.com"),
      ]);
      expect(resultados.sort()).toEqual(["agregado", "ya-estaba"]);
      expect(await almacen.listar(usuarioId)).toHaveLength(1);
    });

    test("respeta el tope", async () => {
      const { almacen, usuarioId } = await crear({ tope: 2 });
      await almacen.agregar(usuarioId, "a@x.com");
      await almacen.agregar(usuarioId, "b@x.com");
      expect(await almacen.agregar(usuarioId, "c@x.com")).toBe("tope");
      // Uno que ya estaba no choca con el tope.
      expect(await almacen.agregar(usuarioId, "a@x.com")).toBe("ya-estaba");
      expect(await almacen.listar(usuarioId)).toHaveLength(2);
    });

    test("quitar borra solo el del usuario", async () => {
      const { almacen, usuarioId, otroUsuarioId } = await crear();
      await almacen.agregar(usuarioId, "ana@x.com");
      await almacen.agregar(otroUsuarioId, "ana@x.com");
      const [mio] = await almacen.listar(usuarioId);
      const [ajeno] = await almacen.listar(otroUsuarioId);

      await almacen.quitar(usuarioId, ajeno.id);
      expect(await almacen.listar(otroUsuarioId)).toHaveLength(1);

      await almacen.quitar(usuarioId, mio.id);
      expect(await almacen.listar(usuarioId)).toEqual([]);
    });

    test("cada usuario ve solo lo suyo", async () => {
      const { almacen, usuarioId, otroUsuarioId } = await crear();
      await almacen.agregar(usuarioId, "ana@x.com");
      expect(await almacen.listar(otroUsuarioId)).toEqual([]);
    });
  });
}

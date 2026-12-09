// Batería compartida: la misma corre contra AlmacenRemitentesEnMemoria
// (almacen.test.ts) y contra AlmacenRemitentesPrisma con la base real
// (almacen-prisma.int.test.ts). Así el doble en memoria se comporta como la base.
import { describe, expect, test } from "vitest";
import type { SenderStore } from "./store";

export type CreateSenderStore = (options?: { limit?: number }) => Promise<{
  store: SenderStore;
  userId: string;
  otherUserId: string;
}>;

export function senderStoreContract(name: string, create: CreateSenderStore) {
  describe(`contrato de AlmacenRemitentes: ${name}`, () => {
    test("sin remitentes, la lista está vacía", async () => {
      const { store, userId } = await create();
      expect(await store.list(userId)).toEqual([]);
    });

    test("agrega y lista ordenado por email", async () => {
      const { store, userId } = await create();
      expect(await store.add(userId, "zoe@x.com")).toBe("added");
      expect(await store.add(userId, "ana@x.com")).toBe("added");
      expect((await store.list(userId)).map((r) => r.email)).toEqual([
        "ana@x.com",
        "zoe@x.com",
      ]);
    });

    test("uno repetido no se duplica", async () => {
      const { store, userId } = await create();
      await store.add(userId, "ana@x.com");
      expect(await store.add(userId, "ana@x.com")).toBe("already-added");
      expect(await store.list(userId)).toHaveLength(1);
    });

    test("dos agregados iguales a la vez dejan una sola fila y ninguno falla", async () => {
      const { store, userId } = await create();
      const results = await Promise.all([
        store.add(userId, "ana@x.com"),
        store.add(userId, "ana@x.com"),
      ]);
      expect(results.sort()).toEqual(["added", "already-added"]);
      expect(await store.list(userId)).toHaveLength(1);
    });

    test("respeta el tope", async () => {
      const { store, userId } = await create({ limit: 2 });
      await store.add(userId, "a@x.com");
      await store.add(userId, "b@x.com");
      expect(await store.add(userId, "c@x.com")).toBe("limit");
      // Uno que ya estaba no choca con el tope.
      expect(await store.add(userId, "a@x.com")).toBe("already-added");
      expect(await store.list(userId)).toHaveLength(2);
    });

    test("quitar borra solo el del usuario", async () => {
      const { store, userId, otherUserId } = await create();
      await store.add(userId, "ana@x.com");
      await store.add(otherUserId, "ana@x.com");
      const [mine] = await store.list(userId);
      const [theirs] = await store.list(otherUserId);

      await store.remove(userId, theirs.id);
      expect(await store.list(otherUserId)).toHaveLength(1);

      await store.remove(userId, mine.id);
      expect(await store.list(userId)).toEqual([]);
    });

    test("cada usuario ve solo lo suyo", async () => {
      const { store, userId, otherUserId } = await create();
      await store.add(userId, "ana@x.com");
      expect(await store.list(otherUserId)).toEqual([]);
    });
  });
}

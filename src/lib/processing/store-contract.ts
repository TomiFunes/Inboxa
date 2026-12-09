// Batería de tests compartida: la misma se corre contra AlmacenEnMemoria
// (almacen.test.ts) y contra AlmacenPrisma con la base real
// (almacen-prisma.int.test.ts). Si las dos pasan, el doble en memoria que
// usan los tests del orquestador se comporta como la base.
import { describe, expect, test } from "vitest";
import type { ProcessingStore, ProcessedRecord } from "./store";

export type CreateProcessingStore = () => Promise<{
  store: ProcessingStore;
  userId: string;
}>;

const record = (
  mailId: string,
  threadId: string,
  folderId: string | null,
): ProcessedRecord => ({
  mailId,
  threadId,
  folderId,
  confidence: "alta",
  ask: "",
  deadline: null,
  moved: false,
  sender: "Ana <ana@empresa.com>",
  subject: `Asunto ${mailId}`,
  receivedAt: new Date("2026-12-07T08:00:00Z"),
});

export function processingStoreContract(name: string, create: CreateProcessingStore) {
  describe(`contrato de AlmacenProcesamiento: ${name}`, () => {
    test("asegurarCarpetas crea las 7 y es idempotente", async () => {
      const { store, userId } = await create();
      const first = await store.ensureFolders(userId);
      const second = await store.ensureFolders(userId);

      expect(first.map((c) => c.key)).toEqual([
        "requiere_accion",
        "por_responder",
        "informativo",
        "administracion",
        "notificaciones",
        "newsletters",
        "personal",
      ]);
      expect(second.map((c) => c.id)).toEqual(first.map((c) => c.id));
      expect(first[0]).toMatchObject({ staysInInbox: true, externalId: null });
      expect(first[3].description).toContain("facturas");
    });

    test("mailsYaProcesados devuelve solo los guardados", async () => {
      const { store, userId } = await create();
      await store.saveProcessed(userId, record("m1", "h1", null));

      expect(await store.alreadyProcessedIds(userId, ["m1", "m2"])).toEqual(
        new Set(["m1"]),
      );
      expect(await store.alreadyProcessedIds(userId, [])).toEqual(new Set());
    });

    test("guardarProcesado dos veces el mismo mail no falla ni duplica", async () => {
      const { store, userId } = await create();
      await store.saveProcessed(userId, record("m1", "h1", null));
      await store.saveProcessed(userId, record("m1", "h1", null));

      expect(await store.alreadyProcessedIds(userId, ["m1"])).toEqual(new Set(["m1"]));
    });

    test("hilosProtegidos: conversaciones que pasaron por una carpeta que queda en la bandeja", async () => {
      const { store, userId } = await create();
      const folders = await store.ensureFolders(userId);
      const id = (key: string) => folders.find((c) => c.key === key)!.id;
      await store.saveProcessed(userId, record("m1", "h1", id("requiere_accion")));
      await store.saveProcessed(userId, record("m2", "h2", id("informativo")));
      await store.saveProcessed(userId, record("m3", "h3", null));
      await store.saveProcessed(userId, record("m5", "h5", id("personal")));

      expect(
        await store.protectedThreads(userId, ["h1", "h2", "h3", "h4", "h5"]),
      ).toEqual(new Set(["h1", "h5"]));
    });

    test("guardarIdEnProveedor se ve en la próxima asegurarCarpetas", async () => {
      const { store, userId } = await create();
      const [first] = await store.ensureFolders(userId);
      await store.saveExternalId(first.id, "Label_1");

      const [again] = await store.ensureFolders(userId);
      expect(again.externalId).toBe("Label_1");
    });
  });
}

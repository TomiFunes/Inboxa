// Batería compartida: la misma corre contra AlmacenResumenesEnMemoria
// (almacen.test.ts) y contra AlmacenResumenesPrisma con la base real
// (almacen-prisma.int.test.ts). Así el doble en memoria se comporta como la base.
import { describe, expect, test } from "vitest";
import type { SummaryStore, SummaryContent } from "./store";

export type CreateSummaryStore = () => Promise<{
  store: SummaryStore;
  userId: string;
  /** Registra un MailProcesado del usuario, para poder vincularlo a un resumen. */
  recordMail: (mailId: string) => Promise<void>;
  /** Resumen al que quedó vinculado un MailProcesado del usuario (null si ninguno). */
  summaryOfMail: (mailId: string) => Promise<string | null>;
}>;

const content = (ask: string): SummaryContent => ({
  actionRequired: [
    {
      mailId: "m1",
      sender: "Ana López",
      subject: "Presupuesto",
      ask,
      deadline: "viernes",
      folder: "requiere_accion",
      link: "https://correo.test/h1",
    },
  ],
  toReply: [],
  sorted: { notificaciones: 2 },
  uncertain: [],
});

const data = (date: string, labelId: string, ask = "Aprobar") => ({
  date,
  content: content(ask),
  insertedMailId: `insertado-${labelId}-${date}`,
  labelId,
});

export function summaryStoreContract(name: string, create: CreateSummaryStore) {
  describe(`contrato de AlmacenResumenes: ${name}`, () => {
    test("ultimaEtiqueta es null sin resúmenes y la del más nuevo después", async () => {
      const { store, userId } = await create();
      expect(await store.latestLabel(userId)).toBeNull();

      await store.save(userId, data("2026-12-07", "et-1"), []);
      await store.save(userId, data("2026-12-08", "et-2"), []);

      expect(await store.latestLabel(userId)).toBe("et-2");
    });

    test("guardar devuelve un id y ultimos lo trae con fecha y contenido", async () => {
      const { store, userId } = await create();
      const id = await store.save(userId, data("2026-12-08", "et-1"), []);

      const [saved] = await store.latest(userId, 10);
      expect(saved.id).toBe(id);
      expect(saved.date).toBe("2026-12-08");
      expect(saved.content).toEqual(content("Aprobar"));
      expect(saved.createdAt).toBeInstanceOf(Date);
    });

    test("ultimos va del más nuevo al más viejo y respeta la cantidad", async () => {
      const { store, userId } = await create();
      await store.save(userId, data("2026-12-06", "et", "uno"), []);
      await store.save(userId, data("2026-12-07", "et", "dos"), []);
      await store.save(userId, data("2026-12-08", "et", "tres"), []);

      const latest = await store.latest(userId, 2);
      expect(latest.map((r) => r.content.actionRequired[0].ask)).toEqual([
        "tres",
        "dos",
      ]);
    });

    test("ultimos no ve los resúmenes de otro usuario", async () => {
      const one = await create();
      const other = await create();
      await one.store.save(one.userId, data("2026-12-08", "et"), []);

      expect(await other.store.latest(other.userId, 10)).toEqual([]);
    });

    test("guardar vincula al resumen solo los mails indicados del usuario", async () => {
      const one = await create();
      const other = await create();
      for (const id of ["m1", "m2", "m3"]) await one.recordMail(id);
      await other.recordMail("m1");

      const id = await one.store.save(one.userId, data("2026-12-08", "et"), ["m1", "m2"]);

      expect(await one.summaryOfMail("m1")).toBe(id);
      expect(await one.summaryOfMail("m2")).toBe(id);
      expect(await one.summaryOfMail("m3")).toBeNull();
      // El mismo mailId de otro usuario no se toca.
      expect(await other.summaryOfMail("m1")).toBeNull();
    });

    test("mailsInsertados reconoce los mails de resumen que dejó Inboxa", async () => {
      const { store, userId } = await create();
      const other = await create();
      await store.save(userId, { ...data("2026-12-08", "et"), insertedMailId: "ins-1" }, []);

      expect(await store.insertedMails(userId, ["ins-1", "real-1"])).toEqual(
        new Set(["ins-1"]),
      );
      expect(await other.store.insertedMails(other.userId, ["ins-1"])).toEqual(new Set());
      expect(await store.insertedMails(userId, [])).toEqual(new Set());
    });
  });
}

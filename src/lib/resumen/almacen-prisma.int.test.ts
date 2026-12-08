import { afterEach, expect, test } from "vitest";
import { obtenerDb } from "@/lib/db";
import { AlmacenResumenesPrisma } from "./almacen-prisma";
import { contratoDeAlmacenResumenes } from "./contrato-almacen";

const db = obtenerDb();
const usuarios: string[] = [];

// Al borrar el usuario, la cascada borra sus resúmenes y mails procesados.
afterEach(async () => {
  await db.usuario.deleteMany({ where: { id: { in: usuarios.splice(0) } } });
});

async function crearUsuario() {
  const usuario = await db.usuario.create({
    data: { email: `test-${crypto.randomUUID()}@inboxa.test`, nombre: "Ada Test" },
  });
  usuarios.push(usuario.id);
  return usuario.id;
}

const registrarMail = (usuarioId: string) => async (mailId: string) => {
  await db.mailProcesado.create({
    data: {
      usuarioId,
      mailId,
      hiloId: `hilo-${mailId}`,
      confianza: "alta",
      quePide: "",
      movido: false,
      remitente: "Ana <ana@empresa.com>",
      asunto: "Hola",
      recibidoEn: new Date("2026-12-08T08:00:00Z"),
    },
  });
};

contratoDeAlmacenResumenes("Prisma", async () => {
  const usuarioId = await crearUsuario();
  return {
    almacen: new AlmacenResumenesPrisma(db),
    usuarioId,
    registrarMail: registrarMail(usuarioId),
    resumenDeMail: async (mailId) =>
      (
        await db.mailProcesado.findUniqueOrThrow({
          where: { usuarioId_mailId: { usuarioId, mailId } },
          select: { resumenId: true },
        })
      ).resumenId,
  };
});

test("guardar pone resumen_id a los mails procesados de la corrida", async () => {
  const usuarioId = await crearUsuario();
  await registrarMail(usuarioId)("m1");
  await registrarMail(usuarioId)("m2");
  await registrarMail(usuarioId)("m3");

  const id = await new AlmacenResumenesPrisma(db).guardar(
    usuarioId,
    {
      fecha: "2026-12-08",
      contenido: { requiereAccion: [], porResponder: [], ordenados: {}, dudosos: [] },
      mailInsertadoId: "ins-1",
      etiquetaId: "et-1",
    },
    ["m1", "m2"],
  );

  const mails = await db.mailProcesado.findMany({
    where: { usuarioId },
    orderBy: { mailId: "asc" },
    select: { mailId: true, resumenId: true },
  });
  expect(mails).toEqual([
    { mailId: "m1", resumenId: id },
    { mailId: "m2", resumenId: id },
    { mailId: "m3", resumenId: null },
  ]);
});

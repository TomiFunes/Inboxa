import { afterEach } from "vitest";
import { obtenerDb } from "@/lib/db";
import { AlmacenPrisma } from "./almacen-prisma";
import { contratoDeAlmacen } from "./contrato-almacen";

const db = obtenerDb();
const usuarios: string[] = [];

// Al borrar el usuario, la cascada borra sus carpetas y mails procesados.
afterEach(async () => {
  await db.usuario.deleteMany({ where: { id: { in: usuarios.splice(0) } } });
});

contratoDeAlmacen("Prisma", async () => {
  const usuario = await db.usuario.create({
    data: { email: `test-${crypto.randomUUID()}@inboxa.test`, nombre: "Ada Test" },
  });
  usuarios.push(usuario.id);
  return { almacen: new AlmacenPrisma(db), usuarioId: usuario.id };
});

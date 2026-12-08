import { afterEach } from "vitest";
import { obtenerDb } from "@/lib/db";
import { AlmacenRemitentesPrisma } from "./almacen-prisma";
import { contratoDeAlmacenRemitentes } from "./contrato-almacen";

const db = obtenerDb();
const usuarios: string[] = [];

// Al borrar el usuario, la cascada borra sus remitentes.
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

contratoDeAlmacenRemitentes("Prisma", async (opciones) => ({
  almacen: new AlmacenRemitentesPrisma(db, opciones),
  usuarioId: await crearUsuario(),
  otroUsuarioId: await crearUsuario(),
}));

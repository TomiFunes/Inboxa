import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { betterAuth } from "better-auth";
import { testUtils } from "better-auth/plugins";
import { configuracionAuth, obtenerAuth } from "@/lib/auth/auth";
import { obtenerDb } from "@/lib/db";

// Instancia SOLO para tests: misma configuración que la app + testUtils,
// que permite crear sesiones sin pasar por Google. Nunca va en producción.
const authDeTest = betterAuth({
  ...configuracionAuth(),
  plugins: [testUtils()],
});

const db = obtenerDb();
const email = `auth-${Date.now()}@inboxa.test`;
let usuarioId: string;

beforeAll(async () => {
  const { test: ayuda } = await authDeTest.$context;
  const guardado = await ayuda.saveUser(
    ayuda.createUser({ email, name: "Ada Test" }),
  );
  usuarioId = guardado.id;
});

afterAll(async () => {
  // onDelete: Cascade borra también sus sesiones y cuentas.
  await db.usuario.deleteMany({ where: { email } });
});

async function iniciarSesion() {
  const { test: ayuda } = await authDeTest.$context;
  return ayuda.login({ userId: usuarioId });
}

describe("autenticación (integración)", () => {
  test("el usuario se guarda en nuestra tabla con los valores por defecto", async () => {
    const fila = await db.usuario.findUniqueOrThrow({ where: { email } });
    expect(fila.nombre).toBe("Ada Test");
    expect(fila.horaEntrada).toBe("09:00");
    expect(fila.zonaHoraria).toBe("America/Argentina/Buenos_Aires");
  });

  test("la app reconoce una sesión válida", async () => {
    const { headers } = await iniciarSesion();

    const sesion = await obtenerAuth().api.getSession({ headers });

    expect(sesion?.user.email).toBe(email);
    expect(sesion?.user.name).toBe("Ada Test");
    expect(sesion?.user.horaEntrada).toBe("09:00");
  });

  test("la sesión expone el idioma del perfil", async () => {
    const { headers } = await iniciarSesion();

    const sesion = await obtenerAuth().api.getSession({ headers });

    expect(sesion?.user.idioma).toBe("en");
  });

  test("al crear una sesión, el hook copia la cookie de idioma al perfil", async () => {
    // testUtils crea sesiones sin una request real (el hook recibe contexto
    // null), así que se llama al hook con un contexto que trae la cookie.
    const despues = configuracionAuth().databaseHooks.session.create.after;
    const contexto = { getCookie: (nombre: string) => (nombre === "inboxa-idioma" ? "es" : null) };

    await despues(
      { userId: usuarioId } as Parameters<typeof despues>[0],
      contexto as unknown as Parameters<typeof despues>[1],
    );

    const fila = await db.usuario.findUniqueOrThrow({ where: { id: usuarioId } });
    expect(fila.idioma).toBe("es");
    await db.usuario.update({ where: { id: usuarioId }, data: { idioma: "en" } });
  });

  test("el hook sin contexto no falla ni cambia nada", async () => {
    const despues = configuracionAuth().databaseHooks.session.create.after;
    await expect(
      despues({ userId: usuarioId } as Parameters<typeof despues>[0], null),
    ).resolves.toBeUndefined();
  });

  test("una sesión vencida no sirve", async () => {
    const { headers, token } = await iniciarSesion();
    await db.sesion.update({
      where: { token },
      data: { expiresAt: new Date(Date.now() - 60_000) },
    });

    const sesion = await obtenerAuth().api.getSession({ headers });

    expect(sesion).toBeNull();
  });

  test("cerrar sesión la borra de la base", async () => {
    const { headers, token } = await iniciarSesion();

    await obtenerAuth().api.signOut({ headers });

    expect(await db.sesion.findUnique({ where: { token } })).toBeNull();
    expect(await obtenerAuth().api.getSession({ headers })).toBeNull();
  });

  test("sin cookie no hay sesión", async () => {
    const sesion = await obtenerAuth().api.getSession({ headers: new Headers() });
    expect(sesion).toBeNull();
  });
});

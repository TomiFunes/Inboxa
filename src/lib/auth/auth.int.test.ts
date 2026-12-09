import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { betterAuth } from "better-auth";
import { testUtils } from "better-auth/plugins";
import { authConfig, getAuth } from "@/lib/auth/auth";
import { getDb } from "@/lib/db";

// Instancia SOLO para tests: misma configuración que la app + testUtils,
// que permite crear sesiones sin pasar por Google. Nunca va en producción.
const testAuth = betterAuth({
  ...authConfig(),
  plugins: [testUtils()],
});

const db = getDb();
const email = `auth-${Date.now()}@inboxa.test`;
let userId: string;

beforeAll(async () => {
  const { test: helpers } = await testAuth.$context;
  const saved = await helpers.saveUser(
    helpers.createUser({ email, name: "Ada Test" }),
  );
  userId = saved.id;
});

afterAll(async () => {
  // onDelete: Cascade borra también sus sesiones y cuentas.
  await db.user.deleteMany({ where: { email } });
});

async function signInTestUser() {
  const { test: helpers } = await testAuth.$context;
  return helpers.login({ userId: userId });
}

describe("autenticación (integración)", () => {
  test("el usuario se guarda en nuestra tabla con los valores por defecto", async () => {
    const row = await db.user.findUniqueOrThrow({ where: { email } });
    expect(row.name).toBe("Ada Test");
    expect(row.workStartTime).toBe("09:00");
    expect(row.timeZone).toBe("America/Argentina/Buenos_Aires");
  });

  test("la app reconoce una sesión válida", async () => {
    const { headers } = await signInTestUser();

    const session = await getAuth().api.getSession({ headers });

    expect(session?.user.email).toBe(email);
    expect(session?.user.name).toBe("Ada Test");
    expect(session?.user.workStartTime).toBe("09:00");
  });

  test("la sesión expone el idioma del perfil", async () => {
    const { headers } = await signInTestUser();

    const session = await getAuth().api.getSession({ headers });

    expect(session?.user.language).toBe("en");
  });

  test("al crear una sesión, el hook copia la cookie de idioma al perfil", async () => {
    // testUtils crea sesiones sin una request real (el hook recibe contexto
    // null), así que se llama al hook con un contexto que trae la cookie.
    const afterHook = authConfig().databaseHooks.session.create.after;
    const context = { getCookie: (name: string) => (name === "inboxa-language" ? "es" : null) };

    await afterHook(
      { userId: userId } as Parameters<typeof afterHook>[0],
      context as unknown as Parameters<typeof afterHook>[1],
    );

    const row = await db.user.findUniqueOrThrow({ where: { id: userId } });
    expect(row.language).toBe("es");
    await db.user.update({ where: { id: userId }, data: { language: "en" } });
  });

  test("el hook sin contexto no falla ni cambia nada", async () => {
    const afterHook = authConfig().databaseHooks.session.create.after;
    await expect(
      afterHook({ userId: userId } as Parameters<typeof afterHook>[0], null),
    ).resolves.toBeUndefined();
  });

  test("una sesión vencida no sirve", async () => {
    const { headers, token } = await signInTestUser();
    await db.session.update({
      where: { token },
      data: { expiresAt: new Date(Date.now() - 60_000) },
    });

    const session = await getAuth().api.getSession({ headers });

    expect(session).toBeNull();
  });

  test("cerrar sesión la borra de la base", async () => {
    const { headers, token } = await signInTestUser();

    await getAuth().api.signOut({ headers });

    expect(await db.session.findUnique({ where: { token } })).toBeNull();
    expect(await getAuth().api.getSession({ headers })).toBeNull();
  });

  test("sin cookie no hay sesión", async () => {
    const session = await getAuth().api.getSession({ headers: new Headers() });
    expect(session).toBeNull();
  });
});

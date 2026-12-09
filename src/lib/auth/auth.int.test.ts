import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { betterAuth } from "better-auth";
import { testUtils } from "better-auth/plugins";
import { authConfig, getAuth } from "@/lib/auth/auth";
import { getDb } from "@/lib/db";

// Instance ONLY for tests: same configuration as the app + testUtils,
// which creates sessions without going through Google. Never in production.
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
  // onDelete: Cascade also deletes their sessions and accounts.
  await db.user.deleteMany({ where: { email } });
});

async function signInTestUser() {
  const { test: helpers } = await testAuth.$context;
  return helpers.login({ userId: userId });
}

describe("authentication (integration)", () => {
  test("the user is saved in our table with the default values", async () => {
    const row = await db.user.findUniqueOrThrow({ where: { email } });
    expect(row.name).toBe("Ada Test");
    expect(row.workStartTime).toBe("09:00");
    expect(row.timeZone).toBe("America/Argentina/Buenos_Aires");
  });

  test("the app recognizes a valid session", async () => {
    const { headers } = await signInTestUser();

    const session = await getAuth().api.getSession({ headers });

    expect(session?.user.email).toBe(email);
    expect(session?.user.name).toBe("Ada Test");
    expect(session?.user.workStartTime).toBe("09:00");
  });

  test("the session exposes the profile language", async () => {
    const { headers } = await signInTestUser();

    const session = await getAuth().api.getSession({ headers });

    expect(session?.user.language).toBe("en");
  });

  test("creating a session, the hook copies the language cookie to the profile", async () => {
    // testUtils creates sessions without a real request (the hook gets a null
    // context), so the hook is called with a context that carries the cookie.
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

  test("the hook without context neither fails nor changes anything", async () => {
    const afterHook = authConfig().databaseHooks.session.create.after;
    await expect(
      afterHook({ userId: userId } as Parameters<typeof afterHook>[0], null),
    ).resolves.toBeUndefined();
  });

  test("an expired session does not work", async () => {
    const { headers, token } = await signInTestUser();
    await db.session.update({
      where: { token },
      data: { expiresAt: new Date(Date.now() - 60_000) },
    });

    const session = await getAuth().api.getSession({ headers });

    expect(session).toBeNull();
  });

  test("signing out deletes it from the database", async () => {
    const { headers, token } = await signInTestUser();

    await getAuth().api.signOut({ headers });

    expect(await db.session.findUnique({ where: { token } })).toBeNull();
    expect(await getAuth().api.getSession({ headers })).toBeNull();
  });

  test("no cookie, no session", async () => {
    const session = await getAuth().api.getSession({ headers: new Headers() });
    expect(session).toBeNull();
  });
});

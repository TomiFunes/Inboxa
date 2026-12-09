import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { obtenerDb } from "@/lib/db";
import { guardarIdiomaDelUsuario, sincronizarIdiomaDelPerfil } from "./profile";

const db = obtenerDb();
let usuarioId: string;

beforeEach(async () => {
  const usuario = await db.usuario.create({
    data: { email: `idioma-${crypto.randomUUID()}@inboxa.test`, nombre: "Ada Test" },
  });
  usuarioId = usuario.id;
});

afterEach(async () => {
  await db.usuario.delete({ where: { id: usuarioId } });
});

async function idiomaGuardado() {
  return (await db.usuario.findUniqueOrThrow({ where: { id: usuarioId } })).idioma;
}

describe("idioma del perfil (integración)", () => {
  test("un usuario nuevo arranca en inglés", async () => {
    expect(await idiomaGuardado()).toBe("en");
  });

  test("guardarIdiomaDelUsuario lo cambia", async () => {
    await guardarIdiomaDelUsuario(usuarioId, "es");
    expect(await idiomaGuardado()).toBe("es");
  });

  test("al iniciar sesión con la cookie es, el perfil pasa a es", async () => {
    await sincronizarIdiomaDelPerfil(usuarioId, "es");
    expect(await idiomaGuardado()).toBe("es");
  });

  test("sin cookie, el perfil no cambia", async () => {
    await guardarIdiomaDelUsuario(usuarioId, "es");
    await sincronizarIdiomaDelPerfil(usuarioId, null);
    expect(await idiomaGuardado()).toBe("es");
  });

  test("con una cookie inválida, el perfil no cambia", async () => {
    await sincronizarIdiomaDelPerfil(usuarioId, "fr");
    expect(await idiomaGuardado()).toBe("en");
  });
});

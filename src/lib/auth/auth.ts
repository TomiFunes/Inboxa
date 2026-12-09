import "server-only";
import { betterAuth, type BetterAuthOptions } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { getDb } from "@/lib/db";
import { LANGUAGE_COOKIE, DEFAULT_LANGUAGE } from "@/lib/i18n/languages";
import { syncProfileLanguage } from "@/lib/i18n/profile";

// src/lib/auth/ es el único lugar de la app que conoce a Better Auth.
// El resto usa verificarSesion() / obtenerSesion() de ./session.ts.

/**
 * Configuración de Better Auth, sin plugins. Se comparte con la instancia de
 * los tests de integración, que le agrega el plugin testUtils: así los tests
 * prueban exactamente esta configuración y no una copia.
 */
export function authConfig() {
  return {
    database: prismaAdapter(getDb(), { provider: "postgresql" }),
    advanced: {
      // Los IDs los genera Prisma (UUID v7, ver schema.prisma), igual que en
      // el resto de las tablas.
      database: { generateId: false },
    },

    // Better Auth usa nuestra tabla `usuarios` con sus nombres por defecto
    // (modelo User, db.user): no hace falta mapear modelos ni campos.
    user: {
      additionalFields: {
        // input: false → el usuario no puede fijarlos al registrarse; se
        // cambian desde la configuración de la app (Fase 5).
        workStartTime: {
          type: "string",
          required: true,
          defaultValue: "09:00",
          input: false,
        },
        timeZone: {
          type: "string",
          required: true,
          defaultValue: "America/Argentina/Buenos_Aires",
          input: false,
        },
        // Se cambia con el selector de idioma (ver src/lib/i18n/actions.ts).
        language: {
          type: "string",
          required: true,
          defaultValue: DEFAULT_LANGUAGE,
          input: false,
        },
      },
    },
    databaseHooks: {
      session: {
        create: {
          // Al iniciar sesión, el idioma elegido en este navegador (cookie)
          // pasa al perfil. Si algo falla, solo se avisa: nunca corta el login.
          after: async (session, context) => {
            try {
              await syncProfileLanguage(
                session.userId,
                context?.getCookie(LANGUAGE_COOKIE),
              );
            } catch (error) {
              console.warn("[idioma] no se pudo sincronizar al iniciar sesión:", error);
            }
          },
        },
      },
    },
    account: {
      // Los tokens de Google (con acceso al correo) se guardan cifrados con
      // BETTER_AUTH_SECRET: si alguien lee la base, no puede usarlos.
      encryptOAuthTokens: true,
    },

    // Solo "Continuar con Google". El login pide los scopes básicos (openid,
    // email, profile). El permiso de Gmail se pide aparte, con el botón
    // "Conectar Gmail" (ver mail-tokens.ts).
    socialProviders: {
      google: {
        clientId: process.env.GOOGLE_CLIENT_ID ?? "",
        clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
        // Siempre muestra el selector de cuentas: útil si tenés varias.
        prompt: "select_account",
        // "offline" hace que Google entregue un refresh token: con él, el
        // proceso de las 08:59 renueva el acceso sin que el usuario esté.
        accessType: "offline",
      },
    },
  } satisfies BetterAuthOptions;
}

function createAuth() {
  return betterAuth({
    ...authConfig(),
    // Permite que Better Auth escriba cookies desde Server Actions.
    // Tiene que ser el último plugin de la lista.
    plugins: [nextCookies()],
  });
}

export type Auth = ReturnType<typeof createAuth>;

let instance: Auth | undefined;

/**
 * Devuelve la instancia de Better Auth (la crea la primera vez).
 * Es perezosa por lo mismo que obtenerDb(): importar este módulo no debe
 * exigir una base configurada, por ejemplo durante `next build`.
 */
export function getAuth(): Auth {
  instance ??= createAuth();
  return instance;
}

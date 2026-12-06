import "server-only";
import { betterAuth, type BetterAuthOptions } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { obtenerDb } from "@/lib/db";

// src/lib/auth/ es el único lugar de la app que conoce a Better Auth.
// El resto usa verificarSesion() / obtenerSesion() de ./sesion.ts.

/**
 * Configuración de Better Auth, sin plugins. Se comparte con la instancia de
 * los tests de integración, que le agrega el plugin testUtils: así los tests
 * prueban exactamente esta configuración y no una copia.
 */
export function configuracionAuth() {
  return {
    database: prismaAdapter(obtenerDb(), { provider: "postgresql" }),
    advanced: {
      // Los IDs los genera Prisma (UUID v7, ver schema.prisma), igual que en
      // el resto de las tablas.
      database: { generateId: false },
    },

    // Better Auth usa nuestra tabla `usuarios`. `modelName` es la propiedad
    // del cliente de Prisma (db.usuario) y `fields` traduce sus nombres de
    // campo a los nuestros.
    user: {
      modelName: "usuario",
      fields: {
        name: "nombre",
        emailVerified: "emailVerificado",
        image: "imagen",
        createdAt: "creadoEn",
        updatedAt: "actualizadoEn",
      },
      additionalFields: {
        // input: false → el usuario no puede fijarlos al registrarse; se
        // cambian desde la configuración de la app (Fase 5).
        horaEntrada: {
          type: "string",
          required: true,
          defaultValue: "09:00",
          input: false,
        },
        zonaHoraria: {
          type: "string",
          required: true,
          defaultValue: "America/Argentina/Buenos_Aires",
          input: false,
        },
      },
    },
    session: { modelName: "sesion" },
    account: { modelName: "cuenta" },
    verification: { modelName: "verificacion" },

    // Solo "Continuar con Google". Pide los scopes básicos (openid, email,
    // profile): el acceso al correo NO va acá sino en el conector de Gmail.
    socialProviders: {
      google: {
        clientId: process.env.GOOGLE_CLIENT_ID ?? "",
        clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
        // Siempre muestra el selector de cuentas: útil si tenés varias.
        prompt: "select_account",
      },
    },
  } satisfies BetterAuthOptions;
}

function crearAuth() {
  return betterAuth({
    ...configuracionAuth(),
    // Permite que Better Auth escriba cookies desde Server Actions.
    // Tiene que ser el último plugin de la lista.
    plugins: [nextCookies()],
  });
}

export type Auth = ReturnType<typeof crearAuth>;

let instancia: Auth | undefined;

/**
 * Devuelve la instancia de Better Auth (la crea la primera vez).
 * Es perezosa por lo mismo que obtenerDb(): importar este módulo no debe
 * exigir una base configurada, por ejemplo durante `next build`.
 */
export function obtenerAuth(): Auth {
  instancia ??= crearAuth();
  return instancia;
}

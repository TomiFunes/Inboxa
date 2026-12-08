import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

// Reglas de arquitectura del CLAUDE.md, verificadas por el lint en vez de
// depender de que alguien se acuerde.
const soloGmailEnCorreo = {
  group: ["@/lib/correo/gmail/*", "**/correo/gmail/*"],
  message:
    "El código de Gmail solo se usa dentro de src/lib/correo/. Pedí un MailConnector con obtenerConectorDeCorreo().",
};
const soloBetterAuthEnAuth = {
  group: ["better-auth", "better-auth/*"],
  message:
    "Better Auth solo se importa en src/lib/auth/. Usá verificarSesion() / obtenerSesion() de @/lib/auth/sesion.",
};
const soloAnthropicEnIA = {
  group: ["@anthropic-ai/sdk", "@anthropic-ai/sdk/*"],
  message: "El SDK de Anthropic solo se importa en src/lib/ia/. Usá un Clasificador.",
};
const prohibir = (...patterns) => ({
  "no-restricted-imports": ["error", { patterns }],
});

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Una regla repetida en otro bloque REEMPLAZA a la anterior (no se suman),
  // por eso cada carpeta tiene su propio bloque con lo que le corresponde.
  {
    // scripts/ también: las herramientas de evaluación respetan las mismas reglas.
    files: ["src/**/*.{ts,tsx}", "scripts/**/*.ts"],
    ignores: ["src/lib/correo/**", "src/lib/auth/**", "src/lib/ia/**"],
    rules: prohibir(soloGmailEnCorreo, soloBetterAuthEnAuth, soloAnthropicEnIA),
  },
  {
    files: ["src/lib/correo/**/*.{ts,tsx}"],
    rules: prohibir(soloBetterAuthEnAuth, soloAnthropicEnIA),
  },
  {
    files: ["src/lib/auth/**/*.{ts,tsx}"],
    rules: prohibir(soloGmailEnCorreo, soloAnthropicEnIA),
  },
  {
    files: ["src/lib/ia/**/*.{ts,tsx}"],
    rules: prohibir(soloGmailEnCorreo, soloBetterAuthEnAuth),
  },
  // Todo texto visible sale de los diccionarios (src/lib/idioma/textos): un
  // texto escrito directo en el JSX quedaría sin traducir. Bloque propio: no
  // repite no-restricted-imports, así no reemplaza las reglas de arriba.
  {
    files: ["src/app/**/*.tsx"],
    ignores: ["**/*.test.tsx"],
    rules: {
      "react/jsx-no-literals": [
        "error",
        { allowedStrings: ["·", "—", "…", "|"], ignoreProps: true },
      ],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Cliente de Prisma: código generado, no lo escribimos a mano.
    "src/generated/**",
  ]),
]);

export default eslintConfig;

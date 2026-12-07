// @vitest-environment node
import { describe, expect, test } from "vitest";
import { ESLint } from "eslint";

// Comprueba que la regla "ningún texto suelto en el JSX" realmente dispara:
// una regla mal configurada pasaría el lint en silencio.
const eslint = new ESLint();

async function erroresDeTextoSuelto(codigo: string, filePath: string) {
  const [resultado] = await eslint.lintText(codigo, { filePath });
  return resultado.messages.filter((m) => m.ruleId === "react/jsx-no-literals");
}

// La primera pasada carga toda la configuración de ESLint (plugins de Next y
// TypeScript): en paralelo con el resto de los tests supera los 5 s por defecto.
describe("regla react/jsx-no-literals en src/app", { timeout: 30_000 }, () => {
  test("un texto escrito directo en el JSX es un error", async () => {
    const errores = await erroresDeTextoSuelto(
      "export function A() { return <p>Hola</p>; }\n",
      "src/app/ejemplo.tsx",
    );
    expect(errores).toHaveLength(1);
  });

  test("un texto que sale del diccionario no es un error", async () => {
    const errores = await erroresDeTextoSuelto(
      "export function A({ t }: { t: { hola: string } }) { return <p>{t.hola}</p>; }\n",
      "src/app/ejemplo.tsx",
    );
    expect(errores).toHaveLength(0);
  });

  test("los signos sueltos permitidos no son un error", async () => {
    const errores = await erroresDeTextoSuelto(
      "export function A() { return <p>…</p>; }\n",
      "src/app/ejemplo.tsx",
    );
    expect(errores).toHaveLength(0);
  });

  test("en los tests se pueden escribir textos", async () => {
    const errores = await erroresDeTextoSuelto(
      "export function A() { return <p>Hola</p>; }\n",
      "src/app/ejemplo.test.tsx",
    );
    expect(errores).toHaveLength(0);
  });
});

async function importsProhibidos(codigo: string, filePath: string) {
  const [resultado] = await eslint.lintText(codigo, { filePath });
  return resultado.messages.filter((m) => m.ruleId === "no-restricted-imports");
}

describe("reglas de arquitectura (no-restricted-imports)", { timeout: 30_000 }, () => {
  const anthropic = 'import Anthropic from "@anthropic-ai/sdk";\nexport const a = Anthropic;\n';

  test.each([
    "src/app/ejemplo.ts",
    "src/lib/procesamiento/ejemplo.ts",
    "src/lib/correo/ejemplo.ts",
    "src/lib/auth/ejemplo.ts",
  ])("el SDK de Anthropic fuera de src/lib/ia es un error: %s", async (archivo) => {
    expect(await importsProhibidos(anthropic, archivo)).toHaveLength(1);
  });

  test("el SDK de Anthropic dentro de src/lib/ia está permitido", async () => {
    expect(await importsProhibidos(anthropic, "src/lib/ia/ejemplo.ts")).toHaveLength(0);
  });

  test("src/lib/ia no puede importar Gmail ni Better Auth", async () => {
    const codigo =
      'import { GmailConnector } from "@/lib/correo/gmail/gmail-connector";\nimport { betterAuth } from "better-auth";\nexport const x = [GmailConnector, betterAuth];\n';
    expect(await importsProhibidos(codigo, "src/lib/ia/ejemplo.ts")).toHaveLength(2);
  });
});

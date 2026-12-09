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
      "src/app/example.tsx",
    );
    expect(errores).toHaveLength(1);
  });

  test("un texto que sale del diccionario no es un error", async () => {
    const errores = await erroresDeTextoSuelto(
      "export function A({ t }: { t: { hola: string } }) { return <p>{t.hola}</p>; }\n",
      "src/app/example.tsx",
    );
    expect(errores).toHaveLength(0);
  });

  test("los signos sueltos permitidos no son un error", async () => {
    const errores = await erroresDeTextoSuelto(
      "export function A() { return <p>…</p>; }\n",
      "src/app/example.tsx",
    );
    expect(errores).toHaveLength(0);
  });

  test("en los tests se pueden escribir textos", async () => {
    const errores = await erroresDeTextoSuelto(
      "export function A() { return <p>Hola</p>; }\n",
      "src/app/example.test.tsx",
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
    "src/app/example.ts",
    "src/lib/processing/example.ts",
    "src/lib/mail/example.ts",
    "src/lib/auth/example.ts",
  ])("el SDK de Anthropic fuera de src/lib/ai es un error: %s", async (archivo) => {
    expect(await importsProhibidos(anthropic, archivo)).toHaveLength(1);
  });

  test("el SDK de Anthropic dentro de src/lib/ai está permitido", async () => {
    expect(await importsProhibidos(anthropic, "src/lib/ai/example.ts")).toHaveLength(0);
  });

  test("src/lib/ai no puede importar Gmail ni Better Auth", async () => {
    const codigo =
      'import { GmailConnector } from "@/lib/mail/gmail/gmail-connector";\nimport { betterAuth } from "better-auth";\nexport const x = [GmailConnector, betterAuth];\n';
    expect(await importsProhibidos(codigo, "src/lib/ai/example.ts")).toHaveLength(2);
  });
});

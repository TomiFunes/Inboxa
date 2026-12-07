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

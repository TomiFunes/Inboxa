import { describe, expect, it } from "vitest";
import { textsFor } from ".";

/** Rutas de todas las hojas del diccionario, p. ej. "login.titulo". */
function keyPaths(obj: object, prefix = ""): string[] {
  return Object.entries(obj).flatMap(([key, value]) =>
    typeof value === "object" && value !== null
      ? keyPaths(value, `${prefix}${key}.`)
      : [`${prefix}${key}`],
  );
}

function leaves(obj: object): unknown[] {
  return Object.values(obj).flatMap((value) =>
    typeof value === "object" && value !== null ? leaves(value) : [value],
  );
}

describe("diccionarios", () => {
  // TypeScript ya lo garantiza en el build (satisfies Textos); el test lo
  // deja documentado y lo cubre aunque alguien use `as`.
  it("español tiene las mismas claves que inglés", () => {
    expect(keyPaths(textsFor("es")).sort()).toEqual(keyPaths(textsFor("en")).sort());
  });

  it("ningún texto está vacío", () => {
    for (const language of ["en", "es"] as const) {
      for (const leaf of leaves(textsFor(language))) {
        const text = typeof leaf === "function" ? leaf("x") : leaf;
        expect(typeof text === "string" && text.trim().length > 0).toBe(true);
      }
    }
  });

  it("los textos con datos los interpolan", () => {
    expect(textsFor("es").panel.greeting("Ana")).toBe("Hola, Ana");
    expect(textsFor("en").panel.greeting("Ana")).toBe("Hello, Ana");
  });
});

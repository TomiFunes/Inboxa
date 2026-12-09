import { describe, expect, it } from "vitest";
import { textosDe } from ".";

/** Rutas de todas las hojas del diccionario, p. ej. "login.titulo". */
function claves(objeto: object, prefijo = ""): string[] {
  return Object.entries(objeto).flatMap(([clave, valor]) =>
    typeof valor === "object" && valor !== null
      ? claves(valor, `${prefijo}${clave}.`)
      : [`${prefijo}${clave}`],
  );
}

function hojas(objeto: object): unknown[] {
  return Object.values(objeto).flatMap((valor) =>
    typeof valor === "object" && valor !== null ? hojas(valor) : [valor],
  );
}

describe("diccionarios", () => {
  // TypeScript ya lo garantiza en el build (satisfies Textos); el test lo
  // deja documentado y lo cubre aunque alguien use `as`.
  it("español tiene las mismas claves que inglés", () => {
    expect(claves(textosDe("es")).sort()).toEqual(claves(textosDe("en")).sort());
  });

  it("ningún texto está vacío", () => {
    for (const idioma of ["en", "es"] as const) {
      for (const hoja of hojas(textosDe(idioma))) {
        const texto = typeof hoja === "function" ? hoja("x") : hoja;
        expect(typeof texto === "string" && texto.trim().length > 0).toBe(true);
      }
    }
  });

  it("los textos con datos los interpolan", () => {
    expect(textosDe("es").panel.saludo("Ana")).toBe("Hola, Ana");
    expect(textosDe("en").panel.saludo("Ana")).toBe("Hello, Ana");
  });
});

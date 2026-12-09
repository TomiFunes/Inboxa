import { describe, expect, it } from "vitest";
import { textsFor } from ".";

/** Paths of every leaf of the dictionary, e.g. "login.title". */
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

describe("dictionaries", () => {
  // TypeScript already guarantees it in the build (satisfies Texts); the test
  // documents it and covers it even if someone uses `as`.
  it("Spanish has the same keys as English", () => {
    expect(keyPaths(textsFor("es")).sort()).toEqual(keyPaths(textsFor("en")).sort());
  });

  it("no text is empty", () => {
    for (const language of ["en", "es"] as const) {
      for (const leaf of leaves(textsFor(language))) {
        const text = typeof leaf === "function" ? leaf("x") : leaf;
        expect(typeof text === "string" && text.trim().length > 0).toBe(true);
      }
    }
  });

  it("texts with data interpolate them", () => {
    expect(textsFor("es").panel.greeting("Ana")).toBe("Hola, Ana");
    expect(textsFor("en").panel.greeting("Ana")).toBe("Hello, Ana");
  });
});

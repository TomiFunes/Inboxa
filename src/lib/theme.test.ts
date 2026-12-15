import { describe, expect, test } from "vitest";
import { THEME_KEY, parseTheme, themeScript } from "./theme";

/** Runs the inline script against a fake page and returns the html's data-theme. */
function runScript(storage: { getItem: (key: string) => string | null }) {
  const dataset: Record<string, string> = {};
  const document = { documentElement: { dataset } };
  new Function("document", "localStorage", themeScript)(document, storage);
  return dataset.theme;
}

const stored = (value: string | null) => ({
  getItem: (key: string) => (key === THEME_KEY ? value : null),
});

describe("parseTheme", () => {
  test("light and dark are kept; anything else is automatic", () => {
    expect(parseTheme("light")).toBe("light");
    expect(parseTheme("dark")).toBe("dark");
    expect(parseTheme(null)).toBe("system");
    expect(parseTheme("blue")).toBe("system");
    expect(parseTheme("system")).toBe("system");
  });
});

describe("themeScript", () => {
  test("a stored dark or light theme goes on the html element", () => {
    expect(runScript(stored("dark"))).toBe("dark");
    expect(runScript(stored("light"))).toBe("light");
  });

  test("nothing stored, or an unknown value, leaves it automatic", () => {
    expect(runScript(stored(null))).toBeUndefined();
    expect(runScript(stored("blue"))).toBeUndefined();
  });

  test("a browser that blocks storage does not break the page", () => {
    const blocked = {
      getItem: () => {
        throw new Error("SecurityError");
      },
    };
    expect(() => runScript(blocked)).not.toThrow();
    expect(runScript(blocked)).toBeUndefined();
  });
});

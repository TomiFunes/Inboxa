// Golden: every visible text, as a list of VALUES in declaration order and
// without keys, so renaming a key does not change it but changing a text does.
import { expect, it } from "vitest";
import { textosDe } from "@/lib/idioma/textos";

function fingerprint(value: unknown, out: string[]): void {
  if (typeof value === "string") {
    out.push(JSON.stringify(value));
  } else if (typeof value === "function") {
    for (const args of [[0, "B"], [1, "B"], [3, "B"]]) {
      out.push(`fn → ${JSON.stringify((value as (...a: unknown[]) => unknown)(...args))}`);
    }
  } else if (value !== null && typeof value === "object") {
    for (const child of Object.values(value)) fingerprint(child, out);
  } else {
    out.push(`? ${String(value)}`);
  }
}

it.each(["en", "es"] as const)("every visible text (%s)", async (language) => {
  const out: string[] = [];
  fingerprint(textosDe(language), out);
  await expect(out.join("\n") + "\n").toMatchFileSnapshot(`./snapshots/texts.${language}.txt`);
});

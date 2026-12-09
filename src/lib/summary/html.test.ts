import { expect, test } from "vitest";
import { escapeHtml } from "./html";

test("escapa los caracteres especiales de HTML", () => {
  expect(escapeHtml(`<a href="x">&'`)).toBe("&lt;a href=&quot;x&quot;&gt;&amp;&#39;");
});

test("deja igual el texto común, con acentos", () => {
  expect(escapeHtml("Resúmenes de hoy")).toBe("Resúmenes de hoy");
});

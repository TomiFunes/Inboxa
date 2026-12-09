import { expect, test } from "vitest";
import { escaparHtml } from "./html";

test("escapa los caracteres especiales de HTML", () => {
  expect(escaparHtml(`<a href="x">&'`)).toBe("&lt;a href=&quot;x&quot;&gt;&amp;&#39;");
});

test("deja igual el texto común, con acentos", () => {
  expect(escaparHtml("Resúmenes de hoy")).toBe("Resúmenes de hoy");
});

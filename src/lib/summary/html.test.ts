import { expect, test } from "vitest";
import { escapeHtml } from "./html";

test("escapes HTML special characters", () => {
  expect(escapeHtml(`<a href="x">&'`)).toBe("&lt;a href=&quot;x&quot;&gt;&amp;&#39;");
});

test("leaves plain text alone, accents included", () => {
  expect(escapeHtml("Resúmenes de hoy")).toBe("Resúmenes de hoy");
});

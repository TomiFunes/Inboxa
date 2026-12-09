// Golden: the summary email Inboxa leaves in the user's inbox (subject, text and HTML).
import { expect, it } from "vitest";
import { armarResumen } from "@/lib/summary/build-summary";
import { FULL_SUMMARY, QUIET_SUMMARY } from "./fixtures";

it.each(["en", "es"] as const)("summary email (%s)", async (language) => {
  const email = armarResumen(FULL_SUMMARY, language, "2026-12-08");
  await expect(`${email.asunto}\n\n${email.texto}`).toMatchFileSnapshot(
    `./snapshots/summary-email.${language}.txt`,
  );
  await expect(email.html).toMatchFileSnapshot(`./snapshots/summary-email.${language}.html`);
});

it("summary email with nothing urgent (en)", async () => {
  const email = armarResumen(QUIET_SUMMARY, "en", "2026-12-07");
  await expect(`${email.asunto}\n\n${email.texto}`).toMatchFileSnapshot(
    "./snapshots/summary-email.quiet.en.txt",
  );
  await expect(email.html).toMatchFileSnapshot("./snapshots/summary-email.quiet.en.html");
});

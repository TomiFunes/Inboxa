// @vitest-environment node
import { ESLint } from "eslint";
import { describe, expect, test } from "vitest";

// The demo must touch no real data: ESLint rejects these imports in its folder.
const eslint = new ESLint();

async function rulesFor(code: string): Promise<string[]> {
  const [result] = await eslint.lintText(code, { filePath: "src/app/demo/probe.ts" });
  return result.messages.map((m) => m.ruleId ?? "");
}

describe("the demo's import rule", () => {
  test.each([
    'import { getDb } from "@/lib/db";',
    'import { verifySession } from "@/lib/auth/session";',
    'import { getMailConnector } from "@/lib/mail/connector";',
    'import { saveUserLanguage } from "@/lib/i18n/profile";',
    'import { changeLanguage } from "@/lib/i18n/actions";',
    'import { getLanguage } from "@/lib/i18n/server";',
    'import { saveSchedule } from "../panel/schedule-actions";',
    'import { processNow } from "../panel/actions";',
    'import { LanguageSwitch } from "../language-switch";',
    'import { ThemeSwitch } from "../theme-switch";',
  ])("rejects %s", async (line) => {
    expect(await rulesFor(`${line}\nexport const x = 1;\n`)).toContain(
      "@typescript-eslint/no-restricted-imports",
    );
  }, 30_000);

  test.each([
    'import type { ProcessingState } from "../panel/actions";',
    'import { changeCookieLanguage } from "@/lib/i18n/actions";',
    'import { getCookieLanguage } from "@/lib/i18n/server";',
  ])("allows %s", async (line) => {
    expect(await rulesFor(`${line}\nexport const x = 1;\n`)).not.toContain(
      "@typescript-eslint/no-restricted-imports",
    );
  }, 30_000);
});

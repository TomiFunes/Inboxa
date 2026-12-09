// @vitest-environment node
import { describe, expect, test } from "vitest";
import { ESLint } from "eslint";

// Checks that the "no bare text in JSX" rule really fires:
// a misconfigured rule would pass the lint silently.
const eslint = new ESLint();

async function looseTextErrors(code: string, filePath: string) {
  const [result] = await eslint.lintText(code, { filePath });
  return result.messages.filter((m) => m.ruleId === "react/jsx-no-literals");
}

// The first run loads the whole ESLint configuration (Next and
// TypeScript plugins): in parallel with the other tests it goes over the default 5 s.
describe("react/jsx-no-literals rule in src/app", { timeout: 30_000 }, () => {
  test("text written directly in the JSX is an error", async () => {
    const errors = await looseTextErrors(
      "export function A() { return <p>Hola</p>; }\n",
      "src/app/example.tsx",
    );
    expect(errors).toHaveLength(1);
  });

  test("text that comes from the dictionary is not an error", async () => {
    const errors = await looseTextErrors(
      "export function A({ t }: { t: { hola: string } }) { return <p>{t.hola}</p>; }\n",
      "src/app/example.tsx",
    );
    expect(errors).toHaveLength(0);
  });

  test("the allowed bare symbols are not an error", async () => {
    const errors = await looseTextErrors(
      "export function A() { return <p>…</p>; }\n",
      "src/app/example.tsx",
    );
    expect(errors).toHaveLength(0);
  });

  test("tests can contain texts", async () => {
    const errors = await looseTextErrors(
      "export function A() { return <p>Hola</p>; }\n",
      "src/app/example.test.tsx",
    );
    expect(errors).toHaveLength(0);
  });
});

async function forbiddenImports(code: string, filePath: string) {
  const [result] = await eslint.lintText(code, { filePath });
  return result.messages.filter((m) => m.ruleId === "no-restricted-imports");
}

describe("architecture rules (no-restricted-imports)", { timeout: 30_000 }, () => {
  const anthropic = 'import Anthropic from "@anthropic-ai/sdk";\nexport const a = Anthropic;\n';

  test.each([
    "src/app/example.ts",
    "src/lib/processing/example.ts",
    "src/lib/mail/example.ts",
    "src/lib/auth/example.ts",
  ])("the Anthropic SDK outside src/lib/ai is an error: %s", async (file) => {
    expect(await forbiddenImports(anthropic, file)).toHaveLength(1);
  });

  test("the Anthropic SDK inside src/lib/ai is allowed", async () => {
    expect(await forbiddenImports(anthropic, "src/lib/ai/example.ts")).toHaveLength(0);
  });

  test("src/lib/ai cannot import Gmail or Better Auth", async () => {
    const code =
      'import { GmailConnector } from "@/lib/mail/gmail/gmail-connector";\nimport { betterAuth } from "better-auth";\nexport const x = [GmailConnector, betterAuth];\n';
    expect(await forbiddenImports(code, "src/lib/ai/example.ts")).toHaveLength(2);
  });
});

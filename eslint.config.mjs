import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

// Architecture rules from CLAUDE.md, checked by the linter instead of
// relying on someone remembering them.
const onlyGmailInMail = {
  group: ["@/lib/mail/gmail/*", "**/mail/gmail/*"],
  message:
    "Gmail code is only used inside src/lib/mail/. Ask for a MailConnector with getMailConnector().",
};
const onlyBetterAuthInAuth = {
  group: ["better-auth", "better-auth/*"],
  message:
    "Better Auth is only imported in src/lib/auth/. Use verifySession() / getSession() from @/lib/auth/session.",
};
const onlyAnthropicInAi = {
  group: ["@anthropic-ai/sdk", "@anthropic-ai/sdk/*"],
  message: "The Anthropic SDK is only imported in src/lib/ai/. Use a Classifier.",
};
// The public demo reads and writes nobody's data: no session, no database, no
// mailbox. Types are allowed (they disappear when compiled).
const demoTouchesNoData = {
  group: [
    "@/lib/auth/*",
    "@/lib/db",
    "@/lib/**/prisma-store",
    "@/lib/**/queries",
    "@/lib/mail/connector",
    "@/lib/processing/create",
    "@/lib/schedule/create",
    "@/lib/i18n/profile",
    // The real Server Actions, and the header switches that read the session.
    "**/panel/actions",
    "**/panel/*-actions",
    "**/language-switch",
    "**/theme-switch",
  ],
  allowTypeImports: true,
  message: "The demo touches no real data: use the sample data in @/lib/demo/.",
};
const forbid = (...patterns) => ({
  "no-restricted-imports": ["error", { patterns }],
});

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // A rule repeated in another block REPLACES the previous one (they don't add up),
  // so each folder has its own block with what applies to it.
  {
    // scripts/ too: the evaluation tools follow the same rules.
    files: ["src/**/*.{ts,tsx}", "scripts/**/*.ts"],
    ignores: ["src/lib/mail/**", "src/lib/auth/**", "src/lib/ai/**"],
    rules: forbid(onlyGmailInMail, onlyBetterAuthInAuth, onlyAnthropicInAi),
  },
  {
    files: ["src/lib/mail/**/*.{ts,tsx}"],
    rules: forbid(onlyBetterAuthInAuth, onlyAnthropicInAi),
  },
  {
    files: ["src/lib/auth/**/*.{ts,tsx}"],
    rules: forbid(onlyGmailInMail, onlyAnthropicInAi),
  },
  {
    files: ["src/lib/ai/**/*.{ts,tsx}"],
    rules: forbid(onlyGmailInMail, onlyBetterAuthInAuth),
  },
  {
    files: ["src/app/demo/**/*.{ts,tsx}", "src/lib/demo/**/*.{ts,tsx}"],
    ignores: ["**/*.test.{ts,tsx}"],
    rules: {
      ...forbid(onlyGmailInMail, onlyBetterAuthInAuth, onlyAnthropicInAi),
      "@typescript-eslint/no-restricted-imports": [
        "error",
        {
          patterns: [demoTouchesNoData],
          // Allowed modules, but not these names: they read the session or save the profile.
          paths: [
            { name: "@/lib/i18n/actions", importNames: ["changeLanguage"], allowTypeImports: true, message: "In the demo, use changeCookieLanguage." },
            { name: "@/lib/i18n/server", importNames: ["getLanguage", "getTexts"], allowTypeImports: true, message: "In the demo, use getCookieLanguage." },
          ],
        },
      ],
    },
  },
  // All visible text comes from the dictionaries (src/lib/i18n/texts): text
  // written directly in the JSX would stay untranslated. Its own block: it does
  // not repeat no-restricted-imports, so it does not replace the rules above.
  {
    files: ["src/app/**/*.tsx"],
    ignores: ["**/*.test.tsx"],
    rules: {
      "react/jsx-no-literals": [
        "error",
        { allowedStrings: ["·", "—", "…", "|"], ignoreProps: true },
      ],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Prisma client: generated code, we don't write it by hand.
    "src/generated/**",
  ]),
]);

export default eslintConfig;

import { describe, expect, test } from "vitest";
import { includesGmailScope, GMAIL_SCOPE } from "./scopes";

describe("includesGmailScope", () => {
  test("finds it in the comma-separated list Better Auth stores", () => {
    expect(includesGmailScope(`openid,email,profile,${GMAIL_SCOPE}`)).toBe(true);
  });

  test("also separated by spaces (Google's format)", () => {
    expect(includesGmailScope(`openid ${GMAIL_SCOPE}`)).toBe(true);
  });

  test("with just the login there is no Gmail", () => {
    expect(includesGmailScope("openid,email,profile")).toBe(false);
  });

  test("a similar permission does not count (gmail.readonly is not enough)", () => {
    expect(
      includesGmailScope("https://www.googleapis.com/auth/gmail.readonly"),
    ).toBe(false);
  });

  test("no stored permissions → false", () => {
    expect(includesGmailScope(null)).toBe(false);
    expect(includesGmailScope(undefined)).toBe(false);
  });
});

import { describe, expect, test } from "vitest";
import { checkCronAuth } from "./cron-auth";

describe("checkCronAuth", () => {
  test("ok with the right bearer secret", () => {
    expect(checkCronAuth("Bearer s3cret", "s3cret")).toBe("ok");
  });

  test.each([
    ["a wrong secret", "Bearer nope00"],
    ["no header", null],
    ["a different length", "Bearer s3cret-longer"],
    ["the secret without Bearer", "s3cret"],
    ["an empty bearer", "Bearer "],
  ])("unauthorized with %s", (_name, header) => {
    expect(checkCronAuth(header, "s3cret")).toBe("unauthorized");
  });

  test.each([undefined, "", "  "])("unconfigured when the secret is %j", (secret) => {
    expect(checkCronAuth("Bearer anything", secret)).toBe("unconfigured");
  });

  test("trims whitespace around both secrets", () => {
    expect(checkCronAuth("Bearer s3cret\n", " s3cret ")).toBe("ok");
  });
});

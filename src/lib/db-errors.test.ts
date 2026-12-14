import { describe, expect, test } from "vitest";
import { databaseErrorCode, isDatabaseUnavailable } from "./db-errors";

// The shape Prisma 7 throws with the pg adapter when Neon rejects the password
// (checked against a real Neon database): a known request error with code P1000.
function prismaError(code: string, name = "PrismaClientKnownRequestError") {
  return Object.assign(new Error("connection failed"), { name, code });
}

describe("isDatabaseUnavailable", () => {
  test.each(["P1000", "P1001", "P1002", "P1003", "P1008", "P1010", "P1011", "P1017"])(
    "%s (cannot connect) is a database outage",
    (code) => {
      expect(isDatabaseUnavailable(prismaError(code))).toBe(true);
      expect(databaseErrorCode(prismaError(code))).toBe(code);
    },
  );

  test("Prisma's initialization error is an outage too", () => {
    const error = Object.assign(new Error("init"), { name: "PrismaClientInitializationError" });
    expect(isDatabaseUnavailable(error)).toBe(true);
  });

  test("an outage wrapped as the cause of another error is still found", () => {
    expect(isDatabaseUnavailable(new Error("claim failed", { cause: prismaError("P1001") }))).toBe(true);
  });

  test("a query error (unique constraint) is not an outage", () => {
    expect(isDatabaseUnavailable(prismaError("P2002"))).toBe(false);
  });

  test.each([new Error("boom"), "text", null, undefined, { code: 42 }])(
    "%s is not an outage",
    (error) => {
      expect(isDatabaseUnavailable(error)).toBe(false);
      expect(databaseErrorCode(error)).toBeNull();
    },
  );
});

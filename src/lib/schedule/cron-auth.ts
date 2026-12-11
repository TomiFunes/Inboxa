import { timingSafeEqual } from "node:crypto";

export type CronAuth = "ok" | "unauthorized" | "unconfigured";

/**
 * Checks the scheduler's `Authorization: Bearer <secret>` header against
 * CRON_SECRET (the convention Vercel Cron also uses). Both sides are trimmed:
 * a secret pasted with a trailing newline is still the same secret.
 * The comparison takes the same time whatever the guess, so the secret
 * cannot be found byte by byte by timing the answers.
 */
export function checkCronAuth(
  authorization: string | null,
  secret: string | undefined,
): CronAuth {
  const expected = secret?.trim() ?? "";
  if (!expected) return "unconfigured";
  const header = authorization?.trim() ?? "";
  if (!header.startsWith("Bearer ")) return "unauthorized";
  const given = Buffer.from(header.slice("Bearer ".length).trim());
  const wanted = Buffer.from(expected);
  if (given.length !== wanted.length) return "unauthorized";
  return timingSafeEqual(given, wanted) ? "ok" : "unauthorized";
}

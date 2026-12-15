import { describe, expect, test } from "vitest";
import { DEFAULT_FOLDERS } from "@/lib/processing/folders";
import { instructions, mailAsText } from "./instructions";

const folders = DEFAULT_FOLDERS.map(({ key, description }) => ({ key, description }));

describe("classifier instructions", () => {
  const text = instructions(folders, "es");

  test("lists every folder, personal included", () => {
    for (const { key } of folders) expect(text).toContain(`\`${key}\``);
  });

  test("verifying the email or confirming the account goes to action_required with high confidence", () => {
    expect(text).toContain("Requests to verify your email or confirm your account");
    expect(text).toContain(
      '"Verify your email address" (from a service the person just signed up for) → `action_required`, high',
    );
  });

  test("explains the difference between notifications and newsletters", () => {
    expect(text).toContain("`notifications` tells something about the person's account, order or tool");
    expect(text).toContain("`newsletters` is the same message for many people");
  });

  test("an urgent request from someone close wins action_required over personal", () => {
    expect(text).toContain(
      "If a personal email asks for something today or with a close deadline, it goes to `action_required`",
    );
  });

  test("says action_required and personal stay in the inbox, without contradicting itself", () => {
    expect(text).toContain("Two folders stay in the inbox: `action_required` and `personal`");
    expect(text).toContain("it only leaves the inbox if its folder is not one of those two");
  });

  test("a personal email waiting for a reply without urgency goes to personal, not to_reply", () => {
    expect(text).toContain("even if it waits for an answer, goes to `personal` and not to `to_reply`");
    expect(text).toContain('"¿Venís el sábado al asado?" (from a friend) → `personal`, high');
  });

  test("an automatic notice about the person's own things is notifications, not personal", () => {
    expect(text).toContain("`personal` is written by a person, not by a system");
    expect(text).toContain(
      "An automatic notice is `notifications` even when it is about something of the person's",
    );
    expect(text).toContain("replies to their job applications");
    expect(text).toContain("(from a booking system) → `notifications`, high");
  });

  test("the personal description does not invite automatic notices in", () => {
    const personal = folders.find((c) => c.key === "personal")!;
    expect(personal.description).toContain("written by a person, not by a system");
    expect(personal.description).not.toMatch(/appointment|ID card/);
  });

  test("in Spanish, ask and deadline are asked in Spanish twice, the last time at the very end", () => {
    expect(text).toContain("Write `ask` and `deadline` in Spanish (Argentina)");
    expect(text.trimEnd().endsWith("yours are always in Spanish.")).toBe(true);
  });

  test("in English, ask and deadline are asked in English and the prompt ends plainly", () => {
    const en = instructions(folders, "en");
    expect(en).toContain("Write `ask` and `deadline` in English.");
    expect(en.trimEnd().endsWith("Answer only with the requested object.")).toBe(true);
  });

  test("is identical between calls (otherwise the cache breaks)", () => {
    expect(instructions(folders, "es")).toBe(text);
  });
});

describe("mailAsText", () => {
  test("labels the email's fields in English", () => {
    expect(
      mailAsText({ from: "Ana <a@x.com>", subject: "Hola", date: new Date("2026-12-15T10:00:00Z"), body: "Cuerpo" }),
    ).toBe("From: Ana <a@x.com>\nDate: 2026-12-15T10:00:00.000Z\nSubject: Hola\n\nCuerpo");
  });
});

import { describe, expect, test } from "vitest";
import { localDate } from "@/lib/summary/content";
import { FOLDER_KEYS } from "@/lib/processing/folders";
import { outcomeOf } from "@/lib/history/group";
import {
  DEMO_TIME_ZONE,
  demoFolderSettings,
  demoHistory,
  demoMails,
  demoNow,
  demoRunState,
  demoSenders,
  demoSummaries,
  demoUser,
} from "./data";

// A real instant late at night in UTC: still the 15th in Buenos Aires.
const real = new Date("2026-12-16T01:30:00Z");
const now = demoNow(real);

describe("demo clock", () => {
  test("the demo is always 10:00 on the visitor's day in the demo zone", () => {
    expect(now.toISOString()).toBe("2026-12-15T13:00:00.000Z");
    expect(localDate(now, DEMO_TIME_ZONE)).toBe("2026-12-15");
  });

  test("today's run is done at 08:31, half an hour before the 09:00 start", () => {
    expect(demoRunState()).toEqual({
      kind: "done",
      at: "08:31",
      runMinutes: 8 * 60 + 30,
      startMinutes: 9 * 60,
      nowMinutes: 10 * 60,
    });
  });
});

describe("demo data", () => {
  test.each(["en", "es"] as const)("dates are relative to now (%s)", (language) => {
    const summaries = demoSummaries(language, now);
    expect(summaries[0].date).toBe("2026-12-15");
    expect(summaries.map((s) => s.date)).toEqual([...summaries.map((s) => s.date)].sort().reverse());
    for (const entry of demoHistory(language, now)) {
      expect(entry.processedAt.getTime()).toBeLessThan(now.getTime());
      expect(now.getTime() - entry.processedAt.getTime()).toBeLessThan(5 * 86_400_000);
    }
    for (const mail of demoMails(language, now)) {
      expect(mail.date.getTime()).toBeLessThanOrEqual(now.getTime());
    }
  });

  test("the history covers every outcome and confidence, newest first", () => {
    const history = demoHistory("en", now);
    expect(history.length).toBeGreaterThanOrEqual(20);
    const outcomes = new Set(history.map(outcomeOf));
    expect(outcomes).toEqual(new Set(["moved", "labeled", "untouched"]));
    expect(new Set(history.map((e) => e.confidence))).toEqual(new Set(["high", "medium", "low"]));
    const times = history.map((e) => e.processedAt.getTime());
    expect(times).toEqual([...times].sort((a, b) => b - a));
    expect(new Set(history.map((e) => e.id)).size).toBe(history.length);
  });

  test("emails in a folder that is off are left untouched, without a folder", () => {
    const off = demoFolderSettings().filter((f) => !f.active).map((f) => f.key);
    expect(off).toEqual(["newsletters"]);
    const history = demoHistory("en", now);
    expect(history.some((e) => e.folder === "newsletters")).toBe(false);
    // Only high-confidence emails in a folder that does not stay in the inbox are moved.
    const stays = new Set(demoFolderSettings().filter((f) => f.staysInInbox).map((f) => f.key));
    for (const e of history.filter((e) => e.moved)) {
      expect(e.confidence).toBe("high");
      expect(stays.has(e.folder!)).toBe(false);
    }
  });

  test("the summary lists what needs doing and leaves out folders that are off", () => {
    const [today] = demoSummaries("en", now);
    expect(today.content.actionRequired.length).toBeGreaterThanOrEqual(2);
    expect(today.content.toReply.length).toBeGreaterThanOrEqual(1);
    expect(today.content.uncertain.length).toBeGreaterThanOrEqual(1);
    expect(today.content.sorted.newsletters).toBeUndefined();
  });

  test("both languages have the same shape, with translated text", () => {
    const en = demoHistory("en", now);
    const es = demoHistory("es", now);
    expect(es.map(({ id, folder, moved, confidence }) => ({ id, folder, moved, confidence }))).toEqual(
      en.map(({ id, folder, moved, confidence }) => ({ id, folder, moved, confidence })),
    );
    expect(es.map((e) => e.subject)).not.toEqual(en.map((e) => e.subject));
    expect(demoUser().name).toBe("Alex Moreno");
  });

  test("every address is example.com and every folder key is real", () => {
    const addresses = [
      ...demoMails("en", now).map((m) => m.from),
      ...demoSenders().map((s) => s.email),
    ];
    for (const address of addresses) expect(address).toMatch(/@example\.com>?$/);
    for (const f of demoFolderSettings()) expect(FOLDER_KEYS).toContain(f.key);
    expect(demoFolderSettings().map((f) => f.key)).toEqual([...FOLDER_KEYS]);
  });

  test("the inbox shows today's emails, newest first, including two after the run", () => {
    const mails = demoMails("en", now);
    expect(mails.length).toBeGreaterThanOrEqual(5);
    const times = mails.map((m) => m.date.getTime());
    expect(times).toEqual([...times].sort((a, b) => b - a));
    const run = new Date("2026-12-15T11:31:00Z").getTime();
    expect(mails.filter((m) => m.date.getTime() > run)).toHaveLength(2);
  });

  test("the history filter works like the real one", () => {
    const all = demoHistory("en", now);
    expect(demoHistory("en", now, null)).toEqual(all);
    expect(demoHistory("en", now, "none").every((e) => e.folder === null)).toBe(true);
    expect(demoHistory("en", now, "none").length).toBeGreaterThan(0);
    const admin = demoHistory("en", now, "admin");
    expect(admin.length).toBeGreaterThan(0);
    expect(admin.every((e) => e.folder === "admin")).toBe(true);
  });

  test("the inbox does not list an email the history says was moved out of it", () => {
    const moved = new Set(demoHistory("en", now).filter((e) => e.moved).map((e) => e.id));
    expect(moved.size).toBeGreaterThan(0);
    for (const mail of demoMails("en", now)) expect(moved.has(mail.id)).toBe(false);
  });
});

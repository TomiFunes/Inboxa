import { beforeEach, describe, expect, it, vi } from "vitest";
import { textsFor } from "@/lib/i18n/texts";

const session = vi.hoisted(() => ({ verifySession: vi.fn() }));
const language = vi.hoisted(() => ({ getLanguage: vi.fn() }));
const cache = vi.hoisted(() => ({ refresh: vi.fn() }));
const db = vi.hoisted(() => ({ user: { update: vi.fn() } }));

vi.mock("@/lib/auth/session", () => session);
vi.mock("@/lib/i18n/server", () => language);
vi.mock("next/cache", () => cache);
vi.mock("@/lib/db", () => ({ getDb: () => db }));

const { saveSchedule } = await import("./schedule-actions");

const formWith = (workStartTime: string, timeZone: string) => {
  const form = new FormData();
  form.set("workStartTime", workStartTime);
  form.set("timeZone", timeZone);
  return form;
};
const initial = { status: "idle" } as const;

describe("saveSchedule", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    session.verifySession.mockResolvedValue({ user: { id: "u1" } });
    language.getLanguage.mockResolvedValue("en");
  });

  it("saves the time and zone of the session user", async () => {
    expect(await saveSchedule(initial, formWith("08:15", "Europe/Madrid"))).toEqual({ status: "ok" });
    expect(session.verifySession).toHaveBeenCalled();
    expect(db.user.update).toHaveBeenCalledWith({
      where: { id: "u1" },
      data: { workStartTime: "08:15", timeZone: "Europe/Madrid" },
    });
    expect(cache.refresh).toHaveBeenCalled();
  });

  it("rejects an unknown time zone without saving", async () => {
    expect(await saveSchedule(initial, formWith("08:15", "Mars/Base"))).toEqual({
      status: "error",
      message: textsFor("en").schedule.invalidZone,
    });
    expect(db.user.update).not.toHaveBeenCalled();
  });

  it("rejects a bad time in the interface language", async () => {
    language.getLanguage.mockResolvedValue("es");
    expect(await saveSchedule(initial, formWith("8", "Europe/Madrid"))).toEqual({
      status: "error",
      message: textsFor("es").schedule.invalidTime,
    });
    expect(db.user.update).not.toHaveBeenCalled();
  });

  it("does nothing without a session", async () => {
    session.verifySession.mockRejectedValue(new Error("NEXT_REDIRECT"));
    await expect(saveSchedule(initial, formWith("08:15", "Europe/Madrid"))).rejects.toThrow();
    expect(db.user.update).not.toHaveBeenCalled();
  });
});

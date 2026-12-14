import { beforeEach, describe, expect, it, vi } from "vitest";
import { textsFor } from "@/lib/i18n/texts";
import { FOLDER_KEYS } from "@/lib/processing/folders";

const session = vi.hoisted(() => ({ verifySession: vi.fn() }));
const language = vi.hoisted(() => ({ getLanguage: vi.fn() }));
const cache = vi.hoisted(() => ({ refresh: vi.fn() }));
const store = vi.hoisted(() => ({ saveFolderSettings: vi.fn() }));

vi.mock("@/lib/auth/session", () => session);
vi.mock("@/lib/i18n/server", () => language);
vi.mock("next/cache", () => cache);
vi.mock("@/lib/processing/prisma-store", () => ({
  PrismaProcessingStore: class {
    saveFolderSettings = store.saveFolderSettings;
  },
}));

const { saveFolders } = await import("./folder-actions");

const initial = { status: "idle" } as const;
const formWith = (fields: Record<string, string>) => {
  const form = new FormData();
  for (const [name, value] of Object.entries(fields)) form.set(name, value);
  return form;
};

describe("saveFolders", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    session.verifySession.mockResolvedValue({ user: { id: "u1" } });
    language.getLanguage.mockResolvedValue("en");
  });

  it("checks the session before anything else", async () => {
    session.verifySession.mockRejectedValue(new Error("NEXT_REDIRECT"));
    await expect(saveFolders(initial, formWith({}))).rejects.toThrow("NEXT_REDIRECT");
    expect(store.saveFolderSettings).not.toHaveBeenCalled();
  });

  it("saves the 7 folders of the session user, as checked", async () => {
    const result = await saveFolders(
      initial,
      formWith({ "active:fyi": "on", "inbox:fyi": "on", "active:admin": "on" }),
    );
    expect(result).toEqual({ status: "ok" });
    const [userId, settings] = store.saveFolderSettings.mock.calls[0];
    expect(userId).toBe("u1");
    expect(settings).toHaveLength(FOLDER_KEYS.length);
    expect(settings.find((s: { key: string }) => s.key === "fyi")).toEqual({
      key: "fyi",
      active: true,
      staysInInbox: true,
    });
    expect(settings.find((s: { key: string }) => s.key === "admin")).toEqual({
      key: "admin",
      active: true,
      staysInInbox: false,
    });
    expect(cache.refresh).toHaveBeenCalled();
  });

  it("every box unchecked turns every folder off", async () => {
    await saveFolders(initial, formWith({}));
    const [, settings] = store.saveFolderSettings.mock.calls[0];
    expect(settings.every((s: { active: boolean; staysInInbox: boolean }) => !s.active && !s.staysInInbox)).toBe(true);
  });

  it("keep in the inbox on an inactive folder is saved as sent", async () => {
    await saveFolders(initial, formWith({ "inbox:personal": "on" }));
    const [, settings] = store.saveFolderSettings.mock.calls[0];
    expect(settings.find((s: { key: string }) => s.key === "personal")).toEqual({
      key: "personal",
      active: false,
      staysInInbox: true,
    });
  });

  it("if the database fails, says so without throwing", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    store.saveFolderSettings.mockRejectedValue(new Error("down"));
    expect(await saveFolders(initial, formWith({}))).toEqual({
      status: "error",
      message: textsFor("en").folderSettings.error,
    });
  });
});

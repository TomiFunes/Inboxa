import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { runScheduledNow } from "@/lib/schedule/create";
import { GET } from "./route";

vi.mock("@/lib/schedule/create", () => ({ runScheduledNow: vi.fn() }));

const REPORT = { due: 1, processed: 1, failed: 0, skipped: 0, deferred: 0, stuck: 0 };

function request(authorization?: string) {
  return new Request("https://inboxa.test/api/cron/run", {
    headers: authorization ? { authorization } : {},
  });
}

beforeEach(() => {
  vi.mocked(runScheduledNow).mockResolvedValue(REPORT);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
  vi.restoreAllMocks();
});

describe("GET /api/cron/run", () => {
  test("401 without the secret, and nothing runs", async () => {
    vi.stubEnv("CRON_SECRET", "s3cret");
    const response = await GET(request());
    expect(response.status).toBe(401);
    expect(runScheduledNow).not.toHaveBeenCalled();
  });

  test("500 when CRON_SECRET is not set, and nothing runs", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubEnv("CRON_SECRET", "");
    const response = await GET(request("Bearer anything"));
    expect(response.status).toBe(500);
    expect(runScheduledNow).not.toHaveBeenCalled();
  });

  test("200 with the report when authorized", async () => {
    vi.stubEnv("CRON_SECRET", "s3cret");
    const response = await GET(request("Bearer s3cret"));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(REPORT);
    expect(runScheduledNow).toHaveBeenCalledTimes(1);
  });

  test("503 with a clear log when the database cannot be reached", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubEnv("CRON_SECRET", "s3cret");
    vi.mocked(runScheduledNow).mockRejectedValue(
      Object.assign(new Error("Authentication failed against database server"), {
        name: "PrismaClientKnownRequestError",
        code: "P1000",
      }),
    );
    const response = await GET(request("Bearer s3cret"));
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "database_unavailable" });
    expect(log).toHaveBeenCalledWith(expect.stringContaining("[schedule] database unavailable (P1000)"));
  });

  test("500 with a log when the tick fails for another reason", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubEnv("CRON_SECRET", "s3cret");
    const boom = new Error("boom");
    vi.mocked(runScheduledNow).mockRejectedValue(boom);
    const response = await GET(request("Bearer s3cret"));
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: "tick_failed" });
    expect(log).toHaveBeenCalledWith("[schedule] tick failed", boom);
  });
});

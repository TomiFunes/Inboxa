import { databaseErrorCode } from "@/lib/db-errors";
import { checkCronAuth } from "@/lib/schedule/cron-auth";
import { runScheduledNow } from "@/lib/schedule/create";

// The one route that acts for users without their session: the scheduler
// (cron-job.org, or Vercel Cron) authenticates with CRON_SECRET instead, and
// the run acts for each due user. See "Architecture" in CLAUDE.md.

// Each user's run can take a while; the start budget keeps the call under this.
export const maxDuration = 300;

export async function GET(request: Request): Promise<Response> {
  const auth = checkCronAuth(request.headers.get("authorization"), process.env.CRON_SECRET);
  if (auth === "unconfigured") {
    // Never run unauthenticated: without a secret, nobody may trigger runs.
    console.error("[schedule] CRON_SECRET is not set");
    return Response.json({}, { status: 500 });
  }
  if (auth === "unauthorized") return Response.json({}, { status: 401 });

  // Awaited on purpose: the response is sent when the runs are recorded. If the
  // scheduler stops waiting, the run goes on and the next call sees its row.
  try {
    return Response.json(await runScheduledNow());
  } catch (error) {
    const code = databaseErrorCode(error);
    if (code) {
      // Every user would fail the same way: say what is wrong, once. The code
      // only, never the error itself: its message may quote the connection.
      console.error(
        `[schedule] database unavailable (${code}): no user was run. Check DATABASE_URL and the Neon branch.`,
      );
      return Response.json({ error: "database_unavailable" }, { status: 503 });
    }
    console.error("[schedule] tick failed", error);
    return Response.json({ error: "tick_failed" }, { status: 500 });
  }
}

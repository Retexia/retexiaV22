import { NextResponse, type NextRequest } from "next/server";
import { cronAuthorized } from "@/lib/cron";
import { runTick } from "@/lib/feeder/scale/runner";

/**
 * Scale's clock: Supabase pg_cron calls it every 5 minutes while a seller is due
 * (X-Retexia-Key = POST_CRON_KEY). Each seller is read and judged once an hour, on the hour.
 */
export const maxDuration = 300;

async function handle(request: NextRequest) {
  if (!cronAuthorized(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const result = await runTick({ budgetMs: 200_000 });
    return NextResponse.json(result, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    console.error("[scale tick]", e);
    return NextResponse.json({ error: e instanceof Error ? e.message : "failed" }, { status: 500 });
  }
}

export const POST = handle;
export const GET = handle;

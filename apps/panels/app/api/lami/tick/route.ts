import { NextResponse, type NextRequest } from "next/server";
import { cronAuthorized } from "@/lib/cron";
import { planAhead } from "@/lib/lami/plan";
import { publishDue } from "@/lib/lami/publish";

export const maxDuration = 300;

/** Sends out what is due. Nobody calls this yet: the every-minute timer is switched on only when Lami goes live. */
export async function POST(request: NextRequest) {
  if (!cronAuthorized(request)) return NextResponse.json({ error: "not allowed" }, { status: 401 });
  const sent = await publishDue();
  // Planning needs no Meta, but it does cost thinking: only on the hour, and only while Lami is live.
  const planned = sent.on && new Date().getUTCMinutes() === 0 ? await planAhead() : 0;
  return NextResponse.json({ ...sent, planned });
}

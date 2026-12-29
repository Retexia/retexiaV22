import { createHmac, timingSafeEqual } from "node:crypto";
import { after, NextResponse, type NextRequest } from "next/server";
import { takeIn, workOn } from "@/lib/lami/incoming";

export const maxDuration = 300;

const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

/** Meta's first question when the address is registered: does it know our secret word (LAMI_WEBHOOK_WORD)? */
export function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams, word = process.env.LAMI_WEBHOOK_WORD?.trim() ?? "";
  if (word.length < 12 || q.get("hub.mode") !== "subscribe" || !same(q.get("hub.verify_token") ?? "", word)) return new NextResponse("no", { status: 403 });
  return new NextResponse(q.get("hub.challenge") ?? "", { status: 200, headers: { "content-type": "text/plain" } });
}

/** New messages and comments. Only what Meta signed with our app secret is read; Meta gets its answer before Lami thinks. */
export async function POST(request: NextRequest) {
  const secret = process.env.META_APP_SECRET?.trim();
  const raw = await request.text();
  if (!secret) return NextResponse.json({ error: "not configured" }, { status: 503 });
  if (!same(request.headers.get("x-hub-signature-256") ?? "", `sha256=${createHmac("sha256", secret).update(raw).digest("hex")}`)) return NextResponse.json({ error: "bad signature" }, { status: 401 });
  let body: unknown;
  try { body = JSON.parse(raw); } catch { return NextResponse.json({ error: "bad body" }, { status: 400 }); }
  const jobs = await takeIn(body); // an error here makes Meta send it again; saved messages are never doubled
  if (jobs.length) after(() => workOn(jobs));
  return NextResponse.json({ ok: true });
}

import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { autopublishUser } from "@/lib/feeder/autopublish/data";
import { saveTiktokConnection, siteOrigin, TIKTOK_STATE_COOKIE, tiktokAppReady, tiktokExchange } from "@/lib/feeder/autopublish/tiktok-connect";

export const dynamic = "force-dynamic";

const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

/** TikTok sends the seller back here with a one-time code: swap it for their token, save, check, back to Connections. */
export async function GET(request: NextRequest) {
  const origin = siteOrigin(request);
  const back = (code: string) => {
    const res = NextResponse.redirect(`${origin}/connections?tiktok=${code}#tiktok`);
    res.cookies.set(TIKTOK_STATE_COOKIE, "", { maxAge: 0, path: "/api/feeder/tiktok" });
    return res;
  };
  const q = request.nextUrl.searchParams;
  const code = q.get("auth_code") ?? q.get("code");
  const state = q.get("state") ?? "";
  const user = await autopublishUser();
  if (!user) return NextResponse.redirect(`${origin}/connections`);
  if (!tiktokAppReady()) return back("not_ready");
  // The state must be the one this browser was given, for this same account (no one else's code).
  const [want, uid] = (request.cookies.get(TIKTOK_STATE_COOKIE)?.value ?? "").split(".");
  if (!want || !state || !same(want, state) || uid !== user.id) return back("expired");
  if (!code) return back("denied");
  const t = await tiktokExchange(code);
  if (!t.ok) {
    console.error("[tiktok connect] exchange:", t.message);
    return back("failed");
  }
  const r = await saveTiktokConnection(user.id, t.token, t.advertisers);
  if (!r.ok) console.error("[tiktok connect]", r.message);
  return back(r.ok ? "connected" : "attention");
}

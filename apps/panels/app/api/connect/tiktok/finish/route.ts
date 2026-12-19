import { NextResponse, type NextRequest } from "next/server";
import { checkState, clearState, siteOrigin } from "@/lib/connect/state";
import { adsUser } from "@/lib/feeder/connect-user";
import { saveTiktokConnection, tiktokAppReady, tiktokExchange } from "@/lib/feeder/autopublish/tiktok-connect";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Back from TikTok (through www): swap the code for the advertiser token, save, check. */
export async function GET(request: NextRequest) {
  const origin = siteOrigin(request);
  const back = (result: string) => clearState(NextResponse.redirect(`${origin}/connections?tiktok=${result}#tiktok`), "tiktok");
  const q = request.nextUrl.searchParams;
  const user = await adsUser();
  if (!user?.autopublish) return NextResponse.redirect(`${origin}/connections`);
  if (!tiktokAppReady()) return back("not_ready");
  if (!checkState(request, "tiktok", q.get("state"), user.id)) return back("expired");
  const code = q.get("auth_code") ?? q.get("code");
  if (!code) return back("denied");
  const t = await tiktokExchange(code);
  if (!t.ok) {
    console.error("[tiktok connect] exchange failed");
    return back("failed");
  }
  const r = await saveTiktokConnection(user.id, t.token, t.advertisers);
  return back(r.ok ? "connected" : "attention");
}

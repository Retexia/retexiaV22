import { NextResponse, type NextRequest } from "next/server";
import { siteOrigin, startState } from "@/lib/connect/state";
import { adsUser } from "@/lib/feeder/connect-user";
import { tiktokAppReady, tiktokAuthUrl } from "@/lib/feeder/autopublish/tiktok-connect";

export const dynamic = "force-dynamic";

/** Connections → Connect with TikTok → Continue: off to TikTok's advertiser authorisation. */
export async function GET(request: NextRequest) {
  const origin = siteOrigin(request);
  const user = await adsUser();
  if (!user?.autopublish) return NextResponse.redirect(`${origin}/connections`);
  if (!tiktokAppReady()) return NextResponse.redirect(`${origin}/connections?tiktok=not_ready#tiktok`);
  const res = NextResponse.redirect("https://business-api.tiktok.com/");
  const state = startState(res, "tiktok", origin, user.id);
  res.headers.set("location", tiktokAuthUrl(state));
  return res;
}

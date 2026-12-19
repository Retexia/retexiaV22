import { NextResponse, type NextRequest } from "next/server";
import { siteOrigin, startState } from "@/lib/connect/state";
import { adsUser } from "@/lib/feeder/connect-user";
import { metaLoginReady, metaLoginUrl } from "@/lib/feeder/facebook-login";

export const dynamic = "force-dynamic";

/** Connections → Connect with Facebook → Continue: off to Meta's window (Facebook Login for Business). */
export async function GET(request: NextRequest) {
  const origin = siteOrigin(request);
  const user = await adsUser();
  if (!user) return NextResponse.redirect(`${origin}/connections`);
  if (!metaLoginReady()) return NextResponse.redirect(`${origin}/connections?facebook=not_ready#facebook`);
  const res = NextResponse.redirect("https://www.facebook.com/");
  const state = startState(res, "facebook", origin, user.id);
  res.headers.set("location", metaLoginUrl(state));
  return res;
}

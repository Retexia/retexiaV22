import { randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { autopublishUser } from "@/lib/feeder/autopublish/data";
import { siteOrigin, TIKTOK_STATE_COOKIE, tiktokAppReady, tiktokAuthUrl, tiktokRedirectUri } from "@/lib/feeder/autopublish/tiktok-connect";

export const dynamic = "force-dynamic";

/** Connections → "Connect with TikTok": off to TikTok's sign-in, with a one-time state to check on the way back. */
export async function GET(request: NextRequest) {
  const origin = siteOrigin(request);
  const back = (code: string) => NextResponse.redirect(`${origin}/connections?tiktok=${code}#tiktok`);
  const user = await autopublishUser();
  if (!user) return NextResponse.redirect(`${origin}/connections`);
  if (!tiktokAppReady()) return back("not_ready");
  const state = randomBytes(16).toString("hex");
  const res = NextResponse.redirect(tiktokAuthUrl(state, tiktokRedirectUri(origin)));
  res.cookies.set(TIKTOK_STATE_COOKIE, `${state}.${user.id}`, { httpOnly: true, secure: origin.startsWith("https"), sameSite: "lax", maxAge: 600, path: "/api/feeder/tiktok" });
  return res;
}

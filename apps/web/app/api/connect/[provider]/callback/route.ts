import { NextResponse, type NextRequest } from "next/server";
import { connectReturn } from "@/lib/connect";

/** Facebook / TikTok send the person back here (one fixed address); hand them back to the product they started from. */
export async function GET(request: NextRequest, ctx: RouteContext<"/api/connect/[provider]/callback">) {
  const { provider } = await ctx.params;
  const next = connectReturn(provider, request.nextUrl.searchParams);
  if (!next) return NextResponse.redirect(new URL("/connect-error", request.nextUrl.origin), 303);
  const res = NextResponse.redirect(next, 303);
  res.headers.set("cache-control", "no-store");
  res.headers.set("referrer-policy", "no-referrer");
  return res;
}

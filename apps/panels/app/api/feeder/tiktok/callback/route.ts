import { NextResponse, type NextRequest } from "next/server";
import { siteOrigin } from "@/lib/connect/state";

/** Old callback: TikTok now returns to www.retexia.com/api/connect/tiktok/callback. Anything still arriving here starts again. */
export function GET(request: NextRequest) {
  return NextResponse.redirect(`${siteOrigin(request)}/connections?tiktok=expired#tiktok`);
}

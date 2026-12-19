import { NextResponse, type NextRequest } from "next/server";
import { siteOrigin } from "@/lib/connect/state";

/** Old address: Connect with TikTok now starts at /connections/tiktok (what Retexia will access, then TikTok). */
export function GET(request: NextRequest) {
  return NextResponse.redirect(`${siteOrigin(request)}/connections/tiktok`);
}

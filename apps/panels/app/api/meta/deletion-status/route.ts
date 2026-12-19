import { NextResponse, type NextRequest } from "next/server";
import { DELETION_STATUS_URL } from "@/lib/meta/platform-removed";

/** Old status link (post.retexia.com): the status page is on www now. */
export function GET(request: NextRequest) {
  const code = (request.nextUrl.searchParams.get("code") ?? "").slice(0, 40);
  return NextResponse.redirect(`${DELETION_STATUS_URL}${/^[0-9a-f]{16}$/.test(code) ? `?code=${code}` : ""}`, 308);
}

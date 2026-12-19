import type { NextRequest } from "next/server";
import { metaPlatformRemoved } from "@/lib/meta/platform-removed";

/** Meta "Deauthorize callback": the person removed Retexia in Facebook (also reached as www.retexia.com/api/connect/meta/deauthorize). */
export function POST(request: NextRequest) {
  return metaPlatformRemoved(request, "deauthorize");
}

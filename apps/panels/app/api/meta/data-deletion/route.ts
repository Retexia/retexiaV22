import type { NextRequest } from "next/server";
import { metaPlatformRemoved } from "@/lib/meta/platform-removed";

/** Meta "Data deletion request callback" (also reached as www.retexia.com/api/connect/meta/data-deletion). */
export function POST(request: NextRequest) {
  return metaPlatformRemoved(request, "deletion");
}

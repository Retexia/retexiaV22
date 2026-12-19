import "server-only";

import { createClient } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { parseSignedRequest } from "@/lib/post/meta";

/** Where Meta and people check a deletion (fixed: the public page on www). */
export const DELETION_STATUS_URL = "https://www.retexia.com/data-deletion/status";

/**
 * Meta's "Data deletion request" and "Deauthorize" callbacks, for every product (Post, Feeder,
 * MetaFlow, Lingo). Registered in the Meta app as www.retexia.com/api/connect/meta/…, which
 * www passes on here (the app secret stays in this app only). The old post.retexia.com/api/meta/…
 * addresses use the same handler. The signed_request is checked with META_APP_SECRET.
 */
export async function metaPlatformRemoved(request: NextRequest, kind: "deletion" | "deauthorize") {
  const form = await request.formData().catch(() => null);
  const data = parseSignedRequest(String(form?.get("signed_request") ?? ""));
  if (!data?.user_id || !/^\d{1,30}$/.test(data.user_id)) return NextResponse.json({ error: "invalid signed_request" }, { status: 400 });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return NextResponse.json({ error: "not configured" }, { status: 500 });
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: code, error } = await db.rpc("meta_platform_removed", { p_meta_user_id: data.user_id, p_kind: kind });
  if (error || typeof code !== "string") {
    console.error(`[meta ${kind}] failed:`, error?.code ?? "no code");
    return NextResponse.json({ error: `${kind} failed` }, { status: 500 });
  }
  if (kind === "deauthorize") return NextResponse.json({ ok: true });
  return NextResponse.json({ url: `${DELETION_STATUS_URL}?code=${encodeURIComponent(code)}`, confirmation_code: code });
}

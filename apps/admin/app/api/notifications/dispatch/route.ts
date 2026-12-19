import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { dispatchOutbox } from "@/lib/outbox";
import { dispatchPush } from "@/lib/push";

/**
 * Sends pending email notifications (Resend) and app notifications (Expo push).
 * Called by a Supabase Database Webhook on notifications_outbox INSERT (so
 * notifications queued by the website, the panels or the database go out at
 * once), with the header x-retexia-secret = OUTBOX_WEBHOOK_SECRET.
 */
export async function POST(request: NextRequest) {
  // Either the webhook secret, or the key the database uses to wake this up after queueing an email (POST_CRON_KEY = Vault post_cron_key).
  const match = (secret: string, given: string) => secret.length > 0 && given.length === secret.length && timingSafeEqual(Buffer.from(given), Buffer.from(secret));
  const ok =
    match(process.env.OUTBOX_WEBHOOK_SECRET ?? "", request.headers.get("x-retexia-secret") ?? "") ||
    match(process.env.POST_CRON_KEY?.trim() ?? "", request.headers.get("x-retexia-key") ?? "");
  if (!ok) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const [email, push] = await Promise.all([dispatchOutbox(50), dispatchPush(50)]);
  return NextResponse.json({ ...email, push });
}

import "server-only";

import { classify, metaVersion } from "@/lib/post/meta";
import type { Channel } from "./brain/types";
import { lamiDb } from "./db";

/**
 * The only place where Lami talks to Facebook, Instagram and WhatsApp (official APIs only).
 * Two locks: lami_settings "live_sending" must be on (only the owner switches it on), and the shop's
 * channel must be connected. The key is read from Vault for one call and never logged.
 */
export type Sent = { ok: true; id: string } | { ok: false; problem: string; retry?: boolean };
export type Line = { id: string; kind: Channel; external_id: string; details: { page_id?: string } };

const base = () => (process.env.VERCEL ? "" : process.env.LAMI_GRAPH_URL) || "https://graph.facebook.com"; // another address only in local tests

export async function liveSending() {
  const { data } = await lamiDb().from("lami_settings").select("value").eq("key", "live_sending").maybeSingle();
  return (data?.value as { on?: boolean } | undefined)?.on === true;
}

export async function graph(line: Line, path: string, body: Record<string, string> | null): Promise<{ ok: true; data: Record<string, unknown> } | { ok: false; problem: string; retry?: boolean }> {
  if (!(await liveSending())) return { ok: false, problem: "not_live" };
  const { data: token } = await lamiDb().rpc("lami_channel_token", { p_channel: line.id });
  if (typeof token !== "string" || !token) return { ok: false, problem: "reconnect" };
  try {
    const res = await fetch(`${base()}/${metaVersion()}${path}`, {
      method: body ? "POST" : "GET", cache: "no-store", signal: AbortSignal.timeout(40_000),
      headers: { authorization: `Bearer ${token}`, ...(body ? { "content-type": "application/x-www-form-urlencoded" } : {}) },
      body: body ? new URLSearchParams(body) : undefined,
    });
    const json = (await res.json().catch(() => ({}))) as Record<string, unknown> & { error?: Parameters<typeof classify>[0] };
    if (res.ok && !json.error) return { ok: true, data: json };
    const e = classify(json.error, res.status);
    if (e.kind === "needs_user") await lamiDb().from("lami_channels").update({ status: "reconnect" }).eq("id", line.id);
    return { ok: false, problem: e.kind === "needs_user" ? "reconnect" : e.message, retry: e.kind === "temporary" };
  } catch {
    return { ok: false, problem: "Meta didn't answer.", retry: true };
  }
}

const page = (l: Line) => l.details.page_id ?? l.external_id;

export async function sendMessage(l: Line, to: string, text: string): Promise<Sent> {
  if (l.kind === "whatsapp") {
    const r = await graph(l, `/${l.external_id}/messages`, { messaging_product: "whatsapp", recipient_type: "individual", to, type: "text", text: JSON.stringify({ body: text, preview_url: false }) });
    return r.ok ? { ok: true, id: String((r.data.messages as { id?: string }[] | undefined)?.[0]?.id ?? "") } : r;
  }
  const r = await graph(l, `/${page(l)}/messages`, { recipient: JSON.stringify({ id: to }), messaging_type: "RESPONSE", message: JSON.stringify({ text }) });
  return r.ok ? { ok: true, id: String(r.data.message_id ?? "") } : r;
}
export async function replyComment(l: Line, comment: string, text: string): Promise<Sent> {
  const r = await graph(l, `/${comment}/${l.kind === "instagram" ? "replies" : "comments"}`, { message: text });
  return r.ok ? { ok: true, id: String(r.data.id ?? "") } : r;
}
export async function hideComment(l: Line, comment: string): Promise<Sent> {
  const r = await graph(l, `/${comment}`, l.kind === "instagram" ? { hide: "true" } : { is_hidden: "true" });
  return r.ok ? { ok: true, id: comment } : r;
}
/** Meta allows one private message per comment, within 7 days. */
export async function privateReply(l: Line, comment: string, text: string): Promise<Sent> {
  const r = await graph(l, `/${page(l)}/messages`, { recipient: JSON.stringify({ comment_id: comment }), message: JSON.stringify({ text }) });
  return r.ok ? { ok: true, id: String(r.data.message_id ?? "") } : r;
}

export async function lineFor(shopId: string, kind: Channel): Promise<Line | null> {
  const { data } = await lamiDb().from("lami_channels").select("id, kind, external_id, details").eq("shop_id", shopId).eq("kind", kind).eq("status", "connected").limit(1).maybeSingle();
  return (data as Line | null) ?? null;
}

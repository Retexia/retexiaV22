import "server-only";

import { WWW_CALLBACK } from "@/lib/connect/state";

/**
 * "Connect with Facebook" for Feeder and MetaFlow: Facebook Login for Business. The person picks
 * their business portfolio, ad accounts and Pages in Meta's window; Meta returns a one-time code,
 * swapped here (server side) for a business integration token kept in Vault.
 *
 * Env (panels, Vercel): META_APP_ID, META_APP_SECRET (the one Retexia Meta app, shared with Post)
 * and META_LOGIN_CONFIG_ID (App Dashboard → Facebook Login for Business → Configurations).
 * The app's "Valid OAuth Redirect URIs" must contain exactly https://www.retexia.com/api/connect/facebook/callback.
 */
const VERSION = () => process.env.META_GRAPH_VERSION?.trim() || "v26.0";
const GRAPH = () => `https://graph.facebook.com/${VERSION()}`;

export function metaLoginReady() {
  return Boolean(process.env.META_APP_ID?.trim() && process.env.META_APP_SECRET?.trim() && process.env.META_LOGIN_CONFIG_ID?.trim());
}

export function metaLoginUrl(state: string) {
  const q = new URLSearchParams({
    client_id: process.env.META_APP_ID!.trim(),
    config_id: process.env.META_LOGIN_CONFIG_ID!.trim(),
    redirect_uri: WWW_CALLBACK("facebook"),
    response_type: "code",
    override_default_response_type: "true",
    state,
  });
  return `https://www.facebook.com/${VERSION()}/dialog/oauth?${q.toString()}`;
}

type Json = Record<string, unknown>;
async function get(path: string, params: Record<string, string>) {
  const url = new URL(`${GRAPH()}/${path}`);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  try {
    const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(20_000) });
    return { ok: res.ok, body: ((await res.json().catch(() => ({}))) ?? {}) as Json };
  } catch {
    return { ok: false, body: {} as Json };
  }
}

/** The one-time code → token. The redirect_uri must be the same one the dialog used. */
export async function metaLoginExchange(code: string): Promise<{ ok: true; token: string } | { ok: false; message: string }> {
  const r = await get("oauth/access_token", {
    client_id: process.env.META_APP_ID!.trim(),
    client_secret: process.env.META_APP_SECRET!.trim(),
    redirect_uri: WWW_CALLBACK("facebook"),
    code,
  });
  const token = typeof r.body.access_token === "string" ? r.body.access_token : null;
  if (!r.ok || !token) return { ok: false, message: String((r.body.error as Json | undefined)?.message ?? "Facebook didn't accept the sign-in.").slice(0, 200) };
  return { ok: true, token };
}

/**
 * Who connected, which business, and the permissions granted (from debug_token, checked with the
 * app's own token, so it can't be faked by the browser).
 */
export async function metaLoginInspect(token: string) {
  const appToken = `${process.env.META_APP_ID!.trim()}|${process.env.META_APP_SECRET!.trim()}`;
  const d = ((await get("debug_token", { input_token: token, access_token: appToken })).body.data ?? {}) as Json;
  const granular = (d.granular_scopes as { scope: string; target_ids?: string[] }[] | undefined) ?? [];
  const scopes = ((d.scopes as string[] | undefined) ?? granular.map((g) => g.scope)).filter((s) => /^[a-z_]{3,60}$/.test(s));
  const fromScopes = granular.find((g) => g.scope === "business_management")?.target_ids?.[0];
  const me = (await get("me", { fields: "id,name,client_business_id", access_token: token })).body;
  const business = String((me.client_business_id as string | undefined) ?? fromScopes ?? "");
  const metaUserId = String(d.user_id ?? me.id ?? "");
  return {
    valid: d.is_valid === true && String(d.app_id ?? "") === process.env.META_APP_ID!.trim(),
    business: /^\d{5,25}$/.test(business) ? business : null,
    metaUserId: /^\d{1,30}$/.test(metaUserId) ? metaUserId : null,
    scopes,
  };
}

/** Disconnect: take Retexia's access back on Facebook (best effort; the token is deleted anyway). */
export async function metaRevoke(token: string) {
  try {
    await fetch(`${GRAPH()}/me/permissions?access_token=${encodeURIComponent(token)}`, { method: "DELETE", cache: "no-store", signal: AbortSignal.timeout(15_000) });
  } catch {
    /* deleted on our side regardless */
  }
}

import "server-only";

import { WWW_CALLBACK } from "@/lib/connect/state";
import { feederDb } from "../db";
import { asSeller, forgetToken } from "../meta-connection";
import { tiktokCheck } from "./tiktok";

/**
 * "Connect with TikTok" (Connections → TikTok): the seller signs in on TikTok and allows Retexia's
 * TikTok developer app on their advertiser account(s); TikTok sends them back with a one-time code,
 * which is swapped here for a long-term access token (kept in Vault, never shown again).
 *
 * Env (panels, Vercel): TIKTOK_APP_ID, TIKTOK_APP_SECRET (TikTok for Business Developers → My apps),
 * TIKTOK_CONNECT=on once the app is approved, TIKTOK_ENV=sandbox for testing. The app's
 * "Advertiser redirect URL" must be exactly https://www.retexia.com/api/connect/tiktok/callback.
 *
 * Docs: business-api.tiktok.com/portal/docs (Authorization; v1.3 oauth2/access_token).
 */

/** TIKTOK_ENV=sandbox: TikTok's sandbox (test advertisers) until the developer app is approved. */
const SANDBOX = () => process.env.TIKTOK_ENV?.trim() === "sandbox";
const API = () => (SANDBOX() ? "https://sandbox-ads.tiktok.com/open_api/v1.3" : "https://business-api.tiktok.com/open_api/v1.3");

/**
 * Connect with TikTok is shown only when the app is set up AND switched on (TIKTOK_CONNECT=on,
 * after TikTok approves the developer app, or with TIKTOK_ENV=sandbox for testing). Otherwise
 * the button says "Coming soon".
 */
export function tiktokAppReady() {
  const keys = Boolean(process.env.TIKTOK_APP_ID?.trim() && process.env.TIKTOK_APP_SECRET?.trim());
  return keys && (process.env.TIKTOK_CONNECT?.trim() === "on" || SANDBOX());
}

/** TikTok's sign-in page for advertisers. The redirect is the shared www callback registered in the TikTok app. */
export function tiktokAuthUrl(state: string) {
  const q = new URLSearchParams({ app_id: process.env.TIKTOK_APP_ID!.trim(), state, redirect_uri: WWW_CALLBACK("tiktok") });
  return `https://business-api.tiktok.com/portal/auth?${q.toString()}`;
}

/** The one-time code → a long-term access token and the advertiser accounts it opens. */
export async function tiktokExchange(authCode: string): Promise<{ ok: true; token: string; advertisers: string[] } | { ok: false; message: string }> {
  try {
    const res = await fetch(`${API()}/oauth2/access_token/`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ app_id: process.env.TIKTOK_APP_ID!.trim(), secret: process.env.TIKTOK_APP_SECRET!.trim(), auth_code: authCode }),
      signal: AbortSignal.timeout(30_000),
      cache: "no-store",
    });
    const json = (await res.json().catch(() => null)) as { code?: number; message?: string; data?: { access_token?: string; advertiser_ids?: (string | number)[] } } | null;
    const token = json?.data?.access_token;
    if (!res.ok || !json || json.code !== 0 || !token) return { ok: false, message: String(json?.message || `TikTok answered ${res.status}`).slice(0, 200) };
    return { ok: true, token, advertisers: (json.data?.advertiser_ids ?? []).map(String).filter((x) => /^\d{5,25}$/.test(x)) };
  } catch {
    return { ok: false, message: "TikTok didn't answer. Try again in a minute." };
  }
}

/**
 * Saves the token (Vault), picks the advertiser (the one already entered if this token opens it,
 * else the first), checks it, and picks the TikTok account the ads show as when there is only one.
 */
export async function saveTiktokConnection(userId: string, token: string, advertisers: string[]) {
  const db = feederDb();
  const { error } = await db.rpc("save_tiktok_token", { p_user: userId, p_token: token });
  if (error) return { ok: false, message: "Couldn't save the TikTok connection. Please try again." };
  forgetToken(userId);
  const { data: row } = await db.from("ad_accounts").select("tiktok_advertiser_id, tiktok_identity_id, meta_info").eq("user_id", userId).maybeSingle();
  const current = (row?.tiktok_advertiser_id as string | null) ?? null;
  const advertiser = current && advertisers.includes(current) ? current : (advertisers[0] ?? current);
  if (!advertiser) return { ok: false, message: "TikTok didn't give access to any advertiser account. Connect again and tick your ad account." };
  if (advertiser !== current) await db.from("ad_accounts").update({ tiktok_advertiser_id: advertiser, tiktok_identity_id: null, tiktok_identity_type: null }).eq("user_id", userId);

  const r = await asSeller(userId, () => tiktokCheck(advertiser, "token"));
  const info = r.info as { currency?: string; timezone?: string; identities?: { id: string; type: string }[] };
  const patch: Record<string, unknown> = { tiktok_info: r.info, tiktok_status: r.ok ? "connected" : "problem" };
  // Only one TikTok account to show the ads as: pick it.
  const ids = info.identities ?? [];
  if (ids.length === 1 && (advertiser !== current || !row?.tiktok_identity_id)) Object.assign(patch, { tiktok_identity_id: ids[0]!.id, tiktok_identity_type: ids[0]!.type });
  // Currency and time zone from TikTok only when Meta hasn't set them.
  const meta = (row?.meta_info ?? {}) as { currency?: string; timezone?: string };
  if (info.currency && /^[A-Z]{3}$/.test(info.currency) && !meta.currency) patch.currency = info.currency;
  if (info.timezone && !meta.timezone) {
    try {
      Intl.DateTimeFormat("en", { timeZone: info.timezone });
      patch.timezone = info.timezone;
    } catch {
      /* keep ours */
    }
  }
  await db.from("ad_accounts").update(patch).eq("user_id", userId);
  const more = advertisers.length > 1 ? ` (${advertisers.length} ad accounts allowed; using ${advertiser})` : "";
  return { ok: r.ok, message: r.ok ? `TikTok connected${more}.` : `Connected, but TikTok needs attention${more}: see Connections.` };
}

/** Disconnect: ask TikTok to revoke the token (best effort; it is deleted on our side regardless). */
export async function tiktokRevoke(token: string) {
  if (!process.env.TIKTOK_APP_ID?.trim() || !process.env.TIKTOK_APP_SECRET?.trim()) return;
  try {
    await fetch(`${API()}/oauth2/revoke_token/`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ app_id: process.env.TIKTOK_APP_ID.trim(), secret: process.env.TIKTOK_APP_SECRET.trim(), access_token: token }),
      signal: AbortSignal.timeout(15_000),
      cache: "no-store",
    });
  } catch {
    /* deleted on our side regardless */
  }
}

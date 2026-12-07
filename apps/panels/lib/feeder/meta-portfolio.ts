import "server-only";

import { metaCheck } from "./autopublish/meta";
import { feederDb } from "./db";
import { asSeller, forgetToken, graph, sellerToken } from "./meta-connection";

/**
 * A seller's Business portfolio: what their token reaches (the portfolio's own ad
 * accounts and Pages, and the ones other portfolios shared with it), and what each
 * tool can do with it.
 */

/** What each tool needs from the token. */
export const NEEDS = {
  autopublish: ["ads_management", "pages_show_list", "pages_manage_ads", "pages_read_engagement", "leads_retrieval"],
  comments: ["pages_read_engagement", "pages_read_user_content", "pages_manage_engagement"],
  /** Bulk create: reading the Pages' Instant Form leads. */
  bulk: ["pages_show_list", "pages_read_engagement", "pages_manage_ads", "leads_retrieval"],
  /** Nice to have: private replies to commenters. */
  comments_optional: ["pages_messaging"],
} as const;

const ACCOUNT_STATUS: Record<number, string> = {
  1: "",
  2: "This ad account is disabled by Meta.",
  3: "This ad account has an unpaid balance. Pay it in Ads Manager.",
  7: "Meta is reviewing this ad account (pending risk review).",
  8: "This ad account is waiting for a payment to settle.",
  9: "This ad account is in a grace period: add a payment method in Ads Manager.",
  100: "This ad account is pending closure.",
  101: "This ad account is closed.",
};

/** The portfolio that owns an asset, when it isn't the seller's own (shared with them as a partner). */
export type Owner = { id: string | null; name: string | null };
export type FoundAd = { id: string; name: string; currency: string | null; timezone: string | null; status: number; problem: string | null; owner: Owner | null; tasks: string[] | null };
export type FoundPage = { id: string; name: string; instagram: { id: string; username: string | null } | null; owner: Owner | null; tasks: string[] | null; can: { ads: boolean; comments: boolean }; problem: string | null };
export type Discovery = {
  ok: boolean;
  problem: string | null;
  business_name: string | null;
  token_user: string | null;
  scopes: string[];
  scopesKnown: boolean;
  adAccounts: FoundAd[];
  pages: FoundPage[];
};

type Biz = { id?: string; name?: string } | undefined;
const list = <T,>(body: unknown): T[] => ((body as { data?: T[] } | null)?.data ?? []) as T[];
const errMsg = (body: unknown) => String((body as { error?: { message?: string } } | null)?.error?.message ?? "Facebook said no").slice(0, 300).replace(/\.+$/, "");

/**
 * What the System User may do on an asset (Meta "tasks"); null = Facebook didn't say.
 * An empty list counts as "didn't say" too, so a quiet answer never blocks an asset that works.
 */
const tasksOf = (t: unknown): string[] | null => (Array.isArray(t) && t.length ? t.map(String) : null);
const has = (tasks: string[] | null, ...any: string[]) => tasks === null || any.some((t) => tasks.includes(t));

/** Whose asset it is: null = the seller's own portfolio; otherwise the portfolio that shared it with them. */
function ownerOf(biz: Biz, owned: boolean, businessId: string): Owner | null {
  if (biz?.id) return biz.id === businessId ? null : { id: String(biz.id), name: biz.name ? String(biz.name) : null };
  return owned ? null : { id: null, name: null };
}
const byName = (o: Owner | null) => (o?.name ? `"${o.name}"` : "the portfolio that shared it");

/**
 * Looks the portfolio up with this token (nothing is saved here): every ad account and
 * Page assigned to its System User, owned by the portfolio or shared with it by another
 * portfolio (a partner / client asset), with what the System User may do on each.
 */
export async function discover(token: string, businessId: string): Promise<Discovery> {
  const empty: Discovery = { ok: false, problem: null, business_name: null, token_user: null, scopes: [], scopesKnown: false, adAccounts: [], pages: [] };
  const me = await graph(token, "GET", "me", { fields: "id,name" }, 30_000);
  if (!me.ok) {
    return { ...empty, problem: me.network ? "Retexia couldn't reach Facebook just now. Try again in a minute." : `Facebook didn't accept this token: ${errMsg(me.body)}. Generate a new System User token and paste it again.` };
  }
  const [perms, biz, ads, pages, ownedPages, ownedAds, adTasks, pageTasks] = await Promise.all([
    graph(token, "GET", "me/permissions", { limit: 200 }, 30_000),
    graph(token, "GET", businessId, { fields: "id,name" }, 30_000),
    graph(token, "GET", "me/adaccounts", { fields: "id,account_id,name,currency,timezone_name,account_status,business{id,name}", limit: 200 }, 60_000),
    graph(token, "GET", "me/accounts", { fields: "id,name,business{id,name},instagram_business_account{id,username}", limit: 200 }, 60_000),
    graph(token, "GET", `${businessId}/owned_pages`, { fields: "id,name,instagram_business_account{id,username}", limit: 200 }, 60_000),
    graph(token, "GET", `${businessId}/owned_ad_accounts`, { fields: "id,account_id,name,currency,timezone_name,account_status", limit: 200 }, 60_000),
    // What the System User may do on each (asked apart: if Facebook refuses these, the rest still works).
    graph(token, "GET", "me/adaccounts", { fields: "account_id,user_tasks", limit: 200 }, 60_000),
    graph(token, "GET", "me/accounts", { fields: "id,tasks", limit: 200 }, 60_000),
  ]);
  const scopes = perms.ok ? list<{ permission: string; status: string }>(perms.body).filter((p) => p.status === "granted").map((p) => p.permission) : [];
  const adTaskMap = new Map(adTasks.ok ? list<{ account_id: string; user_tasks?: unknown }>(adTasks.body).map((a) => [String(a.account_id), tasksOf(a.user_tasks)]) : []);
  const pageTaskMap = new Map(pageTasks.ok ? list<{ id: string; tasks?: unknown }>(pageTasks.body).map((p) => [String(p.id), tasksOf(p.tasks)]) : []);

  // Ad accounts: the portfolio's own and the ones shared with it.
  const ownedAdIds = new Set(ownedAds.ok ? list<{ account_id: string }>(ownedAds.body).map((a) => String(a.account_id)) : []);
  type RawAd = { account_id: string; name?: string; currency?: string; timezone_name?: string; account_status?: number; business?: Biz };
  const rawAds = new Map<string, RawAd>();
  for (const a of [...list<RawAd>(ads.body), ...(ownedAds.ok ? list<RawAd>(ownedAds.body) : [])]) if (a?.account_id) rawAds.set(String(a.account_id), { ...rawAds.get(String(a.account_id)), ...a });
  const adAccounts: FoundAd[] = [];
  for (const a of rawAds.values()) {
    const id = String(a.account_id);
    const owner = ownerOf(a.business, ownedAdIds.has(id), businessId);
    const tasks = adTaskMap.get(id) ?? null;
    const status = Number(a.account_status ?? 1);
    let problem = (ACCOUNT_STATUS[status] ?? `This ad account isn't active (Meta status ${status}).`) || null;
    if (!problem && !has(tasks, "MANAGE", "ADVERTISE")) {
      problem = owner
        ? `Shared by ${byName(owner)} with view-only access: Autopublish can't create ads in it. Ask them to share it with "Manage campaigns", then give your System User the same.`
        : `Your System User can only view this ad account. Business settings → Ad accounts → assign the System User "Manage campaigns".`;
    }
    adAccounts.push({ id, name: a.name ?? `Ad account ${id}`, currency: a.currency ?? null, timezone: a.timezone_name ?? null, status, problem, owner, tasks });
  }

  // Pages: the portfolio's own and the ones shared with it.
  const ownedPageIds = new Set(ownedPages.ok ? list<{ id: string }>(ownedPages.body).map((p) => String(p.id)) : []);
  type RawPage = { id: string; name?: string; business?: Biz; instagram_business_account?: { id: string; username?: string } };
  const rawPages = new Map<string, RawPage>();
  for (const p of [...list<RawPage>(pages.body), ...(ownedPages.ok ? list<RawPage>(ownedPages.body) : [])]) if (p?.id) rawPages.set(String(p.id), { ...rawPages.get(String(p.id)), ...p });
  const found: FoundPage[] = [];
  for (const p of rawPages.values()) {
    const id = String(p.id);
    const owner = ownerOf(p.business, ownedPageIds.has(id), businessId);
    const tasks = pageTaskMap.get(id) ?? null;
    // Ads and Instant Forms need "Create ads" (ADVERTISE); answering comments needs "Moderate" (MODERATE). MANAGE = full control.
    const can = { ads: has(tasks, "MANAGE", "ADVERTISE"), comments: has(tasks, "MANAGE", "MODERATE") };
    const missingTasks = [!can.ads ? "Create ads (for Autopublish)" : null, !can.comments ? "Moderate (for Auto comment)" : null].filter(Boolean);
    const problem = missingTasks.length
      ? `${owner ? `Shared by ${byName(owner)} without` : "Your System User doesn't have"} ${missingTasks.join(" and ")} on this Page.${owner ? " Ask them to give your portfolio that access, then give your System User the same." : " Business settings → Pages → give the System User that access."}`
      : null;
    found.push({ id, name: p.name ?? `Page ${id}`, instagram: p.instagram_business_account?.id ? { id: String(p.instagram_business_account.id), username: p.instagram_business_account.username ?? null } : null, owner, tasks, can, problem });
  }

  const bizName = biz.ok ? String((biz.body as { name?: string }).name ?? "") || null : null;
  const problem =
    !adAccounts.length && !found.length
      ? "This token doesn't reach any ad account or Page yet. In Business settings → System users → Assign assets, give it your ad accounts and Pages (and the ones other portfolios shared with you), then generate the token again."
      : null;
  // Own assets first, then shared ones; by name within each.
  const order = <T extends { name: string; owner: Owner | null }>(x: T[]) => x.sort((a, b) => Number(Boolean(a.owner)) - Number(Boolean(b.owner)) || a.name.localeCompare(b.name));
  return {
    ok: !problem,
    problem,
    business_name: bizName,
    token_user: String((me.body as { name?: string }).name ?? "") || null,
    scopes,
    scopesKnown: perms.ok,
    adAccounts: order(adAccounts),
    pages: order(found),
  };
}

/** Which of a tool's permissions the token is missing ([] = all there, or unknown). */
export function missing(scopes: string[], known: boolean, needs: readonly string[]) {
  return known ? needs.filter((n) => !scopes.includes(n)) : [];
}

/** Saves what Facebook said: the connection, the assets (keeping the seller's choices), then Autopublish's settings. */
export async function saveDiscovery(userId: string, d: Discovery) {
  const db = feederDb();
  const now = new Date().toISOString();
  await db
    .from("meta_connections")
    .update({ business_name: d.business_name, token_user: d.token_user, scopes: d.scopes, status: d.ok ? "connected" : "problem", problem: d.problem, checked_at: now, updated_at: now })
    .eq("user_id", userId);
  if (!d.ok && !d.adAccounts.length && !d.pages.length) return;

  const { data: before } = await db.from("meta_assets").select("kind, asset_id, for_autopublish, for_comments, is_default").eq("user_id", userId);
  const prev = new Map((before ?? []).map((a) => [`${a.kind}:${a.asset_id}`, a]));
  const rows = [
    ...d.adAccounts.map((a) => ({ kind: "ad_account", asset_id: a.id, name: a.name, info: { currency: a.currency, timezone: a.timezone, account_status: a.status, owner: a.owner, tasks: a.tasks }, status: a.problem ? "problem" : "ok", problem: a.problem })),
    // A Page that can do neither ads nor comments is a problem; one that can do one of them is fine (the other is just not offered).
    ...d.pages.map((p) => ({ kind: "page", asset_id: p.id, name: p.name, info: { instagram: p.instagram, owner: p.owner, tasks: p.tasks, can: p.can }, status: p.can.ads || p.can.comments ? "ok" : "problem", problem: p.problem })),
  ].map((r) => {
    const old = prev.get(`${r.kind}:${r.asset_id}`);
    return { user_id: userId, ...r, for_autopublish: old?.for_autopublish ?? false, for_comments: old?.for_comments ?? false, is_default: old?.is_default ?? false, checked_at: now };
  });
  // The first time: the first active ad account and the first Page are the defaults; the first Page answers comments.
  // The portfolio's own assets come first (a shared one is often already used by its owner's Retexia account).
  const own = (r: (typeof rows)[number]) => !(r.info as { owner?: unknown }).owner;
  const ads = rows.filter((r) => r.kind === "ad_account");
  const pgs = rows.filter((r) => r.kind === "page");
  const canPage = (r: (typeof rows)[number], what: "ads" | "comments") => Boolean((r.info as { can?: Record<string, boolean> }).can?.[what]);
  if (ads.length && !ads.some((r) => r.is_default)) {
    const first = ads.find((r) => r.status === "ok" && own(r)) ?? ads.find((r) => r.status === "ok") ?? ads[0]!;
    first.is_default = true;
    first.for_autopublish = true;
  }
  if (pgs.length && !pgs.some((r) => r.is_default)) {
    const first = pgs.find((r) => canPage(r, "ads") && own(r)) ?? pgs.find((r) => canPage(r, "ads"));
    if (first) first.is_default = true;
  }
  if (pgs.length && !(before ?? []).length) {
    const first = pgs.find((r) => canPage(r, "comments") && own(r)) ?? pgs.find((r) => canPage(r, "comments"));
    if (first) first.for_comments = true;
  }
  // A choice the access no longer allows is switched off.
  for (const r of rows) {
    if (r.kind === "page" && !canPage(r, "ads")) r.is_default = false;
    if (r.kind === "page" && !canPage(r, "comments")) r.for_comments = false;
  }
  const { error } = await db.from("meta_assets").upsert(rows, { onConflict: "user_id,kind,asset_id" });
  if (error) {
    // Another Retexia account already answers this Page's comments: keep it off here.
    if (error.code === "23505") await db.from("meta_assets").upsert(rows.map((r) => ({ ...r, for_comments: false })), { onConflict: "user_id,kind,asset_id" });
    else throw new Error(`meta assets: ${error.message}`);
  }
  // Assets no longer reached are marked gone (and can't be used).
  const keep = new Set(rows.map((r) => `${r.kind}:${r.asset_id}`));
  const gone = (before ?? []).filter((a) => !keep.has(`${a.kind}:${a.asset_id}`));
  for (const g of gone) {
    await db.from("meta_assets").update({ status: "gone", problem: "Your token doesn't reach it any more.", for_autopublish: false, for_comments: false, is_default: false }).eq("user_id", userId).eq("kind", g.kind).eq("asset_id", g.asset_id);
  }
  await syncAutopublish(userId);
}

/** Autopublish's settings row follows the seller's choices: default ad account, ads Page, connected when everything checks out. */
export async function syncAutopublish(userId: string) {
  const db = feederDb();
  const [{ data: conn }, { data: assets }, { data: acc }] = await Promise.all([
    db.from("meta_connections").select("scopes, status, business_name").eq("user_id", userId).maybeSingle(),
    db.from("meta_assets").select("*").eq("user_id", userId),
    db.from("ad_accounts").select("user_id, meta_pixel_id, privacy_policy_url").eq("user_id", userId).maybeSingle(),
  ]);
  if (!conn) return;
  const ad = (assets ?? []).find((a) => a.kind === "ad_account" && a.is_default && a.for_autopublish);
  const page = (assets ?? []).find((a) => a.kind === "page" && a.is_default);
  const lacks = missing(conn.scopes ?? [], (conn.scopes ?? []).length > 0, NEEDS.autopublish);
  const ig = (page?.info as { instagram?: { id: string } | null } | undefined)?.instagram ?? null;
  const info = (ad?.info ?? {}) as { currency?: string | null; timezone?: string | null };
  const ready = conn.status === "connected" && ad && ad.status === "ok" && page && !lacks.length;
  const patch: Record<string, unknown> = {
    user_id: userId,
    meta_via: "token",
    meta_ad_account_id: ad?.asset_id ?? null,
    meta_page_id: page?.asset_id ?? null,
    meta_instagram_id: ig?.id ?? null,
    meta_status: !ad ? "none" : ready ? "connected" : "problem",
  };
  if (info.currency && /^[A-Z]{3}$/.test(info.currency)) patch.currency = info.currency;
  if (info.timezone) patch.timezone = info.timezone;
  const { error } = await db.from("ad_accounts").upsert(patch, { onConflict: "user_id" });
  if (error) throw new Error(error.code === "23505" ? "This ad account is already used by another Retexia account." : `ad account: ${error.message}`);
  // Instant Forms, Pixel, Instagram: the same check as before, now with the seller's token.
  if (ad && page) {
    const r = await asSeller(userId, () => metaCheck({ meta_ad_account_id: ad.asset_id, meta_page_id: page.asset_id, meta_instagram_id: ig?.id ?? null, meta_pixel_id: (acc?.meta_pixel_id as string | null) ?? null }, "token"));
    const problems = [...((r.info as { problems?: string[] }).problems ?? []), ...(lacks.length ? [`Your token is missing these permissions for Autopublish: ${lacks.join(", ")}.`] : [])];
    await db.from("ad_accounts").update({ meta_info: { ...r.info, problems, business_name: conn.business_name }, meta_status: ready && r.ok ? "connected" : "problem" }).eq("user_id", userId);
  }
}

/** "Check again": the same lookup with the saved token. */
export async function refresh(userId: string) {
  forgetToken(userId);
  const conn = await sellerToken(userId);
  if (!conn) return null;
  const d = await discover(conn.token, conn.business_id);
  await saveDiscovery(userId, d);
  return d;
}

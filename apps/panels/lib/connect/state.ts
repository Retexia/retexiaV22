import "server-only";

import { randomBytes, timingSafeEqual } from "node:crypto";
import type { NextRequest, NextResponse } from "next/server";

/**
 * Connect buttons live in each product; Facebook and TikTok send people back to one shared address
 * on www (www.retexia.com/api/connect/<provider>/callback), which hands them to
 * <product>/api/connect/<provider>/finish. The state is "<product>.<random>"; the random part is
 * also kept in a short-lived, HTTP-only cookie on the product's own host, tied to the signed-in
 * account, so a code can only finish in the browser and account that started it (CSRF).
 */
export type ConnectProvider = "facebook" | "tiktok";
export type ConnectProduct = "feeder" | "metaflow" | "lingo";

export const WWW_CALLBACK = (provider: ConnectProvider | "whatsapp") => `https://www.retexia.com/api/connect/${provider}/callback`;
const cookieName = (p: ConnectProvider) => `rx_connect_${p}`;
const cookiePath = (p: ConnectProvider) => `/api/connect/${p}`;

export function siteOrigin(request: NextRequest) {
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? request.nextUrl.host;
  const proto = request.headers.get("x-forwarded-proto") ?? request.nextUrl.protocol.replace(/:$/, "");
  return `${proto}://${host}`;
}

export function productForOrigin(origin: string): ConnectProduct {
  const host = new URL(origin).hostname;
  if (host.startsWith("metaflow.")) return "metaflow";
  if (host.startsWith("lingo.")) return "lingo";
  return "feeder";
}

/** A new state for the provider, set as a cookie on the response. */
export function startState(res: NextResponse, provider: ConnectProvider, origin: string, userId: string) {
  const nonce = randomBytes(24).toString("base64url");
  res.cookies.set(cookieName(provider), `${nonce}.${userId}`, { httpOnly: true, secure: origin.startsWith("https"), sameSite: "lax", maxAge: 600, path: cookiePath(provider) });
  return `${productForOrigin(origin)}.${nonce}`;
}

/** True when the state came back to the browser and account that started it. */
export function checkState(request: NextRequest, provider: ConnectProvider, state: string | null, userId: string) {
  const [want, uid] = (request.cookies.get(cookieName(provider))?.value ?? "").split(".");
  const got = (state ?? "").split(".")[1] ?? "";
  if (!want || !got || uid !== userId || want.length !== got.length) return false;
  return timingSafeEqual(Buffer.from(want), Buffer.from(got));
}

export function clearState(res: NextResponse, provider: ConnectProvider) {
  res.cookies.set(cookieName(provider), "", { maxAge: 0, path: cookiePath(provider) });
  return res;
}

import { updateSession, withSessionCookies } from "@retexia/supabase/proxy";
import { NextResponse, type NextRequest } from "next/server";
import { webUrl } from "@/lib/env";
import { panelForHost, panelRoute } from "@/lib/panel";

const OWN_PATHS = /^\/(auth|api\/health|api\/post|api\/meta|api\/feeder|api\/plan|api\/push|api\/connect|api\/lami)(\/|$)/;
const WEB_PATHS = /^\/(account|login|signup|forgot-password|reset-password|logout|pricing|contact)(\/|$)/;

/**
 * One app, one subdomain per product: post.retexia.com is served from
 * app/post, lingo.retexia.com from app/lingo (internal rewrite, the URL stays
 * clean); metaflow.retexia.com is served from app/feeder too. Also refreshes the Retexia session; visitors without one here go
 * through /auth/start (sign-in hand-off from retexia.com). Pages and actions
 * check the subscription again.
 */
export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  // The Retexia app's API (Bearer token, no cookies): no session refresh. In development only, the
  // app's web preview (expo start --web, another port) may call it from the browser (CORS).
  if (/^\/api\/app(\/|$)/.test(pathname)) {
    if (process.env.NODE_ENV === "production") return NextResponse.next();
    const cors = {
      "access-control-allow-origin": request.headers.get("origin") ?? "*",
      "access-control-allow-methods": "GET, POST, PUT, DELETE, OPTIONS",
      "access-control-allow-headers": "authorization, content-type, accept",
      "access-control-expose-headers": "content-disposition, x-lingo-orders",
      "access-control-max-age": "600",
    };
    if (request.method === "OPTIONS") return new NextResponse(null, { status: 204, headers: cors });
    return NextResponse.next({ headers: cors });
  }

  const { response, claims } = await updateSession(request);
  if (pathname === "/robots.txt") return response;

  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  const panel = panelForHost(host);

  // An old or mistyped panel link (https://lingo.retexia.com/account): the panel's home is "/".
  if (/^\/account\/?$/.test(pathname)) {
    const home = request.nextUrl.clone();
    home.pathname = "/";
    home.search = "";
    return withSessionCookies(response, NextResponse.redirect(home));
  }

  // Other retexia.com pages (/login, /signup, /account/...): send them there.
  if (WEB_PATHS.test(pathname)) return withSessionCookies(response, NextResponse.redirect(`${webUrl()}${pathname}${search}`));

  // Sign-in hand-off pages and the setup check work without a session and are not per-panel.
  if (OWN_PATHS.test(pathname) || /^\/support\/end\/?$/.test(pathname)) return response;

  // Lami says hello first (its own welcome page, nothing private on it); "Sign in" there starts the hand-off.
  if (panel === "lami" && !claims?.sub && pathname === "/") {
    const hello = request.nextUrl.clone();
    hello.pathname = "/lami/hello";
    return withSessionCookies(response, NextResponse.rewrite(hello, { request: { headers: request.headers } }));
  }

  // Not signed in here: ask retexia.com (it hands the sign-in over, see app/auth).
  if (!claims?.sub) {
    const start = request.nextUrl.clone();
    start.pathname = "/auth/start";
    start.search = `?next=${encodeURIComponent(pathname + search)}`;
    return withSessionCookies(response, NextResponse.redirect(start));
  }

  // Support mode start / end (app/support): the same on every panel, needs the team member signed in here.
  if (/^\/support\/(start|end)\/?$/.test(pathname)) return response;

  const url = request.nextUrl.clone();
  url.pathname = `/${panelRoute(panel)}${pathname === "/" ? "" : pathname}`;
  const rewritten = NextResponse.rewrite(url, { request: { headers: request.headers } });
  return withSessionCookies(response, rewritten);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico|woff2?)$).*)"],
};

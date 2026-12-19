import { NextResponse, type NextRequest } from "next/server";
import { checkState, clearState, siteOrigin } from "@/lib/connect/state";
import { adsUser } from "@/lib/feeder/connect-user";
import { feederDb } from "@/lib/feeder/db";
import { metaLoginExchange, metaLoginInspect, metaLoginReady } from "@/lib/feeder/facebook-login";
import { forgetToken } from "@/lib/feeder/meta-connection";
import { discover, saveDiscovery } from "@/lib/feeder/meta-portfolio";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Back from Meta (through www): swap the code, save the token in Vault, look up ad accounts and Pages. */
export async function GET(request: NextRequest) {
  const origin = siteOrigin(request);
  const back = (result: string) => clearState(NextResponse.redirect(`${origin}/connections?facebook=${result}#facebook`), "facebook");
  const q = request.nextUrl.searchParams;
  const user = await adsUser();
  if (!user) return NextResponse.redirect(`${origin}/connections`);
  if (!metaLoginReady()) return back("not_ready");
  if (!checkState(request, "facebook", q.get("state"), user.id)) return back("expired");
  if (q.get("error")) return back(q.get("error_reason") === "user_denied" ? "cancelled" : "denied");
  const code = q.get("code");
  if (!code) return back("cancelled");

  const t = await metaLoginExchange(code);
  if (!t.ok) {
    console.error("[facebook connect] exchange failed");
    return back("failed");
  }
  const who = await metaLoginInspect(t.token);
  if (!who.valid || !who.business) return back("no_business");
  const found = await discover(t.token, who.business);
  if (!found.ok) return back("no_access");
  const { error } = await feederDb().rpc("save_meta_login", {
    p_user: user.id,
    p_business: who.business,
    p_business_name: found.business_name ?? "",
    p_token: t.token,
    p_meta_user_id: who.metaUserId ?? "",
    p_scopes: who.scopes,
  });
  if (error) {
    console.error("[facebook connect] save failed:", error.code);
    return back("failed");
  }
  forgetToken(user.id);
  await saveDiscovery(user.id, found);
  return back("connected");
}

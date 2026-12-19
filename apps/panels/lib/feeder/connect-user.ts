import "server-only";

import { getFeeder } from "@/lib/feeder/access";
import { ownsAny, USES } from "@/lib/feeder/shared";

/** The signed-in Feeder/MetaFlow customer with a tool that uses Facebook or TikTok ads, or null (connect routes). */
export async function adsUser() {
  const feeder = await getFeeder();
  if (!feeder || !ownsAny(feeder.packages, USES.ads)) return null;
  return { id: feeder.user.id, autopublish: ownsAny(feeder.packages, ["autopublish"]) };
}

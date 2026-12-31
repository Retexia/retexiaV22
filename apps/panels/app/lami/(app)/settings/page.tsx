import type { Metadata } from "next";
import { SettingsForm } from "@/components/lami/settings-form";
import { webUrl } from "@/lib/env";
import { profileOf, requireShop, samples } from "@/lib/lami/session";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const { shop, mine } = await requireShop("/settings");
  const [looks, profile] = await Promise.all([samples(), profileOf(mine)]);
  return <SettingsForm shop={shop} profile={profile} samples={Object.keys(looks)} signOut={`${webUrl()}/logout`} />;
}

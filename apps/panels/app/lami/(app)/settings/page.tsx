import type { Metadata } from "next";
import { SettingsForm } from "@/components/lami/settings-form";
import { webUrl } from "@/lib/env";
import { requireShop, samples } from "@/lib/lami/session";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const { shop } = await requireShop("/settings");
  const looks = await samples();
  return <SettingsForm shop={shop} samples={Object.keys(looks)} signOut={`${webUrl()}/logout`} />;
}

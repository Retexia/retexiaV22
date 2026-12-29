import type { ReactNode } from "react";
import { LamiShell } from "@/components/lami/panel/shell";
import { webUrl } from "@/lib/env";
import { waiting } from "@/lib/lami/manager";
import { left, requireShop } from "@/lib/lami/session";

export default async function Shell({ children }: { children: ReactNode }) {
  const { shop, mine } = await requireShop();
  const [w, month, { data }] = await Promise.all([waiting(shop.id), left(shop.id), mine.auth.getUser()]);
  return <LamiShell shop={shop.name} waiting={w} posts={month.posts} email={data.user?.email ?? ""} webUrl={webUrl()}>{children}</LamiShell>;
}

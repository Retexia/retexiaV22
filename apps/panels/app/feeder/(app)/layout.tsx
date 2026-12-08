import type { ReactNode } from "react";
import { FeederShell } from "@/components/feeder/feeder-shell";
import { webUrl } from "@/lib/env";
import { requireFeederPage } from "@/lib/feeder/access";
import { joinSpace, spacesOf } from "@/lib/feeder/space";

/** Whole days left in a free trial (at least 1 while it runs). */
const daysLeft = (endsAt: string) => Math.max(1, Math.ceil((new Date(endsAt).getTime() - Date.now()) / 86_400_000));

export default async function FeederLayout({ children }: { children: ReactNode }) {
  const { user, packages, brand } = await requireFeederPage();
  // MetaFlow: the account is on metaflow.retexia.com from its first visit, so Lingo and Auto comment
  // only ever use its own products (never Feeder's list), whichever tool it opens first.
  if (brand.ownProducts && !(await spacesOf(user.id)).includes("metaflow")) await joinSpace(user.id, "metaflow", user.name || null);
  // Only on a free trial (no paid package; free packages like Autopublish don't count): "Free trial · N days left · Upgrade".
  const trial = packages.some((p) => p.owned && !p.trialEndsAt && !p.free) ? null : packages.find((p) => p.owned && p.trialEndsAt);
  return (
    <FeederShell
      brand={{ name: brand.name, space: brand.space }}
      packages={packages.map((p) => ({ slug: p.slug, name: p.name, owned: p.owned }))}
      webUrl={webUrl()}
      email={user.email}
      trial={trial ? { daysLeft: daysLeft(trial.trialEndsAt!), payUrl: `${webUrl()}/account/products/${encodeURIComponent(trial.orderRef ?? "")}` } : null}
    >
      {children}
    </FeederShell>
  );
}

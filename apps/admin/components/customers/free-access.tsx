"use client";

import { Button, Card, Checkbox, Select, formatDate } from "@retexia/ui";
import { Gift } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { giveFreeAccess } from "@/app/(panel)/customers/actions";

export type FreeAccessProduct = { slug: string; name: string; packages: { id: string; name: string }[]; suggested: string };
export type FreeAccessOrder = { ref: string; product: string; package: string; since: string };

/**
 * Free access (0067): give a friend, partner or tester packages for free, with no end
 * date and nothing to pay. Each becomes an active request (source "gift", price 0).
 * To take it back, open that request and cancel it.
 */
export function FreeAccess({ userId, products, current }: { userId: string; products: FreeAccessProduct[]; current: FreeAccessOrder[] }) {
  const [picked, setPicked] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const chosen = Object.values(picked).filter(Boolean);

  async function give() {
    setBusy(true);
    const r = await giveFreeAccess({ userId, packageIds: chosen });
    setBusy(false);
    if (!r.ok) return toast.error(r.message);
    toast.success(r.message);
    setPicked({});
  }

  return (
    <Card className="flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <Gift aria-hidden size={18} strokeWidth={1.5} className="text-brand" />
        <h2 className="type-h2 text-ink">Free access</h2>
      </div>
      <p className="type-small text-ink-muted">For friends, partners and testers: the packages open for free, with no end date and nothing to pay. They get an email. To take it back, open the request and cancel it.</p>

      {current.length ? (
        <ul className="flex flex-col gap-1">
          {current.map((o) => (
            <li key={o.ref} className="flex flex-wrap items-center justify-between gap-2 type-small">
              <span className="text-ink">
                {o.product} · {o.package}
              </span>
              <span className="flex items-center gap-2 text-ink-muted">
                since {formatDate(o.since)}
                <Link href={`/requests/${encodeURIComponent(o.ref)}`} className="type-code text-link hover:text-brand-hover">
                  {o.ref}
                </Link>
              </span>
            </li>
          ))}
        </ul>
      ) : null}

      <div className="flex flex-col gap-3">
        {products.map((p) => (
          <div key={p.slug} className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <Checkbox
              label={p.name}
              checked={Boolean(picked[p.slug])}
              onChange={(e) => setPicked((s) => ({ ...s, [p.slug]: e.target.checked ? p.suggested : "" }))}
            />
            {picked[p.slug] ? (
              <Select
                aria-label={`${p.name} package`}
                className="sm:max-w-56"
                value={picked[p.slug]}
                onChange={(e) => setPicked((s) => ({ ...s, [p.slug]: e.target.value }))}
                options={p.packages.map((k) => ({ value: k.id, label: k.name }))}
              />
            ) : null}
          </div>
        ))}
      </div>
      <Button loading={busy} onClick={give} disabled={!chosen.length} className="self-start" icon={<Gift aria-hidden size={16} strokeWidth={1.5} />}>
        Give free access
      </Button>
    </Card>
  );
}

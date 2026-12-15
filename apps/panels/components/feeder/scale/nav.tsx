"use client";

import { LinkTabs } from "@retexia/ui/admin";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/scale", label: "Overview", exact: true },
  { href: "/scale/suggestions", label: "Suggestions" },
  { href: "/scale/winners", label: "Winners" },
  { href: "/scale/ads", label: "Ads" },
  { href: "/scale/times", label: "Best times" },
  { href: "/scale/quality", label: "Lead quality" },
  { href: "/scale/settings", label: "Settings" },
];

/** Scale's own tabs (feeder.retexia.com/scale/…). */
export function ScaleNav({ open }: { open: number }) {
  const path = usePathname().replace(/^\/feeder/, "");
  return (
    <LinkTabs
      label="Scale"
      items={TABS.map((t) => ({
        href: t.href,
        label: t.label,
        active: t.exact ? path === t.href : path.startsWith(t.href),
        count: t.href === "/scale/suggestions" && open ? open : null,
      }))}
    />
  );
}

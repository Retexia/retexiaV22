"use client";

import { LinkTabs } from "@retexia/ui/admin";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/auto-comment", label: "Comments", exact: true },
  { href: "/auto-comment/settings", label: "How it replies" },
  { href: "/auto-comment/try", label: "Try it" },
  { href: "/auto-comment/backup", label: "Backup replies" },
];

/** Auto comment's own tabs (feeder.retexia.com/auto-comment/…), like Autopublish's. */
export function AutoCommentNav({ problems }: { problems: number }) {
  const path = usePathname().replace(/^\/feeder/, "");
  return (
    <LinkTabs
      label="Auto comment"
      items={TABS.map((t) => ({
        href: t.href,
        label: t.label,
        active: t.exact ? path === t.href : path.startsWith(t.href),
        count: t.href === "/auto-comment" && problems ? problems : null,
      }))}
    />
  );
}

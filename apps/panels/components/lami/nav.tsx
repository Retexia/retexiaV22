"use client";

import { CalendarDays, ChartNoAxesColumn, House, MessageCircle, Plus, Settings } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useText } from "./lang";

export function Nav() {
  const t = useText();
  const path = usePathname();
  const at = (href: string) => (href === "/" ? path === "/" : path.startsWith(href)) || undefined;
  const item = (href: string, label: string, icon: React.ReactNode, className?: string) => (
    <Link href={href} className={className} aria-current={at(href) ? "page" : undefined}>
      {icon}
      <span className="max-w-full">{label}</span>
    </Link>
  );
  return (
    <nav className="l-nav" aria-label="Lami">
      {item("/", t.nav.home, <House size={22} aria-hidden />)}
      {item("/calendar", t.nav.calendar, <CalendarDays size={22} aria-hidden />)}
      <Link href="/new" className="make" aria-current={at("/new") ? "page" : undefined}>
        <span className="dot"><Plus size={28} strokeWidth={2.6} aria-hidden /></span>
        <span className="word">{t.nav.make}</span>
      </Link>
      {item("/comments", t.nav.comments, <MessageCircle size={22} aria-hidden />)}
      {item("/reports", t.nav.reports, <ChartNoAxesColumn size={22} aria-hidden />)}
      {item("/settings", t.nav.settings, <Settings size={22} aria-hidden />, "wide")}
    </nav>
  );
}

export function GearLink() {
  const t = useText();
  return (
    <Link href="/settings" aria-label={t.nav.settings} className="grid size-11 place-items-center rounded-full text-[var(--l-soft)] hover:bg-white">
      <Settings size={22} aria-hidden />
    </Link>
  );
}

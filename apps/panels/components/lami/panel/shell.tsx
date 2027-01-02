"use client";

import { createBrowserClient } from "@retexia/supabase/browser";
import { Button, cn, DropdownMenu, ThemeToggle } from "@retexia/ui";
import { PanelShell, type PanelNavGroup } from "@retexia/ui/admin";
import { Activity, BarChart3, Brain, CalendarDays, FlaskConical, GalleryHorizontalEnd, House, Images, Inbox, Languages, LogOut, MessageCircle, MessageSquareText, Package, PartyPopper, Plus, Settings, Share2, ShoppingBag, UserRound, UsersRound } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { setLanguage } from "@/app/lami/actions";
import type { Waiting } from "@/lib/lami/manager";
import { Face } from "../face";
import { useLang, useT } from "../lang";

const icon = (C: typeof House) => <C aria-hidden size={18} strokeWidth={1.5} />;

export function LamiShell({ children, shop, waiting, posts, email, webUrl }: { children: ReactNode; shop: string; waiting: Waiting; posts: { left: number; limit: number }; email: string; webUrl: string }) {
  const t = useT();
  const lang = useLang();
  const router = useRouter();
  const path = usePathname() ?? "/";
  const groups: PanelNavGroup[] = [
    { items: [
      { href: "/", label: t("Home", "මුල් පිටුව"), icon: icon(House), exact: true },
      { href: "/ask", label: t("Ask Lami", "ලාමිගෙන් අහන්න"), icon: icon(MessageCircle) },
    ] },
    { label: t("Customers", "කස්ටමර්ස්ලා"), items: [
      { href: "/inbox", label: t("Inbox", "ඉන්බොක්ස්"), icon: icon(Inbox), badge: waiting.inbox || null },
      { href: "/comments", label: t("Comments", "කමෙන්ට්"), icon: icon(MessageSquareText), badge: waiting.comments || null },
      { href: "/orders", label: t("Orders", "ඕඩර්ස්"), icon: icon(ShoppingBag), badge: waiting.orders || null },
      { href: "/customers", label: t("Customer list", "කස්ටමර් ලිස්ට්"), icon: icon(UsersRound) },
    ] },
    { label: t("Posts", "පෝස්ට්"), items: [
      { href: "/calendar", label: t("Playlist", "ප්ලේලිස්ට්"), icon: icon(CalendarDays) },
      { href: "/posts", label: t("All posts", "ඔක්කොම පෝස්ට්"), icon: icon(GalleryHorizontalEnd), badge: waiting.posts || null },
      { href: "/offers", label: t("Offers and special days", "ඕෆර්ස් සහ විශේෂ දවස්"), icon: icon(PartyPopper) },
      { href: "/products", label: t("Products", "බඩු"), icon: icon(Package) },
      { href: "/photos", label: t("Photo library", "ෆොටෝ එකතුව"), icon: icon(Images) },
    ] },
    { label: t("Lami", "ලාමි"), items: [
      { href: "/brain", label: t("Lami's brain", "ලාමිගේ මොළේ"), icon: icon(Brain) },
      { href: "/try", label: t("Test Lami", "ලාමිව ටෙස්ට් කරන්න"), icon: icon(FlaskConical) },
      { href: "/reports", label: t("Reports", "රිපෝට්"), icon: icon(BarChart3) },
      { href: "/activity", label: t("Activity and cost", "කරපු දේවල් සහ වියදම"), icon: icon(Activity) },
    ] },
    { label: t("Setup", "සැකසුම්"), items: [
      { href: "/connect", label: t("Connections", "සම්බන්ධ කිරීම්"), icon: icon(Share2) },
      { href: "/settings", label: t("Shop and settings", "කඩේ සහ සැකසුම්"), icon: icon(Settings) },
    ] },
  ];
  const tabs = [
    { href: "/", label: t("Home", "මුල් පිටුව"), C: House, n: 0 },
    { href: "/inbox", label: t("Inbox", "ඉන්බොක්ස්"), C: Inbox, n: waiting.inbox },
    { href: "/new", label: t("New post", "අලුත් පෝස්ට්"), C: Plus, n: 0 },
    { href: "/calendar", label: t("Playlist", "ප්ලේලිස්ට්"), C: CalendarDays, n: 0 },
    { href: "/ask", label: t("Ask Lami", "ලාමි"), C: MessageCircle, n: 0 },
  ];
  const used = posts.limit ? Math.min(100, Math.round(((posts.limit - posts.left) / posts.limit) * 100)) : 0;
  const other = lang === "en" ? "si" : "en";
  return (
    <div className="l-shell">
      <PanelShell
        brand={<span className="flex items-center gap-2"><Face size={26} /><span className="font-display text-[20px] text-brand">Lami</span><span className="rounded-sm bg-brand-soft px-1.5 py-0.5 type-caption text-brand">Retexia</span></span>}
        groups={groups}
        topbar={
          <>
            <span className="min-w-0 truncate type-label text-ink">{shop}</span>
            <span className="ml-auto hidden items-center gap-2 md:flex">
              <span className="type-small text-ink-muted">{t("Posts left", "ඉතුරු පෝස්ට්")}</span>
              <span className="h-1.5 w-20 overflow-hidden rounded-full bg-surface-sunk" aria-hidden><span className={cn("block h-full rounded-full", used >= 80 ? "bg-warning" : "bg-brand")} style={{ width: `${100 - used}%` }} /></span>
              <span className="type-small text-ink-muted tabular-nums">{posts.left}/{posts.limit}</span>
            </span>
            <Button href="/new" size="sm" icon={<Plus aria-hidden size={14} strokeWidth={1.5} />} className="max-md:hidden">{t("New post", "අලුත් පෝස්ට්")}</Button>
            <button type="button" lang={other} onClick={async () => { await setLanguage(other); router.refresh(); }} aria-label={`${t("Language", "භාෂාව")}: ${other === "si" ? "සිංහල" : "English"}`} className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-line bg-surface-raised px-3 type-label text-ink transition-hover hover:border-line-strong focus-visible:focus-ring max-md:ml-auto">
              <Languages aria-hidden size={14} strokeWidth={1.5} />{other === "si" ? "සිංහල" : "English"}
            </button>
            <ThemeToggle />
            <DropdownMenu
              align="end" triggerLabel={t("Account menu", "ගිණුම")}
              triggerClassName="inline-flex size-9 shrink-0 items-center justify-center rounded-full border border-line bg-surface-raised text-ink focus-visible:focus-ring"
              trigger={<UserRound aria-hidden size={16} strokeWidth={1.5} />}
              header={<span className="block truncate px-3 py-2 type-small text-ink-muted">{email}</span>}
              items={[
                { href: `${webUrl}/account`, label: t("My Retexia account", "මගේ Retexia ගිණුම"), icon: <UserRound aria-hidden size={16} strokeWidth={1.5} className="mt-0.5 text-ink-muted" /> },
                { type: "button", label: t("Sign out", "ඉවත් වෙන්න"), icon: <LogOut aria-hidden size={16} strokeWidth={1.5} className="mt-0.5 text-ink-muted" />, onSelect: async () => { await createBrowserClient().auth.signOut(); window.location.href = webUrl; } },
              ]}
            />
          </>
        }
      >
        {children}
      </PanelShell>
      <nav className="l-tabs" aria-label={t("Quick menu", "ඉක්මන් මෙනු")}>
        {tabs.map(({ href, label, C, n }) => (
          <Link key={href} href={href} aria-current={(href === "/" ? path === "/" : path.startsWith(href)) ? "page" : undefined} className={href === "/new" ? "make" : undefined}>
            {href === "/new" ? <span className="dot"><C aria-hidden size={24} strokeWidth={2} /></span> : <C aria-hidden size={22} strokeWidth={1.6} />}
            <span className={href === "/new" ? "sr-only" : undefined}>{label}</span>
            {n ? <em>{n > 99 ? "99+" : n}</em> : null}
          </Link>
        ))}
      </nav>
    </div>
  );
}

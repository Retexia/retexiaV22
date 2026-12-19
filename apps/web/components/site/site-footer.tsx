import { Container, Logo, isExternalHref } from "@retexia/ui";
import { cacheLife, cacheTag } from "next/cache";
import Link from "next/link";
import type { ReactNode } from "react";
import { COMPANY, LEGAL_LINKS } from "@/lib/company";
import { CONTENT_TAG, getNavigation, getProducts, getSiteSettings, productHref } from "@/lib/content";
import { fillText, formatPhone } from "@/lib/fill-text";
import { whatsappHref } from "@/lib/links";
import { getT } from "@/lib/strings.server";
import { PayhereBadge } from "./payhere-badge";

const SOCIAL_NAMES: Record<string, string> = {
  facebook: "Facebook",
  instagram: "Instagram",
  linkedin: "LinkedIn",
  youtube: "YouTube",
  tiktok: "TikTok",
  x: "X",
  twitter: "X",
};

const linkClass = "inline-flex min-h-11 items-center rounded-sm type-body text-ink-muted transition-hover hover:text-ink focus-visible:focus-ring md:min-h-9";

function FooterLink({ href, newTab, children }: { href: string; newTab?: boolean; children: ReactNode }) {
  if (isExternalHref(href) || newTab) {
    return (
      <a href={href} className={linkClass} target={/^https?:/i.test(href) ? "_blank" : undefined} rel="noopener noreferrer">
        {children}
      </a>
    );
  }
  return (
    <Link href={href} className={linkClass}>
      {children}
    </Link>
  );
}

/** Who the business is and how to reach it, every policy, and every product, on every page. */
export async function SiteFooter() {
  "use cache";
  cacheTag(CONTENT_TAG);
  cacheLife({ stale: 300, revalidate: 60, expire: 86400 });

  const [settings, navigation, products, t] = await Promise.all([getSiteSettings(), getNavigation(), getProducts(), getT()]);

  const column = (location: string, title: string) => ({
    title,
    links: navigation
      .filter((n) => n.location === location)
      .flatMap((n) =>
        n.kind === "products_menu"
          ? products.filter((p) => p.status === "live").map((p) => ({ label: p.name, href: productHref(p), newTab: false }))
          : n.href
            ? [{ label: n.label, href: n.href, newTab: n.open_in_new_tab }]
            : [],
      ),
  });
  const social = Array.isArray(settings.social_links)
    ? (settings.social_links as { platform?: string; url?: string }[]).flatMap((s) =>
        typeof s?.url === "string" && /^https:\/\//.test(s.url)
          ? [{ label: SOCIAL_NAMES[(s.platform ?? "").toLowerCase()] ?? s.platform ?? s.url, href: s.url, newTab: true }]
          : [],
      )
    : [];
  // About, Contact and Help live under Company; the Legal column has only the policies and data pages.
  const local = (href: string) => href.replace(COMPANY.site, "") || "/";
  const companyPages = new Set(["/about", "/contact", "/help"]);
  const company = column("footer_company", t("footer.company", "Company"));
  for (const l of LEGAL_LINKS) {
    if (companyPages.has(local(l.href)) && !company.links.some((c) => c.href === local(l.href))) company.links.push({ label: l.label, href: local(l.href), newTab: false });
  }
  company.links.push(...social);
  // Policies are fixed (lib/company.ts), the same on every Retexia site and panel.
  const legal = {
    title: t("footer.legal", "Legal"),
    links: LEGAL_LINKS.filter((l) => !companyPages.has(local(l.href))).map((l) => ({ label: l.label, href: local(l.href), newTab: false })),
  };
  const columns = [column("footer_products", t("footer.products", "Products")), company, legal].filter(
    (c) => c.links.length,
  );

  const wa = whatsappHref(settings);
  const copyright = fillText(settings.copyright_text ?? "© {year} {company}", settings).replace("{year}", String(new Date().getFullYear()));

  return (
    <footer aria-label={t("footer.label", "Footer")} className="border-t border-line bg-surface-sunk">
      <Container className="grid gap-x-12 gap-y-10 py-12 md:py-16 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="flex flex-col items-start gap-5">
          <Logo name={settings.site_name} src={settings.logo_url} darkSrc={settings.logo_dark_url} className="min-h-11" />
          <address className="flex flex-col not-italic type-body text-ink-muted">
            <strong className="type-h3 text-ink">{COMPANY.legalName}</strong>
            <span>{t("footer.company_number", "Company No. {number}", { number: COMPANY.number })}</span>
            <span className="mt-2 max-w-[34ch]">{COMPANY.address}</span>
            <span className="mt-2 flex flex-col items-start">
              <FooterLink href={COMPANY.phoneHref}>{t("footer.phone", "Phone {phone}", { phone: COMPANY.phone })}</FooterLink>
              {wa ? <FooterLink href={wa}>{t("footer.whatsapp", "WhatsApp {phone}", { phone: formatPhone(settings.whatsapp_number) })}</FooterLink> : null}
              <FooterLink href={`mailto:${COMPANY.supportEmail}`}>{COMPANY.supportEmail}</FooterLink>
            </span>
            <span className="mt-1">{COMPANY.hours}</span>
          </address>
        </div>
        <div className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3">
          {columns.map((c) => (
            <nav key={c.title} aria-label={c.title}>
              <h2 className="type-h3 text-ink">{c.title}</h2>
              <ul className="mt-2 flex flex-col">
                {c.links.map((l) => (
                  <li key={`${l.label}-${l.href}`}>
                    <FooterLink href={l.href} newTab={l.newTab}>
                      {l.label}
                    </FooterLink>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
      </Container>
      <Container className="pb-10">
        <div className="flex flex-col gap-6 border-t border-line pt-6">
          <PayhereBadge />
          <p className="type-small text-ink-muted">{copyright}</p>
        </div>
      </Container>
    </footer>
  );
}

import { Section, SectionHeader, type PricingCardData } from "@retexia/ui";
import { getPackages, getProductBySlug, isFreePackage } from "@/lib/content";
import { formatPhone } from "@/lib/fill-text";
import { formatPrice } from "@/lib/format";
import { COMPANY } from "@/lib/company";
import { telHref, whatsappHref } from "@/lib/links";
import { ContactForm } from "./contact-form";
import { PricingTable } from "./pricing-table";
import { headerProps, type SectionProps } from "./types";
import { WaitlistForm } from "./waitlist-form";

/* --------------------------------------------------------------- pricing --- */

export async function PricingSection({ section, content, ctx, isFirst }: SectionProps<"pricing">) {
  const product = content.product_slug ? await getProductBySlug(content.product_slug) : ctx.product;
  if (!product) return null;
  const packages = await getPackages(product.id);
  if (!packages.length) return null;
  const { settings, t } = ctx;

  const cards: PricingCardData[] = packages.map((p) => {
    const currency = p.currency ?? settings.currency_code;
    const fmt = (n: number) => formatPrice(n, currency, settings.currency_locale);
    const saving = p.price_yearly !== null ? p.price_monthly * 12 - p.price_yearly : 0;
    const free = isFreePackage(p);
    return {
      id: p.id,
      slug: p.slug,
      name: p.name,
      tagline: p.tagline,
      description: p.description,
      badge: p.badge,
      featured: p.is_featured,
      active: p.is_active && product.status === "live",
      ctaLabel: p.cta_label ?? t("pricing.choose", "Choose {name}", { name: p.name }),
      priceNote: p.price_note,
      monthly: free ? t("pricing.free", "Free") : fmt(p.price_monthly),
      yearly: free ? null : p.price_yearly !== null ? fmt(p.price_yearly) : null,
      free,
      yearlySaving: saving > 0 ? t("pricing.yearly_saving", "You save {amount} a year", { amount: fmt(saving) }) : null,
      setupFee: p.setup_fee > 0 ? fmt(p.setup_fee) : null,
      trialNote:
        p.trial_days > 0 && !Number(p.trial_price ?? 0)
          ? t("pricing.trial_note", "Free for {days} days first. Nothing is charged automatically.", { days: String(p.trial_days) })
          : null,
      features: p.features.map((f) => ({ label: f.label, included: f.included, tooltip: f.tooltip })),
    };
  });
  const finePrint = Array.from(new Set(packages.map((p) => p.fine_print).filter((x): x is string => Boolean(x))));

  return (
    <Section id={section.anchor ?? undefined} background={section.background as "surface" | "sunk"} header={headerProps(section, isFirst)}>
      <PricingTable
        packages={cards}
        getStartedBase={`/${product.page_slug ?? product.slug}/get-started`}
        showYearlyToggle={content.show_yearly_toggle}
        finePrint={finePrint}
        note={content.note}
      />
    </Section>
  );
}

/* --------------------------------------------------------------- contact --- */

export async function ContactSection({ section, content, ctx, isFirst }: SectionProps<"contact">) {
  const { settings, t } = ctx;
  const wa = content.show_whatsapp ? whatsappHref(settings) : null;
  const tel = telHref(settings.contact_phone);
  const details = content.show_details
    ? [
        wa ? { label: t("contact.whatsapp", "WhatsApp"), value: formatPhone(settings.whatsapp_number), href: wa, external: true } : null,
        tel ? { label: t("contact.phone", "Phone"), value: formatPhone(settings.contact_phone), href: tel } : null,
        settings.contact_email
          ? { label: t("contact.email", "Email"), value: settings.contact_email, href: `mailto:${settings.contact_email}` }
          : null,
        settings.address ? { label: t("contact.address", "Address"), value: settings.address, href: null, map: true } : null,
        settings.business_hours ? { label: t("contact.hours", "Hours"), value: settings.business_hours, href: null } : null,
      ].filter((d): d is NonNullable<typeof d> => d !== null)
    : [];
  const link = "inline-flex min-h-11 items-center rounded-sm text-link underline decoration-1 underline-offset-4 transition-hover hover:text-brand-hover focus-visible:focus-ring";

  return (
    <Section id={section.anchor ?? undefined} background={section.background as "surface" | "sunk"} header={headerProps(section, isFirst)}>
      <div className={details.length && content.show_form ? "grid gap-x-16 gap-y-12 lg:grid-cols-[minmax(0,7fr)_minmax(0,4fr)]" : "max-w-content"}>
        {content.show_form ? <ContactForm productId={ctx.product?.id ?? null} sourcePath={`/${ctx.page.slug}`} /> : null}
        {details.length ? (
          <aside aria-label={t("contact.details", "Contact details")}>
            <p className="type-h3 text-ink">{COMPANY.legalName}</p>
            <p className="type-body text-ink-muted">{t("footer.company_number", "Company No. {number}", { number: COMPANY.number })}</p>
            <dl className="mt-4 border-b border-line">
              {details.map((d) => (
                <div key={d.label} className="border-t border-line py-3">
                  <dt className="type-small text-ink-muted">{d.label}</dt>
                  <dd className="type-body break-words text-ink">
                    {d.href ? (
                      <a href={d.href} className={link} {...("external" in d && d.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
                        {d.value}
                      </a>
                    ) : (
                      <span className="block">{d.value}</span>
                    )}
                    {"map" in d && d.map ? (
                      <a
                        href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(d.value)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={link}
                      >
                        {t("contact.directions", "Get directions")}
                      </a>
                    ) : null}
                  </dd>
                </div>
              ))}
            </dl>
          </aside>
        ) : null}
      </div>
    </Section>
  );
}

/* -------------------------------------------------------------- waitlist --- */

export async function WaitlistSection({ section, content, ctx, isFirst }: SectionProps<"waitlist">) {
  const product = content.product_slug ? await getProductBySlug(content.product_slug) : ctx.product;
  if (!product || product.status !== "coming_soon") return null;
  return (
    <Section id={section.anchor ?? undefined} background={section.background as "surface" | "sunk"}>
      <div className="flex flex-col gap-8">
        <SectionHeader {...headerProps(section, isFirst)} />
        <div className="w-full max-w-measure">
          <WaitlistForm productId={product.id} />
        </div>
      </div>
    </Section>
  );
}

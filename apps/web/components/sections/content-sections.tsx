import { Button, Container, Section, SectionHeader, cn } from "@retexia/ui";
import { SmartImage as Image } from "@/components/smart-image";
import Link from "next/link";
import { ChatThread } from "@/components/chat-thread";
import { FaqList } from "@/components/faq-list";
import { Markdown } from "@/components/markdown";
import {
  freePanelUrl,
  getFaqs,
  getProductBySlug,
  getProductFeatures,
  getProducts,
  getServices,
  getStartingPrices,
  getTestimonials,
  productHref,
} from "@/lib/content";
import { formatPrice } from "@/lib/format";
import { resolveHref } from "@/lib/links";
import { headerProps, type RenderContext, type SectionProps } from "./types";

const textLink = "rounded-sm text-link underline underline-offset-4 decoration-1 transition-hover hover:text-brand-hover focus-visible:focus-ring";

function Cta({
  cta,
  ctx,
  variant,
  size = "lg",
}: {
  cta?: { label: string; href: string };
  ctx: RenderContext;
  variant: "primary" | "secondary";
  size?: "md" | "lg";
}) {
  if (!cta) return null;
  const href = resolveHref(cta.href, ctx.settings);
  if (!href) return null;
  return (
    <Button href={href} variant={variant} size={size}>
      {cta.label}
    </Button>
  );
}

function Ctas({ content, ctx }: { content: { primary_cta?: { label: string; href: string }; secondary_cta?: { label: string; href: string } }; ctx: RenderContext }) {
  if (!content.primary_cta && !content.secondary_cta) return null;
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
      <Cta cta={content.primary_cta} ctx={ctx} variant="primary" />
      <Cta cta={content.secondary_cta} ctx={ctx} variant="secondary" />
    </div>
  );
}

/* ------------------------------------------------------------------ hero --- */

export function HeroSection({ section, content, ctx, isFirst }: SectionProps<"hero">) {
  const small = content.size === "small";
  const visual = content.visual === "lingo_chat" || content.visual === "chat" ? "chat" : content.visual;
  const image = visual === "image" && content.image_url ? content.image_url : null;
  const beside = visual === "chat" || image;
  return (
    <section
      id={section.anchor ?? undefined}
      className={cn(section.background === "sunk" ? "bg-surface-sunk" : "bg-surface", small ? "pt-12 pb-4 md:pt-16" : "py-12 md:py-20")}
    >
      <Container>
        <div className={cn("grid gap-10", beside && "lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] lg:items-center lg:gap-16")}>
          <div className="flex flex-col gap-7">
            <SectionHeader {...headerProps(section, isFirst, beside ? "xl" : "display")} />
            <Ctas content={content} ctx={ctx} />
          </div>
          {visual === "chat" ? (
            <ChatThread
              messages={content.chat?.messages}
              name={content.chat?.name ?? ctx.settings.site_name}
              label={ctx.t("hero.chat_label", "Example conversation")}
              customerLabel={ctx.t("hero.chat_customer", "Customer")}
              // The one animation that starts by itself: the homepage conversation, once.
              play={ctx.page.slug === ""}
            />
          ) : null}
          {image ? (
            <Image
              src={image}
              alt={content.image_alt ?? ""}
              width={1440}
              height={900}
              priority
              sizes="(min-width: 1024px) 520px, 100vw"
              className="h-auto w-full rounded-lg border border-line"
            />
          ) : null}
        </div>
      </Container>
    </section>
  );
}

/* -------------------------------------------------------------- features --- */

export async function FeaturesSection({ section, content, ctx, isFirst }: SectionProps<"features">) {
  let items = content.items ?? [];
  if (content.source === "product") {
    const product = content.product_slug ? await getProductBySlug(content.product_slug) : ctx.product;
    if (product) {
      const features = await getProductFeatures(product.id);
      items = features.map((f) => ({ icon: f.icon ?? undefined, title: f.title, text: f.description ?? undefined }));
    }
  }
  if (!items.length) return null;
  return (
    <Section id={section.anchor ?? undefined} background={section.background as "surface" | "sunk"} header={headerProps(section, isFirst)}>
      <ul className="grid gap-x-16 md:grid-cols-2">
        {items.map((item) => (
          <li key={item.title} className="border-t border-line py-5">
            <h3 className="type-h3 text-ink">{item.title}</h3>
            {item.text ? <p className="mt-1 max-w-[56ch] type-body text-ink-muted">{item.text}</p> : null}
          </li>
        ))}
      </ul>
    </Section>
  );
}

/* -------------------------------------------------------------- products --- */

/** One row per product: its name, the job it takes off your hands, the price and a link. */
export async function ProductsSection({ section, ctx, isFirst }: SectionProps<"products">) {
  const [products, prices] = await Promise.all([getProducts(), getStartingPrices()]);
  const list = products.filter((p) => p.status === "live");
  if (!list.length) return null;
  const { t, settings } = ctx;
  // Without a section title (the products page) the names come right under the page title.
  const Name = section.title ? "h3" : "h2";
  return (
    <Section id={section.anchor ?? undefined} background={section.background as "surface" | "sunk"} header={headerProps(section, isFirst)}>
      <ul className="border-b border-line">
        {list.map((p) => {
          const price = prices[p.id];
          return (
            <li
              key={p.id}
              className="grid gap-x-8 gap-y-1 border-t border-line py-6 md:grid-cols-[minmax(0,3fr)_minmax(0,5fr)_12rem] md:items-baseline lg:grid-cols-[minmax(0,3fr)_minmax(0,5fr)_minmax(0,3fr)]"
            >
              <Name className="type-h2 text-ink">{p.name}</Name>
              {p.tagline ? <p className="max-w-[48ch] type-body text-ink-muted">{p.tagline}</p> : <span />}
              <div className="flex flex-wrap items-center justify-between gap-x-6 md:flex-col md:items-end md:justify-start">
                <p className="type-body whitespace-nowrap text-ink">
                  {price
                    ? t("product.from_price", "From {price}/month", {
                        price: formatPrice(price.amount, price.currency ?? settings.currency_code, settings.currency_locale),
                      })
                    : freePanelUrl(p, price)
                      ? t("product.free", "Free")
                      : null}
                </p>
                <Link href={productHref(p)} className={cn("inline-flex min-h-11 items-center type-label md:-mb-2.5", textLink)}>
                  {t("product.see", "See {name}", { name: p.name.replace(`${settings.site_name} `, "") })}
                </Link>
              </div>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}

/* -------------------------------------------------------------- services --- */

export async function ServicesSection({ section, ctx, isFirst }: SectionProps<"services">) {
  const services = await getServices();
  if (!services.length) return null;
  return (
    <Section id={section.anchor ?? undefined} background={section.background as "surface" | "sunk"} header={headerProps(section, isFirst)}>
      <ul className="grid gap-x-16 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
        {services.map((s) => (
          <li key={s.id}>
            <h3 className="type-h3 text-ink">
              {s.href ? (
                <Link href={s.href} className={textLink}>
                  {s.title}
                </Link>
              ) : (
                s.title
              )}
            </h3>
            {s.description ? <p className="mt-1 type-body text-ink-muted">{s.description}</p> : null}
          </li>
        ))}
      </ul>
      <p className="mt-10 type-body text-ink-muted">
        {ctx.t("services.cta_text", "Have something in mind?")}{" "}
        <Link href="/contact" className={textLink}>
          {ctx.t("services.cta_link", "Tell us about it")}
        </Link>
      </p>
    </Section>
  );
}

/* ----------------------------------------------------------------- steps --- */

export function StepsSection({ section, content, isFirst }: SectionProps<"steps">) {
  return (
    <Section id={section.anchor ?? undefined} background={section.background as "surface" | "sunk"} header={headerProps(section, isFirst)}>
      <ol className={cn("grid gap-x-12 gap-y-8", content.items.length === 4 ? "sm:grid-cols-2 lg:grid-cols-4 lg:gap-x-8" : "md:grid-cols-3")}>
        {content.items.map((item, i) => (
          <li key={item.title} className="grid grid-cols-[2.25rem_1fr] content-start md:grid-cols-1">
            <span aria-hidden className="type-h1 text-accent">
              {i + 1}
            </span>
            <div className="pt-1 md:pt-2">
              <h3 className="type-h3 text-ink">{item.title}</h3>
              {item.text ? <p className="mt-1 max-w-[44ch] type-body text-ink-muted">{item.text}</p> : null}
            </div>
          </li>
        ))}
      </ol>
    </Section>
  );
}

/* ----------------------------------------------------------------- about --- */

export function AboutSection({ section, content, isFirst }: SectionProps<"about">) {
  return (
    <Section id={section.anchor ?? undefined} background={section.background as "surface" | "sunk"} header={headerProps(section, isFirst)}>
      <div className={cn("grid gap-10", content.stats.length && "lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] lg:gap-16")}>
        {content.body ? <Markdown>{content.body}</Markdown> : null}
        {content.stats.length ? (
          <dl className="self-start border-b border-line">
            {content.stats.map((s) => (
              <div key={s.label} className="flex items-baseline justify-between gap-6 border-t border-line py-4">
                <dt className="type-body text-ink-muted">{s.label}</dt>
                <dd className="shrink-0 type-h3 text-ink">{s.value}</dd>
              </div>
            ))}
          </dl>
        ) : null}
        {content.image_url ? (
          <Image
            src={content.image_url}
            alt={content.image_alt ?? ""}
            width={1440}
            height={900}
            sizes="(min-width: 1024px) 1120px, 100vw"
            className="h-auto w-full rounded-lg border border-line lg:col-span-full"
          />
        ) : null}
      </div>
    </Section>
  );
}

/* ------------------------------------------------------------------- faq --- */

export async function FaqSection({ section, content, ctx, isFirst }: SectionProps<"faq">) {
  const product = content.product_slug ? await getProductBySlug(content.product_slug) : null;
  if (content.product_slug && !product) return null;
  const faqs = await getFaqs(product?.id ?? null);
  if (!faqs.length) return null;
  return (
    <Section id={section.anchor ?? undefined} background={section.background as "surface" | "sunk"}>
      <div className="grid gap-x-16 gap-y-8 lg:grid-cols-[minmax(0,4fr)_minmax(0,7fr)]">
        <div className="flex flex-col gap-4">
          <SectionHeader {...headerProps(section, isFirst)} />
          <p className="type-body text-ink-muted">
            {ctx.t("faq.more_questions", "Still have a question?")}{" "}
            <Link href="/contact" className={textLink}>
              {ctx.t("faq.contact_link", "Talk to us")}
            </Link>
          </p>
        </div>
        <FaqList
          items={faqs.map((f) => ({ id: f.id, question: f.question, answer: <Markdown size="sm">{f.answer}</Markdown> }))}
        />
      </div>
    </Section>
  );
}

/* ---------------------------------------------------------- testimonials --- */

export async function TestimonialsSection({ section, content, isFirst }: SectionProps<"testimonials">) {
  const product = content.product_slug ? await getProductBySlug(content.product_slug) : null;
  if (content.product_slug && !product) return null;
  const testimonials = await getTestimonials(product?.id ?? null);
  if (!testimonials.length) return null;
  return (
    <Section id={section.anchor ?? undefined} background={section.background as "surface" | "sunk"} header={headerProps(section, isFirst)}>
      <ul className={cn("grid gap-10", testimonials.length > 1 && "md:grid-cols-2")}>
        {testimonials.map((q) => (
          <li key={q.id}>
            <figure className="flex h-full flex-col gap-4">
              <blockquote className="max-w-[56ch] type-body-lg text-ink">“{q.quote}”</blockquote>
              <figcaption className="flex items-center gap-3">
                {q.avatar_url ? (
                  <Image src={q.avatar_url} alt="" width={40} height={40} className="size-10 rounded-full object-cover" />
                ) : null}
                <span className="flex flex-col">
                  <span className="type-label text-ink">{q.author_name}</span>
                  {q.author_role || q.company ? (
                    <span className="type-small text-ink-muted">{[q.author_role, q.company].filter(Boolean).join(", ")}</span>
                  ) : null}
                </span>
              </figcaption>
            </figure>
          </li>
        ))}
      </ul>
    </Section>
  );
}

/* ------------------------------------------------------------------- cta --- */

export function CtaSection({ section, content, ctx, isFirst }: SectionProps<"cta">) {
  return (
    <Section id={section.anchor ?? undefined} background={section.background as "surface" | "sunk"}>
      <div className="flex flex-col gap-7 lg:flex-row lg:items-center lg:justify-between lg:gap-12">
        <SectionHeader {...headerProps(section, isFirst)} />
        <div className="shrink-0">
          <Ctas content={content} ctx={ctx} />
        </div>
      </div>
    </Section>
  );
}

/* ------------------------------------------------------------- rich text --- */

export function RichTextSection({ section, content, isFirst }: SectionProps<"rich_text">) {
  return (
    <Section id={section.anchor ?? undefined} background={section.background as "surface" | "sunk"} header={headerProps(section, isFirst)}>
      <Markdown>{content.body}</Markdown>
    </Section>
  );
}

/* ------------------------------------------------------------ image text --- */

export function ImageTextSection({ section, content, ctx, isFirst }: SectionProps<"image_text">) {
  return (
    <Section id={section.anchor ?? undefined} background={section.background as "surface" | "sunk"}>
      <div className={cn("grid items-center gap-12 md:grid-cols-2", content.image_side === "left" && "md:[&>*:first-child]:order-2")}>
        <div className="flex flex-col gap-6">
          <SectionHeader {...headerProps(section, isFirst)} />
          {content.body ? <Markdown>{content.body}</Markdown> : null}
          {content.cta ? (
            <div>
              <Cta cta={content.cta} ctx={ctx} variant="primary" size="md" />
            </div>
          ) : null}
        </div>
        <Image
          src={content.image_url}
          alt={content.image_alt}
          width={1200}
          height={900}
          sizes="(min-width: 768px) 520px, 100vw"
          className="h-auto w-full rounded-lg border border-line"
        />
      </div>
    </Section>
  );
}

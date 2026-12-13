import { Alert, Button, Container, Skeleton, productAccentVars } from "@retexia/ui";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { Checkout, type CheckoutPackage } from "@/components/checkout/checkout";
import { PayhereBadge } from "@/components/site/payhere-badge";
import { getUser } from "@/lib/auth";
import { nextBillingDate } from "@/lib/billing-dates";
import { freePanelUrl, getForm, getPackages, getProductByPageSlug, getSiteSettings, getStartingPrices, isFreePackage } from "@/lib/content";
import { initialValues } from "@retexia/forms";
import { formatDate } from "@/lib/format";
import { getPaymentMethods } from "@/lib/orders";
import { getT } from "@/lib/strings.server";

export async function generateMetadata({ params }: PageProps<"/[slug]/get-started">): Promise<Metadata> {
  const { slug } = await params;
  const [product, t] = await Promise.all([getProductByPageSlug(slug), getT()]);
  return {
    title: product ? t("checkout.meta_title", "Order {name}", { name: product.name }) : undefined,
    description: product ? t("checkout.meta_description", "Check your plan and price, tell us about your business and order {name}.", { name: product.name }) : undefined,
    robots: { index: false },
  };
}

export default function GetStartedPage(props: PageProps<"/[slug]/get-started">) {
  return (
    <Suspense fallback={<GetStartedSkeleton />}>
      <GetStarted {...props} />
    </Suspense>
  );
}

function GetStartedSkeleton() {
  return (
    <Container className="py-10 md:py-14">
      <div aria-busy="true" className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-16">
        <Skeleton className="h-72 w-full rounded-lg lg:order-2" />
        <div className="flex flex-col gap-6">
          <Skeleton className="h-10 w-64" />
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
      </div>
    </Container>
  );
}

/**
 * The checkout. Open to everyone: visitors see the plan, every price, the
 * renewal terms and the form first, and sign in (or sign up) when they order.
 */
async function GetStarted({ params, searchParams }: PageProps<"/[slug]/get-started">) {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const product = await getProductByPageSlug(slug);
  if (!product || product.status !== "live") notFound();
  // A free product (Retexia Plan) has nothing to order: open its panel.
  const free = freePanelUrl(product, (await getStartingPrices())[product.id]);
  if (free) redirect(free);

  const requestedPackage = typeof sp.package === "string" ? sp.package : null;
  // A free package (Feeder → Autopublish) has nothing to order: open it in the product's panel.
  if (requestedPackage && product.panel_live && product.panel_url) {
    const pkg = (await getPackages(product.id)).find((p) => p.slug === requestedPackage);
    if (pkg && isFreePackage(pkg)) redirect(`${product.panel_url.replace(/\/+$/, "")}/${encodeURIComponent(pkg.slug)}`);
  }

  const [{ supabase, user }, settings, t, packages, form] = await Promise.all([
    getUser(),
    getSiteSettings(),
    getT(),
    getPackages(product.id),
    product.onboarding_form_id ? getForm(product.onboarding_form_id) : Promise.resolve(null),
  ]);
  // Free packages open in the panel (above); only paid ones are ordered here.
  const active = packages.filter((p) => p.is_active && !isFreePackage(p));

  if (!form || !form.steps.length || !active.length) {
    return (
      <Container size="content" className="py-20">
        <Alert
          tone="info"
          title={t("checkout.not_ready_title", "Order {name} by message", { name: product.name })}
          action={<Button href="/contact" size="sm">{t("faq.contact_link", "Talk to us")}</Button>}
        >
          {t("checkout.not_ready_text", "Tell us what you need and we will set it up for you.")}
        </Alert>
      </Container>
    );
  }

  const chosen = active.find((p) => p.slug === requestedPackage) ?? active.find((p) => p.is_featured) ?? active[0]!;
  const cycle = sp.cycle === "yearly" && chosen.price_yearly !== null ? "yearly" : "monthly";
  const currency = (chosen.currency ?? settings.currency_code).toUpperCase();

  const [profile, openOrders, trialOrders, methods] = await Promise.all([
    user ? supabase.from("profiles").select("full_name, phone, whatsapp, business_name").eq("id", user.id).maybeSingle() : null,
    user
      ? supabase
          .from("orders")
          .select("ref, status, created_at, order_statuses(is_final)")
          .eq("product_id", product.id)
          .order("created_at", { ascending: false })
      : null,
    // One trial per customer per package (the database checks phone numbers too).
    user
      ? supabase
          .from("orders")
          .select("package_id")
          .eq("product_id", product.id)
          .or("trial_ends_at.not.is.null,and(trial_fee.gt.0,status.not.in.(cancelled,rejected))")
      : null,
    product.pay_online ? getPaymentMethods(supabase, currency) : Promise.resolve([]),
  ]);
  const existing = (openOrders?.data ?? []).find((o) => o.order_statuses && !o.order_statuses.is_final);
  const tried = new Set((trialOrders?.data ?? []).map((o) => o.package_id));

  const now = new Date();
  const options: CheckoutPackage[] = active.map((p) => {
    const trialDays = p.trial_days > 0 && !tried.has(p.id) ? p.trial_days : 0;
    return {
      slug: p.slug,
      name: p.name,
      currency: (p.currency ?? settings.currency_code).toUpperCase(),
      monthly: Number(p.price_monthly),
      yearly: p.price_yearly === null ? null : Number(p.price_yearly),
      setupFee: Number(p.setup_fee ?? 0),
      trialDays,
      trialPrice: trialDays ? Number(p.trial_price ?? 0) : 0,
      trialEnds: trialDays ? formatDate(new Date(now.getTime() + trialDays * 86_400_000), settings.currency_locale) : null,
    };
  });

  return (
    <div className="py-10 md:py-14" style={productAccentVars(product.slug)}>
      <Container>
        <Checkout
          userId={user?.id ?? null}
          product={{ slug: product.slug, pageSlug: slug, name: product.name }}
          payOnline={product.pay_online}
          methods={methods.map((m) => ({ key: m.key, label: m.label, description: m.description }))}
          packages={options}
          initialPackage={chosen.slug}
          initialCycle={cycle}
          nextDates={{
            monthly: formatDate(nextBillingDate("monthly", now), settings.currency_locale),
            yearly: formatDate(nextBillingDate("yearly", now), settings.currency_locale),
          }}
          locale={settings.currency_locale}
          form={form}
          initial={initialValues(form, {
            full_name: profile?.data?.full_name,
            phone: profile?.data?.phone,
            whatsapp: profile?.data?.whatsapp,
            business_name: profile?.data?.business_name,
            email: user?.email,
          })}
          notice={
            existing?.ref ? (
              <Alert
                tone="info"
                title={t("checkout.existing_title", "You already have a {name} order", { name: product.short_name })}
                action={
                  <Button href={`/account/products/${encodeURIComponent(existing.ref)}`} variant="secondary" size="sm">
                    {t("checkout.existing_view", "See order {ref}", { ref: existing.ref })}
                  </Button>
                }
              >
                {t("checkout.existing_text", "It is still open. You can go to it, or place another order below.")}
              </Alert>
            ) : null
          }
          badge={<PayhereBadge />}
        />
      </Container>
    </div>
  );
}

import { Alert, Button, Card, ProductChip, StatusBadge, cn, type Tone } from "@retexia/ui";
import { Icon } from "@retexia/ui/icon";
import { ArrowLeft, FileText } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CancelOrderButton } from "@/components/account/cancel-order";
import { canOpenPanel, needsPayment, onTrial, trialDaysLeft } from "@/components/account/order-card";
import { CancelSubscriptionButton } from "@/components/account/cancel-subscription";
import { PaymentMethodPicker } from "@/components/account/payment-method-picker";
import { PaymentProofForm } from "@/components/account/payment-proof-form";
import { PayherePay } from "@/components/account/payhere-pay";
import { Markdown } from "@/components/markdown";
import { requireUser } from "@/lib/auth";
import { getOrderStatuses, getProducts, getSiteSettings } from "@/lib/content";
import { formatDate, formatPrice } from "@/lib/format";
import { whatsappHref } from "@/lib/links";
import { getMyOrder, getOrderPayments, getPaymentMethods, getVisibleServiceFields } from "@/lib/orders";
import { cardAvailable, payhereSandbox } from "@/lib/payhere.server";
import { getT } from "@/lib/strings.server";

export async function generateMetadata({ params }: PageProps<"/account/products/[ref]">): Promise<Metadata> {
  const { ref } = await params;
  return { title: decodeURIComponent(ref) };
}

export default async function OrderPage({ params, searchParams }: PageProps<"/account/products/[ref]">) {
  const [{ ref: rawRef }, sp] = await Promise.all([params, searchParams]);
  const ref = decodeURIComponent(rawRef);
  const [{ supabase }, settings, products, statuses, t] = await Promise.all([
    requireUser(`/account/products/${encodeURIComponent(ref)}`),
    getSiteSettings(),
    getProducts(),
    getOrderStatuses(),
    getT(),
  ]);
  const data = await getMyOrder(supabase, ref);
  if (!data) notFound();
  const { order, events } = data;
  const payCurrency = (order.currency ?? settings.currency_code).toUpperCase();
  const [payments, serviceFields, methods] = await Promise.all([
    getOrderPayments(supabase, order.id),
    getVisibleServiceFields(supabase, order.id),
    getPaymentMethods(supabase, payCurrency),
  ]);
  const product = products.find((p) => p.id === order.product_id);
  // Products without online payment (products.pay_online off, e.g. Feeder for now): no payment step;
  // the team gets in touch, and a request it approves for payment ("awaiting_payment") can still be paid here.
  const payOnline = product?.pay_online !== false;
  // Pay now: a new request waiting for payment, or a free trial that has ended (never during a running trial).
  const awaitingPayment = needsPayment(order) && (payOnline || order.status === "awaiting_payment");
  const trial = onTrial(order);
  const trialEnded = order.status === "trial_ended" || (order.status === "trial" && !trial);
  const teamFollowsUp = trialEnded && !awaitingPayment;
  // How this request is paid: the method the customer picked, else the default (bank transfer or card).
  const method = methods.find((m) => m.key === order.payment_method) ?? methods.find((m) => m.is_default) ?? methods[0] ?? null;
  const cardReady = cardAvailable(payCurrency) && (order.price_amount ?? 0) > 0;
  // A card payment that isn't confirmed: a sandbox test, or an amount the team has to check.
  const pendingCard = payments.some((p) => p.status === "pending" && p.method === "online_gateway");
  // Cancelled, but still running until the end of the paid period.
  const endsAt = order.cancel_at && ["setting_up", "active", "paused"].includes(order.status) ? order.cancel_at : null;
  const pendingSlip = payments.find((p) => p.status === "pending" && p.method === "bank_transfer");
  const rejectedSlip = !pendingSlip ? payments.find((p) => p.status === "failed" && p.method === "bank_transfer") : undefined;
  // A paid trial not started yet: its fee. Then the plan plus the setup fee (negative = the trial fee taken off the first month).
  const trialFeeDue = !order.trial_ends_at && Number(order.trial_fee ?? 0) > 0;
  const paidTrial = Number(order.trial_fee ?? 0) > 0;
  const firstPayment = trialFeeDue ? Number(order.trial_fee) : (order.setup_fee ?? 0) + (order.price_amount ?? 0);
  const status = statuses.find((s) => s.key === order.status);
  const statusLabel = (key: string | null) => statuses.find((s) => s.key === key)?.label ?? key ?? "";
  const currency = order.currency ?? settings.currency_code;
  const fmt = (n: number | null) => formatPrice(n, currency, settings.currency_locale);
  const panel = canOpenPanel(product, order);
  const wa = whatsappHref(
    settings,
    t("order.whatsapp_message", "Hi, I have a question about my request {ref}.", { ref: order.ref ?? "" }),
  );

  // Answers grouped by the step they were asked in.
  const groups = new Map<string, typeof order.answers>();
  for (const a of order.answers) {
    const key = a.step || t("order.answers", "Your answers");
    groups.set(key, [...(groups.get(key) ?? []), a]);
  }

  return (
    <div className="flex flex-col gap-8">
      <Link
        href="/account/products"
        className="inline-flex items-center gap-1.5 self-start rounded-sm type-label text-ink-muted transition-hover hover:text-ink focus-visible:focus-ring"
      >
        <ArrowLeft aria-hidden size={16} strokeWidth={1.5} />
        {t("account.nav.products", "My products")}
      </Link>

      <header className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-3">
          {product ? (
            <ProductChip slug={product.slug} name={product.short_name} size="sm" icon={<Icon name={product.icon} fallback="box" size={14} />} />
          ) : null}
          <StatusBadge tone={(status?.tone as Tone) ?? "neutral"} label={status?.label ?? order.status} />
          <span className="type-code text-ink-muted">{order.ref}</span>
        </div>
        <h1 className="type-h1 text-ink">{order.package_name}</h1>
        {status?.description && !teamFollowsUp ? <p className="max-w-content type-body-lg text-ink-muted">{status.description}</p> : null}
        {order.status_note && ["paused", "rejected", "cancelled"].includes(order.status) ? (
          <Alert tone={order.status === "rejected" ? "danger" : "warning"} title={order.status === "paused" ? t("order.paused_note", "Why it is paused") : t("order.closed_note", "Message from the team")} className="max-w-content">
            <p className="whitespace-pre-line">{order.status_note}</p>
          </Alert>
        ) : null}
      </header>

      {endsAt ? (
        <Alert tone="info" title={t("order.ends.title", "Cancelled. It keeps working until {date}", { date: formatDate(endsAt, settings.currency_locale) })}>
          {t("order.ends.text", "That is the end of the period you paid for. It won't renew and you won't be charged again. Changed your mind? Message us before then.")}
        </Alert>
      ) : null}

      {trial ? (
        <Card as="section" aria-labelledby="trial-title" className="flex flex-col gap-3 border-success/40!">
          <h2 id="trial-title" className="type-h2 text-ink">
            {paidTrial
              ? t("order.trial.title_paid", "Trial: {days} days left", { days: String(trialDaysLeft(order)) })
              : t("order.trial.title", "Free trial: {days} days left", { days: String(trialDaysLeft(order)) })}
          </h2>
          <p className="type-body text-ink-muted">
            {paidTrial
              ? t("order.trial.body_paid", "Use everything until {date}. To continue, pay {first} for the first month (your {fee} trial fee is taken off), then {price} {cycle}, from this page; your setup is kept.", {
                  date: formatDate(order.trial_ends_at, settings.currency_locale),
                  first: fmt(firstPayment),
                  fee: fmt(order.trial_fee),
                  price: fmt(order.price_amount),
                  cycle: order.billing_cycle === "yearly" ? t("order.pay.yearly", "a year") : t("order.pay.monthly", "a month"),
                })
              : payOnline
                ? t("order.trial.body", "Nothing to pay now. Use everything until {date}. After that it is {price} {cycle}, paid from this page; your setup is kept.", {
                    date: formatDate(order.trial_ends_at, settings.currency_locale),
                    price: fmt(order.price_amount),
                    cycle: order.billing_cycle === "yearly" ? t("order.pay.yearly", "a year") : t("order.pay.monthly", "a month"),
                  })
                : t("order.trial.body_team", "Nothing to pay now. Use everything until {date}. After that it is {price} {cycle}; we'll message you about continuing. Your setup is kept.", {
                    date: formatDate(order.trial_ends_at, settings.currency_locale),
                    price: fmt(order.price_amount),
                    cycle: order.billing_cycle === "yearly" ? t("order.pay.yearly", "a year") : t("order.pay.monthly", "a month"),
                  })}
          </p>
        </Card>
      ) : null}

      {teamFollowsUp ? (
        <Card as="section" aria-labelledby="trial-ended-title" className="flex flex-col gap-3 border-warning/40!">
          <h2 id="trial-ended-title" className="type-h2 text-ink">
            {t("order.trial_ended_team.title", "Your free trial has ended")}
          </h2>
          <p className="type-body text-ink-muted">
            {t("order.trial_ended_team.body", "Thank you for trying it. We'll message you about continuing ({price} {cycle}); nothing to pay on this page. Your setup is kept.", {
              price: fmt(order.price_amount),
              cycle: order.billing_cycle === "yearly" ? t("order.pay.yearly", "a year") : t("order.pay.monthly", "a month"),
            })}
          </p>
        </Card>
      ) : null}

      {awaitingPayment ? (
        <Card as="section" aria-labelledby="pay-title" className="flex flex-col gap-5 border-warning/40!">
          <div className="flex flex-col gap-1">
            <h2 id="pay-title" className="type-h2 text-ink">
              {trialFeeDue
                ? t("order.pay.title_trial_fee", "Pay to start your trial")
                : trialEnded
                  ? paidTrial
                    ? t("order.pay.title_trial_paid", "Your trial has ended: pay to continue")
                    : t("order.pay.title_trial", "Your free trial has ended: pay to continue")
                  : t("order.pay.title", "Pay to start")}
            </h2>
            <p className="type-body text-ink-muted">
              {trialFeeDue
                ? t("order.pay.amount_trial_fee", "{plan}: {total} for the trial. If you continue, it comes off your first month ({first}), then {price} {cycle}.", {
                    plan: order.package_name ?? "",
                    total: fmt(firstPayment),
                    first: fmt((order.price_amount ?? 0) - Number(order.trial_fee ?? 0)),
                    price: fmt(order.price_amount),
                    cycle: order.billing_cycle === "yearly" ? t("order.pay.yearly", "a year") : t("order.pay.monthly", "a month"),
                  })
                : t("order.pay.amount", "{plan}: {total} to start{setup}, then {price} {cycle}.", {
                    plan: order.package_name ?? "",
                    total: fmt(firstPayment),
                    setup: (order.setup_fee ?? 0) > 0 ? t("order.pay.with_setup", " (setup fee and first period)") : (order.setup_fee ?? 0) < 0 ? t("order.pay.with_trial_credit", " (your trial fee is taken off the first period)") : "",
                    price: fmt(order.price_amount),
                    cycle: order.billing_cycle === "yearly" ? t("order.pay.yearly", "a year") : t("order.pay.monthly", "a month"),
                  })}
            </p>
          </div>

          {methods.length > 1 && method ? (
            <PaymentMethodPicker
              orderId={order.id}
              current={method.key}
              methods={methods.map((m) => ({ key: m.key, label: m.label, description: m.description }))}
              legend={t("order.method.legend", "How would you like to pay?")}
            />
          ) : null}

          {pendingCard ? (
            <Alert
              tone="info"
              title={payhereSandbox() ? t("order.pay.test_title", "Test payment received") : t("order.pay.checking_title", "We are checking your card payment")}
            >
              {payhereSandbox()
                ? t("order.pay.test_text", "This was a PayHere test: no money was taken, so the order stays unpaid and its panel stays closed.")
                : t("order.pay.checking_text", "The amount is different from this order, so we check it first and then message you.")}
            </Alert>
          ) : null}

          {!method ? (
            <p className="type-body text-ink-muted">{t("order.pay.by_team", "We'll message you with how to pay for this request.")}</p>
          ) : method.key === "bank_transfer" ? (
            <div className="flex flex-col gap-4">
              {method.instructions ? (
                <div className="rounded-lg border border-line bg-surface-sunk p-4">
                  <h3 className="mb-2 type-h3 text-ink">{t("order.bank.title", "Transfer {total} to", { total: fmt(firstPayment) })}</h3>
                  <Markdown size="sm">{method.instructions}</Markdown>
                  <p className="mt-2 type-small text-ink-muted">
                    {t("order.bank.reference", "Use {ref} as the payment reference.", { ref: order.ref ?? "" })}
                  </p>
                </div>
              ) : null}
              {pendingSlip ? (
                <Alert tone="info" title={t("order.proof.received", "Payment slip received")}>
                  {t("order.proof.checking", "Thank you. We are checking your payment from {date} and will confirm it soon. Your panel opens as soon as it's confirmed.", {
                    date: formatDate(pendingSlip.created_at, settings.currency_locale),
                  })}
                </Alert>
              ) : (
                <>
                  {rejectedSlip ? (
                    <Alert tone="warning" title={t("order.proof.rejected", "We couldn't confirm your last slip")}>
                      {rejectedSlip.review_note || t("order.proof.rejected_text", "Please check the amount and reference, and send the correct slip.")}
                    </Alert>
                  ) : null}
                  <div className="flex flex-col gap-3">
                    <h3 className="type-h3 text-ink">{t("order.proof.title", "Paid? Send us the slip")}</h3>
                    <PaymentProofForm orderId={order.id} orderRef={order.ref ?? ""} />
                  </div>
                </>
              )}
            </div>
          ) : cardReady ? (
            <PayherePay
              refId={order.ref ?? ""}
              autoOpen={sp.pay === "1" && !pendingCard}
              alreadyPaid={sp.paid === "1" && !pendingCard}
              labels={{
                pay: t("order.pay.pay_amount", "Pay {amount}", { amount: fmt(firstPayment) }),
                paying: t("order.pay.opening", "Opening secure payment…"),
                received: t("order.pay.received", "Payment received"),
                confirming: t("order.pay.confirming", "Thank you! We're confirming it with PayHere. This page updates by itself in a few seconds."),
                secure: t("order.pay.secure", "Secure payment by PayHere"),
                failed: t("order.pay.failed", "The payment window couldn't open. Check your connection and try again."),
                profile: t("order.pay.add_phone", "Add phone number"),
              }}
            />
          ) : (
            <p className="type-body text-ink-muted">
              {t("order.pay.card_unavailable", "Card payment isn't available right now. Please choose bank transfer, or message us.")}
            </p>
          )}

          {wa ? (
            <Button href={wa} variant="secondary" className="self-start" target="_blank" icon={<Icon name="message-circle" size={16} />}>
              {t("order.whatsapp", "Message us on WhatsApp")}
            </Button>
          ) : null}
        </Card>
      ) : null}

      <div className="flex flex-wrap gap-3">
        {product?.panel_url ? (
          panel ? (
            <Button href={product.panel_url}>{t("order.open_panel", "Open {name} panel", { name: product.short_name })}</Button>
          ) : (
            <div className="flex flex-col gap-1">
              <Button disabled>{t("order.open_panel", "Open {name} panel", { name: product.short_name })}</Button>
              <p className="type-small text-ink-muted">
                {teamFollowsUp
                  ? t("order.panel_trial_ended_team", "Your panel opens again once you continue with us. Your setup is kept.")
                  : trialEnded
                  ? t("order.panel_trial_ended", "Your panel opens again as soon as your payment is confirmed. Your setup is kept.")
                  : t("order.panel_pending", "Your panel opens when setup is finished.")}
              </p>
            </div>
          )
        ) : null}
        {wa ? (
          <Button href={wa} variant="secondary" icon={<Icon name="message-circle" size={16} />}>
            {t("contact.whatsapp_button", "Message us on WhatsApp")}
          </Button>
        ) : null}
        {["setting_up", "active", "paused"].includes(order.status) && !endsAt ? (
          <CancelSubscriptionButton
            refId={order.ref ?? ""}
            labels={{
              button: t("order.pay.cancel", "Cancel subscription"),
              title: t("order.pay.cancel_title", "Cancel your subscription?"),
              body:
                order.renews_at && new Date(order.renews_at).getTime() > new Date().getTime()
                  ? t("order.pay.cancel_until", "It keeps working until {date}, the end of the period you paid for. It won't renew and you won't be charged again. Refunds follow our refund and cancellation policy.", {
                      date: formatDate(order.renews_at, settings.currency_locale),
                    })
                  : t("order.pay.cancel_period", "It keeps working until the end of the period you paid for. It won't renew and you won't be charged again. Refunds follow our refund and cancellation policy."),
              confirm: t("order.pay.cancel_confirm", "Cancel subscription"),
              keep: t("order.pay.cancel_keep", "Keep it"),
            }}
          />
        ) : null}
        {status?.customer_can_cancel && order.id && order.ref ? <CancelOrderButton orderId={order.id} orderRef={order.ref} /> : null}
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
        <Card as="section" aria-labelledby="timeline-title" className="flex flex-col gap-4">
          <h2 id="timeline-title" className="type-h2 text-ink">
            {t("order.timeline", "Timeline")}
          </h2>
          <ol className="relative flex flex-col gap-6 border-l border-line pl-6">
            {[...events].reverse().map((e, i) => (
              <li key={e.id} className="relative flex flex-col gap-0.5">
                <span
                  aria-hidden
                  className={cn(
                    "absolute top-1.5 -left-[29px] size-2.5 rounded-full ring-4 ring-surface-raised",
                    i === 0 ? "bg-brand" : "bg-line-strong",
                  )}
                />
                <span className="type-label text-ink">{statusLabel(e.to_status)}</span>
                <time dateTime={e.created_at} className="type-small text-ink-muted">
                  {formatDate(e.created_at, settings.currency_locale, true)}
                </time>
                {e.note ? <p className="mt-1 type-body text-ink-muted">{e.note}</p> : null}
              </li>
            ))}
          </ol>
        </Card>

        <Card as="section" aria-labelledby="summary-title" className="flex flex-col gap-4 self-start">
          <h2 id="summary-title" className="type-h2 text-ink">
            {t("order.summary", "Summary")}
          </h2>
          <dl className="flex flex-col gap-3 type-body">
            <div className="flex justify-between gap-4">
              <dt className="text-ink-muted">{t("order.package", "Package")}</dt>
              <dd className="text-right text-ink">{order.package_name}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-ink-muted">{t("order.billing", "Billing")}</dt>
              <dd className="text-right text-ink">
                {order.billing_cycle === "yearly" ? t("pricing.yearly", "Yearly") : t("pricing.monthly", "Monthly")}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-ink-muted">{t("order.price", "Price")}</dt>
              <dd className="text-right text-ink">
                {fmt(order.price_amount)} {order.billing_cycle === "yearly" ? t("pricing.per_year", "/ year") : t("pricing.per_month", "/ month")}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-ink-muted">{(order.setup_fee ?? 0) < 0 ? t("order.trial_credit", "Trial fee taken off") : paidTrial ? t("order.trial_fee", "Trial fee") : t("order.setup_fee", "Setup fee")}</dt>
              <dd className="text-right text-ink">{(order.setup_fee ?? 0) < 0 ? fmt(-(order.setup_fee ?? 0)) : paidTrial ? fmt(order.trial_fee) : order.setup_fee ? fmt(order.setup_fee) : t("order.none", "None")}</dd>
            </div>
            <div className="flex justify-between gap-4 border-t border-line pt-3">
              <dt className="text-ink-muted">{t("order.submitted", "Submitted")}</dt>
              <dd className="text-right text-ink">{formatDate(order.created_at, settings.currency_locale)}</dd>
            </div>
            {order.starts_at ? (
              <div className="flex justify-between gap-4">
                <dt className="text-ink-muted">{t("order.started", "Live since")}</dt>
                <dd className="text-right text-ink">{formatDate(order.starts_at, settings.currency_locale)}</dd>
              </div>
            ) : null}
            {order.renews_at && order.status === "active" && !endsAt ? (
              <div className="flex justify-between gap-4">
                <dt className="text-ink-muted">{t("order.renews", "Next payment due")}</dt>
                <dd className="text-right text-ink">{formatDate(order.renews_at, settings.currency_locale)}</dd>
              </div>
            ) : null}
            {order.paused_at && order.status === "paused" ? (
              <div className="flex justify-between gap-4">
                <dt className="text-ink-muted">{t("order.paused_since", "Paused since")}</dt>
                <dd className="text-right text-ink">{formatDate(order.paused_at, settings.currency_locale)}</dd>
              </div>
            ) : null}
          </dl>
        </Card>
      </div>

      {serviceFields.length ? (
        <Card as="section" aria-labelledby="setup-title" className="flex flex-col gap-4">
          <h2 id="setup-title" className="type-h2 text-ink">
            {t("order.setup", "Your setup")}
          </h2>
          <dl className="grid gap-4 sm:grid-cols-2">
            {serviceFields.map((f) => (
              <div key={f.key}>
                <dt className="type-small text-ink-muted">{f.label}</dt>
                <dd className="type-body break-words text-ink">
                  {f.type === "toggle"
                    ? f.value === true || f.value === "true"
                      ? t("common.yes", "Yes")
                      : t("common.no", "No")
                    : f.type === "date" && typeof f.value === "string"
                      ? formatDate(f.value, settings.currency_locale)
                      : f.type === "url" && typeof f.value === "string" && /^https?:\/\//.test(f.value)
                        ? (
                            <a href={f.value} className="text-link underline" target="_blank" rel="noopener noreferrer">
                              {f.value}
                            </a>
                          )
                        : String(f.value ?? "")}
                </dd>
              </div>
            ))}
          </dl>
        </Card>
      ) : null}

      {payments.length ? (
        <Card as="section" aria-labelledby="payments-title" className="flex flex-col gap-4">
          <h2 id="payments-title" className="type-h2 text-ink">
            {t("order.payments", "Payments")}
          </h2>
          <ul className="flex flex-col divide-y divide-line">
            {payments.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <span className="flex flex-col">
                  <span className="type-label text-ink">
                    {p.kind === "subscription"
                      ? t("order.payment.subscription", "Subscription")
                      : p.kind === "refund"
                        ? t("order.payment.refund", "Refund")
                        : p.kind === "setup_fee"
                          ? t("order.payment.setup", "Setup and first period")
                          : t("order.payment.other", "Payment")}
                    {" · "}
                    {formatPrice(p.kind === "refund" ? -p.amount : p.amount, p.currency ?? currency, settings.currency_locale)}
                  </span>
                  <span className="type-small text-ink-muted">
                    {formatDate(p.paid_at ?? p.created_at, settings.currency_locale)}
                    {p.period_start && p.period_end ? ` · ${formatDate(p.period_start, settings.currency_locale)} – ${formatDate(p.period_end, settings.currency_locale)}` : ""}
                  </span>
                </span>
                <span className="flex items-center gap-3">
                  <StatusBadge
                    tone={p.status === "confirmed" ? "success" : p.status === "pending" ? "warning" : p.status === "failed" ? "danger" : "neutral"}
                    label={
                      p.status === "confirmed"
                        ? t("order.payment.confirmed", "Paid")
                        : p.status === "pending"
                          ? t("order.payment.pending", "Being checked")
                          : p.status === "failed"
                            ? t("order.payment.not_confirmed", "Not confirmed")
                            : t("order.payment.refunded", "Refunded")
                    }
                  />
                  {p.receipt_number ? (
                    <Link href={`/account/receipts/${p.id}`} className="inline-flex items-center gap-1 type-label text-link hover:underline">
                      <FileText aria-hidden size={14} strokeWidth={1.5} />
                      {t("order.payment.receipt", "Receipt {number}", { number: p.receipt_number })}
                    </Link>
                  ) : null}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      {groups.size ? (
        <section aria-labelledby="answers-title" className="flex flex-col gap-4">
          <h2 id="answers-title" className="type-h2 text-ink">
            {t("order.answers", "Your answers")}
          </h2>
          {[...groups.entries()].map(([step, answers]) => (
            <Card key={step} className="flex flex-col gap-4">
              <h3 className="type-h3 text-ink">{step}</h3>
              <dl className="grid gap-4 sm:grid-cols-2">
                {answers.map((a) => (
                  <div key={a.key} className={String(a.display_value).length > 60 ? "sm:col-span-2" : undefined}>
                    <dt className="type-small text-ink-muted">{a.label}</dt>
                    <dd className="type-body break-words whitespace-pre-line text-ink">{a.display_value}</dd>
                  </div>
                ))}
              </dl>
            </Card>
          ))}
        </section>
      ) : null}
    </div>
  );
}

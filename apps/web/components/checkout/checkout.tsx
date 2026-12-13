"use client";

import { Alert, Button, Checkbox, RadioCards, Select, cn, formatPrice } from "@retexia/ui";
import { sanitizeValues, validateForm, validationMessages, type FormDef, type FormValues } from "@retexia/forms";
import { FormStepFields, fieldDomId } from "@retexia/forms/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useForm, useWatch } from "react-hook-form";
import { submitOrder } from "@/app/(site)/[slug]/get-started/actions";
import { useT } from "@/lib/strings-context";

export type CheckoutPackage = {
  slug: string;
  name: string;
  currency: string;
  monthly: number;
  yearly: number | null;
  setupFee: number;
  /** Trial days for this customer (0 = none): free trials open the panel straight away. */
  trialDays: number;
  /** A paid trial: its price (the trial starts once it is paid, and it comes off the first month). */
  trialPrice: number;
  /** The day a trial started today ends. */
  trialEnds: string | null;
};
export type CheckoutMethod = { key: string; label: string; description: string | null };
type Cycle = "monthly" | "yearly";

type Props = {
  /** null: not signed in yet. They see everything and sign in (or sign up) when they order. */
  userId: string | null;
  product: { slug: string; pageSlug: string; name: string };
  /** Customers pay on the website (products.pay_online). Off: the team messages them about paying. */
  payOnline: boolean;
  methods: CheckoutMethod[];
  packages: CheckoutPackage[];
  initialPackage: string;
  initialCycle: Cycle;
  nextDates: Record<Cycle, string>;
  locale: string;
  form: FormDef;
  initial: FormValues;
  notice: ReactNode;
  badge: ReactNode;
};

/* Answers are kept on this device until the order is placed, so nothing is lost while signing in. */
type Draft = { v: 1; formVersion: number; values: FormValues; agreed?: boolean; savedAt: number };
const draftKey = (userId: string | null, productSlug: string) => `retexia:onboarding:${userId ?? "guest"}:${productSlug}`;

function readDraft(key: string, form: FormDef): Draft | null {
  try {
    const draft = JSON.parse(window.localStorage.getItem(key) ?? "null") as Draft | null;
    if (!draft?.values || draft.formVersion !== form.version) return null;
    return { ...draft, values: sanitizeValues(form, draft.values) };
  } catch {
    return null;
  }
}
/** Orders just placed: their draft stays deleted until the customer types again. */
const placed = new Set<string>();

function writeDraft(key: string, draft: Draft | null) {
  if (draft && placed.has(key)) return;
  try {
    if (draft) window.localStorage.setItem(key, JSON.stringify(draft));
    else window.localStorage.removeItem(key);
  } catch {
    // Storage full or blocked: the form still works, just without saved answers.
  }
}

export function Checkout(props: Props) {
  const { userId, product, payOnline, methods, packages, initialPackage, initialCycle, nextDates, locale, form, initial, notice, badge } = props;
  const t = useT();
  const router = useRouter();
  const messages = useMemo(() => validationMessages(t), [t]);
  const key = draftKey(userId, product.slug);

  const [packageSlug, setPackageSlug] = useState(initialPackage);
  const [pickedCycle, setCycle] = useState<Cycle>(initialCycle);
  // Card first when it is offered: the plan then renews by itself.
  const [method, setMethod] = useState(() => (methods.find((m) => m.key === "card") ?? methods.find((m) => m.key === "bank_transfer") ?? methods[0])?.key ?? null);
  const [agreed, setAgreed] = useState(false);
  const [agreeError, setAgreeError] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [restored, setRestored] = useState(false);
  const agreeId = useId();
  const failedRef = useRef<HTMLDivElement>(null);

  const { control, getValues, setError, clearErrors, reset, formState } = useForm<FormValues>({ defaultValues: initial });
  const values = useWatch({ control }) as FormValues;
  const { isDirty } = formState;

  // Bring back saved answers (also the ones typed before signing in).
  useEffect(() => {
    const guestKey = draftKey(null, product.slug);
    const draft = (userId ? readDraft(guestKey, form) : null) ?? readDraft(key, form);
    if (userId) writeDraft(guestKey, null);
    if (!draft) return;
    queueMicrotask(() => {
      reset({ ...initial, ...draft.values }, { keepDefaultValues: true });
      if (draft.agreed) setAgreed(true);
      setRestored(true);
    });
    // Once, when the page opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!isDirty) return;
    const id = window.setTimeout(() => writeDraft(key, { v: 1, formVersion: form.version, values: getValues(), agreed, savedAt: Date.now() }), 300);
    return () => window.clearTimeout(id);
  }, [values, agreed, isDirty, key, form.version, getValues]);

  const pkg = packages.find((p) => p.slug === packageSlug) ?? packages[0]!;
  const cycle: Cycle = pickedCycle === "yearly" && pkg.yearly !== null ? "yearly" : "monthly";

  // Keep ?package and ?cycle in the URL so a refresh (or signing in) keeps the choice.
  const path = `/${product.pageSlug}/get-started?package=${encodeURIComponent(pkg.slug)}&cycle=${cycle}`;
  useEffect(() => {
    window.history.replaceState(window.history.state, "", path);
  }, [path]);

  const money = (n: number) => formatPrice(n, pkg.currency, locale);
  const price = cycle === "yearly" ? pkg.yearly! : pkg.monthly;
  const freeTrial = pkg.trialDays > 0 && pkg.trialPrice === 0;
  const paidTrial = pkg.trialDays > 0 && pkg.trialPrice > 0;
  const dueToday = freeTrial || !payOnline ? 0 : paidTrial ? pkg.trialPrice : price + pkg.setupFee;
  const mode: "trial" | "card" | "bank" | "team" = freeTrial ? "trial" : !payOnline || !method ? "team" : method === "card" ? "card" : "bank";
  const everyPeriod = cycle === "yearly" ? t("checkout.every_year", "every year") : t("checkout.every_month", "every month");
  const aPeriod = cycle === "yearly" ? t("order.pay.yearly", "a year") : t("order.pay.monthly", "a month");

  const renewal = {
    trial: t("checkout.renewal_trial", "Your trial is free until {date}. Nothing is charged when it ends and we don't ask for a card. To keep using it after that, you pay {price} {period}. Cancel any time.", {
      date: pkg.trialEnds ?? "",
      price: money(price),
      period: aPeriod,
    }),
    card: t("checkout.renewal_card", "Your plan renews automatically {every} at {price} until you cancel. Cancel any time.", { every: everyPeriod, price: money(price) }),
    bank: t("checkout.renewal_bank", "Your plan renews {every} at {price} until you cancel. You make each bank transfer yourself; nothing is taken from your account. Cancel any time.", {
      every: everyPeriod,
      price: money(price),
    }),
    team: t("checkout.renewal_team", "Nothing to pay now. We message you with how to pay, then your plan is {price} {period} until you cancel. Cancel any time.", {
      price: money(price),
      period: aPeriod,
    }),
  }[mode];

  const button = userId
    ? {
        trial: t("checkout.button_trial", "Start free trial"),
        card: t("checkout.button_card", "Pay {amount}", { amount: money(dueToday) }),
        bank: t("checkout.button_bank", "Place order and get bank details"),
        team: t("checkout.button_team", "Place order"),
      }[mode]
    : {
        trial: t("checkout.guest_trial", "Create account and start trial"),
        card: t("checkout.guest_card", "Create account and pay {amount}", { amount: money(dueToday) }),
        bank: t("checkout.guest_bank", "Create account and place order"),
        team: t("checkout.guest_team", "Create account and place order"),
      }[mode];

  const signIn = (page: "login" | "signup") => {
    writeDraft(key, { v: 1, formVersion: form.version, values: getValues(), agreed, savedAt: Date.now() });
    router.push(`/${page}?next=${encodeURIComponent(path)}`);
  };

  const showErrors = (errors: Record<string, string>) => {
    for (const [name, message] of Object.entries(errors)) setError(name, { type: "validate", message });
    const first = form.steps.flatMap((s) => s.fields).find((f) => errors[f.key]);
    const el = first ? document.getElementById(fieldDomId(first.key)) : null;
    el?.focus({ preventScroll: true });
    el?.scrollIntoView({ block: "center" });
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (pending) return;
    setFailed(null);
    clearErrors();
    const checked = validateForm(form, getValues(), messages);
    setAgreeError(!agreed);
    if (!checked.ok) return showErrors(checked.errors);
    if (!agreed) return document.getElementById(agreeId)?.focus();
    if (!userId) return signIn("signup");

    setPending(true);
    const result = await submitOrder({
      pageSlug: product.pageSlug,
      packageSlug: pkg.slug,
      cycle,
      values: getValues(),
      agreed: true,
      method: mode === "card" ? "card" : mode === "bank" ? "bank_transfer" : null,
    });
    if (result.ok) {
      placed.add(key);
      writeDraft(key, null);
      router.push(`/account/products/${encodeURIComponent(result.ref)}?new=1${mode === "card" ? "&pay=1" : ""}`);
      return;
    }
    setPending(false);
    setFailed(result.message);
    if (result.errors) showErrors(result.errors);
    else requestAnimationFrame(() => failedRef.current?.scrollIntoView({ block: "center" }));
  };

  const startOver = () => {
    writeDraft(key, null);
    reset(initial);
    setAgreed(false);
    setRestored(false);
  };

  const policyLink = "text-link underline decoration-1 underline-offset-4 hover:text-brand-hover rounded-sm focus-visible:focus-ring";

  return (
    <div className="grid gap-x-16 gap-y-10 lg:grid-cols-[minmax(0,1fr)_380px]">
      <header className="flex flex-col gap-3 lg:col-start-1">
        <h1 className="type-display text-ink">{form.title}</h1>
        {form.description ? <p className="max-w-[58ch] type-body text-ink-muted">{form.description}</p> : null}
        {notice}
      </header>

      <aside aria-labelledby="summary-title" className="self-start rounded-lg bg-surface-sunk p-5 sm:p-6 lg:sticky lg:top-24 lg:col-start-2 lg:row-span-2 lg:row-start-1">
        <h2 id="summary-title" className="type-h2 text-ink">
          {t("checkout.summary", "Order summary")}
        </h2>
        <p className="mt-1 type-body text-ink-muted">{product.name}</p>

        <div className="mt-5 flex flex-col gap-3">
          {packages.length > 1 ? (
            <div className="flex flex-col gap-1.5">
              <label htmlFor="checkout-plan" className="type-small text-ink-muted">
                {t("checkout.plan", "Plan")}
              </label>
              <Select
                id="checkout-plan"
                value={pkg.slug}
                onChange={(e) => setPackageSlug(e.target.value)}
                placeholder={null}
                options={packages.map((p) => ({ value: p.slug, label: p.name }))}
              />
            </div>
          ) : null}
          {pkg.yearly !== null ? (
            <div role="radiogroup" aria-label={t("pricing.billing", "Billing")} className="grid grid-cols-2 gap-1 rounded-md bg-surface p-1">
              {(["monthly", "yearly"] as const).map((c) => (
                <label
                  key={c}
                  className={cn(
                    "relative flex min-h-11 cursor-pointer items-center justify-center rounded-sm px-2 type-label transition-hover has-[:focus-visible]:focus-ring",
                    cycle === c ? "bg-brand-soft text-ink" : "text-ink-muted hover:text-ink",
                  )}
                >
                  <input type="radio" name="checkout-cycle" value={c} checked={cycle === c} onChange={() => setCycle(c)} className="sr-only" />
                  {c === "monthly" ? t("pricing.monthly", "Monthly") : t("pricing.yearly", "Yearly")}
                </label>
              ))}
            </div>
          ) : null}
        </div>

        <dl className="mt-5 flex flex-col gap-2.5 border-t border-line pt-5 type-body text-ink tabular-nums">
          <Line label={t("checkout.line_plan", "{plan}, {cycle}", { plan: pkg.name, cycle: cycle === "yearly" ? t("checkout.yearly", "yearly") : t("checkout.monthly", "monthly") })} value={money(price)} />
          <Line
            label={t("checkout.line_setup", "One-time setup")}
            value={pkg.setupFee > 0 ? money(pkg.setupFee) : t("checkout.none", "None")}
          />
          {freeTrial ? <Line label={t("checkout.line_trial", "{days}-day free trial", { days: String(pkg.trialDays) })} value={`−${money(price)}`} /> : null}
          {paidTrial ? <Line label={t("checkout.line_trial_paid", "{days}-day trial", { days: String(pkg.trialDays) })} value={money(pkg.trialPrice)} /> : null}
          <div className="mt-1 flex items-baseline justify-between gap-4 border-t border-line pt-4">
            <dt className="type-h3">{t("checkout.due_today", "Total due today")}</dt>
            <dd className="type-h2">{money(dueToday)}</dd>
          </div>
          {freeTrial ? (
            <Line label={t("checkout.trial_ends", "Trial ends")} value={pkg.trialEnds ?? ""} />
          ) : payOnline ? (
            <>
              <Line
                label={mode === "card" ? t("checkout.next_charge", "Next charge") : t("checkout.next_payment", "Next payment")}
                value={mode === "card" ? nextDates[cycle] : t("checkout.from_date", "from {date}", { date: nextDates[cycle] })}
              />
              <Line label={t("checkout.next_amount", "Next amount")} value={money(price)} />
            </>
          ) : null}
        </dl>
        <p className="mt-4 type-small text-ink-muted">{renewal}</p>
      </aside>

      <form method="post" noValidate onSubmit={onSubmit} onChange={() => placed.delete(key)} className="flex min-w-0 flex-col gap-12 lg:col-start-1">
        {restored ? (
          <Alert
            tone="info"
            title={t("checkout.restored_title", "Your answers are still here")}
            action={
              <Button variant="secondary" size="sm" onClick={startOver}>
                {t("checkout.start_over", "Start over")}
              </Button>
            }
          >
            {t("checkout.restored_text", "We kept them on this device. Check them, then place your order.")}
          </Alert>
        ) : null}

        {form.steps.map((step, i) => (
          <section key={step.id} aria-labelledby={`step-${step.id}`} className="flex flex-col gap-6">
            <div className="flex flex-col gap-1">
              <h2 id={`step-${step.id}`} className="type-h2 text-ink">
                {form.steps.length > 1 ? `${i + 1}. ` : ""}
                {step.title}
              </h2>
              {step.description ? <p className="type-body text-ink-muted">{step.description}</p> : null}
            </div>
            <FormStepFields step={step} values={values} control={control} errors={formState.errors} clearErrors={clearErrors} t={t} />
          </section>
        ))}

        <section aria-labelledby="pay-title" className="flex flex-col gap-6 border-t border-line pt-8">
          <h2 id="pay-title" className="type-h2 text-ink">
            {mode === "trial" ? t("checkout.finish_trial", "Start your trial") : mode === "team" ? t("checkout.finish_team", "Place your order") : t("checkout.finish_pay", "Payment")}
          </h2>

          {!freeTrial && payOnline && methods.length > 1 && method ? (
            <RadioCards
              name="checkout-method"
              columns={2}
              value={method}
              onChange={setMethod}
              options={methods.map((m) => ({ value: m.key, label: m.label, description: m.description ?? undefined }))}
            />
          ) : null}
          {mode === "bank" ? (
            <p className="max-w-[58ch] type-body text-ink-muted">
              {t("checkout.bank_next", "Next you see our bank details and your order number. Transfer {amount} and upload the slip on your order page. We start as soon as we have checked it.", {
                amount: money(dueToday),
              })}
            </p>
          ) : null}

          <p className="max-w-[58ch] rounded-md bg-surface-sunk px-4 py-3 type-body text-ink">{renewal}</p>

          <div className="flex flex-col gap-2">
            <Checkbox
              id={agreeId}
              checked={agreed}
              required
              invalid={agreeError}
              aria-describedby={agreeError ? `${agreeId}-error` : undefined}
              onChange={(e) => {
                setAgreed(e.target.checked);
                if (e.target.checked) setAgreeError(false);
              }}
              label={
                <>
                  {t("checkout.agree_before", "I agree to the")}{" "}
                  <Link href="/terms" target="_blank" className={policyLink}>
                    {t("checkout.agree_terms", "Terms of Service")}
                  </Link>{" "}
                  {t("checkout.agree_and", "and")}{" "}
                  <Link href="/refund-policy" target="_blank" className={policyLink}>
                    {t("checkout.agree_refunds", "Refund & Cancellation Policy")}
                  </Link>
                </>
              }
            />
            {agreeError ? (
              <p id={`${agreeId}-error`} role="alert" className="type-small text-danger">
                {t("checkout.agree_error", "Please tick this box to continue.")}
              </p>
            ) : null}
          </div>

          {failed ? (
            <div ref={failedRef}>
              <Alert tone="danger">{failed}</Alert>
            </div>
          ) : null}

          <div className="flex flex-col items-start gap-3">
            <Button type="submit" size="lg" loading={pending} className="max-sm:w-full">
              {button}
            </Button>
            {!userId ? (
              <p className="type-body text-ink-muted">
                {t("checkout.have_account", "Already have an account?")}{" "}
                <button type="button" onClick={() => signIn("login")} className={cn(policyLink, "min-h-11 cursor-pointer")}>
                  {t("checkout.sign_in", "Sign in")}
                </button>
              </p>
            ) : null}
          </div>
          {mode === "card" ? badge : null}
        </section>
      </form>
    </div>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="text-ink-muted">{label}</dt>
      <dd className="shrink-0 text-right">{value}</dd>
    </div>
  );
}

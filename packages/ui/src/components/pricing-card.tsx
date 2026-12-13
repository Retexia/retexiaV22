import { Check, Minus } from "lucide-react";
import { cn } from "../cn";
import { Button } from "./button";

export type PricingCardData = {
  id: string;
  slug: string;
  name: string;
  tagline: string | null;
  description: string | null;
  badge: string | null;
  featured: boolean;
  active: boolean;
  ctaLabel: string;
  priceNote: string | null;
  /** Formatted prices, e.g. "LKR 14,900". */
  monthly: string;
  yearly: string | null;
  /** e.g. "You save LKR 29,800 a year". */
  yearlySaving: string | null;
  setupFee: string | null;
  features: { label: string; included: boolean; tooltip: string | null }[];
  /** e.g. "Free for 14 days. Nothing is charged automatically." */
  trialNote?: string | null;
  /** Costs nothing (e.g. Feeder → Autopublish): `monthly` holds the word ("Free"), no "/ month" or setup line. */
  free?: boolean;
};

export type PricingCardLabels = {
  perMonth: string;
  perYear: string;
  monthlyOnly: string;
  setupFee: (amount: string) => string;
  noSetupFee: string;
  unavailable: string;
  notIncluded: string;
};

export const defaultPricingLabels: PricingCardLabels = {
  perMonth: "/ month",
  perYear: "/ year",
  monthlyOnly: "Monthly billing only",
  setupFee: (amount) => `+ ${amount} one-time setup`,
  noSetupFee: "No setup fee",
  unavailable: "Not available right now",
  notIncluded: "Not included:",
};

/**
 * One package, exactly as on the website's pricing section. The admin's package
 * editor renders the same component as a live preview. The recommended package
 * is filled with a tint of the brand colour; the others are outlined.
 */
export function PricingCard({
  pkg,
  cycle,
  href,
  labels = defaultPricingLabels,
  className,
  as: As = "li",
  fadePrice = false,
}: {
  pkg: PricingCardData;
  cycle: "monthly" | "yearly";
  /** Where the button goes; omit for a preview (button shown, not linked). */
  href?: string;
  labels?: PricingCardLabels;
  className?: string;
  as?: "li" | "div" | "article";
  /** Fade the price in when the billing cycle changes. */
  fadePrice?: boolean;
}) {
  const yearly = cycle === "yearly" && pkg.yearly;
  const price = yearly ? pkg.yearly : pkg.monthly;
  return (
    <As
      className={cn(
        "flex flex-col gap-5 rounded-lg border p-6",
        pkg.featured ? "border-transparent bg-brand-soft" : "border-line bg-surface-raised",
        className,
      )}
    >
      <div className="flex flex-col gap-1">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
          <h3 className="type-h2 text-ink">{pkg.name}</h3>
          {pkg.badge ? <p className="type-small text-ink">{pkg.badge}</p> : null}
        </div>
        {pkg.tagline ? <p className={cn("type-body", pkg.featured ? "text-ink" : "text-ink-muted")}>{pkg.tagline}</p> : null}
      </div>
      <div key={cycle} className={cn("flex flex-col gap-0.5", fadePrice && "animate-[rx-fade-in_150ms_var(--ease-out)]")}>
        <p className="flex flex-wrap items-baseline gap-x-2 text-ink">
          <span className="font-display text-[33px] leading-[40px] font-semibold tracking-[-0.02em] tabular-nums">{price}</span>
          {pkg.free ? null : <span className="type-body">{yearly ? labels.perYear : labels.perMonth}</span>}
        </p>
        <div className={cn("type-small", pkg.featured ? "text-ink" : "text-ink-muted")}>
          {cycle === "yearly" && !pkg.yearly && !pkg.free ? <p>{labels.monthlyOnly}</p> : null}
          {yearly && pkg.yearlySaving ? <p>{pkg.yearlySaving}</p> : null}
          {pkg.free ? null : <p>{pkg.setupFee ? labels.setupFee(pkg.setupFee) : labels.noSetupFee}</p>}
          {pkg.trialNote ? <p>{pkg.trialNote}</p> : null}
          {pkg.priceNote ? <p>{pkg.priceNote}</p> : null}
        </div>
      </div>
      {pkg.active ? (
        href ? (
          <Button href={href} variant={pkg.featured ? "primary" : "secondary"} fullWidth>
            {pkg.ctaLabel}
          </Button>
        ) : (
          <Button variant={pkg.featured ? "primary" : "secondary"} fullWidth tabIndex={-1}>
            {pkg.ctaLabel}
          </Button>
        )
      ) : (
        <Button disabled variant="secondary" fullWidth>
          {labels.unavailable}
        </Button>
      )}
      {/* The list says it all; the longer description is only for plans without one. */}
      {pkg.description && !pkg.features.length ? <p className={cn("type-body", pkg.featured ? "text-ink" : "text-ink-muted")}>{pkg.description}</p> : null}
      <ul className="flex flex-col gap-2.5">
        {pkg.features.map((f, i) => (
          <li key={`${f.label}-${i}`} className={cn("flex items-start gap-2.5 type-body", f.included || pkg.featured ? "text-ink" : "text-ink-muted")}>
            {f.included ? (
              <Check aria-hidden size={18} strokeWidth={2} className="mt-1 shrink-0 text-brand" />
            ) : (
              <Minus aria-hidden size={18} strokeWidth={2} className="mt-1 shrink-0 text-ink-muted" />
            )}
            <span>
              {f.included ? null : `${labels.notIncluded} `}
              {f.label}
              {f.tooltip ? <span className="block type-small text-ink-muted">{f.tooltip}</span> : null}
            </span>
          </li>
        ))}
      </ul>
    </As>
  );
}

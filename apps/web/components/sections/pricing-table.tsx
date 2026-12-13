"use client";

import { InlineMarkdown } from "@retexia/forms/inline-markdown";
import { PricingCard, cn, type PricingCardData, type PricingCardLabels } from "@retexia/ui";
import { useId, useState } from "react";
import { useT } from "@/lib/strings-context";

/** Packages side by side (stacked on phones) with a Monthly / Yearly switch. */
export function PricingTable({
  packages,
  getStartedBase,
  showYearlyToggle,
  finePrint,
  note,
}: {
  packages: PricingCardData[];
  /** e.g. "/lingo/get-started" */
  getStartedBase: string;
  showYearlyToggle: boolean;
  finePrint: string[];
  note?: string;
}) {
  const t = useT();
  // null until someone uses the switch, so the prices don't fade in by themselves.
  const [picked, setPicked] = useState<"monthly" | "yearly" | null>(null);
  const cycle = picked ?? "monthly";
  const anyYearly = packages.some((p) => p.yearly);
  const groupId = useId();
  const labels: PricingCardLabels = {
    perMonth: t("pricing.per_month", "/ month"),
    perYear: t("pricing.per_year", "/ year"),
    monthlyOnly: t("pricing.monthly_only", "Monthly billing only"),
    setupFee: (amount) => t("pricing.setup_fee", "+ {amount} one-time setup", { amount }),
    noSetupFee: t("pricing.no_setup_fee", "No setup fee"),
    unavailable: t("pricing.unavailable", "Not available right now"),
    notIncluded: t("pricing.not_included", "Not included:"),
  };

  return (
    <div className="flex flex-col gap-6">
      {showYearlyToggle && anyYearly ? (
        <div
          role="radiogroup"
          aria-label={t("pricing.billing", "Billing")}
          className="grid w-full max-w-[420px] grid-cols-2 gap-1 rounded-md bg-surface-sunk p-1"
        >
          {(["monthly", "yearly"] as const).map((c) => (
            <label
              key={c}
              className={cn(
                "relative flex min-h-11 cursor-pointer flex-wrap items-center justify-center gap-x-2 rounded-sm px-3 py-1 type-label transition-hover has-[:focus-visible]:focus-ring",
                cycle === c ? "bg-surface-raised text-ink" : "text-ink-muted hover:text-ink",
              )}
            >
              <input type="radio" name={`${groupId}-cycle`} value={c} checked={cycle === c} onChange={() => setPicked(c)} className="sr-only" />
              {c === "monthly" ? t("pricing.monthly", "Monthly") : t("pricing.yearly", "Yearly")}
              {c === "yearly" ? <span className="type-small">{t("pricing.yearly_badge", "2 months free")}</span> : null}
            </label>
          ))}
        </div>
      ) : null}

      <ul className="grid items-start gap-5 md:grid-cols-2 lg:grid-cols-3" aria-label={t("pricing.plans", "Plans")}>
        {packages.map((p) => (
          <PricingCard
            key={p.id}
            pkg={p}
            cycle={cycle}
            fadePrice={picked !== null}
            href={`${getStartedBase}?package=${encodeURIComponent(p.slug)}&cycle=${cycle === "yearly" && p.yearly ? "yearly" : "monthly"}`}
            labels={labels}
          />
        ))}
      </ul>

      {note || finePrint.length ? (
        <div className="flex flex-col gap-2 type-small text-ink-muted">
          {note ? (
            <p className="mb-1 max-w-[70ch] type-body text-ink">
              <InlineMarkdown text={note} />
            </p>
          ) : null}
          {finePrint.map((line) => (
            <p key={line} className="max-w-[80ch]">
              {line}
            </p>
          ))}
        </div>
      ) : null}
    </div>
  );
}

import { COMPANY, LEGAL_LINKS } from "@retexia/shared/company";

/**
 * The company and its policies at the bottom of every product panel (Feeder, MetaFlow,
 * Lingo, Post, Plan). Same facts and links as the www footer; links go to www.retexia.com.
 */
export function CompanyFooter() {
  return (
    <footer aria-label="Company" className="border-t border-line bg-surface-sunk px-5 py-6 type-small text-ink-muted">
      <div className="mx-auto flex max-w-6xl flex-col gap-3">
        <nav aria-label="Legal and help" className="flex flex-wrap gap-x-5 gap-y-1">
          {LEGAL_LINKS.map((l) => (
            <a key={l.href} href={l.href} className="inline-flex min-h-9 items-center rounded-sm hover:text-ink focus-visible:focus-ring">
              {l.label}
            </a>
          ))}
        </nav>
        <p>
          <span className="text-ink">{COMPANY.legalName}</span> · Company No. {COMPANY.number} · {COMPANY.address}
        </p>
        <p>
          <a href={COMPANY.phoneHref} className="hover:text-ink">
            {COMPANY.phone}
          </a>{" "}
          ·{" "}
          <a href={`mailto:${COMPANY.supportEmail}`} className="hover:text-ink">
            {COMPANY.supportEmail}
          </a>{" "}
          · {COMPANY.hours}
        </p>
      </div>
    </footer>
  );
}

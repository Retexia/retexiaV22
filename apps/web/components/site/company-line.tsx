import { COMPANY, LEGAL_LINKS } from "@/lib/company";

const linkClass = "inline-flex min-h-11 items-center rounded-sm transition-hover hover:text-ink focus-visible:focus-ring";

/** The company and its policies in a few lines, for pages without the full footer (sign-in, 404). */
export function CompanyLine() {
  return (
    <footer className="mx-auto flex w-full max-w-[calc(var(--rx-container)_+_2_*_var(--rx-gutter))] flex-col items-center gap-1 px-gutter pb-8 text-center type-small text-ink-muted">
      <nav aria-label="Legal and help" className="flex flex-wrap justify-center gap-x-6">
        {LEGAL_LINKS.map((l) => (
          <a key={l.href} href={l.href.replace(COMPANY.site, "") || "/"} className={linkClass}>
            {l.label}
          </a>
        ))}
      </nav>
      <p>
        {COMPANY.legalName}, Company No. {COMPANY.number}
      </p>
      <p>{COMPANY.address}</p>
      <p>{[COMPANY.phone, COMPANY.supportEmail, COMPANY.hours].join(" · ")}</p>
    </footer>
  );
}

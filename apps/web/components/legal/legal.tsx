import Link from "next/link";
import type { ReactNode } from "react";
import { COMPANY } from "@/lib/company";

/**
 * Fixed, server-rendered pages for reviewers and customers (policies, help, integrations).
 * Plain HTML: everything is readable without JavaScript.
 */
export function LegalPage({ title, updated, intro, children }: { title: string; updated?: string; intro?: ReactNode; children: ReactNode }) {
  return (
    <article className="mx-auto flex w-full max-w-[calc(var(--rx-content)_+_2_*_var(--rx-gutter))] flex-col gap-8 px-gutter py-16">
      <header className="flex flex-col gap-3">
        <h1 className="type-display text-ink">{title}</h1>
        {updated ? <p className="type-small text-ink-muted">Last updated: {updated}</p> : null}
        {intro ? <div className="type-body-lg text-ink-muted">{intro}</div> : null}
      </header>
      {children}
    </article>
  );
}

export function Section({ id, title, children }: { id?: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="flex scroll-mt-24 flex-col gap-3">
      <h2 className="type-h2 text-ink">{title}</h2>
      <div className="flex flex-col gap-3 type-body text-ink-muted [&_strong]:font-medium [&_strong]:text-ink">{children}</div>
    </section>
  );
}

export function List({ items, ordered = false }: { items: ReactNode[]; ordered?: boolean }) {
  const Tag = ordered ? "ol" : "ul";
  return (
    <Tag className={`flex flex-col gap-1 pl-5 ${ordered ? "list-decimal" : "list-disc"}`}>
      {items.map((it, i) => (
        <li key={i}>{it}</li>
      ))}
    </Tag>
  );
}

/** A real table (reviewers read it as one), scrolling sideways on small screens. */
export function Table({ caption, head, rows }: { caption: string; head: string[]; rows: ReactNode[][] }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-line">
      <table className="w-full min-w-[640px] border-collapse text-left type-small">
        <caption className="px-4 py-3 text-left type-label text-ink">{caption}</caption>
        <thead className="bg-surface-sunk text-ink">
          <tr>
            {head.map((h) => (
              <th key={h} scope="col" className="border-t border-line px-4 py-2 align-top font-medium">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="align-top">
              {r.map((c, j) =>
                j === 0 ? (
                  <th key={j} scope="row" className="border-t border-line px-4 py-2 font-mono text-[0.8125rem] font-normal text-ink">
                    {c}
                  </th>
                ) : (
                  <td key={j} className="border-t border-line px-4 py-2 text-ink-muted">
                    {c}
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export const A = ({ href, children }: { href: string; children: ReactNode }) =>
  href.startsWith("/") ? (
    <Link href={href} className="text-link underline-offset-2 hover:underline">
      {children}
    </Link>
  ) : (
    <a href={href} className="text-link underline-offset-2 hover:underline">
      {children}
    </a>
  );

export const Mail = ({ to }: { to: string }) => <A href={`mailto:${to}`}>{to}</A>;

/** Who we are and how to reach us, at the end of every policy. */
export function CompanyBlock({ email = COMPANY.supportEmail }: { email?: string }) {
  return (
    <Section title="Contact">
      <address className="flex flex-col not-italic">
        <strong>{COMPANY.legalName}</strong>
        <span>Company No. {COMPANY.number}, incorporated in Sri Lanka on {COMPANY.incorporated}</span>
        <span>{COMPANY.address}</span>
        <span>
          Email: <Mail to={email} />
        </span>
        <span>Phone and WhatsApp: {COMPANY.phone}</span>
        <span>{COMPANY.hours}</span>
      </address>
    </Section>
  );
}

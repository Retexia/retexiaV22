import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { A, CompanyBlock, LegalPage, List, Section } from "@/components/legal/legal";
import { HELP, helpArticle } from "@/lib/help";

export function generateStaticParams() {
  return HELP.map((a) => ({ slug: a.slug }));
}

export async function generateMetadata({ params }: PageProps<"/help/[slug]">): Promise<Metadata> {
  const a = helpArticle((await params).slug);
  return a ? { title: a.title, description: a.summary, alternates: { canonical: `/help/${a.slug}` } } : {};
}

export default async function HelpArticlePage({ params }: PageProps<"/help/[slug]">) {
  const a = helpArticle((await params).slug);
  if (!a) notFound();
  return (
    <LegalPage title={a.title} intro={a.summary}>
      {a.steps.map((s) => (
        <Section key={s.title} title={s.title}>
          <List ordered={s.items.length > 1 && s.title !== "Before you start" && s.title !== "Good to know"} items={s.items} />
        </Section>
      ))}
      {a.links?.length ? (
        <Section title="Related">
          <List items={a.links.map((l) => <A key={l.href} href={l.href}>{l.label}</A>)} />
        </Section>
      ) : null}
      <p className="type-body text-ink-muted">
        <A href="/help">All help articles</A>
      </p>
      <CompanyBlock />
    </LegalPage>
  );
}

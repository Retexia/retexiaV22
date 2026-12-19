import type { Metadata } from "next";
import Link from "next/link";
import { CompanyBlock, LegalPage } from "@/components/legal/legal";
import { HELP } from "@/lib/help";

export const metadata: Metadata = {
  title: "Help",
  description: "How to connect Facebook, WhatsApp and TikTok to Retexia, disconnect and delete your data, and how billing and cancellation work.",
  alternates: { canonical: "/help" },
};

export default function HelpPage() {
  return (
    <LegalPage title="Help" intro="Step-by-step guides for connecting your accounts, deleting your data and managing your plan.">
      <ul className="flex flex-col gap-3">
        {HELP.map((a) => (
          <li key={a.slug} className="rounded-lg border border-line bg-surface-raised p-5">
            <Link href={`/help/${a.slug}`} className="type-h3 text-ink underline-offset-4 hover:underline focus-visible:focus-ring">
              {a.title}
            </Link>
            <p className="mt-1 type-body text-ink-muted">{a.summary}</p>
          </li>
        ))}
      </ul>
      <CompanyBlock />
    </LegalPage>
  );
}

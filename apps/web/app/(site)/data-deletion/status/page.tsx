import type { Metadata } from "next";
import { Suspense } from "react";
import { createStaticClient } from "@retexia/supabase/static";
import { A, LegalPage, Mail, Section } from "@/components/legal/legal";
import { COMPANY } from "@/lib/company";

export const metadata: Metadata = {
  title: "Data deletion status",
  description: "Check a Facebook data deletion request with its confirmation code.",
  robots: { index: false, follow: true },
};

type Status = { kind: "deletion" | "deauthorize"; completed_at: string; removed: Record<string, number> } | null;

async function Result({ searchParams }: { searchParams: Promise<{ code?: string | string[] }> }) {
  const raw = (await searchParams).code;
  const code = (Array.isArray(raw) ? raw[0] : raw)?.trim().toLowerCase() ?? "";
  if (!code) {
    return (
      <form method="get" className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 type-small text-ink">
          Confirmation code
          <input name="code" required pattern="[0-9a-fA-F]{16}" maxLength={16} className="rounded-md border border-line bg-surface px-3 py-2 font-mono text-ink" />
        </label>
        <button type="submit" className="rounded-md bg-brand px-4 py-2 type-small font-medium text-on-brand">Check</button>
      </form>
    );
  }
  let status: Status = null;
  if (/^[0-9a-f]{16}$/.test(code)) {
    const { data } = (await createStaticClient()?.rpc("meta_deletion_status", { p_code: code })) ?? { data: null };
    status = (data as Status) ?? null;
  }
  if (!status) {
    return (
      <Section title="Request not found">
        <p>
          We couldn&apos;t find the code <code className="font-mono text-ink">{code.slice(0, 16)}</code>. Check it, or email <Mail to={COMPANY.privacyEmail} />.
        </p>
      </Section>
    );
  }
  const when = new Date(status.completed_at).toLocaleString("en-GB", { dateStyle: "long", timeStyle: "short", timeZone: "Asia/Colombo" });
  return (
    <Section title="Your data was deleted">
      <p>
        Confirmation code <code className="font-mono text-ink">{code}</code>. On {when} (Sri Lanka time), Retexia deleted the access tokens and the Facebook, Instagram and
        WhatsApp connections linked to your Facebook account, in every Retexia product.
      </p>
      <p>
        Status: <strong>Completed</strong>.
      </p>
    </Section>
  );
}

/** The status link Meta gives a person after a data deletion request (see /data-deletion). */
export default function DeletionStatusPage({ searchParams }: PageProps<"/data-deletion/status">) {
  return (
    <LegalPage title="Data deletion status" intro={<>Enter the confirmation code you received to see the status of your request. How deletion works: <A href="/data-deletion">Data deletion</A>.</>}>
      <Suspense fallback={<p className="type-body text-ink-muted">Checking…</p>}>
        <Result searchParams={searchParams} />
      </Suspense>
    </LegalPage>
  );
}

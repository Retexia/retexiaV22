import Link from "next/link";
import { COMPANY } from "@/lib/company";
import { getSiteSettings } from "@/lib/content";
import { formatPhone } from "@/lib/fill-text";
import { getT } from "@/lib/strings.server";

const linkClass = "inline-flex min-h-11 items-center rounded-sm transition-hover hover:text-ink focus-visible:focus-ring";

/** The company and its policies in a few lines, for pages without the full footer (sign-in, 404). */
export async function CompanyLine() {
  const [settings, t] = await Promise.all([getSiteSettings(), getT()]);
  return (
    <footer className="mx-auto flex w-full max-w-[calc(var(--rx-container)_+_2_*_var(--rx-gutter))] flex-col items-center gap-1 px-gutter pb-8 text-center type-small text-ink-muted">
      <nav aria-label={t("footer.legal", "Legal")} className="flex flex-wrap justify-center gap-x-6">
        <Link href="/terms" className={linkClass}>
          {t("checkout.agree_terms", "Terms of Service")}
        </Link>
        <Link href="/privacy" className={linkClass}>
          {t("footer.privacy", "Privacy Policy")}
        </Link>
        <Link href="/data-deletion" className={linkClass}>
          {t("footer.data_deletion", "Data deletion")}
        </Link>
        <Link href="/refund-policy" className={linkClass}>
          {t("checkout.agree_refunds", "Refund & Cancellation Policy")}
        </Link>
      </nav>
      <p>
        {COMPANY.legalName}, {t("footer.company_number", "Company No. {number}", { number: COMPANY.number })}
      </p>
      <p>{settings.address}</p>
      <p>{[formatPhone(settings.contact_phone), settings.contact_email, settings.business_hours].filter(Boolean).join(" · ")}</p>
    </footer>
  );
}

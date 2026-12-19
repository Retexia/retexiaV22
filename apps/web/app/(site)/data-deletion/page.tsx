import type { Metadata } from "next";
import { A, CompanyBlock, LegalPage, List, Mail, Section } from "@/components/legal/legal";
import { COMPANY } from "@/lib/company";

export const metadata: Metadata = {
  title: "Data deletion",
  description: "How to disconnect Facebook, Instagram, WhatsApp or TikTok from Retexia and have the data deleted: inside each product, from Facebook, or by email.",
  alternates: { canonical: "/data-deletion" },
};

/**
 * Public data deletion instructions: the "Data deletion instructions URL" for the Meta app
 * and the TikTok app. Fixed text, so it always works. Meta's automatic callback is
 * POST /api/connect/meta/data-deletion; its status page is /data-deletion/status.
 */
export default function DataDeletionPage() {
  return (
    <LegalPage
      title="Data deletion"
      updated="19 December 2026"
      intro="You can disconnect Facebook, Instagram, WhatsApp or TikTok from Retexia at any time and have the data we hold from them deleted. Here are the three ways."
    >
      <Section title="1. Disconnect inside Retexia (fastest)">
        <p>A connection belongs to your Retexia account and is shared by all your Retexia products, so disconnecting it once disconnects it everywhere.</p>
        <List
          items={[
            <>
              <strong>Feeder</strong> (feeder.retexia.com) or <strong>MetaFlow</strong> (metaflow.retexia.com): open <strong>Connections</strong>, then press{" "}
              <strong>Disconnect</strong> next to Facebook or TikTok.
            </>,
            <>
              <strong>Lingo</strong> (lingo.retexia.com): open <strong>Connect WhatsApp</strong>, then press <strong>Disconnect</strong>.
            </>,
            <>
              <strong>Post</strong> (post.retexia.com): open <strong>Settings → Accounts</strong>, then press <strong>Disconnect</strong>.
            </>,
          ]}
        />
        <p>
          Disconnecting deletes the access token straight away and, where the platform allows, revokes Retexia&apos;s access with Meta or TikTok. Retexia then stops reading or
          changing anything in that account.
        </p>
      </Section>

      <Section title="2. Remove Retexia in Facebook or TikTok">
        <List
          items={[
            <>
              <strong>Facebook and Instagram:</strong> in Facebook, go to Settings &amp; privacy → Settings → Business integrations, and remove Retexia. Facebook then tells
              us automatically, and we delete your data (you get a confirmation code you can check on our{" "}
              <A href="/data-deletion/status">deletion status page</A>).
            </>,
            <>
              <strong>Business portfolio and WhatsApp:</strong> in Meta Business Suite, go to Settings → Integrations (Connected apps), and remove Retexia.
            </>,
            <>
              <strong>TikTok:</strong> in TikTok Ads Manager or Business Center, remove Retexia from the apps you have authorised.
            </>,
          ]}
        />
        <p>This works even if you can no longer sign in to Retexia.</p>
      </Section>

      <Section title="3. Ask us by email">
        <p>
          Email <Mail to={COMPANY.privacyEmail} /> from the email on your Retexia account, with the subject &ldquo;Data deletion request&rdquo;. Tell us which accounts,
          Pages or numbers it is about, if you know.
        </p>
        <p>
          We delete the data within 30 days and email you when it&apos;s done. This covers the access tokens, the IDs of your connected accounts, Pages and numbers, and
          everything we read through them: leads, ad results, messages and comments. We keep only a short note that the deletion was done, without the data, and payment
          records the law requires us to keep.
        </p>
        <p>
          To close your whole Retexia account instead, see <A href="/delete-account">Delete your account</A>. Our <A href="/privacy">Privacy Policy</A> explains what we
          collect and why.
        </p>
      </Section>

      <CompanyBlock email={COMPANY.privacyEmail} />
    </LegalPage>
  );
}

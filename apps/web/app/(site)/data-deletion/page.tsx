import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Data deletion",
  description: "How to disconnect Facebook, Instagram, WhatsApp or TikTok from Retexia, and how to ask us to delete the data we hold from them.",
  alternates: { canonical: "/data-deletion" },
};

const EMAIL = "admin@retexia.com";

/**
 * Public data deletion instructions. Meta (Facebook Login, WhatsApp) and TikTok ask every
 * app for one: this address is the app's "Data deletion instructions URL". Fixed text on
 * purpose, so it always works, even when the website content can't be loaded.
 */
export default function DataDeletionPage() {
  return (
    <div className="mx-auto flex w-full max-w-[calc(var(--rx-content)_+_2_*_var(--rx-gutter))] flex-col gap-8 px-gutter py-16">
      <header className="flex flex-col gap-3">
        <h1 className="type-display text-ink">Data deletion</h1>
        <p className="type-body-lg text-ink-muted">
          When you connect Facebook, Instagram, WhatsApp or TikTok to a Retexia product (Feeder, MetaFlow, Lingo), we keep an access token and the account and Page IDs you
          chose, so the product can work for you. You can disconnect at any time and ask us to delete that data.
        </p>
      </header>

      <section className="flex flex-col gap-3">
        <h2 className="type-h2 text-ink">1. Disconnect in Retexia</h2>
        <ol className="type-body flex list-decimal flex-col gap-1 pl-5 text-ink-muted">
          <li>Sign in to the product you connected (for example feeder.retexia.com, metaflow.retexia.com or lingo.retexia.com).</li>
          <li>Open Connections.</li>
          <li>Press Disconnect (or Remove number for WhatsApp) and confirm.</li>
        </ol>
        <p className="type-body text-ink-muted">
          Disconnecting deletes the access token straight away. A connection is shared by all your Retexia products, so disconnecting it in one product disconnects it in
          all of them.
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="type-h2 text-ink">2. Remove Retexia from Facebook or TikTok (optional)</h2>
        <ul className="type-body flex list-disc flex-col gap-1 pl-5 text-ink-muted">
          <li>Facebook and Instagram: in Facebook, go to Settings &amp; privacy, then Settings, then Business integrations, and remove Retexia.</li>
          <li>Business portfolio and WhatsApp: in Meta Business Suite, go to Settings, then Integrations (Connected apps), and remove Retexia.</li>
          <li>TikTok: in TikTok Ads Manager or Business Center, remove Retexia from the apps you have authorised.</li>
        </ul>
        <p className="type-body text-ink-muted">This stops Retexia from using the connection even if you can no longer sign in to Retexia.</p>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="type-h2 text-ink">3. Ask us to delete your data</h2>
        <p className="type-body text-ink-muted">
          Email{" "}
          <a href={`mailto:${EMAIL}?subject=Data%20deletion%20request`} className="text-link underline-offset-2 hover:underline">
            {EMAIL}
          </a>{" "}
          from the email on your Retexia account, with the subject &ldquo;Data deletion request&rdquo;. Tell us which accounts or Pages it is about, if you know.
        </p>
        <p className="type-body text-ink-muted">
          We delete the data within 30 days and email you when it&apos;s done. This covers the access tokens, the IDs of your connected accounts, Pages and numbers, and
          everything we read through them (leads, ad results, messages and comments). We keep a short note that the deletion was done, without the data.
        </p>
        <p className="type-body text-ink-muted">
          To close your whole Retexia account instead, see{" "}
          <Link href="/delete-account" className="text-link underline-offset-2 hover:underline">
            Delete your account
          </Link>
          . Our{" "}
          <Link href="/privacy" className="text-link underline-offset-2 hover:underline">
            Privacy Policy
          </Link>{" "}
          explains what we collect and why.
        </p>
      </section>
    </div>
  );
}

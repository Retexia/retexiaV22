import type { Metadata } from "next";
import { A, CompanyBlock, LegalPage, List, Mail, Section, Table } from "@/components/legal/legal";
import { COMPANY } from "@/lib/company";
import { TIKTOK } from "@/lib/permissions";

export const metadata: Metadata = {
  title: "TikTok integration",
  description: "What happens when you connect a TikTok ad account to Retexia Feeder or MetaFlow: the scopes we ask for and why, how the data is kept, and how to disconnect.",
  alternates: { canonical: "/integrations/tiktok" },
};

export default function TiktokIntegrationPage() {
  return (
    <LegalPage
      title="TikTok"
      updated="19 December 2026"
      intro="Feeder and MetaFlow can launch your ads on TikTok as well as Facebook. You connect your TikTok ad account through TikTok's own authorisation window and choose which advertiser accounts to share."
    >
      <Section title="What connecting does">
        <p>
          In Feeder or MetaFlow, open <strong>Connections</strong> and press <strong>Connect with TikTok</strong>. TikTok asks you to sign in and pick your advertiser
          accounts. Retexia can then create the TikTok ads you set up in Autopublish (using TikTok&apos;s Smart+ campaigns), upload their videos and images, and show you
          whether TikTok approved them.
        </p>
        <p>
          <strong>Availability:</strong> TikTok connection opens once TikTok approves our developer app. Until then the button shows &ldquo;Coming soon&rdquo;.
        </p>
      </Section>

      <Section title="Scopes we ask for">
        <Table caption="TikTok scopes used by Feeder and MetaFlow" head={["Scope", "What it gives us", "Why we need it", "Where you see it", "How long we keep it"]} rows={TIKTOK.map((p) => [p.name, p.data, p.why, p.where, p.keep])} />
        <p>We don&apos;t ask for TikTok reporting, lead or comment access.</p>
      </Section>

      <Section title="How the data is kept">
        <List
          items={[
            "The TikTok access token is encrypted in Supabase Vault, used only by our servers, never sent to your browser or written to logs.",
            "Each customer can see only their own connection and ads.",
            "We don't sell your data or share it beyond the service providers in our Privacy Policy.",
          ]}
        />
      </Section>

      <Section title="How to disconnect">
        <p>
          Open <strong>Connections</strong> and press <strong>Disconnect</strong> next to TikTok: the token is deleted straight away. You can also remove Retexia from the
          authorised apps in TikTok Business Center. To have the data deleted, see <A href="/data-deletion">Data deletion</A> or email <Mail to={COMPANY.privacyEmail} />.
        </p>
      </Section>

      <CompanyBlock email={COMPANY.privacyEmail} />
    </LegalPage>
  );
}

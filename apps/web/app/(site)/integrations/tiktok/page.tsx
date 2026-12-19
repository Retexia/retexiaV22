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
        <p>We don&apos;t ask for TikTok Reporting, Lead Management or Ad Comments access.</p>
      </Section>

      <Section title="Instant Forms: we pick a form, we never read leads">
        <p>
          A TikTok lead ad needs an Instant Form. Under Ads Management, Retexia lists the <strong>names of the Instant Forms already in your advertiser account</strong> so
          you can choose which one the new ad uses, and attaches that form to the ad. That is all.
        </p>
        <List
          items={[
            "Retexia never downloads, reads or stores the leads (names, phone numbers or answers) people submit in your TikTok forms.",
            "Retexia doesn't create, change or delete your forms.",
            "To see your TikTok leads, use TikTok Ads Manager or the tools TikTok offers.",
          ]}
        />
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
          In Feeder or MetaFlow open <strong>Connections</strong> and press <strong>Disconnect TikTok</strong>. You can also remove Retexia from the authorised apps in
          TikTok Business Center.
        </p>
      </Section>

      <Section title="What happens to your data when you disconnect">
        <Table
          caption="What happens after Disconnect"
          head={["Data", "What happens"]}
          rows={[
            ["Access token", "Deleted from our encrypted store (Supabase Vault) straight away. We also ask TikTok to revoke it."],
            ["Advertiser ID, the TikTok account your ads show as, and the account details read from TikTok (name, currency, time zone)", "Deleted from your Retexia account straight away."],
            [
              "Your launch history (product, budget, ad text, the TikTok campaign, ad group and ad IDs, and review status)",
              "Kept in Autopublish so you can see what you launched, while your account is open. Deleted within 30 days if you ask us (privacy@retexia.com), or 90 days after your plan ends.",
            ],
            [
              "Videos you uploaded for ads",
              "Deleted from our storage (Cloudflare R2) as soon as TikTok has processed them, and at the latest 7 days after upload, whether or not you disconnect.",
            ],
            [
              "Ads, campaigns and videos already on TikTok",
              "They stay in your TikTok advertiser account, which you control. Disconnecting doesn't pause or delete them; Retexia can no longer reach them.",
            ],
            ["TikTok leads and comments", "Never collected, so there is nothing to delete."],
          ]}
        />
        <p>
          To have everything deleted sooner, see <A href="/data-deletion">Data deletion</A> or email <Mail to={COMPANY.privacyEmail} />.
        </p>
      </Section>

      <CompanyBlock email={COMPANY.privacyEmail} />
    </LegalPage>
  );
}

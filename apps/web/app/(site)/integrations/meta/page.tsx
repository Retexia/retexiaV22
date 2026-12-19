import type { Metadata } from "next";
import { A, CompanyBlock, LegalPage, List, Mail, Section, Table } from "@/components/legal/legal";
import { COMPANY } from "@/lib/company";
import { META_ADS, META_POST, META_WHATSAPP, type Permission } from "@/lib/permissions";

export const metadata: Metadata = {
  title: "Facebook, Instagram and WhatsApp integration",
  description: "What happens when you connect Facebook, Instagram or WhatsApp to Retexia: the permissions we ask for and why, how the data is kept, and how to disconnect.",
  alternates: { canonical: "/integrations/meta" },
};

const HEAD = ["Permission", "What it gives us", "Why we need it", "Where you see it", "How long we keep it"];
const rows = (l: Permission[]) => l.map((p) => [p.name, p.data, p.why, p.where, p.keep]);

export default function MetaIntegrationPage() {
  return (
    <LegalPage
      title="Facebook, Instagram and WhatsApp"
      updated="19 December 2026"
      intro="Retexia connects to Meta through Meta's official sign-in windows. You choose which business, ad accounts, Pages or WhatsApp number to share, and you can disconnect at any time."
    >
      <Section title="What connecting does">
        <List
          items={[
            <>
              <strong>Feeder and MetaFlow</strong>: press <strong>Connect with Facebook</strong> on the Connections page. Meta&apos;s window asks which business portfolio,
              ad accounts and Pages to share. Retexia can then launch the ads you set up, reply to comments on them, read your Instant Form leads, and show your ad results.
            </>,
            <>
              <strong>Post</strong>: press <strong>Continue with Facebook</strong> in Settings → Accounts and pick your Page and its Instagram account. Retexia then publishes
              the posts you approve.
            </>,
            <>
              <strong>Lingo</strong>: press <strong>Connect WhatsApp</strong>. Meta&apos;s sign-up window connects your WhatsApp Business number through the official
              WhatsApp Business Platform (Cloud API), so Lingo can answer your customers.
            </>,
          ]}
        />
        <p>Retexia never sees your Facebook password and never posts, spends or messages for you without the action you set up.</p>
      </Section>

      <Section title="Permissions: Feeder and MetaFlow">
        <Table caption="Meta permissions used by Feeder and MetaFlow" head={HEAD} rows={rows(META_ADS)} />
      </Section>
      <Section title="Permissions: Post">
        <Table caption="Meta permissions used by Post" head={HEAD} rows={rows(META_POST)} />
      </Section>
      <Section title="Permissions: Lingo (WhatsApp)">
        <Table caption="WhatsApp permissions used by Lingo" head={HEAD} rows={rows(META_WHATSAPP)} />
      </Section>

      <Section title="How the data is kept">
        <List
          items={[
            "Access tokens are encrypted in Supabase Vault and used only by our servers. They are never sent to your browser or written to logs.",
            "Each customer can see only their own connections and data (row-level security in our database).",
            "Everything travels over HTTPS.",
            "We don't sell your data or share it with anyone except the service providers listed in our Privacy Policy.",
          ]}
        />
      </Section>

      <Section title="How to disconnect">
        <p>
          In Feeder or MetaFlow open <strong>Connections</strong> and press <strong>Disconnect</strong>; in Post open <strong>Settings → Accounts</strong>; in Lingo open{" "}
          <strong>Connect WhatsApp</strong>. The token is deleted straight away. You can also remove Retexia in Facebook (Settings &amp; privacy → Settings → Business
          integrations). To have the data deleted, see <A href="/data-deletion">Data deletion</A> or email <Mail to={COMPANY.privacyEmail} />.
        </p>
      </Section>

      <CompanyBlock email={COMPANY.privacyEmail} />
    </LegalPage>
  );
}

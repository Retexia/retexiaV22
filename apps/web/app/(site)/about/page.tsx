import type { Metadata } from "next";
import { A, CompanyBlock, LegalPage, List, Section, Table } from "@/components/legal/legal";
import { COMPANY } from "@/lib/company";

export const metadata: Metadata = {
  title: "About Retexia",
  description: "RETEXIA (PVT) LTD (PV 00382666) is a Sri Lankan software company making tools for small and medium businesses that sell through WhatsApp, Facebook, Instagram and TikTok.",
  alternates: { canonical: "/about" },
};

export default function AboutPage() {
  return (
    <LegalPage
      title="About Retexia"
      intro="Retexia makes simple online tools for small and medium businesses in Sri Lanka that sell through WhatsApp, Facebook, Instagram and TikTok."
    >
      <Section title="The company">
        <Table
          caption="Company details"
          head={["", ""]}
          rows={[
            ["Legal name", COMPANY.legalName],
            ["Company number", `${COMPANY.number} (Registrar of Companies, Sri Lanka)`],
            ["Incorporated", COMPANY.incorporated],
            ["Director", COMPANY.director],
            ["Registered address", COMPANY.address],
            ["Phone", COMPANY.phone],
            ["Email", COMPANY.supportEmail],
          ]}
        />
      </Section>

      <Section title="What we make">
        <List
          items={[
            <>
              <strong>Lingo</strong> (lingo.retexia.com) answers a shop&apos;s customers on its WhatsApp Business number, in Sinhala, Singlish, English or Tamil, and takes
              orders. For shops that get many WhatsApp questions.
            </>,
            <>
              <strong>Post</strong> (post.retexia.com) prepares Facebook and Instagram posts and publishes them after the owner approves. For businesses with no time to post.
            </>,
            <>
              <strong>Feeder</strong> (feeder.retexia.com) launches Facebook and TikTok ads, replies to ad comments, turns Instant Form leads into orders and makes courier
              files. For resellers on the Feeder reselling platform.
            </>,
            <>
              <strong>MetaFlow</strong> (metaflow.retexia.com) has the same tools as Feeder for any business with its own products.
            </>,
            <>
              <strong>Plan</strong> is a free goal and task tracker.
            </>,
          ]}
        />
        <p>
          Each tool works only with the accounts a customer connects, and only for that customer. How we handle that data is in our <A href="/privacy">Privacy Policy</A>{" "}
          and on the <A href="/integrations/meta">Meta</A> and <A href="/integrations/tiktok">TikTok</A> integration pages.
        </p>
      </Section>

      <CompanyBlock />
    </LegalPage>
  );
}

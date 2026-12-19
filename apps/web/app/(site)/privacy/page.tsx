import type { Metadata } from "next";
import { A, CompanyBlock, LegalPage, List, Mail, Section, Table } from "@/components/legal/legal";
import { COMPANY } from "@/lib/company";
import { META_ADS, META_POST, META_WHATSAPP, TIKTOK, type Permission } from "@/lib/permissions";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "What Retexia collects, including the data from Facebook, Instagram, WhatsApp and TikTok you connect, why, who we share it with, how long we keep it and how to delete it.",
  alternates: { canonical: "/privacy" },
};

const UPDATED = "19 December 2026";

const rows = (list: Permission[]) => list.map((p) => [p.name, p.data, p.why, p.where, p.keep]);
const HEAD = ["Permission", "What it gives us", "Why we need it", "Where it is used", "How long we keep it"];

/** Fixed text (not edited in Admin), so reviewers and crawlers always get the full policy. */
export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      updated={UPDATED}
      intro="This policy explains what information Retexia collects, including the data from Facebook, Instagram, WhatsApp and TikTok accounts you connect, why we need it, who we share it with, how long we keep it and how to have it deleted."
    >
      <Section id="who" title="1. Who we are">
        <p>
          <strong>{COMPANY.legalName}</strong> (company number {COMPANY.number}, incorporated in Sri Lanka on {COMPANY.incorporated}), of {COMPANY.address}, runs
          retexia.com and the Retexia products Lingo, Post, Feeder, MetaFlow and Plan. We are the controller of the personal data described here. &ldquo;Retexia&rdquo;,
          &ldquo;we&rdquo; and &ldquo;us&rdquo; mean this company.
        </p>
        <p>
          For anything about your data, email <Mail to={COMPANY.privacyEmail} /> or call {COMPANY.phone}.
        </p>
        <p>
          When your own customers write to you, or fill in your lead forms, and our products handle that for you, you decide why their data is used and we process it on
          your behalf.
        </p>
      </Section>

      <Section id="collect" title="2. What we collect">
        <List
          items={[
            <>
              <strong>Account details:</strong> your name, email address, phone and WhatsApp numbers, and your password, which is stored only in encrypted (hashed) form.
            </>,
            <>
              <strong>Business details:</strong> your business name, the answers you give when you order, your products, prices, logo and brand settings.
            </>,
            <>
              <strong>Connected accounts:</strong> when you connect Facebook, Instagram, WhatsApp or TikTok, the access token and the data listed in sections 3 to 6.
            </>,
            <>
              <strong>Messages you send us:</strong> through the contact form, email or WhatsApp.
            </>,
            <>
              <strong>Payment records:</strong> see section 9.
            </>,
            <>
              <strong>Usage data:</strong> basic technical data, such as browser type, IP address and the pages and actions used, to keep the service working and secure.
            </>,
          ]}
        />
      </Section>

      <Section id="meta" title="3. Facebook and Instagram data (Feeder and MetaFlow)">
        <p>
          When you press <strong>Connect with Facebook</strong> in Feeder or MetaFlow, Meta asks you which business portfolio, ad accounts and Pages to share with Retexia,
          and for the permissions below. We use each one only for the feature named, only for the accounts you picked, and only while you are connected.
        </p>
        <Table caption="Meta permissions used by Feeder and MetaFlow" head={HEAD} rows={rows(META_ADS)} />
      </Section>

      <Section id="post" title="4. Facebook and Instagram data (Post)">
        <Table caption="Meta permissions used by Post" head={HEAD} rows={rows(META_POST)} />
      </Section>

      <Section id="whatsapp" title="5. WhatsApp Business data (Lingo)">
        <p>
          Lingo connects to your WhatsApp Business number only through Meta&apos;s official WhatsApp Business Platform (Cloud API), using Meta&apos;s Embedded Signup.
          Messages are exchanged between Meta and our servers over encrypted connections.
        </p>
        <Table caption="WhatsApp permissions used by Lingo" head={HEAD} rows={rows(META_WHATSAPP)} />
      </Section>

      <Section id="tiktok" title="6. TikTok data (Feeder and MetaFlow)">
        <p>
          When you press <strong>Connect with TikTok</strong>, TikTok asks you which advertiser accounts to authorise. We ask only for the scopes below. We do not read
          TikTok reports, lead downloads or comments.
        </p>
        <Table caption="TikTok scopes used by Feeder and MetaFlow" head={["Scope", "What it gives us", "Why we need it", "Where it is used", "How long we keep it"]} rows={rows(TIKTOK)} />
      </Section>

      <Section id="security" title="7. How we store and protect it">
        <List
          items={[
            <>
              <strong>Access tokens</strong> for connected accounts are encrypted at rest in Supabase Vault. Only our servers can read them; they are never sent to your
              browser or written to logs.
            </>,
            <>
              <strong>Each customer sees only their own data.</strong> Our database enforces this with row-level security on every table that holds customer data.
            </>,
            <>
              <strong>Encrypted in transit:</strong> every page, app and API call uses HTTPS (TLS).
            </>,
            <>
              <strong>Who on our team can see what:</strong> only the director and named team members with a staff role can open customer records, and only to give support
              or meet a legal duty. Opening a customer&apos;s product as them (support mode) needs a reason, is time-limited and is recorded. Nobody on our team can read a
              stored access token.
            </>,
            <>No system is perfectly safe. If something happens to your data that could harm you, we will tell you.</>,
          ]}
        />
      </Section>

      <Section id="processors" title="8. Who we share it with (sub-processors)">
        <p>We do not sell your data, and we do not share data from your connected accounts with anyone except the companies below, each only for its part:</p>
        <Table
          caption="Sub-processors"
          head={["Company", "What they do for us", "Where"]}
          rows={[
            ["Supabase", "Database, sign-in and file storage (including Vault for tokens)", "Singapore"],
            ["Vercel", "Hosting of retexia.com and the product panels", "Global edge network"],
            ["OVHcloud", "The server that runs our automations (n8n) and, until it is retired, the WhatsApp gateway for our own notifications", "Singapore"],
            ["Cloudflare (R2)", "Storage of the videos and images you upload for ads", "Global"],
            ["Resend", "The emails we send you", "Asia-Pacific (Tokyo)"],
            ["PayHere", "Card payments and refunds", "Sri Lanka"],
            ["OpenAI", "AI that helps write posts, replies and ad suggestions", "United States"],
            ["Google", "Sign in with Google, and Gemini AI that helps write replies", "Global"],
            ["Expo", "Notifications to the Retexia mobile app", "United States"],
            ["Meta Platforms", "Facebook, Instagram and WhatsApp, for the accounts you connect", "Global"],
            ["TikTok", "TikTok ads, for the accounts you connect", "Global"],
          ]}
        />
        <p>We may also share information when the law requires it.</p>
      </Section>

      <Section id="payments" title="9. Payment data">
        <p>
          Card payments are handled by PayHere in its own secure window; PayHere is PCI DSS compliant. We store only a payment reference, the amount, the date and whether it
          worked, never your card number. For bank transfers we store the slip you upload.
        </p>
      </Section>

      <Section id="why" title="10. Why we use it, and our legal basis">
        <List
          items={[
            <>
              <strong>To provide the service you ordered</strong> (our contract with you).
            </>,
            <>
              <strong>To keep the service secure and improve it</strong> (our legitimate interest).
            </>,
            <>
              <strong>To meet legal duties</strong>, such as tax and accounting records.
            </>,
            <>
              <strong>With your consent:</strong> the accounts you choose to connect, and product news. You can withdraw consent at any time by disconnecting or
              unsubscribing.
            </>,
          ]}
        />
      </Section>

      <Section id="retention" title="11. How long we keep it, and deletion">
        <List
          items={[
            <>
              <strong>When you disconnect an account</strong> (Connections → Disconnect): we delete its access token at once and, where the platform allows, revoke
              Retexia&apos;s access with Meta or TikTok.
            </>,
            <>
              <strong>When you ask us to delete data</strong> (see <A href="/data-deletion">Data deletion</A>): we delete it within 30 days and confirm by email.
            </>,
            <>
              <strong>When a service ends or you close your account:</strong> chats, leads, ad results and other product data are deleted within 90 days, or sooner if
              you ask.
            </>,
            <>
              <strong>Account, order and payment records:</strong> kept while your account is open and afterwards as long as the law requires (for example, for tax).
            </>,
          ]}
        />
      </Section>

      <Section id="rights" title="12. Your rights">
        <p>Under Sri Lanka&apos;s Personal Data Protection Act, No. 9 of 2022, you can ask us to:</p>
        <List items={["give you a copy of your personal data;", "correct or complete it;", "delete it;", "stop using it where we rely on your consent or our legitimate interest;", "have a person review a decision made only by a computer."]} />
        <p>
          Email <Mail to={COMPANY.privacyEmail} /> from the address on your account and say what you need. It is free, and we reply within 30 days. If you are not happy
          with our answer, you can complain to the Data Protection Authority of Sri Lanka. If you are a customer of a business that uses Retexia, please ask that business
          first; we help them with your request.
        </p>
      </Section>

      <Section id="children" title="13. Children">
        <p>Retexia is for businesses. It is not for anyone under 18, and we do not knowingly collect their data.</p>
      </Section>

      <Section id="cookies" title="14. Cookies">
        <p>
          We use only the cookies the service needs: they keep you signed in and protect connect requests from forgery. Your browser also remembers your light or dark theme
          and an order you have not finished. We don&apos;t use advertising or tracking cookies. PayHere may set its own cookies when you pay.
        </p>
      </Section>

      <Section id="changes" title="15. Changes to this policy">
        <p>If we change this policy in a way that matters, we tell you by email or on this page before the change takes effect. The date at the top shows the latest version.</p>
      </Section>

      <CompanyBlock email={COMPANY.privacyEmail} />
    </LegalPage>
  );
}

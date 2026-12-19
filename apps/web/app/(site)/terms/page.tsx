import type { Metadata } from "next";
import { A, CompanyBlock, LegalPage, List, Mail, Section } from "@/components/legal/legal";
import { COMPANY } from "@/lib/company";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: "The agreement between your business and RETEXIA (PVT) LTD for retexia.com and the Retexia products: billing through PayHere, platform rules, acceptable use, liability and Sri Lankan law.",
  alternates: { canonical: "/terms" },
};

/** Fixed text (not edited in Admin), so reviewers and crawlers always get the full terms. */
export default function TermsPage() {
  return (
    <LegalPage
      title="Terms of Service"
      updated="19 December 2026"
      intro={
        <>
          These terms are the agreement between your business and us when you use retexia.com or any Retexia product. By creating an account or placing an order, you agree
          to them, to our <A href="/refund-policy">Refund &amp; Cancellation Policy</A> and to our <A href="/privacy">Privacy Policy</A>.
        </>
      }
    >
      <Section title="1. Who we are">
        <p>
          {COMPANY.legalName} is a private limited company incorporated in Sri Lanka under the Companies Act No. 7 of 2007 on {COMPANY.incorporated}, company number{" "}
          {COMPANY.number}, with its registered office at {COMPANY.address}. &ldquo;Retexia&rdquo;, &ldquo;we&rdquo; and &ldquo;us&rdquo; mean this company; &ldquo;you&rdquo;
          means the business that uses our services and the person acting for it.
        </p>
      </Section>

      <Section title="2. The services">
        <List
          items={[
            <>
              <strong>Retexia Lingo</strong> answers your customers on your WhatsApp Business number, through Meta&apos;s official WhatsApp Business Platform.
            </>,
            <>
              <strong>Retexia Post</strong> prepares and publishes your Facebook and Instagram posts after you approve them.
            </>,
            <>
              <strong>Retexia Feeder</strong> launches ads, answers comments, turns Instant Form leads into orders and makes courier files, for Feeder resellers.
            </>,
            <>
              <strong>Retexia MetaFlow</strong> has the same tools for any business, with its own products.
            </>,
            <>
              <strong>Retexia Plan</strong> is a free goal and task tracker.
            </>,
          ]}
        />
        <p>
          Each product page says what each plan includes and its limits. Some tools use artificial intelligence to write replies, posts and suggestions. It can make
          mistakes, so check what matters before you approve it.
        </p>
      </Section>

      <Section title="3. Who can use Retexia">
        <p>
          Retexia is for businesses. You must be at least 18 and allowed to act for the business you sign up. Give us correct details and keep them up to date. Keep your
          password safe; you are responsible for what happens in your account, so tell us straight away if you think someone else has used it.
        </p>
      </Section>

      <Section title="4. Facebook, Instagram, WhatsApp and TikTok">
        <p>Our products work with accounts you connect from Meta (Facebook, Instagram, WhatsApp) and TikTok. When you connect them, you agree that:</p>
        <List
          items={[
            "you follow Meta's Terms, Meta's Advertising Standards and Commerce Policies, the WhatsApp Business Terms and Business Messaging Policy, and TikTok's Terms of Service and Advertising Policies;",
            "you are responsible for your ads, posts, lead forms, products and the messages sent for your business, including that they are true, legal and that you have the right to use them;",
            "you only message people who have agreed to hear from you, and you honour opt-outs;",
            "Meta and TikTok may review, reject or limit your ads or accounts under their own rules. We don't control their decisions and can't promise an ad will be approved.",
          ]}
        />
        <p>
          You can disconnect any account at any time in the product&apos;s Connections page. See <A href="/data-deletion">Data deletion</A> for what happens to the data.
        </p>
      </Section>

      <Section title="5. Acceptable use">
        <p>You agree not to use Retexia to:</p>
        <List
          items={[
            "send spam or unwanted messages;",
            "sell or advertise anything that is illegal in Sri Lanka or not allowed by the platform you use, such as weapons, drugs, counterfeit goods or misleading health claims;",
            "mislead, harass or discriminate against people, or collect their data without a lawful reason;",
            "use content you have no right to use;",
            "try to break into, copy, overload or get around the limits of our systems or the platforms we connect to.",
          ]}
        />
        <p>You keep ownership of your business information, products, content and messages, and allow us to use them only to provide the service to you.</p>
      </Section>

      <Section title="6. Subscriptions and billing">
        <List
          items={[
            "Prices are in Sri Lankan rupees (LKR), shown on each product page and in the order summary before you order. You pay in advance, monthly or yearly.",
            "Plans renew at the end of each billing period at your plan's price until you cancel. If you pay by card, your saved card is charged for each renewal; if you pay by bank transfer, you make each payment yourself.",
            "Card payments are processed by PayHere (PayHere (Pvt) Ltd), a Sri Lankan payment gateway, in its secure window. We never see or store your card number.",
            "Lingo plans have a one-time setup fee, charged with the first payment. Fees that Meta charges for WhatsApp messages are billed at cost, as explained on the Lingo page.",
            "Feeder and MetaFlow plans start with a 14-day free trial, once per plan. We don't ask for a card, and the trial does not turn into a paid plan by itself.",
            "We tell you at least 30 days before we change your plan's price. If you don't agree, you can cancel before the change.",
          ]}
        />
      </Section>

      <Section title="7. Cancelling and refunds">
        <p>
          You can cancel at any time from your Retexia account (open the order and press Cancel subscription) or by emailing <Mail to={COMPANY.supportEmail} />. You keep
          access until the end of the period you paid for and are not charged again. Refunds are explained in our <A href="/refund-policy">Refund &amp; Cancellation Policy</A>.
        </p>
      </Section>

      <Section title="8. Suspension and termination">
        <p>
          If a renewal payment is 7 days late, we may pause your plan until it is paid. We may suspend or end a service that is used against these terms or the platform
          rules in section 4, or that puts other people or our systems at risk; where we can, we tell you first so you can put it right. You may stop using Retexia and close
          your account at any time. When a service ends, your data is handled as described in our Privacy Policy.
        </p>
      </Section>

      <Section title="9. Other companies' platforms">
        <p>
          We don&apos;t control Meta, WhatsApp, Instagram, TikTok, Google or PayHere. We are not responsible when they have an outage, change how they work, or limit or close
          your account, Page, number or ad account.
        </p>
      </Section>

      <Section title="10. Liability">
        <p>
          We work hard to keep every product running, but we can&apos;t promise it will never be interrupted or error-free. As far as the law allows, our total liability to
          you for any claim is limited to the amount you paid us in the three months before it arose, and we are not liable for lost profits, lost sales, ad spend or
          indirect losses. Nothing in these terms limits liability that cannot be limited by law.
        </p>
      </Section>

      <Section title="11. Governing law">
        <p>These terms are governed by the laws of Sri Lanka. Any dispute is decided by the courts of Colombo, Sri Lanka.</p>
      </Section>

      <Section title="12. Changes to these terms">
        <p>If a change matters, we tell you by email or on this page before it takes effect. The date at the top shows the latest version.</p>
      </Section>

      <CompanyBlock />
    </LegalPage>
  );
}

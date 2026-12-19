import type { Metadata } from "next";
import { A, LegalPage, Mail } from "@/components/legal/legal";
import { COMPANY } from "@/lib/company";

export const metadata: Metadata = { title: "Connection not finished", robots: { index: false, follow: false } };

/** A sign-in callback that didn't come from a Retexia product (or the link expired). */
export default function ConnectErrorPage() {
  return (
    <LegalPage
      title="Connection not finished"
      intro={
        <>
          This sign-in link has expired or didn&apos;t start in a Retexia product, so nothing was connected. Open the product again (for example feeder.retexia.com) and press
          Connect once more. Need help? Email <Mail to={COMPANY.supportEmail} /> or read <A href="/help">Help</A>.
        </>
      }
    >
      <span />
    </LegalPage>
  );
}

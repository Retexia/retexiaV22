import { Alert, Card } from "@retexia/ui";
import { PageHeader } from "@retexia/ui/admin";
import { WhatsAppConnect } from "@/components/lingo/whatsapp-connect";
import { connectionState } from "@/lib/lingo/evolution";
import { requireLingoPage } from "@/lib/lingo/session";

export const metadata = { title: "Connect WhatsApp" };

/**
 * The old way of linking (QR code / pairing code through Linked devices) is kept in the code but
 * switched off: LINGO_QR_LINK=on brings it back. Lingo connects only through Meta's official
 * WhatsApp Business Platform (Embedded Signup); until that opens, the button says "Coming soon".
 */
const qrLinkOn = () => process.env.LINGO_QR_LINK?.trim() === "on";

function ComingSoon({ welcome }: { welcome: boolean }) {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={welcome ? "Last step: connect WhatsApp" : "Connect WhatsApp"} description="Lingo answers from your own WhatsApp Business number, through Meta's official WhatsApp Business Platform." />
      <Card className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <span aria-disabled="true" className="inline-flex min-h-10 cursor-not-allowed items-center rounded-md bg-[#25D366] px-4 type-label font-medium text-white opacity-60">
            Connect WhatsApp
          </span>
          <span className="type-small text-ink-muted">Coming soon: it opens once Meta approves Retexia&apos;s app. Our team will help you connect your number.</span>
        </div>
        <p className="type-small text-ink-muted">
          When it opens, Meta&apos;s own sign-up window connects your number; Retexia never sees your Facebook password. Details:{" "}
          <a className="text-link" href="https://www.retexia.com/integrations/meta">
            Meta integration
          </a>
          .
        </p>
      </Card>
      {welcome ? (
        <Alert tone="info" title="While you wait">
          Add your products and business details so Lingo can answer prices, delivery and opening hours.
        </Alert>
      ) : null}
    </div>
  );
}

export default async function ConnectPage({ searchParams }: { searchParams: Promise<{ welcome?: string }> }) {
  const [{ tenant, db }, sp] = await Promise.all([requireLingoPage("/connect"), searchParams]);
  if (!qrLinkOn()) return <ComingSoon welcome={sp.welcome === "1"} />;
  const { data: c } = await db.from("lingo_users").select("evolution_base_url, evolution_instance, evolution_apikey").eq("id", tenant.id).single();
  const state = c ? await connectionState(c.evolution_base_url, c.evolution_instance, c.evolution_apikey) : "unknown";
  const welcome = sp.welcome === "1";
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={welcome ? "Last step: link your WhatsApp" : "WhatsApp connection"} description="Lingo answers from your own business number, through WhatsApp's Linked devices." />
      {welcome ? (
        <Alert tone="info" title="While you're here">
          After linking, add your products and business details so Lingo can answer prices, delivery and opening hours.
        </Alert>
      ) : null}
      <WhatsAppConnect initialState={state} number={tenant.owner_phone ?? ""} onboarding={welcome} />
      <Alert tone="info" title="Good to know">
        Keep the phone online now and then: WhatsApp unlinks devices after about 14 days without the phone connecting. You can keep using WhatsApp on the phone as usual; Lingo only answers new customer messages.
      </Alert>
    </div>
  );
}

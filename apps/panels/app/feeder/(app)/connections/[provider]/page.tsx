import { Card } from "@retexia/ui";
import { PageHeader } from "@retexia/ui/admin";
import { notFound } from "next/navigation";
import { requireSharedPage } from "@/lib/feeder/shared";

export const metadata = { title: "Connect" };

const COPY = {
  facebook: {
    title: "Connect with Facebook",
    brand: "Facebook",
    lead: "Meta will ask you which business portfolio, ad accounts and Pages to share with Retexia. You can change or remove this access at any time.",
    can: [
      "Launch the ads you set up in Autopublish on the ad accounts you choose (ads_management, business_management, pages_manage_ads).",
      "Show your ad results and spend in Scale (ads_read).",
      "Read the leads from your Instant Forms in Bulk create and Lead quality (leads_retrieval).",
      "Read comments on your ads and Page posts, and reply to or hide them in Auto comment (pages_read_engagement, pages_read_user_content, pages_manage_engagement, pages_messaging).",
      "List your Pages so you can pick one (pages_show_list).",
    ],
    cannot: "Retexia never sees your Facebook password, and never posts, spends or messages except for the actions you set up.",
    info: "https://www.retexia.com/integrations/meta",
    start: "/api/connect/facebook/start",
    button: "Continue to Facebook",
  },
  tiktok: {
    title: "Connect with TikTok",
    brand: "TikTok",
    lead: "TikTok will ask you to sign in to TikTok for Business and choose which advertiser accounts to share with Retexia.",
    can: [
      "See your advertiser accounts' names, currency and time zone (Ad Account Management).",
      "Create and update the TikTok ads you set up in Autopublish, as Smart+ campaigns (Ads Management).",
      "Upload the videos and images for those ads (Creative Management).",
    ],
    cannot: "Retexia doesn't read TikTok reports, leads or comments, and never spends except for the ads you launch.",
    info: "https://www.retexia.com/integrations/tiktok",
    start: "/api/connect/tiktok/start",
    button: "Continue to TikTok",
  },
} as const;

/** Before Meta's or TikTok's window: what Retexia will be able to do, and why. */
export default async function ConnectIntroPage({ params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params;
  if (provider !== "facebook" && provider !== "tiktok") notFound();
  await requireSharedPage("/connections");
  const c = COPY[provider];
  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <PageHeader title={c.title} description={c.lead} />
      <Card className="flex flex-col gap-4">
        <h2 className="type-h3 text-ink">Retexia will be able to</h2>
        <ul className="flex list-disc flex-col gap-1.5 pl-5 type-small text-ink">
          {c.can.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
        <p className="type-small text-ink-muted">{c.cannot}</p>
        <p className="type-small text-ink-muted">
          The access token is kept encrypted and is never shown in your browser. Disconnect any time in Connections. Details:{" "}
          <a className="text-link" href={c.info}>
            {c.brand} integration
          </a>
          .
        </p>
        <div className="flex flex-wrap items-center gap-3">
          {/* A plain link: the route sends the browser on to the sign-in window. */}
          <a
            href={c.start}
            className={
              provider === "facebook"
                ? "inline-flex min-h-10 items-center gap-2 rounded-md bg-[#1877F2] px-4 type-label font-medium text-white hover:bg-[#166FE5] focus-visible:focus-ring"
                : "inline-flex min-h-10 items-center gap-2 rounded-md bg-black px-4 type-label font-medium text-white hover:bg-neutral-800 focus-visible:focus-ring"
            }
          >
            {c.button}
          </a>
          <a href="/connections" className="type-label text-ink-muted hover:text-ink">
            Cancel
          </a>
        </div>
      </Card>
    </div>
  );
}

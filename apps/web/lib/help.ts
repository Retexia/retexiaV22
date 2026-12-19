/** Help centre articles (www.retexia.com/help). Plain steps that match the product screens. */
export type HelpArticle = { slug: string; title: string; summary: string; steps: { title: string; items: string[] }[]; links?: { label: string; href: string }[] };

export const HELP: HelpArticle[] = [
  {
    slug: "connect-facebook",
    title: "How to connect your Facebook Page and ad account",
    summary: "Connect Facebook once in Feeder or MetaFlow; both products then use the same connection.",
    steps: [
      {
        title: "Before you start",
        items: [
          "You need admin access to your Meta business portfolio, the ad accounts you want to use, and the Facebook Page your ads run from.",
          "Feeder and MetaFlow share one connection, so you only connect once.",
        ],
      },
      {
        title: "Connect",
        items: [
          "Sign in at feeder.retexia.com (or metaflow.retexia.com) and open Connections.",
          "Press Connect with Facebook. A short screen explains what Retexia will be able to do, with a link to the Meta integration page. Press Continue to Facebook.",
          "In Meta's window, sign in if asked, choose your business portfolio, then tick the ad accounts and Pages to share. Leave every permission switched on; each one is explained on the Meta integration page.",
          "Press Save (or Confirm). Meta sends you back to Connections, which now shows Connected, your business, and the ad accounts and Pages you shared, with the date.",
        ],
      },
      {
        title: "If something goes wrong",
        items: [
          "If you press Cancel or Not now, nothing is connected and Connections offers Try again.",
          "If you switch off a permission, Connections lists the feature that won't work and offers Connect again.",
          "If the connection expires or you change your Facebook password, Connections shows Needs attention; press Connect with Facebook again.",
        ],
      },
    ],
    links: [
      { label: "Meta integration: permissions and why", href: "/integrations/meta" },
      { label: "Disconnect and delete your data", href: "/help/disconnect-and-delete" },
    ],
  },
  {
    slug: "connect-whatsapp",
    title: "How to connect WhatsApp",
    summary: "Lingo connects to your WhatsApp Business number only through Meta's official WhatsApp Business Platform.",
    steps: [
      {
        title: "Availability",
        items: [
          "Connect WhatsApp opens in Lingo as soon as Meta approves Retexia's app. Until then the button shows Coming soon, and our team helps you set up by phone.",
        ],
      },
      {
        title: "Connect",
        items: [
          "Sign in at lingo.retexia.com and open Connect WhatsApp.",
          "Press Connect WhatsApp. A short screen explains what Lingo will be able to do. Press Continue to Facebook.",
          "In Meta's sign-up window, choose or create your business portfolio and WhatsApp Business account, then add your number and verify it with the code Meta sends by SMS or call.",
          "When Meta's window closes, Lingo shows the connected number and its display name.",
        ],
      },
      {
        title: "Good to know",
        items: [
          "A number that is connected to the WhatsApp Business Platform can't also be used in the WhatsApp Business app at the same time, unless Meta offers coexistence for your number.",
          "Meta charges for some conversations. The Lingo page explains the costs.",
        ],
      },
    ],
    links: [{ label: "Meta integration: WhatsApp permissions", href: "/integrations/meta" }],
  },
  {
    slug: "connect-tiktok",
    title: "How to connect your TikTok ad account",
    summary: "Feeder and MetaFlow can launch your ads on TikTok through TikTok's own authorisation window.",
    steps: [
      {
        title: "Availability",
        items: ["Connect with TikTok opens once TikTok approves Retexia's developer app. Until then the button shows Coming soon."],
      },
      {
        title: "Connect",
        items: [
          "Sign in at feeder.retexia.com (or metaflow.retexia.com) and open Connections.",
          "Press Connect with TikTok, read what Retexia will be able to do, and press Continue to TikTok.",
          "Sign in to TikTok for Business, tick the advertiser accounts to share, and press Confirm.",
          "TikTok sends you back to Connections, which shows Connected and the advertiser account in use.",
        ],
      },
    ],
    links: [{ label: "TikTok integration: scopes and why", href: "/integrations/tiktok" }],
  },
  {
    slug: "disconnect-and-delete",
    title: "How to disconnect an account and delete your data",
    summary: "Disconnect in the product, remove Retexia in Facebook or TikTok, or email us.",
    steps: [
      {
        title: "Disconnect in Retexia",
        items: [
          "Feeder or MetaFlow: Connections → Disconnect next to Facebook or TikTok.",
          "Lingo: Connect WhatsApp → Disconnect.",
          "Post: Settings → Accounts → Disconnect.",
          "The access token is deleted at once and Retexia's access is revoked with the platform where it allows that. A connection is shared by your Retexia products, so this disconnects it everywhere.",
        ],
      },
      {
        title: "Remove Retexia in Facebook or TikTok",
        items: [
          "Facebook: Settings & privacy → Settings → Business integrations → remove Retexia. You get a confirmation code you can check on our deletion status page.",
          "TikTok: Business Center → authorised apps → remove Retexia.",
        ],
      },
      {
        title: "Ask us to delete everything",
        items: [
          "Email privacy@retexia.com from your account's email with the subject Data deletion request. We delete the data within 30 days and confirm by email.",
          "To close your whole Retexia account, see Delete your account.",
        ],
      },
    ],
    links: [
      { label: "Data deletion", href: "/data-deletion" },
      { label: "Deletion status", href: "/data-deletion/status" },
      { label: "Delete your account", href: "/delete-account" },
    ],
  },
  {
    slug: "billing-and-cancellation",
    title: "How billing and cancellation work",
    summary: "Prices in LKR, paid in advance; cancel any time and keep access to the end of the period you paid for.",
    steps: [
      {
        title: "Paying",
        items: [
          "Choose a plan on its product page. The order summary shows the full price before you sign in or pay.",
          "Pay by bank transfer and upload the slip, or by card through PayHere when card payment is on. We never see or store your card number.",
          "Feeder and MetaFlow plans start with a free 14-day trial, once per plan, with no card.",
        ],
      },
      {
        title: "Renewals",
        items: [
          "Plans renew at the end of each month or year at your plan's price. We email you before a renewal is due.",
          "If a renewal is 7 days late, the plan may be paused until it's paid.",
        ],
      },
      {
        title: "Cancelling and refunds",
        items: [
          "Open your order at retexia.com/account and press Cancel subscription, or email support@retexia.com.",
          "You keep access to the end of the period you paid for and aren't charged again.",
          "Refunds are explained in the Refund & Cancellation Policy.",
        ],
      },
    ],
    links: [
      { label: "Refund & Cancellation Policy", href: "/refund-policy" },
      { label: "Terms of Service", href: "/terms" },
    ],
  },
];

export const helpArticle = (slug: string) => HELP.find((a) => a.slug === slug) ?? null;

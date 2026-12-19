/**
 * Every Meta permission and TikTok scope Retexia asks for, what it gives us, why, where
 * it is used and how long we keep what it gives. One list for the Privacy Policy, the
 * integration pages and docs/PERMISSIONS.md: if a permission is not here, we don't ask for it.
 */
export type Permission = { name: string; data: string; why: string; where: string; keep: string };

const UNTIL_DISCONNECT = "Token: until you disconnect. Data: while your account is open, deleted within 30 days of a deletion request or 90 days after the service ends.";

/** Feeder and MetaFlow: "Connect with Facebook" (Facebook Login for Business). */
export const META_ADS: Permission[] = [
  {
    name: "business_management",
    data: "The business portfolios you choose, and the ad accounts and Pages in them.",
    why: "To show you which ad accounts and Pages you can use, and to connect the ones you pick.",
    where: "Feeder and MetaFlow → Connections",
    keep: UNTIL_DISCONNECT,
  },
  {
    name: "ads_management",
    data: "Create and change campaigns, ad sets, ads and lead forms in the ad accounts you pick; send lead results to your dataset.",
    why: "Autopublish creates your campaigns when you press Launch; Scale pauses or changes budgets when you approve it; Lead quality sends each lead's result to Meta.",
    where: "Autopublish → Launch; Scale → Actions; Scale → Lead quality",
    keep: UNTIL_DISCONNECT,
  },
  {
    name: "ads_read",
    data: "Results of your campaigns, ad sets and ads: spend, reach, clicks, leads and cost per result.",
    why: "To show your results and suggest what to change.",
    where: "Scale → Overview and Lead quality → Results",
    keep: UNTIL_DISCONNECT,
  },
  {
    name: "pages_show_list",
    data: "The list of Facebook Pages you manage.",
    why: "So you can pick the Page your ads, lead forms and comment replies use.",
    where: "Connections; Autopublish → Page",
    keep: UNTIL_DISCONNECT,
  },
  {
    name: "pages_manage_ads",
    data: "Create ads and Instant Forms for your Page.",
    why: "Autopublish makes a new Instant Form for a product and runs ads for the Page you pick.",
    where: "Autopublish → New form for this product",
    keep: UNTIL_DISCONNECT,
  },
  {
    name: "pages_read_engagement",
    data: "Your Page's name, picture, posts and Instant Forms.",
    why: "To list your Instant Forms and match each one to a product.",
    where: "Bulk create → Forms; Autopublish → Form",
    keep: UNTIL_DISCONNECT,
  },
  {
    name: "leads_retrieval",
    data: "The answers people give in your Instant Forms (name, phone, address and your questions).",
    why: "Bulk create turns new leads into orders for your courier file; Lead quality matches your orders to leads.",
    where: "Bulk create → Facebook leads; Scale → Lead quality",
    keep: "Token: until you disconnect. Leads: kept in your orders while your account is open; phones and names are never stored by Lead quality.",
  },
  {
    name: "pages_read_user_content",
    data: "Comments people leave on your Page's posts and ads.",
    why: "Auto comment reads new comments so it can answer them.",
    where: "Auto comment → Activity",
    keep: UNTIL_DISCONNECT,
  },
  {
    name: "pages_manage_engagement",
    data: "Reply to or hide comments on your Page.",
    why: "Auto comment posts the reply you set up and hides comments you choose to hide.",
    where: "Auto comment → Settings and Activity",
    keep: UNTIL_DISCONNECT,
  },
  {
    name: "pages_messaging",
    data: "Send one private reply to a person who commented.",
    why: "Auto comment can answer a comment in Messenger when you switch on private replies.",
    where: "Auto comment → Settings → Private reply",
    keep: UNTIL_DISCONNECT,
  },
];

/** Post: "Continue with Facebook" for publishing to Pages and Instagram. */
export const META_POST: Permission[] = [
  { name: "pages_show_list", data: "The list of Facebook Pages you manage.", why: "So you can pick the Page Post publishes to.", where: "Post → Connect Facebook & Instagram", keep: UNTIL_DISCONNECT },
  { name: "pages_read_engagement", data: "Your Page's name and picture, and the Instagram account linked to it.", why: "To show which Page and Instagram account are connected.", where: "Post → Settings → Accounts", keep: UNTIL_DISCONNECT },
  { name: "pages_manage_posts", data: "Publish and delete posts on your Page.", why: "Post publishes the posts you approve, at the time you choose.", where: "Post → Playlist → Approve", keep: UNTIL_DISCONNECT },
  { name: "instagram_basic", data: "Your Instagram business account's name and picture.", why: "To show which Instagram account Post publishes to.", where: "Post → Settings → Accounts", keep: UNTIL_DISCONNECT },
  { name: "instagram_content_publish", data: "Publish posts and stories to your Instagram business account.", why: "Post publishes the posts you approve to Instagram.", where: "Post → Playlist → Approve", keep: UNTIL_DISCONNECT },
];

/** Lingo: "Connect WhatsApp" (WhatsApp Embedded Signup, official Cloud API). */
export const META_WHATSAPP: Permission[] = [
  {
    name: "whatsapp_business_management",
    data: "Your WhatsApp Business account, its phone number and message templates.",
    why: "To connect the number you choose to Lingo and set up its webhook.",
    where: "Lingo → Connect WhatsApp",
    keep: UNTIL_DISCONNECT,
  },
  {
    name: "whatsapp_business_messaging",
    data: "Messages your customers send to your WhatsApp number, and Lingo's replies.",
    why: "Lingo answers your customers and takes their orders on your number.",
    where: "Lingo → Chats",
    keep: "Token: until you disconnect. Chats: while your account is open, deleted within 30 days of a deletion request or 90 days after the service ends.",
  },
  {
    name: "business_management",
    data: "The business portfolio that owns your WhatsApp account.",
    why: "Meta needs it to share your WhatsApp account with Lingo during sign-up.",
    where: "Lingo → Connect WhatsApp",
    keep: UNTIL_DISCONNECT,
  },
];

/** Feeder and MetaFlow: "Connect with TikTok" (TikTok API for Business). */
export const TIKTOK: Permission[] = [
  {
    name: "Ad Account Management",
    data: "The advertiser accounts you authorise: name, currency, time zone and status.",
    why: "To show which TikTok ad accounts are connected and launch ads in the one you pick.",
    where: "Feeder and MetaFlow → Connections → TikTok",
    keep: UNTIL_DISCONNECT,
  },
  {
    name: "Ads Management",
    data: "Create and read Smart+ campaigns, ad groups and ads; list your TikTok identities and the names of your existing Instant Forms.",
    why: "Autopublish creates your TikTok campaign when you press Launch and shows its review status. The form list only lets you pick an existing Instant Form for the ad; Retexia never downloads or reads the leads people submit.",
    where: "Autopublish → Launch (TikTok)",
    keep: UNTIL_DISCONNECT,
  },
  {
    name: "Creative Management",
    data: "Upload the videos and images you choose for your ads.",
    why: "Autopublish uploads your ad video to TikTok before creating the ad.",
    where: "Autopublish → Launch (TikTok)",
    keep: "Videos: deleted from our storage once TikTok has processed them, at the latest after 7 days. Token: until you disconnect.",
  },
];

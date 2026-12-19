# Permissions Retexia asks for

One Meta app (owned by the Retexia business portfolio) and one TikTok developer app serve every product.
The public version of this list is in the Privacy Policy and on www.retexia.com/integrations/meta and /integrations/tiktok;
all three read from `apps/web/lib/permissions.ts`, so update that file and this one together.

Last checked: 19 December 2026.

## Meta: Feeder and MetaFlow (Connect with Facebook, Facebook Login for Business)

Connection: `apps/panels/app/api/connect/facebook/start` → Meta → `www.retexia.com/api/connect/facebook/callback` → `apps/panels/app/api/connect/facebook/finish`.
Token in Vault via `feeder.save_meta_login`; calls go through `apps/panels/lib/feeder/meta-connection.ts` (`metaDirect`, allow-listed paths).

| Permission | Product | Where a reviewer sees it | API calls and code | Why we can't do without it |
|---|---|---|---|---|
| business_management | Feeder, MetaFlow | Connections: the business name and the lists of ad accounts and Pages | `GET /{business}/owned_ad_accounts`, `client_ad_accounts`, `owned_pages`, `client_pages` in `lib/feeder/meta-portfolio.ts` (`discover`) | Finds the ad accounts and Pages the customer shared from their portfolio. |
| ads_management | Feeder, MetaFlow | Autopublish → Launch creates the campaign; Scale → Actions; Scale → Lead quality → Approve and send | `POST /act_{id}/campaigns`, `/adsets`, `/ads`, `/adcreatives`, `/adimages`, `/advideos` (`lib/feeder/autopublish/meta.ts`); `POST /{id}` budget and status (`lib/feeder/scale/apply.ts`); `POST /{dataset}/events` (`lib/feeder/scale/quality-data.ts`) | Creating and changing ads, and sending CRM lead results, are write calls on the ad account. |
| ads_read | Feeder, MetaFlow | Scale → Overview (spend, results, cost per result); Lead quality → Results | `GET /act_{id}/insights`, `GET /{campaign}/insights` (`lib/feeder/scale/sync.ts`) | Results and spend can only be read with it. |
| pages_show_list | Feeder, MetaFlow | Connections → Pages list; Autopublish → Page picker | `GET /{business}/owned_pages` (`meta-portfolio.ts`) | Listing the Pages the customer can use. |
| pages_manage_ads | Feeder, MetaFlow | Autopublish → Instant Form (Facebook) → New form name | `POST /{page}/leadgen_forms` (`lib/feeder/autopublish/meta.ts`) | Instant Forms are created on the Page. |
| pages_read_engagement | Feeder, MetaFlow | Bulk create → Forms list; Autopublish → Form picker | `GET /{page}/leadgen_forms`, `GET /{page}?fields=name,picture,instagram_business_account` | Reading the Page's forms and basic details. |
| leads_retrieval | Feeder, MetaFlow | Bulk create → Facebook leads → Build courier CSV (the lead appears in the file); Scale → Lead quality → Match to my leads | `GET /{form}/leads` (`lib/feeder/bulk/facebook.ts`, `lib/feeder/scale/quality-data.ts`) | Lead answers are only available with it. |
| pages_read_user_content | Feeder, MetaFlow | Auto comment → Activity lists new comments | `GET /{post}/comments` (`lib/feeder/auto-comment/runner.ts`) | Reading comments people leave on ads and posts. |
| pages_manage_engagement | Feeder, MetaFlow | Auto comment → Activity shows the reply posted / comment hidden | `POST /{comment}/comments`, `POST /{comment}?is_hidden=true` | Replying to and hiding comments. |
| pages_messaging | Feeder, MetaFlow | Auto comment → Settings → Private reply; Activity shows "Private reply sent" | `POST /{page}/messages` with `recipient.comment_id` | Sending the one private reply to a commenter. |

## Meta: Post (Continue with Facebook)

Connection: `apps/panels/lib/post/meta.ts` (`DEFAULT_SCOPES`). Make sure `META_SCOPES` is **not** set in Vercel, or it overrides this list.

| Permission | Where a reviewer sees it | API calls and code | Why |
|---|---|---|---|
| pages_show_list | Post → Connect Facebook & Instagram → Page picker | `GET /me/accounts` | Choosing the Page. |
| pages_read_engagement | Post → Settings → Accounts (Page name, picture, linked Instagram) | `GET /{page}?fields=name,picture,instagram_business_account` | Showing what's connected. |
| pages_manage_posts | Post → Playlist → Approve → the post appears on the Page | `POST /{page}/photos`, `/{page}/photo_stories`, `DELETE /{post}` | Publishing the posts the owner approves. |
| instagram_basic | Post → Settings → Accounts (Instagram name and picture) | `GET /{ig-user}?fields=username,profile_picture_url` | Showing the Instagram account. |
| instagram_content_publish | Post → Playlist → Approve → the post appears on Instagram | `POST /{ig-user}/media`, `/{ig-user}/media_publish` | Publishing to Instagram. |

## Meta: Lingo (WhatsApp Embedded Signup, official Cloud API)

Status: **Coming soon** in the product until Meta approves the app. Storage is ready (`lingo.whatsapp_cloud`, migration 0068).
Request these only when the Embedded Signup screen is live, otherwise leave them out of the first review.

| Permission | Where a reviewer will see it | API calls | Why |
|---|---|---|---|
| whatsapp_business_management | Lingo → Connect WhatsApp (the connected number and display name) | `GET /{waba}/phone_numbers`, `POST /{waba}/subscribed_apps`, `POST /{phone}/register` | Connecting the chosen number and its webhook. |
| whatsapp_business_messaging | Lingo → Chats (customer messages and Lingo's replies) | `POST /{phone}/messages`, webhook `messages` | Answering customers. |
| business_management | Lingo → Connect WhatsApp | Embedded Signup | Sharing the WABA from the customer's portfolio. |

## TikTok (Feeder and MetaFlow, Connect with TikTok)

Redirect URL registered in the TikTok app: `https://www.retexia.com/api/connect/tiktok/callback` (exactly).
Connection: `apps/panels/app/api/connect/tiktok/start` → TikTok → www callback → `apps/panels/app/api/connect/tiktok/finish` (`lib/feeder/autopublish/tiktok-connect.ts`).
Shown as **Coming soon** until `TIKTOK_CONNECT=on` (or `TIKTOK_ENV=sandbox`).

| Scope | Where a reviewer sees it | API calls (`lib/feeder/autopublish/tiktok.ts`) | Why |
|---|---|---|---|
| Ad Account Management | Connections → TikTok: advertiser name, currency, status | `GET advertiser/info/` | Showing and checking the connected advertiser. |
| Ads Management | Autopublish → Launch (TikTok) and its review status | Smart+ campaign / ad group / ad create and get; `GET identity/get/`, `GET page/get/` | Creating the campaign the customer launches. `page/get` only lists existing Instant Form names so the customer can pick one for the ad; leads are never downloaded. |
| Creative Management | Autopublish → Launch (TikTok) uploads the video | `POST file/video/ad/upload/`, `file/image/ad/upload/`, `GET file/video/ad/info/` | Uploading the ad video and cover. |

Not requested in the first review: Reporting, Lead Management, Ad Comments (no screen uses them yet).

## Removed

- Post: `pages_messaging`, `instagram_manage_messages`, `instagram_manage_comments`, `pages_manage_metadata`, `business_management` (no Post feature used them).
- TikTok: Reporting, Lead Management, Ad Comments left unticked.

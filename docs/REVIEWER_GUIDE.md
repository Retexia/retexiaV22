# Reviewer guide (Meta App Review and TikTok)

Paste the relevant section into the review form. Everything is in English. The reviewer account uses an email
and password (no phone code). Its password is given only in the review form, never in this file.

**Reviewer account:** `<email you created>` / password in the review form.
The account has free access to Feeder, MetaFlow, Post and Lingo (Admin → Customers → Free access), so nothing needs paying.

**Test assets the reviewer can use:** a Facebook Page, an ad account and an Instant Form in the Retexia test business portfolio
(add the reviewer's Facebook user as a tester or give them the test user, as Meta's form asks).

---

## 1. Sign in

1. Open https://www.retexia.com/login.
2. Enter the reviewer email and password, press **Sign in**.
3. Open https://feeder.retexia.com (or https://metaflow.retexia.com). You land on the dashboard; no other step is needed.

## 2. Connect with Facebook (Feeder / MetaFlow)

1. In the left menu press **Connections**.
2. Under "Facebook, Instagram and TikTok" press **Connect with Facebook**.
3. A Retexia screen lists what Retexia will be able to do with each permission. Press **Continue to Facebook**.
4. Meta's Facebook Login for Business window opens. Choose the test business portfolio, tick its ad account and Page, keep every permission on, press **Save**.
5. You return to Connections. It shows **Connected**, the business name and the date, and lists the ad account and Page.

## 3. See each permission in use (Feeder / MetaFlow)

| Permission | Do this | You will see |
|---|---|---|
| business_management, pages_show_list | Connections | The ad accounts and Pages from the portfolio, with their names. |
| pages_read_engagement, pages_manage_ads | Autopublish → pick the Page → Instant Form (Facebook) → type a **New form name** → **Launch** | A new Instant Form on the Page, and the form listed in Bulk create → Forms. |
| ads_management | Autopublish → fill in the product, budget and video → **Launch** | The new campaign, ad set and ad appear in Ads Manager. |
| ads_read | Scale → Overview | Spend, results and cost per result for the ad account's campaigns. |
| leads_retrieval | Submit a test lead in Meta's Lead Ads Testing Tool, then Bulk create → Facebook leads → choose the form and dates → **Build courier CSV** | The test lead's answers appear as a row in the courier file. |
| ads_management (CRM events) | Scale → Lead quality → upload the sample order file → **Match to my leads** → **Approve and send to Meta** | "Sent" next to each event; Events Manager → Test events shows them. |
| pages_read_user_content | Comment on a post of the test Page, then Auto comment → Activity | The comment is listed. |
| pages_manage_engagement | Auto comment → Settings → turn on, set a reply → comment again | Retexia's reply appears under the comment on Facebook; a comment matching the hide rule in Settings is hidden. |
| pages_messaging | Auto comment → Settings → **Private reply** on → comment again | The commenter receives one private reply in Messenger. |

## 4. Disconnect

1. Connections → **Disconnect** next to Facebook → confirm.
2. Connections now shows **Connect with Facebook** again. Retexia called Facebook to remove its access, and deleted the token.
3. You can also remove Retexia in Facebook → Settings & privacy → Settings → Business integrations; our deauthorize and data-deletion callbacks run, and https://www.retexia.com/data-deletion/status?code=… shows the result.

## 5. Post (Pages and Instagram publishing)

1. Open https://post.retexia.com → **Settings → Accounts** → **Continue with Facebook**.
2. Pick the test Page and its Instagram business account (pages_show_list, pages_read_engagement, instagram_basic).
3. **Playlist** → open a prepared post → **Approve** → it is published to the Page and Instagram (pages_manage_posts, instagram_content_publish).
4. **Settings → Accounts → Disconnect**.

## 6. Lingo (WhatsApp)

Connect WhatsApp shows **Coming soon** until Meta approves WhatsApp Embedded Signup for Retexia; it is not part of the first review.

## 7. TikTok (developer review)

1. Feeder → **Connections** → TikTok → **Connect with TikTok** (live once `TIKTOK_CONNECT=on`, or in the sandbox).
2. Retexia's screen lists the three scopes and why → **Continue to TikTok**.
3. TikTok's authorisation page: sign in, tick the (sandbox) advertiser → **Confirm**.
4. Back on Connections: **Connected**, advertiser name and currency (Ad Account Management).
5. Autopublish → TikTok → upload the video → **Launch** (Creative Management, Ads Management; Smart+ campaign).
6. Connections → TikTok → **Disconnect**.

## Links for the forms

- Privacy Policy: https://www.retexia.com/privacy
- Terms of Service: https://www.retexia.com/terms
- Data deletion instructions: https://www.retexia.com/data-deletion
- Data deletion callback: https://www.retexia.com/api/connect/meta/data-deletion
- Deauthorize callback: https://www.retexia.com/api/connect/meta/deauthorize
- Facebook Login redirect URI: https://www.retexia.com/api/connect/facebook/callback
- TikTok advertiser redirect URL: https://www.retexia.com/api/connect/tiktok/callback
- Meta integration: https://www.retexia.com/integrations/meta · TikTok integration: https://www.retexia.com/integrations/tiktok
- Help: https://www.retexia.com/help · Contact: https://www.retexia.com/contact · support@retexia.com

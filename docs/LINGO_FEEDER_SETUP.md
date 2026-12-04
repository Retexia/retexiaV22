# Lingo Feeder: going live

Lingo Feeder (feeder.retexia.com/lingo-feeder) is the WhatsApp sales assistant for Feeder sellers. It replaces the test version "Feeder → Lingo" (migration 0037), and has its own Supabase schema, `lingo_feeder`, so it is never mixed up with the Lingo product (lingo.retexia.com, schema `lingo`).

| Part | Where |
|---|---|
| Database | `supabase/migrations/0039_lingo_feeder.sql` (tables, functions, settings, texts), `0040_lingo_feeder_catalog.sql` (170 products), `0042_lingo_feeder_details_voice.sql` (detail checks, voice notes), `0056_lingo_feeder_learning.sql` (learning) |
| Engine | n8n: `n8n/lingo-feeder.json` (chats), `n8n/lingo-feeder-followups.json` (follow-ups, number health) and `n8n/lingo-feeder-learning.json` (nightly learning) |
| Seller panel | feeder.retexia.com/lingo-feeder: Home · Chats · Orders · Products · Business details · WhatsApp · Try Lingo |
| Admin | admin.retexia.com → Products → Feeder → **Lingo Feeder**: profit, price check, models, AI prices, catalogue |
| Settings sellers don't see | Supabase → Table editor → `lingo_feeder.settings` |

## 1. Supabase

1. SQL editor: run `0039_lingo_feeder.sql`.
   - It moves your seller account and WhatsApp number (the Vault token and app secret too) from the 0037 test version.
   - It deletes the test version's chats, orders, FAQs and quick rules.
   - It renames the package to **Lingo Feeder** (slug `lingo-feeder`, LKR 5,900 a month / 59,000 a year, 7 days free).
2. Run `0040_lingo_feeder_catalog.sql` (the product catalogue). If the SQL editor says the file is too big, skip it and upload the CSV instead in admin → Lingo Feeder → Product catalogue.
3. Run `0042_lingo_feeder_details_voice.sql`: checks of the order details (full address, valid phone, "use this WhatsApp number?"), Gemini 3.5 Flash for voice notes, and the product list when Lingo doesn't know the product yet.
   Then `0043_lingo_feeder_human.sql`: English greetings, different wording each time (settings.variants) and the related product for the after-order suggestion.
4. Settings → Data API → **Exposed schemas**: add `lingo_feeder`.

## 2. n8n

1. Deactivate the two old "Retexia — Feeder Lingo" workflows.
2. Import `n8n/lingo-feeder.json` and `n8n/lingo-feeder-followups.json`.
3. Credentials (all Header Auth):

| Credential | Header name | Value |
|---|---|---|
| Supabase service key (Lingo Feeder) | `apikey` | the Supabase service_role / secret key (you can reuse the old one) |
| OpenAI API key (Lingo Feeder) | `Authorization` | `Bearer sk-…` (an OpenAI API key with credit) |
| Gemini API key | `x-goog-api-key` | your Gemini key (voice notes, photos, and the backup when OpenAI fails) |
| Retexia key (Lingo Feeder) | `X-Retexia-Key` | a long random value, the same as `LINGO_FEEDER_N8N_KEY` on Vercel |

Pick them in these nodes:

| Node | Credential |
|---|---|
| Every Supabase call (Number, Gate, Claim Batch, Save Turn, …) | Supabase |
| OpenAI: Brain, AI: Ad Match | OpenAI |
| Gemini: Brain, Gemini: Media | Gemini |
| Panel: Lingo Feeder (webhook) | Retexia key |

4. In the **Config** node of both workflows, set `SUPABASE_URL`, then activate both workflows.

## 3. Meta (your test number)

The webhook path changed. In your Meta app → WhatsApp → Configuration → Webhook → Edit:
- Callback URL: the **Production URL** of the *WhatsApp Webhook* node (it ends in `/webhook/lingo-feeder`).
- Verify token: unchanged. The panel shows it under WhatsApp.
- Keep the **messages** subscription (and **smb_message_echoes** if you also reply from the WhatsApp Business app).

## 4. Vercel (apps/panels)

```
LINGO_FEEDER_N8N_URL=<the "Panel: Lingo Feeder" webhook production URL>
LINGO_FEEDER_N8N_KEY=<the Retexia key value>
LINGO_FEEDER_WEBHOOK_URL=<the "WhatsApp Webhook" production URL>
```

The old `FEEDER_LINGO_*` names still work. Redeploy **panels** and **admin**.

## 5. Check

1. Admin → Lingo Feeder:
   - Set "1 US$ in rupees", your monthly fixed costs (n8n server, Supabase share) and the payment fee.
   - Press **Check photos**. The Gastric Care photo link in the CSV returns an error, so it gets removed until you upload the file again.
2. Panel → Business details: the shop name, town and call hours.
3. Panel → Try Lingo: tap the buttons, write in Sinhala, Singlish and English.
4. From a real phone: tap your ad (or send "Hello! Can I get more info on this?").

## What sellers can't see (lingo_feeder.settings)

| Key | What it is |
|---|---|
| `ai` | Models: brain `gpt-5.4-mini`, cheap `gpt-5.4-nano`, ad_match `gpt-5.4-nano`, media and fallback `gemini-3.5-flash-lite`; `openai_reasoning` none; `gemini_thinking` minimal. Also editable in admin. |
| `allowance` | US$10 per seller per month at full AI. After that the cheap model, up to 2× the allowance. After that, fixed texts only, and unclear questions go to "Call them". |
| `money` | Exchange rate, fixed costs, payment fee and target margin, for the profit report. |
| `timing` | Wait 8 s to batch messages. After 3 h quiet: "Stopped replying" and one follow-up (08:00–21:00, inside 24 h). Lingo stays quiet 12 h after the seller replies. |
| `texts` | Every fixed message and button label in Sinhala, Singlish and English. |
| `banned` | Phrases Lingo must never send. |
| `lingo_style` | Extra lines for Lingo's way of talking (applies to every seller). |

Edit the JSON; the next message uses it. Product knowledge lives in `lingo_feeder.products`. To add a product's FAQs, put them in `faqs`: `[{"q": "…", "a": "…"}]`.

## WhatsApp bans: what Lingo does (0054)

On 2026-11-29 Meta disabled the Seth Osu WhatsApp Business account ("breach of Terms of Acceptable Use", permanent). Lingo's messages were within the rules (replies only, inside 24 h, no bulk, quality High). The likely cause is what was sold: WhatsApp's Business Messaging Policy (whatsappbusiness.com/policy, Section 4) prohibits "Drugs, whether prescription, recreational, or otherwise" and "Medical and healthcare products", "irrespective of the global or local licenses" a business holds. Meta's Commerce Policy counts ingestible supplements and food or drinks with health claims as medical and healthcare products. Section 5 allows over-the-counter drugs in Sri Lanka only for messaging on the Business Platform (18+, licensed), and not "commerce experiences to buy or sell" them. Taking orders on WhatsApp is a commerce experience.

**No code can make selling these products on WhatsApp safe from a ban.** What 0054 does is find a ban quickly and limit the damage:

| Signal | What happens |
|---|---|
| A send fails with 131031 (account locked), 368 (policy block) or 130497 (country restriction) | The number is **blocked** at once: status `problem`, red banner "WhatsApp has blocked your number", a phone notification and an admin event. No AI replies, no follow-ups. |
| The hourly check (n8n follow-ups workflow, `status,health_status`) says BLOCKED, or the number is BANNED / DISCONNECTED / DELETED | The same. |
| 131048 (spam limit), health LIMITED, or a declined display name | **Limited**: a yellow warning. Lingo still answers customers but sends no follow-ups. |
| Meta reinstates it (health AVAILABLE) | Turns back on by itself; admin sees `number_ok`. |

After 0054, re-import `n8n/lingo-feeder-followups.json` (the check is now hourly and asks for `health_status`) and `n8n/lingo-feeder.json` (Test connection reads it too; Lingo's instructions changed). Until then, bans are still caught from failed sends, and the old check can't clear one by mistake.

## Health claims, learning and the Retexia app (0056, 2026-12-04)

### What changed
- **No health claims.** Every reply Lingo writes and every product card goes through a claim filter (Sinhala, Singlish, English). It drops any sentence that says a product cures, treats, controls, reduces, lowers, burns, prevents, relieves or helps an illness, a symptom or a body number (sugar, cholesterol, pressure, weight, fat, liver, gastritis, piles, joints, pain…), and absolutes: "no side effects", "guaranteed", "permanent", kilos, "doctor approved". Product names ("Fat Burn Tablet") and safety advice ("under treatment for diabetes, ask your doctor") pass. If nothing is left of an answer, Lingo sends "will check" and the chat is marked **Call them**.
  - The product card sent on an ad click leaves out the claim lines (27 of 170 cards change). Ingredients, how to use, size, price and precautions stay. The CSV and the database are unchanged; the card is cleaned when it is sent.
  - Lingo's instructions forbid claims and give her safe answers ("will it lower my sugar?" → everyone is different, keep the doctor's medicine, here is what it's made of).
  - This lowers the risk of reports and "false claim" enforcement. It does **not** make selling ingestible supplements on WhatsApp allowed: Meta's Commerce Policy still prohibits it, whatever the wording.
- **Lingo learns from finished chats.** Every night at 02:30 (n8n "Retexia — Lingo Feeder (learning)"), chats that ended in the last 14 days are read once with their outcome (ordered = good; said no, stopped replying, cancelled = bad). Phone numbers are masked in SQL; names and addresses in n8n. One OpenAI call proposes product FAQs and style lines. Lessons with a health claim, a number that isn't in the product facts, a phone number or 🙏 are held back automatically. The rest wait in **admin → Products → Feeder → Lingo Feeder → What Lingo learned**: edit, Approve (live from the next message, for every seller), Reject, or Take back later. Cost: about US$0.01 per 30 chats.
  - Settings (also in that card): learning on/off, the reviewer model, chats per night, and "put new FAQs live without my approval" (off by default; style lines always wait).
- **Test connection subscribes the app.** It now subscribes the WhatsApp account to the app that owns the token (safe to repeat) and names every app that receives that number's messages. Two apps means two bots answering the same customer: the panel warns, and you remove the old one.

### Going live
1. Supabase SQL editor: run `0056_lingo_feeder_learning.sql`.
2. n8n:
   - Re-import `n8n/lingo-feeder.json` (claim filter, auto-subscribe) and pick the same credentials.
   - Import `n8n/lingo-feeder-learning.json`, set `SUPABASE_URL` in Config, pick **Supabase service key** in Learn Batch and Save Lessons and **OpenAI API key** in OpenAI: Learn, then activate it.
3. Vercel: redeploy **panels** and **admin**.
4. Admin → Lingo Feeder → **What Lingo learned** shows "No learning run yet" until the first night.

### Connecting a client through the Retexia app
**Once, in the Retexia app** (Retexia's own business portfolio):
1. App settings → Basic: privacy policy URL, app icon and category; note the **App secret**. App mode: Live.
2. Business verification of the Retexia portfolio. Then App Review → request **Advanced Access** for `whatsapp_business_messaging` and `whatsapp_business_management`. An app usually needs Advanced Access to message for WhatsApp accounts owned by other businesses. If Test connection says "(200) Permissions error" or "(10) …", this is the missing step.
3. After the first client's number is saved in their panel: WhatsApp → Configuration → Webhook → Callback URL = the n8n **WhatsApp Webhook** production URL (ends in `/webhook/lingo-feeder`), Verify token = the one shown in that client's panel (any connected number's token works). Subscribe to **messages** (and **smb_message_echoes** if clients also reply from the WhatsApp Business app). This is done once for all clients.

**For each client** (AnyDesk, their own login, while they watch):
1. Product check and the written notice: WhatsApp's Business Messaging Policy (Section 4) and Meta's Commerce Policy prohibit selling ingestible supplements and medical products, so their number can be disabled whatever Lingo says. Their number, their decision, in writing.
2. In their portfolio: WhatsApp account + number registered, display name approved, payment method in WhatsApp Manager.
3. Give the Retexia app access to their WhatsApp account. Then System users → Add (Admin) → assign the Retexia app and their WhatsApp account (full control) → Generate token for the **Retexia app** with only `whatsapp_business_messaging` and `whatsapp_business_management`, never expiring.
4. Their Feeder panel → Connections → WhatsApp: Phone number ID, WhatsApp Business Account ID, the token, and the **Retexia app's App secret** → Save → **Test connection**. It subscribes the account to the Retexia app and lists every app on the number. If an old app (for example hela osu) is listed, remove it, or customers get two replies.
5. Business details (shop name, town, call hours), switch off products they don't sell, then **Try Lingo** in Sinhala, Singlish and English, including "will it lower my sugar?".
6. From another phone: tap their ad and place a test order. Then turn Lingo on.

## Connecting a seller safely

Your current process (AnyDesk into the seller's computer → their business portfolio → request access to your app → system user → token into Retexia) works, with these rules:

1. **Product check first.** Lingo on WhatsApp only for products WhatsApp allows: clothing, cosmetics without medical claims, home goods, electronics, food sold as food. For medicines, Ayurvedic remedies, supplements, weight-loss and sexual-wellness products, use Lead forms + calls (Bulk create v2), not WhatsApp. Tell the seller this in writing before you connect. (2026-12-04: the decision is to connect health-product sellers anyway, with the claim filter on and this notice in writing; see the section above.)
2. **The app must belong to a clean Retexia portfolio**, never to a seller's. The current app (hela osu, 1851719312632891) belongs to the Seth Osu portfolio, whose WhatsApp was disabled. Meta's health_status counts the app and its business. If either is blocked, every number connected through the app stops at the same time. Make a new app in Retexia's own portfolio, verified with the business registration. (Done 2026-12-04: connect clients through the new Retexia app, never the hela osu app.) Meta expects companies that run WhatsApp for other businesses to be a Tech Provider (Embedded Signup): plan for that after verification.
3. **Least access.** The seller's system user gets only their WhatsApp account (WABA) and only the `whatsapp_business_messaging` and `whatsapp_business_management` permissions. No Pages, no ad accounts and no `business_management` in the Lingo token (Autopublish uses partner sharing instead).
4. **Display name** must be approved before Lingo goes live. Use the name of the seller's portfolio or website. A declined name shows as a warning in the panel.
5. **AnyDesk.** Use the seller's own Facebook login on their computer while they watch. Never save their password or add your personal profile as an admin of their portfolio. That keeps your own account from being linked to their violations. Close the session when you're done.
6. **The token goes only into the panel** (it is stored in Supabase Vault, and only the last 4 characters are kept). Never send it in WhatsApp or email. When a seller leaves, press Remove in the panel (deletes it from Vault). They should also delete the system user in their portfolio.
7. **Ads:** if a number is blocked, pause every click-to-WhatsApp ad that points to it the same day.

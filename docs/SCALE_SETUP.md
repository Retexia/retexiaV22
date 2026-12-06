# Scale: going live (feeder.retexia.com/scale)

Scale keeps the cost of a result (a lead or a WhatsApp chat) under the seller's target (default **Rs 100**) and grows what works. Every hour it reads the seller's ads and:

| What | When | Change on Facebook |
|---|---|---|
| **Raise the budget** of a winner | 3 days under 80% of target with 3+ results, yesterday under target, today not going badly, people haven't seen the ads too often (frequency < 3.5), not changed in 48 h, older than 72 h | daily budget +20% (up to the highest budget / the daily cap) |
| **Lower the budget** | 3 days at 130%+ of target with real spend | daily budget −20% (down to the lowest budget) |
| **Pause an ad set** | 7 days at 200%+ of target (or nothing), and still over in the last 3 | status PAUSED |
| **Pause an ad** that only spends | spent 3× the target with no result, or far worse than its ad set | status PAUSED (never the last ad of an ad set) |
| **Duplicate a winner** | an ad with 5+ results in 7 days at ≤ 70% of target | copy of its ad set (no ads, paused) → the ad copied into it → switched on |
| **Tired ad** | clicks fell by a quarter, results dearer, frequency 2.5+ | none: "make a new version" |
| **Stop-loss** (opt-in) | after 11:00, twice the target spent today with nothing | paused until midnight, then back on |
| **Quiet hours** (opt-in) | the hours set in Settings (Best times suggests them) | paused, back on after |

Budget decisions only count the ads and ad sets still running under that budget. A campaign whose losing ad set is being paused doesn't also get its budget cut.

**Suggest mode** (default): the seller presses Apply on each suggestion. **Auto mode**: Scale applies the changes ticked in Settings by itself (duplicates are off by default, because each copy adds a budget). Every change is logged with **Undo** for 14 days. Switching Scale off switches back on anything quiet hours or the stop-loss paused.

Also on the page: today / yesterday / 7 / 30 days against the target, a 30-day chart, a morning brief (OpenAI through n8n; a plain brief without it), the best ads and where money leaks, a campaign → ad set → ad table with budget / pause / duplicate buttons, a weekday × hour heat map, the best and worst groups by age and gender, region and placement, and confirmed Lingo Feeder WhatsApp orders per ad (cost per order).

## Winners and learning (/scale/winners)

- **Top 10 winners** of every watched ad account together (last 7 / 30 / 90 days), ranked by cost per result steadied by volume (3 results at the target are added, so 2 lucky results don't beat 40 good ones), with Duplicate on each.
- **Your products**: each ad gets its product from Autopublish's launch (sure), else from its names: the ad's name first, then its ad set, then its campaign, matched against the seller's products, their other names and the seller's form names. Per product: results, cost, and the **chance a new ad for it wins** (its past ads, pulled toward the seller's average while it has few).
- **What Scale learned**: an ad is judged once it had a fair chance (3× target spent, 5 results, or switched off after 1× target); a winner = 3+ results at or under the target. From the first 2 days of judged ads (share who clicked, cost of a click, first results, format, chats or leads, product) Scale predicts the new running ads (Likely winner / Could go either way / Likely costly, also on the Ads tab), and checks itself on each past ad. It also lists what the winners share (video or photo, Sinhala or English, short text, price, emoji, chats or leads) and a few next steps.
- **Acting on it** (Settings → "Learn from your past ads", on by default): once the learning was right on 7 of 10 past ads (10+ checked), a new ad that starts like the losers (chance 15% or less, 1.5× target spent, no result or over 2× target) is suggested for a pause (Auto mode with pauses allowed: paused). Never the last ad of an ad set, never one the seller switched back on in the last 7 days.
- Scale reads older days for this: 30 more days each run, back to 90 days (needs migration 0058).

## 1. Database: run migrations 0057 and 0058

Supabase → SQL editor → run `supabase/migrations/0057_feeder_scale.sql` (safe to run again). It adds:
- the **Scale** package (LKR 3,900 a month / 39,000 a year; edit the price in admin → Products → Feeder) and puts Scale in **All tools**,
- the tables `feeder.scale_*`, readable by the seller only (changes only through feeder.retexia.com),
- the clock: pg_cron job `retexia-feeder-scale-tick` every 5 minutes → `https://feeder.retexia.com/api/feeder/scale/tick` with the same `post_cron_key` the other Feeder clocks use (Vault secret `feeder_scale_tick_url` holds the URL). Each seller with Scale on is checked once an hour.

Then run `supabase/migrations/0058_feeder_scale_learning.sql` (safe to run again): each ad's format (video / photo / carousel) and how far back Scale has read (`history_from`). Scale works without it, but then it doesn't read older days or compare formats.

## 2. n8n: re-import the gateway

`n8n/feeder-autopublish.json` now also allows Scale's calls: a **daily budget** change on a campaign / ad set and **copies** of an ad set or ad (copy options only). Nothing else changed and no new credentials are needed:

1. Open "Retexia — Feeder Autopublish (gateway)" → … → **Import from file** → `n8n/feeder-autopublish.json` (or delete the old one and import).
2. Check the credentials are still set (Retexia key, OpenAI API key, Evolution) and **Publish**.

Only sellers on the older partner way go through n8n; sellers with their own token (Connections) call Facebook straight from feeder.retexia.com with the same allow-list. The morning brief uses n8n's **OpenAI API key** credential (`gpt-5.4-mini`) for everyone.

## 3. The seller's token

Scale reads and changes ads, so the token in Connections needs **`ads_read` and `ads_management`** on the ad accounts (the Autopublish token already has both). No other permission is needed for Winners and learning. On the partner way, Retexia's System User needs the same on the shared ad account.

Graph v26 no longer takes `?ids=` (Facebook: "The ids query parameter is deprecated in v26.0+"). Scale and Autopublish's review check read objects by id through the ad account's own lists filtered by id, then one by one for the few those leave out (archived ads).

## 4. Deploy

Push, and let Vercel redeploy **panels** (feeder.retexia.com). No new environment variables: it uses `FEEDER_ADS_N8N_URL`, `FEEDER_ADS_N8N_KEY` and `POST_CRON_KEY`, already set.

## 5. First run (for a seller)

feeder.retexia.com → **Scale** → Settings: target cost per result, tick the ad accounts, keep **Suggest** mode for the first week → **Sync now** (reads 31 days of ads; the hour-by-hour and audience numbers come once a day after 3:00) → switch **Scale on**. After a week of applying suggestions by hand, Auto mode can take over budgets and pauses.

## Keeping a result under Rs 100: what works

- **Change budgets slowly**: 20% at a time, at most every 2 days. Bigger jumps restart Facebook's learning and the cost goes up for days.
- **Grow winners sideways**: a copy of a winning ad in a fresh ad set reaches new people without disturbing the original.
- **Cut losers early, but not too early**: give a new ad set 3 days and about 3× the target in spend before judging it.
- **Feed new creatives**: when an ad gets tired (seen 3+ times a week, fewer clicks), make a new version with Autopublish: a new photo or video, or a new first line, same offer. Keep 3–5 ads in each ad set.
- **Night hours**: leads at 00:00–05:00 are usually dear and wait until morning anyway; Best times shows if that's true for you, and quiet hours can pause them.
- **Count orders, not just leads**: a Rs 60 lead that never buys is dearer than a Rs 120 lead that does. Lingo Feeder's confirmed orders show the real cost per order on the Ads tab.

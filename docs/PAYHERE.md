# Payments: bank transfer and card (PayHere)

Customers choose a plan, fill in the short form at `/<product>/get-started` (no account needed to see it)
and pay by **bank transfer** or **card**. Admin → Settings → Payments sets which methods are Active,
the bank details, and the default (bank transfer). Customers see only methods that work right now.

**Bank transfer:** the customer sees your bank details and their reference, pays,
and uploads the slip. It appears in Admin → Payments → Proofs. **Confirm** it and
the request moves on by itself (Setting up; Post goes Active, so its panel opens).
**Reject** it with a reason and the customer is emailed and can send another slip.

**Card:** the customer pays in PayHere's secure window. The plan renews automatically every month or
year; the setup fee is added to the first payment. Everything after that is automatic:

| PayHere notification | Retexia |
| --- | --- |
| First payment (AUTHORIZATION_SUCCESS) | Payment + receipt, request → **Setting up** (Post → **Active**), customer emailed |
| Renewal (RECURRING_INSTALLMENT_SUCCESS) | Payment + receipt, next payment date moves on |
| Renewal failed (RECURRING_INSTALLMENT_FAILED) | Customer and team emailed; PayHere retries daily |
| Subscription stopped (RECURRING_STOPPED) | No more renewals; the plan works until the end of the paid period, then **Cancelled** |
| Chargeback | Recorded as a refund |

**Cancelling** works the same for card and bank transfer: **Cancel subscription** on the request stops the
renewals, and the plan keeps working until the end of the period that was paid for (`orders.cancel_at`,
migration 0062). In the admin, a request's Payments tab has **Copy pay link**, **Check payment in PayHere**
(for a missed notification) and **Cancel subscription**.

## The switch: PAYHERE_ENABLED

Card payment needs all of these. If one is missing, the website shows bank transfer only: no card option
and no PayHere badge.

1. `PAYHERE_ENABLED=true` on the **website** project in Vercel.
2. `PAYHERE_MERCHANT_ID` and `PAYHERE_MERCHANT_SECRET` are set.
3. Admin → Settings → Payments → **Card** is Active.

Vercel applies a changed variable only to new deployments, so redeploy after changing it.

**Sandbox never runs on the live site.** While `NEXT_PUBLIC_PAYHERE_SANDBOX` is anything but `false`, the
live (production) deployment ignores `PAYHERE_ENABLED`. Previews and localhost can use it.

**Sandbox payments are never real payments.** They are saved as *pending* with the note "PayHere test
payment (sandbox)". They can't be confirmed, they don't open a panel and they don't start a plan.

## 1. Keys (sandbox.payhere.lk first, www.payhere.lk later)

1. **Integrations → Add Domain/App:** the domain the website runs on (for the sandbox, your preview
   domain; for live, `www.retexia.com`). Copy its **Merchant Secret** (each domain has its own) and your
   **Merchant ID**.
2. **Settings → API keys → Create API key:** name "Retexia", tick **Subscription management** and
   **Payment retrieval**. Copy the **App ID** and **App Secret**.

## 2. Vercel

| Variable | Website | Admin | Value |
| --- | --- | --- | --- |
| `PAYHERE_ENABLED` | yes | no | `true` to show card payment |
| `NEXT_PUBLIC_PAYHERE_SANDBOX` | yes | yes | `true` (sandbox) / `false` (live) |
| `PAYHERE_MERCHANT_ID` | yes | yes | Merchant ID |
| `PAYHERE_MERCHANT_SECRET` | yes | yes | Merchant Secret of the website's domain |
| `PAYHERE_APP_ID`, `PAYHERE_APP_SECRET` | yes | yes | API key |
| `NEXT_PUBLIC_ADMIN_URL` | yes | – | Where PayHere sends its notifications (`…/api/payhere/notify`) |

Set sandbox values for **Preview** only and live values for **Production** only.

## 3. Test with the sandbox, on a preview

1. Give the preview its own database: a second Supabase project with the migrations and `seed.sql`, or a
   Supabase branch (Pro plan only). A preview that uses the live database writes its test orders there.
2. Deploy the website **and** the admin as previews with the sandbox values. Set the website's
   `NEXT_PUBLIC_ADMIN_URL` to the admin preview; otherwise PayHere notifies the live admin, which
   rejects sandbox notifications. PayHere must be able to open that address, so Vercel's deployment
   protection has to let `/api/payhere/notify` through.
3. Set Card to Active in the preview's admin, choose a plan and pay with the sandbox test card from
   PayHere's documentation.
4. The request shows "Test payment received" and stays unpaid. Admin → Payments lists the test payment.

## 4. Going live

1. Finish PayHere's business verification, get the domain approved and ask PayHere to enable
   **recurring payments**.
2. Put the live keys in Vercel (Production) for the website and the admin, with
   `NEXT_PUBLIC_PAYHERE_SANDBOX=false`, and `PAYHERE_ENABLED=true` on the website. Redeploy both.
3. Admin → Settings → Payments → set **Card** to Active.
4. Make one small real payment and refund it in PayHere.

Prices are in LKR (Settings → General). PayHere also takes USD, GBP, EUR and AUD.

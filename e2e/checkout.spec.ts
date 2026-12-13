import { createHash } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { ADMIN_URL, WEB_URL, appEnv } from "./env";
import { createOrder, createUser, expectToast, PASSWORD, sql, webLogin } from "./helpers";

const md5 = (s: string) => createHash("md5").update(s).digest("hex").toUpperCase();

/** Fields every MetaFlow trial order needs. */
async function fillTrialForm(page: Page) {
  await page.getByLabel("Full name").fill("Kasun Fernando");
  await page.getByLabel("WhatsApp number").fill("+94 77 123 4567");
  await page.getByLabel("Business name").fill("Kandy Gadgets");
}

test.describe("checkout", () => {
  test("shows the full order summary without signing in, and no card payment while PayHere is off", async ({ page }) => {
    await page.goto(`${WEB_URL}/lingo/get-started?package=core&cycle=monthly`);
    await page.waitForLoadState("networkidle");
    const summary = page.getByRole("complementary", { name: "Order summary" });
    await expect(summary.getByText("Total due today")).toBeVisible();
    await expect(summary.getByText("LKR 16,800")).toBeVisible();
    await expect(summary.getByText("Next payment")).toBeVisible();
    await expect(page.getByText(/Your plan renews every month at LKR 6,900 until you cancel/).first()).toBeVisible();
    await expect(page.getByText(/payhere/i)).toHaveCount(0);
    await expect(page.locator('img[src*="payhere"]')).toHaveCount(0);

    await summary.getByText("Yearly", { exact: true }).click();
    await expect(summary.getByText("LKR 78,900")).toBeVisible();
    await expect(page).toHaveURL(/cycle=yearly/);
  });

  test("a free trial can't start until the terms are accepted; a guest's answers survive signing in", async ({ page }) => {
    const email = `trial-${Date.now()}@e2e.test`;
    const id = await createUser(email, "customer", { name: "Kasun Fernando" });
    await page.goto(`${WEB_URL}/metaflow/get-started?package=all-tools&cycle=monthly`);
    await page.waitForLoadState("networkidle");
    await expect(page.getByText("LKR 0", { exact: true })).toBeVisible();
    await fillTrialForm(page);

    await page.getByRole("button", { name: "Create account and start trial" }).click();
    await expect(page.getByText("Please tick this box to continue.")).toBeVisible();
    const agree = page.getByRole("checkbox", { name: /I agree to the Terms of Service/ });
    await agree.check();

    await page.getByRole("link", { name: "Sign in" }).last().click();
    await page.waitForURL(/\/login/);
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
    await page.getByRole("button", { name: "Sign in" }).click();
    await page.waitForURL(/get-started/);
    await expect(page.getByLabel("Business name")).toHaveValue("Kandy Gadgets");
    await expect(agree).toBeChecked();
    await page.getByRole("button", { name: "Start free trial" }).click();
    await page.waitForURL(/\/account\/products\//);

    const [order] = await sql<{ status: string; agreed: unknown }>(
      `select status, (select a->>'value' from jsonb_array_elements(answers) a where a->>'key' = 'agree_terms') agreed from public.orders where user_id = $1`,
      [id],
    );
    expect(order!.status).toBe("trial");
    expect(order!.agreed).toBeTruthy();
  });

  test("cancelling keeps the plan until the end of the paid period", async ({ page }) => {
    const email = `cancel-${Date.now()}@e2e.test`;
    const id = await createUser(email, "customer");
    const order = await createOrder(id, "active");
    await sql(`update public.orders set renews_at = now() + interval '20 days' where id = $1`, [order.id]);
    await webLogin(page, email);
    await page.goto(`${WEB_URL}/account/products/${order.ref}`);
    await page.getByRole("button", { name: "Cancel subscription" }).click();
    await page.getByRole("dialog").or(page.getByRole("alertdialog")).getByRole("button", { name: "Cancel subscription" }).click();
    await expectToast(page, /Your plan is cancelled/);
    await expect(page.getByText(/It keeps working until/).first()).toBeVisible();
    const [o] = await sql<{ status: string; ends: boolean }>(`select status, cancel_at > now() + interval '19 days' as ends from public.orders where id = $1`, [order.id]);
    expect(o).toEqual({ status: "active", ends: true });
  });

  test("a PayHere sandbox payment is written down as a test and opens nothing", async ({ request }) => {
    const id = await createUser(`sandbox-${Date.now()}@e2e.test`, "customer");
    const order = await createOrder(id, "awaiting_payment");
    const [o] = await sql<{ total: string }>(`select (price_amount + coalesce(setup_fee, 0))::numeric(12,2)::text total from public.orders where id = $1`, [order.id]);
    const merchant = appEnv.PAYHERE_MERCHANT_ID;
    const form = {
      merchant_id: merchant, order_id: order.ref, custom_1: order.id, payment_id: `3200${Date.now()}`, subscription_id: "42",
      payhere_amount: o!.total, payhere_currency: "LKR", status_code: "2", message_type: "AUTHORIZATION_SUCCESS",
    };
    const bad = await request.post(`${ADMIN_URL}/api/payhere/notify`, { form: { ...form, md5sig: "WRONG" } });
    expect(bad.status()).toBe(401);
    const md5sig = md5(`${merchant}${order.ref}${o!.total}LKR2${md5(appEnv.PAYHERE_MERCHANT_SECRET)}`);
    const res = await request.post(`${ADMIN_URL}/api/payhere/notify`, { form: { ...form, md5sig } });
    expect(res.ok()).toBe(true);
    const [p] = await sql<{ status: string; note: string }>(`select status, note from public.payments where order_id = $1`, [order.id]);
    expect(p!.status).toBe("pending");
    expect(p!.note).toContain("test payment");
    const [after] = await sql<{ status: string }>(`select status from public.orders where id = $1`, [order.id]);
    expect(after!.status).toBe("awaiting_payment");
  });
});

test.describe("what a visitor without JavaScript gets", () => {
  for (const [path, text] of [
    ["/terms", "Plans auto-renew."],
    ["/refund-policy", "Refund &amp; Cancellation Policy"],
    ["/privacy", "PCI DSS"],
    ["/contact", "Get directions"],
    ["/metaflow", "How is MetaFlow different from Feeder?"],
  ] as const) {
    test(`${path} has its text and the company details in the HTML`, async ({ request }) => {
      const html = await (await request.get(`${WEB_URL}${path}`)).text();
      const body = html.replace(/<script[\s\S]*?<\/script>/g, "");
      for (const s of [text, "Retexia (Pvt) Ltd", "PV 00382666", "Rendapola Road", "admin@retexia.com", "/terms", "/privacy", "/refund-policy"]) expect(body).toContain(s);
      expect(body).not.toMatch(/Paddle|Loading|coming soon|lorem/i);
    });
  }
});

test("the contact form sends and says so", async ({ page }) => {
  await page.goto(`${WEB_URL}/contact`);
  await page.waitForLoadState("networkidle");
  await page.getByLabel("Your name").fill("Nimali Perera");
  await page.getByLabel("Email").fill("nimali@e2e.test");
  await page.getByLabel("How can we help?").fill("Do you set up Lingo for bakeries?");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText(/we got your message|message sent|thank you/i).first()).toBeVisible();
  const [row] = await sql<{ n: number }>(`select count(*)::int n from public.contact_messages where email = 'nimali@e2e.test'`);
  expect(row!.n).toBe(1);
});

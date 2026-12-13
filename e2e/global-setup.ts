import { WEB_URL, appEnv } from "./env";
import { createUser, sql } from "./helpers";

/** Team members and customers used by the tests (fresh database each run). */
export default async function globalSetup() {
  // MetaFlow starts hidden in the seed; here it is the product with a free trial.
  await sql(`update public.products set status = 'live' where slug = 'metaflow'`);
  // The website answered once already (Playwright waits for it), so its cached content is refreshed.
  await fetch(`${WEB_URL}/api/revalidate`, { method: "POST", headers: { "x-revalidate-secret": appEnv.REVALIDATE_SECRET } });
  await createUser("owner@e2e.test", "owner", { name: "Olivia Owner", mfa: true });
  await createUser("admin@e2e.test", "admin", { name: "Adam Admin", mfa: true });
  await createUser("editor@e2e.test", "editor", { name: "Eddie Editor", mfa: true });
  await createUser("support@e2e.test", "support", { name: "Sam Support" });
  await createUser("customer@e2e.test", "customer", { name: "Chamari Perera" });
}

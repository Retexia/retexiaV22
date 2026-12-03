/**
 * Checks the Cloudflare R2 bucket Autopublish uploads videos to, end to end:
 * multipart upload in 2 parts → join → size check → download link → CORS for the
 * panel (PUT allowed, ETag exposed) → delete. Leaves nothing behind.
 *
 * Needs R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET in
 * apps/panels/.env.local (or the environment). Run from the repo root:
 *   node --conditions=react-server --experimental-strip-types --no-warnings scripts/test-r2.ts
 */
import { readFileSync } from "node:fs";

for (const f of ["apps/panels/.env.local", ".env.local"]) {
  try {
    for (const line of readFileSync(f, "utf8").split("\n")) {
      const m = line.match(/^\s*(R2_[A-Z_]+)\s*=\s*"?([^"\n]*)"?\s*$/);
      if (m && !process.env[m[1]!]) process.env[m[1]!] = m[2]!.trim();
    }
  } catch {
    /* no file */
  }
}

const { abortMultipart, completeMultipart, downloadUrl, head, partUrls, r2Ready, remove, startMultipart } = await import("../apps/panels/lib/storage/r2.ts");

let failed = 0;
const ok = (c: boolean, m: string) => {
  console.log(`${c ? "PASS" : "FAIL"} ${m}`);
  if (!c) failed++;
};

if (!r2Ready()) {
  console.log("R2 is not configured: add R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET to apps/panels/.env.local");
  process.exit(1);
}

const key = `_selftest/r2-check-${Date.now()}.mp4`;
const part = 5 * 1024 * 1024; // R2's smallest part (all but the last)
const data = new Uint8Array(part + 1234).map((_, i) => i % 251);
let uploadId = "";
try {
  uploadId = await startMultipart(key, "video/mp4");
  ok(Boolean(uploadId), "multipart upload started");

  const urls = partUrls(key, uploadId, 2, 600);
  const origin = "https://feeder.retexia.com";
  const pre = await fetch(urls[0]!, { method: "OPTIONS", headers: { Origin: origin, "Access-Control-Request-Method": "PUT" } });
  const allow = pre.headers.get("access-control-allow-origin");
  ok(pre.ok && (allow === origin || allow === "*"), `CORS lets ${origin} upload (allow-origin: ${allow ?? "none"})`);

  const etags: { n: number; etag: string }[] = [];
  for (const [i, body] of [data.slice(0, part), data.slice(part)].entries()) {
    const r = await fetch(urls[i]!, { method: "PUT", body, headers: { Origin: origin } });
    const etag = r.headers.get("etag");
    ok(r.ok && Boolean(etag), `part ${i + 1} uploaded`);
    const exposed = (r.headers.get("access-control-expose-headers") ?? "").toLowerCase();
    if (i === 0) ok(exposed.includes("etag") || exposed === "*", `CORS exposes ETag to the browser (expose: ${exposed || "none"})`);
    if (etag) etags.push({ n: i + 1, etag });
  }

  await completeMultipart(key, uploadId, etags);
  uploadId = "";
  const h = await head(key);
  ok(h?.size === data.length, `joined file is ${data.length} bytes (got ${h?.size})`);
  ok(h?.type === "video/mp4", `content type kept (${h?.type})`);

  const g = await fetch(downloadUrl(key, 120));
  const back = new Uint8Array(await g.arrayBuffer());
  ok(g.ok && back.length === data.length && back[part + 10] === data[part + 10], "download link returns the same bytes (what Meta / TikTok fetch)");
} catch (e) {
  ok(false, String(e));
} finally {
  if (uploadId) await abortMultipart(key, uploadId);
  ok(await remove(key), "test file deleted");
  ok((await head(key)) === null, "nothing left in the bucket");
}
process.exit(failed ? 1 : 0);

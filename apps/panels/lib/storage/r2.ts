import "server-only";

import { createHash, createHmac } from "node:crypto";

/**
 * Cloudflare R2 (S3 API) for big Autopublish videos: free downloads, 5 GB per
 * file, parallel multipart uploads straight from the browser.
 *
 * Every request is a presigned URL (AWS Signature V4, query-string form, region
 * "auto"), so the secret never leaves the server and nothing extra is installed.
 * Env (Vercel → panels, and .env.local): R2_ACCOUNT_ID, R2_ACCESS_KEY_ID,
 * R2_SECRET_ACCESS_KEY, R2_BUCKET. The bucket's CORS must allow PUT from the
 * panel and expose ETag; a lifecycle rule deletes leftovers after 7 days.
 */

type Env = { account: string; key: string; secret: string; bucket: string };

function env(): Env | null {
  const account = process.env.R2_ACCOUNT_ID?.trim();
  const key = process.env.R2_ACCESS_KEY_ID?.trim();
  const secret = process.env.R2_SECRET_ACCESS_KEY?.trim();
  const bucket = process.env.R2_BUCKET?.trim();
  return account && key && secret && bucket ? { account, key, secret, bucket } : null;
}

export const r2Ready = () => env() !== null;

/** RFC 3986 encoding, as SigV4 wants it. */
const enc = (s: string) => encodeURIComponent(s).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");
const hmac = (k: Buffer | string, s: string) => createHmac("sha256", k).update(s).digest();

/** SigV4 query-string signing (pure: the clock and host come in, for the AWS test vector). */
export function signUrl(o: {
  method: string;
  host: string;
  path: string; // already encoded, starts with /
  query: Record<string, string>;
  accessKey: string;
  secret: string;
  region: string;
  seconds: number;
  now: Date;
}): string {
  const amzDate = o.now.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, ""); // 20261203T101500Z
  const day = amzDate.slice(0, 8);
  const scope = `${day}/${o.region}/s3/aws4_request`;
  const params: Record<string, string> = {
    ...o.query,
    "X-Amz-Algorithm": "AWS4-HMAC-SHA256",
    "X-Amz-Credential": `${o.accessKey}/${scope}`,
    "X-Amz-Date": amzDate,
    "X-Amz-Expires": String(Math.max(1, Math.min(o.seconds, 7 * 86_400))),
    "X-Amz-SignedHeaders": "host",
  };
  const qs = Object.keys(params)
    .sort()
    .map((k) => `${enc(k)}=${enc(params[k]!)}`)
    .join("&");
  const canonical = [o.method, o.path, qs, `host:${o.host}\n`, "host", "UNSIGNED-PAYLOAD"].join("\n");
  const toSign = ["AWS4-HMAC-SHA256", amzDate, scope, sha256(canonical)].join("\n");
  const signingKey = hmac(hmac(hmac(hmac(`AWS4${o.secret}`, day), o.region), "s3"), "aws4_request");
  const sig = createHmac("sha256", signingKey).update(toSign).digest("hex");
  return `https://${o.host}${o.path}?${qs}&X-Amz-Signature=${sig}`;
}

/** A presigned URL for one S3 call on `key` (query: extra parameters such as uploadId). */
export function presign(method: "GET" | "PUT" | "POST" | "DELETE" | "HEAD", key: string, query: Record<string, string> = {}, seconds = 3600): string {
  const e = env();
  if (!e) throw new Error("R2 is not configured");
  return signUrl({
    method,
    host: `${e.account}.r2.cloudflarestorage.com`,
    path: `/${enc(e.bucket)}/${key.split("/").map(enc).join("/")}`,
    query,
    accessKey: e.key,
    secret: e.secret,
    region: "auto",
    seconds,
    now: new Date(),
  });
}

const tag = (xml: string, name: string) => xml.match(new RegExp(`<${name}>([^<]*)</${name}>`))?.[1] ?? null;

/** Starts a multipart upload; returns its id. */
export async function startMultipart(key: string, contentType: string): Promise<string> {
  const r = await fetch(presign("POST", key, { uploads: "" }, 300), { method: "POST", headers: { "Content-Type": contentType } });
  const body = await r.text();
  const id = r.ok ? tag(body, "UploadId") : null;
  if (!id) throw new Error(`R2 start ${r.status}: ${body.slice(0, 200)}`);
  return id;
}

/** One presigned PUT link per part (1-based), valid long enough for a slow connection. */
export function partUrls(key: string, uploadId: string, parts: number, seconds = 6 * 3600): string[] {
  return Array.from({ length: parts }, (_, i) => presign("PUT", key, { partNumber: String(i + 1), uploadId }, seconds));
}

export async function completeMultipart(key: string, uploadId: string, parts: { n: number; etag: string }[]): Promise<void> {
  const xml =
    "<CompleteMultipartUpload>" +
    [...parts]
      .sort((a, b) => a.n - b.n)
      .map((p) => `<Part><PartNumber>${p.n}</PartNumber><ETag>${p.etag.replace(/[<>&]/g, "")}</ETag></Part>`)
      .join("") +
    "</CompleteMultipartUpload>";
  const r = await fetch(presign("POST", key, { uploadId }, 300), { method: "POST", headers: { "Content-Type": "application/xml" }, body: xml });
  const body = await r.text();
  if (!r.ok || /<Error>/.test(body)) throw new Error(`R2 complete ${r.status}: ${body.slice(0, 200)}`);
}

export async function abortMultipart(key: string, uploadId: string): Promise<void> {
  await fetch(presign("DELETE", key, { uploadId }, 300), { method: "DELETE" }).catch(() => null);
}

/** Size and type of a stored object, or null when it isn't there. */
export async function head(key: string): Promise<{ size: number; type: string } | null> {
  const r = await fetch(presign("HEAD", key, {}, 300), { method: "HEAD" }).catch(() => null);
  if (!r?.ok) return null;
  return { size: Number(r.headers.get("content-length") ?? 0), type: r.headers.get("content-type") ?? "" };
}

export async function remove(key: string): Promise<boolean> {
  const r = await fetch(presign("DELETE", key, {}, 300), { method: "DELETE" }).catch(() => null);
  return Boolean(r && (r.ok || r.status === 404));
}

/**
 * Why R2 refuses a part (its error replies carry no CORS header, so the browser
 * only sees "network error"): sends 1 byte to part 1 from the server and reads
 * R2's answer. null = R2 accepted it, so the browser side (CORS) is the problem.
 */
export async function probePart(key: string, uploadId: string): Promise<string | null> {
  const r = await fetch(presign("PUT", key, { partNumber: "1", uploadId }, 300), { method: "PUT", body: "x" }).catch((e) => ({ ok: false, status: 0, text: async () => String(e) }));
  if (r.ok) return null;
  const body = await r.text();
  return `${tag(body, "Code") ?? `HTTP ${r.status}`}: ${tag(body, "Message") ?? body.slice(0, 160)}`;
}

/** A private download link (Meta / TikTok fetch the video from it; the panel previews it). */
export const downloadUrl = (key: string, seconds = 3600) => presign("GET", key, {}, seconds);

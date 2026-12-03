"use client";

/**
 * Resumable (TUS) upload to Supabase Storage with a signed upload token
 * (from `createSignedUploadUrl` on the server), with progress.
 *
 * Why: a plain PUT sends a 100 MB video in one request — no progress, and one
 * network hiccup loses the whole file. TUS sends 6 MB chunks (the size Supabase
 * requires), retries a failed chunk from where the server says it stopped, and
 * reports every byte sent.
 *
 * Protocol: POST creates the upload (Location), PATCH sends each chunk at
 * Upload-Offset, HEAD asks the server how much it has. Docs:
 * supabase.com/docs/guides/storage/uploads/resumable-uploads (signed: x-signature).
 */

const CHUNK = 6 * 1024 * 1024; // Supabase: must be exactly 6 MB (last chunk smaller)
const RETRY_MS = [1000, 3000, 5000, 10000, 20000];

export type UploadErrorKind = "too_large" | "type" | "expired" | "network" | "aborted" | "failed";

export class UploadError extends Error {
  kind: UploadErrorKind;
  constructor(kind: UploadErrorKind, message: string) {
    super(message);
    this.kind = kind;
  }
}

export type ResumableUpload = { done: Promise<void>; abort: () => void };

/** The direct storage host is faster for big files (https://<ref>.storage.supabase.co). */
function endpoint(url: string) {
  const base = url.replace(/\/+$/, "").replace(/^https:\/\/([a-z0-9]+)\.supabase\.co$/, "https://$1.storage.supabase.co");
  return `${base}/storage/v1/upload/resumable/sign`;
}

const b64 = (s: string) => btoa(String.fromCharCode(...new TextEncoder().encode(s)));

function kindOf(status: number, body: string): UploadErrorKind {
  if (status === 413 || /maximum allowed size|too large|payload too large/i.test(body)) return "too_large";
  if (/mime type|invalid_mime_type|not supported/i.test(body)) return "type";
  if (status === 403 || /signature|expired|jwt|jws/i.test(body)) return "expired";
  return "failed";
}

type Res = { status: number; headers: (h: string) => string | null; body: string };

function request(
  method: string,
  url: string,
  headers: Record<string, string>,
  signal: AbortSignal,
  body?: Blob,
  onSent?: (bytes: number) => void,
): Promise<Res> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) return reject(new UploadError("aborted", "Upload cancelled"));
    const xhr = new XMLHttpRequest();
    xhr.open(method, url);
    for (const [k, v] of Object.entries(headers)) xhr.setRequestHeader(k, v);
    if (onSent) xhr.upload.onprogress = (e) => onSent(e.loaded);
    xhr.onload = () => resolve({ status: xhr.status, headers: (h) => xhr.getResponseHeader(h), body: String(xhr.responseText || "").slice(0, 500) });
    xhr.onerror = () => reject(new UploadError("network", "Network error"));
    xhr.ontimeout = () => reject(new UploadError("network", "Timed out"));
    const stop = () => xhr.abort();
    xhr.onabort = () => reject(new UploadError("aborted", "Upload cancelled"));
    signal.addEventListener("abort", stop, { once: true });
    xhr.onloadend = () => signal.removeEventListener("abort", stop);
    xhr.send(body ?? null);
  });
}

const wait = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    if (signal.aborted) return reject(new UploadError("aborted", "Upload cancelled"));
    const t = setTimeout(resolve, ms);
    signal.addEventListener("abort", () => (clearTimeout(t), reject(new UploadError("aborted", "Upload cancelled"))), { once: true });
  });

/**
 * Upload `file` to `bucket/path` using the signed upload `token`.
 * `onProgress(fraction)` is called with 0…1 as bytes reach the server.
 */
export function resumableUpload(opts: {
  supabaseUrl: string;
  anonKey: string;
  bucket: string;
  path: string;
  token: string;
  file: File;
  onProgress?: (fraction: number) => void;
}): ResumableUpload {
  const ctl = new AbortController();
  const { file } = opts;
  const total = file.size;
  const base = { "Tus-Resumable": "1.0.0", apikey: opts.anonKey, "x-signature": opts.token };
  let reported = -1;
  const progress = (bytes: number) => {
    const f = total ? Math.min(1, bytes / total) : 1;
    const pct = Math.floor(f * 100);
    if (pct !== reported) {
      reported = pct;
      opts.onProgress?.(f);
    }
  };

  const run = async () => {
    const signal = ctl.signal;
    const meta = (
      [
        ["bucketName", opts.bucket],
        ["objectName", opts.path],
        ["contentType", file.type || "application/octet-stream"],
        ["cacheControl", "3600"],
      ] as const
    )
      .map(([k, v]) => `${k} ${b64(v)}`)
      .join(",");

    // 1) Create the upload. The server refuses a file over the size limit here, before any bytes go.
    let location = "";
    for (let attempt = 0; ; attempt++) {
      try {
        const r = await request("POST", endpoint(opts.supabaseUrl), { ...base, "Upload-Length": String(total), "Upload-Metadata": meta }, signal);
        if (r.status === 201 && r.headers("Location")) {
          location = new URL(r.headers("Location")!, endpoint(opts.supabaseUrl)).toString();
          break;
        }
        if (r.status >= 400 && r.status < 500 && r.status !== 429) throw new UploadError(kindOf(r.status, r.body), r.body || `HTTP ${r.status}`);
        throw new UploadError("network", `HTTP ${r.status}`);
      } catch (e) {
        if (!(e instanceof UploadError) || e.kind !== "network" || attempt >= RETRY_MS.length) throw e;
        await wait(RETRY_MS[attempt]!, signal);
      }
    }

    // 2) Send 6 MB chunks; after a failure ask the server where it got to (HEAD) and go on from there.
    let offset = 0;
    let failures = 0;
    progress(0);
    while (offset < total) {
      const chunk = file.slice(offset, Math.min(offset + CHUNK, total));
      try {
        const r = await request(
          "PATCH",
          location,
          { ...base, "Upload-Offset": String(offset), "Content-Type": "application/offset+octet-stream" },
          signal,
          chunk,
          (sent) => progress(offset + sent),
        );
        if (r.status === 204 || r.status === 200) {
          offset = Number(r.headers("Upload-Offset") ?? offset + chunk.size);
          failures = 0;
          progress(offset);
          continue;
        }
        if (r.status === 409) throw new UploadError("network", "Offset mismatch"); // re-sync below
        if (r.status >= 400 && r.status < 500 && r.status !== 429) throw new UploadError(kindOf(r.status, r.body), r.body || `HTTP ${r.status}`);
        throw new UploadError("network", `HTTP ${r.status}`);
      } catch (e) {
        if (!(e instanceof UploadError) || e.kind !== "network" || failures >= RETRY_MS.length) throw e;
        await wait(RETRY_MS[failures++]!, signal);
        try {
          const h = await request("HEAD", location, base, signal);
          const at = Number(h.headers("Upload-Offset"));
          if (h.status < 300 && Number.isFinite(at)) offset = at;
          else if (h.status === 404 || h.status === 410) throw new UploadError("expired", "The upload expired");
        } catch (he) {
          if (he instanceof UploadError && he.kind !== "network") throw he;
          // still offline: the next PATCH attempt fails and waits again
        }
      }
    }
    progress(total);
  };

  return { done: run(), abort: () => ctl.abort() };
}

/** A message a seller can act on. */
export function uploadErrorMessage(e: unknown, name: string, maxMb: number): string {
  const kind = e instanceof UploadError ? e.kind : "failed";
  switch (kind) {
    case "too_large":
      return `${name} is bigger than storage allows right now (${maxMb} MB). Export a smaller file, or ask Retexia support.`;
    case "type":
      return `${name}: use an MP4 or MOV video, or a JPG or PNG image.`;
    case "expired":
      return "The upload link expired. Remove it and add it again.";
    case "network":
      return "Upload stopped: check your internet, then remove it and add it again.";
    case "aborted":
      return "Upload cancelled.";
    default:
      return "Upload failed. Remove it and add it again.";
  }
}

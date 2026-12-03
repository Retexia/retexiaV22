"use client";

import { UploadError, type ResumableUpload } from "./resumable-upload";

/**
 * Multipart upload straight to Cloudflare R2 with presigned part links (made on
 * the server, so no key is in the browser). Sends PARALLEL parts at once, which
 * uses the whole connection, retries a failed part on its own, and reports
 * progress over all parts. The bucket's CORS must expose ETag.
 */

const PARALLEL = 4;
const RETRY_MS = [1000, 3000, 5000, 10000, 20000];

function put(url: string, body: Blob, signal: AbortSignal, onSent: (bytes: number) => void): Promise<string> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) return reject(new UploadError("aborted", "Upload cancelled"));
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.upload.onprogress = (e) => onSent(e.loaded);
    xhr.onload = () => {
      const etag = xhr.getResponseHeader("ETag");
      if (xhr.status >= 200 && xhr.status < 300 && etag) return resolve(etag);
      const text = String(xhr.responseText || "").slice(0, 300);
      if (xhr.status === 403 && /expired/i.test(text)) return reject(new UploadError("expired", text));
      if (xhr.status >= 200 && xhr.status < 300) return reject(new UploadError("failed", "No ETag: the bucket's CORS must expose ETag"));
      reject(new UploadError(xhr.status >= 500 || xhr.status === 429 ? "network" : "failed", text || `HTTP ${xhr.status}`));
    };
    xhr.onerror = () => reject(new UploadError("network", "Network error"));
    xhr.onabort = () => reject(new UploadError("aborted", "Upload cancelled"));
    const stop = () => xhr.abort();
    signal.addEventListener("abort", stop, { once: true });
    xhr.onloadend = () => signal.removeEventListener("abort", stop);
    xhr.send(body);
  });
}

const wait = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    if (signal.aborted) return reject(new UploadError("aborted", "Upload cancelled"));
    const t = setTimeout(resolve, ms);
    signal.addEventListener("abort", () => (clearTimeout(t), reject(new UploadError("aborted", "Upload cancelled"))), { once: true });
  });

/**
 * Uploads `file` in `partSize` pieces to `urls` (one per part, 1-based order),
 * then `finish(parts)` joins them on the server.
 */
export function r2Upload(opts: {
  file: File;
  partSize: number;
  urls: string[];
  finish: (parts: { n: number; etag: string }[]) => Promise<void>;
  onProgress?: (fraction: number) => void;
}): ResumableUpload {
  const ctl = new AbortController();
  const { file, partSize, urls } = opts;
  const total = file.size;
  const sent = new Array<number>(urls.length).fill(0);
  let reported = -1;
  const progress = () => {
    const f = total ? Math.min(1, sent.reduce((a, b) => a + b, 0) / total) : 1;
    // Never show 100 % before the server has joined the parts.
    const pct = Math.min(99, Math.floor(f * 100));
    if (pct !== reported) {
      reported = pct;
      opts.onProgress?.(pct / 100);
    }
  };

  const run = async () => {
    const signal = ctl.signal;
    if (Math.ceil(total / partSize) !== urls.length) throw new UploadError("failed", "Part count mismatch");
    progress();
    const parts: { n: number; etag: string }[] = [];
    let next = 0;
    const worker = async () => {
      while (next < urls.length) {
        const i = next++;
        const blob = file.slice(i * partSize, Math.min((i + 1) * partSize, total));
        for (let attempt = 0; ; attempt++) {
          try {
            const etag = await put(urls[i]!, blob, signal, (b) => ((sent[i] = b), progress()));
            sent[i] = blob.size;
            progress();
            parts.push({ n: i + 1, etag });
            break;
          } catch (e) {
            sent[i] = 0;
            progress();
            if (!(e instanceof UploadError) || e.kind !== "network" || attempt >= RETRY_MS.length) throw e;
            await wait(RETRY_MS[attempt]!, signal);
          }
        }
      }
    };
    try {
      await Promise.all(Array.from({ length: Math.min(PARALLEL, urls.length) }, worker));
    } catch (e) {
      ctl.abort(); // stop the other parts
      throw e;
    }
    if (signal.aborted) throw new UploadError("aborted", "Upload cancelled");
    await opts.finish(parts);
    opts.onProgress?.(1);
  };

  return { done: run(), abort: () => ctl.abort() };
}

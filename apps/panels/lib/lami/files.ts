import "server-only";

import sharp from "sharp";
import { BUCKET, lamiDb } from "./db";

/** A photo from the shop: opened and written again as a clean JPG/PNG (no hidden data), max 1600 px. */
export async function cleanPhoto(file: File, keepClear: boolean): Promise<{ bytes: Buffer; ext: "jpg" | "png"; type: string } | "photo" | "photoBig"> {
  if (!file.size) return "photo";
  if (file.size > 10 * 1024 * 1024) return "photoBig";
  try {
    const image = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 60_000_000 }).rotate();
    const { format, hasAlpha } = await image.metadata();
    if (!format || !["jpeg", "png", "webp"].includes(format)) return "photo";
    const small = image.resize(1600, 1600, { fit: "inside", withoutEnlargement: true });
    if (keepClear && hasAlpha) return { bytes: await small.png().toBuffer(), ext: "png", type: "image/png" };
    return { bytes: await small.flatten({ background: "#ffffff" }).jpeg({ quality: 90 }).toBuffer(), ext: "jpg", type: "image/jpeg" };
  } catch {
    return "photo";
  }
}

/** The one or two strongest colours of a logo. Grey, white and black don't count. */
export async function coloursOf(bytes: Buffer): Promise<string[]> {
  const { data } = await sharp(bytes).resize(64, 64, { fit: "inside" }).flatten({ background: "#ffffff" }).toColourspace("srgb").raw().toBuffer({ resolveWithObject: true });
  const found = new Map<number, { n: number; rgb: [number, number, number] }>();
  for (let i = 0; i + 2 < data.length; i += 3) {
    const rgb: [number, number, number] = [data[i]!, data[i + 1]!, data[i + 2]!], max = Math.max(...rgb), min = Math.min(...rgb);
    if (max - min < 48 || max < 50) continue;
    const [r, g, b] = rgb, d = max - min, h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4, key = Math.round(h * 2) % 12;
    const f = found.get(key) ?? { n: 0, rgb: [0, 0, 0] };
    found.set(key, { n: f.n + 1, rgb: [f.rgb[0] + r, f.rgb[1] + g, f.rgb[2] + b] });
  }
  const best = [...found.values()].sort((a, b) => b.n - a.n), most = best[0]?.n ?? 0;
  return best.filter((x) => x.n >= 12 && x.n > most * 0.2).slice(0, 2).map((x) => `#${x.rgb.map((v) => Math.round(v / x.n).toString(16).padStart(2, "0")).join("")}`);
}

export async function saveFile(path: string, bytes: Buffer, contentType: string) {
  const { error } = await lamiDb().storage.from(BUCKET).upload(path, bytes, { contentType, upsert: true });
  if (error) throw new Error(`lami upload: ${error.message}`);
}

export async function readFile(path: string): Promise<Buffer | null> {
  const { data, error } = await lamiDb().storage.from(BUCKET).download(path);
  return error || !data ? null : Buffer.from(await data.arrayBuffer());
}

export async function linkFor(path: string, download?: string): Promise<string | null> {
  const { data } = await lamiDb().storage.from(BUCKET).createSignedUrl(path, 3600, download ? { download } : undefined);
  return data?.signedUrl ?? null;
}

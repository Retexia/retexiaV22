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

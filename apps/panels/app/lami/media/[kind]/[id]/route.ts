import { NextResponse, type NextRequest } from "next/server";
import sharp from "sharp";
import { linkFor, readFile } from "@/lib/lami/files";
import { STYLES } from "@/lib/lami/options";
import { getLami, samples } from "@/lib/lami/session";

const no = () => new NextResponse("Not found", { status: 404, headers: { "cache-control": "no-store" } });

/**
 * Lami's private pictures and videos. The file's path is looked up with the person's own session
 * (the database shows only their shop), then read by the server. Nobody can guess or share a path.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ kind: string; id: string }> }) {
  const { kind, id } = await params;
  const { allowed, shop, mine } = await getLami();
  if (!allowed) return no();
  const uuid = /^[0-9a-f-]{36}$/i.test(id);
  const q = request.nextUrl.searchParams;

  let path: string | null = null;
  let name = "lami";
  if (kind === "sample") {
    const style = STYLES.find((s) => s.key === id)?.value;
    path = style ? ((await samples())[style] ?? null) : null;
  } else if (kind === "logo") {
    path = shop?.logo_path ?? null;
  } else if (kind === "product" && uuid) {
    const { data } = await mine.from("lami_products").select("photo_path").eq("id", id).maybeSingle();
    path = data?.photo_path ?? null;
  } else if (kind === "photo" && uuid) {
    const { data } = await mine.from("lami_media").select("path").eq("id", id).maybeSingle();
    path = data?.path ?? null;
  } else if ((kind === "post" || kind === "video") && uuid) {
    const { data } = await mine.from("lami_posts").select("picture_path, video_path, product_name").eq("id", id).maybeSingle();
    path = (kind === "video" ? data?.video_path : data?.picture_path) ?? null;
    name = String(data?.product_name ?? "").replace(/[^\p{L}\p{N} -]/gu, "").trim().slice(0, 60) || "lami";
  }
  if (!path) return no();

  if (kind === "video") {
    // Phones ask for a video in pieces: a one-hour private link does that well.
    const link = await linkFor(path, q.get("download") ? `${name}.mp4` : undefined);
    return link ? NextResponse.redirect(link, { headers: { "cache-control": "no-store" } }) : no();
  }
  const file = await readFile(path);
  if (!file) return no();
  const type = path.endsWith(".png") ? "image/png" : path.endsWith(".webp") ? "image/webp" : "image/jpeg";
  if (q.get("download")) {
    return new NextResponse(new Uint8Array(file), {
      headers: { "content-type": type, "content-disposition": `attachment; filename="lami.${path.split(".").pop()}"; filename*=UTF-8''${encodeURIComponent(name)}.${path.split(".").pop()}`, "cache-control": "no-store" },
    });
  }
  const width = [160, 400, 800, 1400].find((w) => w >= Number(q.get("w") ?? 800)) ?? 1400;
  const small = await sharp(file).resize({ width, withoutEnlargement: true }).webp({ quality: 84 }).toBuffer();
  return new NextResponse(new Uint8Array(small), { headers: { "content-type": "image/webp", "cache-control": "private, max-age=86400", vary: "cookie" } });
}

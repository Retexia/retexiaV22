import type { Metadata } from "next";
import { PhotosView } from "@/components/lami/panel/photos";
import { requireShop } from "@/lib/lami/session";

export const metadata: Metadata = { title: "Photo library" };

export default async function PhotosPage() {
  const { mine } = await requireShop("/photos");
  const { data } = await mine.from("lami_media").select("id, note, created_at").eq("hidden", false).order("created_at", { ascending: false }).limit(300);
  return <PhotosView list={(data as { id: string; note: string }[] | null) ?? []} />;
}

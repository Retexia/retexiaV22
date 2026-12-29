import { Badge, Button, Card } from "@retexia/ui";
import { Check, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import { ChannelMark } from "@/components/lami/panel/bits";
import type { Channel } from "@/lib/lami/brain/types";
import { pageT } from "@/lib/lami/lang";
import type { ChannelRow } from "@/lib/lami/manager";
import { requireShop } from "@/lib/lami/session";

export const metadata: Metadata = { title: "Connections" };

export default async function ConnectPage() {
  const { mine } = await requireShop("/connect");
  const [t, { data }] = await Promise.all([pageT(), mine.from("lami_channels").select("id, shop_id, kind, external_id, name, status, connected_at")]);
  const rows = (data as ChannelRow[] | null) ?? [];
  const cards: { kind: Channel; name: string; does: string[] }[] = [
    { kind: "facebook", name: t("Facebook Page and Messenger", "Facebook පේජ් එක සහ Messenger"), does: [t("Posts and stories at the right time", "හරි වෙලාවට පෝස්ට් සහ ස්ටෝරි"), t("Answers comments and Messenger", "කමෙන්ට් සහ Messenger වලට උත්තර"), t("Hides spam and other sellers' numbers", "ස්පෑම් සහ වෙන අයගේ නම්බර් හංගනවා")] },
    { kind: "instagram", name: "Instagram", does: [t("Posts, stories and Reels", "පෝස්ට්, ස්ටෝරි සහ රීල්ස්"), t("Answers comments and direct messages", "කමෙන්ට් සහ DM වලට උත්තර"), t("First comment under every post", "හැම පෝස්ට් එකකම පළවෙනි කමෙන්ට් එක")] },
    { kind: "whatsapp", name: "WhatsApp Business", does: [t("Answers prices and delivery in seconds", "මිල, ඩිලිවරි ගැන තත්පර කීපෙන් උත්තර"), t("Takes the whole order in the chat", "චැට් එකෙන්ම මුළු ඕඩර් එක ගන්නවා"), t("Health products by phone only", "සෞඛ්‍ය නිෂ්පාදන ෆෝන් එකෙන් විතරයි")] },
  ];
  return (
    <div className="grid gap-6">
      <header className="grid gap-1"><h1 className="type-h1 text-ink">{t("Connections", "සම්බන්ධ කිරීම්")}</h1><p className="type-body text-ink-muted">{t("Connect once. After that Lami posts and answers for you.", "එක පාරක් සම්බන්ධ කරන්න. ඊට පස්සේ පෝස්ට් කරන්නෙත් උත්තර දෙන්නෙත් ලාමි.")}</p></header>
      {rows.some((r) => r.status === "connected") ? null : <Card className="flex flex-wrap items-center gap-4 !p-5"><span className="grid size-11 shrink-0 place-items-center rounded-full bg-warning-soft text-warning"><ShieldCheck aria-hidden size={22} /></span><div className="min-w-0 flex-1 basis-64"><p className="type-h3 text-ink">{t("Waiting for Meta's approval", "Meta අනුමැතිය එනකන් ඉන්නවා")}</p><p className="type-body text-ink-muted">{t("Meta must check Retexia before Lami may post or answer for real. We use only Meta's official way, so your page stays safe. Everything else works now.", "ලාමි ඇත්තටම පෝස්ට් කරන්න, උත්තර දෙන්න කලින් Meta එක Retexia බලන්න ඕන. අපි පාවිච්චි කරන්නේ Meta නිල ක්‍රමය විතරයි, ඒ නිසා ඔයාගේ පේජ් එක ආරක්ෂිතයි. ඉතුරු ඔක්කොම දැන්ම වැඩ.")}</p></div><Button href="/try" variant="secondary">{t("Test Lami now", "දැන්ම ලාමිව ටෙස්ට් කරන්න")}</Button></Card>}
      <div className="grid gap-4 md:grid-cols-3">
        {cards.map((c) => {
          const row = rows.find((r) => r.kind === c.kind);
          return (
            <Card as="section" key={c.kind} className="flex flex-col gap-4 !p-5">
              <div className="flex items-center gap-3"><ChannelMark kind={c.kind} size={40} /><h2 className="type-h3 text-ink">{c.name}</h2></div>
              <ul className="grid flex-1 content-start gap-2">{c.does.map((d) => <li key={d} className="flex items-start gap-2 type-body text-ink"><Check aria-hidden size={16} strokeWidth={2.5} className="mt-1 shrink-0 text-brand" />{d}</li>)}</ul>
              {row ? <p className="flex items-center justify-between gap-2 type-body text-ink"><span className="truncate">{row.name || row.external_id}</span><Badge tone={row.status === "connected" ? "success" : "warning"}>{row.status === "connected" ? t("Connected", "සම්බන්ධයි") : t("Connect again", "ආයෙත් සම්බන්ධ කරන්න")}</Badge></p> : <Badge tone="warning" className="justify-self-start self-start">{t("Opens after Meta's approval", "Meta අනුමැතියෙන් පස්සේ ඇරෙනවා")}</Badge>}
            </Card>
          );
        })}
      </div>
    </div>
  );
}

import "server-only";

import type { Channel } from "./brain/types";
import { lamiDb } from "./db";
import { answerChat, answerComment } from "./answer";

type Any = Record<string, unknown>;
const list = (v: unknown) => (Array.isArray(v) ? (v as Any[]) : []);
const obj = (v: unknown) => (v && typeof v === "object" ? (v as Any) : {});
const s = (v: unknown) => (typeof v === "string" ? v : typeof v === "number" ? String(v) : "");

export type Job = { shop: string; chat?: string; comment?: string };

async function shopOf(kind: Channel, id: string): Promise<{ shop: string; id: string } | null> {
  if (!id) return null;
  const { data } = await lamiDb().from("lami_channels").select("id, shop_id").eq("kind", kind).eq("external_id", id).neq("status", "off").maybeSingle();
  return data ? { shop: data.shop_id as string, id: data.id as string } : null;
}

/** What Meta sent → rows in the inbox and comments. Returns what Lami should think about, once per chat. */
export async function takeIn(body: unknown): Promise<Job[]> {
  const db = lamiDb(), jobs = new Map<string, Job>(), b = obj(body), object = s(b.object);
  const message = async (shop: string, channel: Channel, m: Any) => {
    const { data, error } = await db.rpc("lami_receive", { p_shop: shop, p: { channel, ...m } });
    if (error) throw error;
    const r = data as { ok: boolean; new?: boolean; chat?: string };
    if (r.ok && r.new && r.chat) jobs.set(r.chat, { shop, chat: r.chat });
  };
  const comment = async (shop: string, channel: "facebook" | "instagram", c: Any) => {
    const { data } = await db.from("lami_comments").upsert({ shop_id: shop, channel, ...c }, { onConflict: "shop_id,external_id", ignoreDuplicates: true }).select("id");
    if (data?.[0]) jobs.set(data[0].id, { shop, comment: data[0].id });
  };

  for (const e of list(b.entry)) {
    if (object === "whatsapp_business_account") {
      for (const ch of list(e.changes)) {
        const v = obj(ch.value), at = await shopOf("whatsapp", s(obj(v.metadata).phone_number_id));
        if (!at) continue;
        const names = new Map(list(v.contacts).map((c) => [s(c.wa_id), s(obj(c.profile).name)]));
        for (const m of list(v.messages)) {
          const type = s(m.type), from = s(m.from);
          const text = type === "text" ? s(obj(m.text).body) : type === "button" ? s(obj(m.button).text) : type === "interactive" ? s(obj(obj(m.interactive).button_reply).title) || s(obj(obj(m.interactive).list_reply).title) : s(obj(m[type]).caption);
          await message(at.shop, "whatsapp", { person: from, phone: from, name: names.get(from) ?? "", text, external_id: s(m.id), kind: type === "image" ? "picture" : type === "audio" ? "voice" : type === "document" ? "file" : ["text", "button", "interactive"].includes(type) ? "text" : "other" });
        }
      }
      continue;
    }
    if (object !== "page" && object !== "instagram") continue;
    const channel = object === "page" ? "facebook" : "instagram", at = await shopOf(channel, s(e.id));
    if (!at) continue;
    for (const m of list(e.messaging)) {
      const msg = obj(m.message), id = s(msg.mid);
      if (!id) continue;
      if (msg.is_echo) {
        // The owner answered from their own phone: note it, and let the person talk. Lami's own messages are already saved.
        const { data: who } = await db.from("lami_people").select("id, lami_chats(id)").eq("shop_id", at.shop).eq("channel", channel).eq("external_id", s(obj(m.recipient).id)).maybeSingle();
        const chat = (who as unknown as { lami_chats: { id: string } | { id: string }[] | null } | null)?.lami_chats, chatId = Array.isArray(chat) ? chat[0]?.id : chat?.id;
        if (!chatId || msg.app_id) continue;
        const { error } = await db.from("lami_messages").insert({ shop_id: at.shop, chat_id: chatId, who: "owner", text: s(msg.text), external_id: id, state: "sent" });
        if (!error) await db.from("lami_chats").update({ paused: true, draft: null, last_text: s(msg.text).slice(0, 200), last_from: "owner", last_at: new Date().toISOString() }).eq("id", chatId);
        continue;
      }
      const file = s(list(msg.attachments)[0]?.type);
      await message(at.shop, channel, { person: s(obj(m.sender).id), text: s(msg.text), external_id: id, kind: s(msg.text) ? "text" : file === "image" ? "picture" : file === "audio" ? "voice" : file ? "file" : "other" });
    }
    for (const ch of list(e.changes)) {
      const v = obj(ch.value), from = obj(v.from), field = s(ch.field);
      if (s(from.id) === s(e.id)) continue; // the shop's own comment
      if (channel === "facebook" && field === "feed" && s(v.item) === "comment" && s(v.verb) === "add") await comment(at.shop, "facebook", { external_id: s(v.comment_id), post_ref: s(v.post_id), author: s(from.name).slice(0, 120), text: s(v.message).slice(0, 4000) });
      if (channel === "instagram" && field === "comments") await comment(at.shop, "instagram", { external_id: s(v.id), post_ref: s(obj(v.media).id), author: s(from.username).slice(0, 120), text: s(v.text).slice(0, 4000) });
    }
  }
  return [...jobs.values()];
}

/** After Meta got its quick "ok". One broken chat never stops the others. */
export async function workOn(jobs: Job[]) {
  for (const j of jobs) {
    try {
      if (j.chat) await answerChat(j.shop, j.chat);
      else if (j.comment) await answerComment(j.shop, j.comment);
    } catch (error) {
      console.error("[lami incoming]", error instanceof Error ? error.message : error);
    }
  }
}

import "server-only";

import { checkAnswer, checkComment, commentRule, englishLetters, healthAsked, healthReply, langOf } from "./brain/guard";
import { chatLang, commentPrompt, replyPrompt } from "./brain/prompts";
import { quickAnswer } from "./brain/quick";
import { readAnswer, readComment } from "./brain/read";
import type { Answer } from "./brain/types";
import { lamiDb } from "./db";
import { hideComment, lineFor, privateReply, replyComment, sendMessage } from "./deliver";
import { event, factsOf, shopById, type Chat, type Comment, type Message, type Person } from "./manager";

const MESSAGE = "id, who, text, kind, state, problem, at";

/** Writes a message down, then sends it. A practice chat stays inside Lami. */
export async function say(shopId: string, chat: Pick<Chat, "id" | "channel" | "practice">, to: string, who: "lami" | "owner", text: string): Promise<{ ok: boolean; problem?: string }> {
  const db = lamiDb(), at = new Date().toISOString();
  const { data: row, error } = await db.from("lami_messages").insert({ shop_id: shopId, chat_id: chat.id, who, text, state: chat.practice ? "practice" : "sending" }).select("id").single();
  if (error) throw error;
  await db.from("lami_chats").update({ last_text: text.slice(0, 200), last_from: who, last_at: at, draft: null }).eq("id", chat.id);
  if (chat.practice) return { ok: true };
  const line = await lineFor(shopId, chat.channel);
  const sent = line ? await sendMessage(line, to, text) : { ok: false as const, problem: "reconnect" };
  await db.from("lami_messages").update(sent.ok ? { state: "sent", external_id: sent.id || null } : { state: "failed", problem: sent.problem.slice(0, 300) }).eq("id", row.id);
  return sent.ok ? { ok: true } : { ok: false, problem: sent.problem };
}

/**
 * Lami reads a chat and answers. "auto" follows the shop's choice (off / suggest / by himself);
 * "write" is the owner asking for a suggestion. Practice chats are always answered, so the owner sees the truth.
 */
export async function answerChat(shopId: string, chatId: string, how: "auto" | "write" = "auto"): Promise<{ ok: boolean; problem?: string }> {
  const db = lamiDb();
  const { data: mine } = await db.rpc("lami_take_chat", { p_chat: chatId });
  if (mine !== true) return { ok: false, problem: "thinking_busy" };
  try {
    for (let round = 0; round < 2; round++) {
      const again = await once(shopId, chatId, how);
      if (!again.more) return { ok: again.ok, problem: again.problem };
    }
    return { ok: true };
  } finally {
    await db.from("lami_chats").update({ busy_until: null }).eq("id", chatId);
  }
}

async function once(shopId: string, chatId: string, how: "auto" | "write"): Promise<{ ok: boolean; problem?: string; more?: boolean }> {
  const db = lamiDb();
  const [shop, { data: c }, { data: m }] = await Promise.all([
    shopById(shopId),
    db.from("lami_chats").select("*").eq("id", chatId).eq("shop_id", shopId).maybeSingle(),
    db.from("lami_messages").select(MESSAGE).eq("chat_id", chatId).order("at", { ascending: false }).limit(20),
  ]);
  const chat = c as Chat | null, lines = ((m as Message[] | null) ?? []).reverse();
  if (!shop || !chat) return { ok: false, problem: "no_chat" };
  const { data: p } = await db.from("lami_people").select("*").eq("id", chat.person_id).single();
  const person = p as Person & { external_id: string };
  const f = await factsOf(shop);
  const b = f.brain;
  if (how === "auto" && !chat.practice && (chat.paused || b.replies === "off")) return { ok: true };

  // Everything the customer said since the last answer.
  const lastAnswer = lines.reduce((at, l, i) => (l.who === "lami" || l.who === "owner" ? i : at), -1);
  const news = lines.slice(lastAnswer + 1).filter((l) => l.who === "customer");
  const heard = (news.length ? news : lines.filter((l) => l.who === "customer").slice(-1)).map((l) => l.text).join("\n").trim();
  if (!heard) return { ok: true };
  const newest = lines.filter((l) => l.who === "customer").at(-1)?.id;

  let a: Answer, problem: string | undefined;
  const blank: Answer = { reply: "", intent: "other", product_id: chat.product_id, heat: chat.heat, needs_you: false, why: "", lang: langOf(heard), memo: chat.memo, order: null };
  if (healthAsked(chat.channel, b, f.products, heard, chat.product_id)) {
    a = { ...blank, intent: "question", reply: healthReply(blank.lang, f.shop), why: "health" };
  } else {
    const t = await think(shopId, chat, person, f, lines);
    if (t.answer) a = checkAnswer(t.answer, { ...f, customer: `${heard}\n${person.phone}` }, heard);
    else {
      problem = t.problem;
      const q = quickAnswer(heard, { shop: f.shop, brain: b, products: f.products, faqs: f.faqs, current: chat.product_id });
      a = q ? checkAnswer({ ...blank, reply: q.reply, product_id: q.product_id }, f, heard) : { ...blank, needs_you: true, why: "no_answer" };
    }
  }

  // The customer wrote again while Lami was thinking: read it all once more before saying anything.
  const { data: last } = await db.from("lami_messages").select("id").eq("chat_id", chatId).eq("who", "customer").order("at", { ascending: false }).limit(1).maybeSingle();
  if (last && last.id !== newest) return { ok: true, more: true };

  const { data: now } = await db.from("lami_chats").select("paused").eq("id", chatId).single();
  const alone = chat.practice || (how === "auto" && b.replies === "auto" && !now?.paused && !a.needs_you);
  await db.from("lami_people").update({ language: a.lang }).eq("id", person.id);
  await db.from("lami_chats").update({
    intent: a.intent, heat: a.heat, memo: a.memo.slice(0, 600), product_id: a.product_id ?? chat.product_id,
    status: a.needs_you ? "needs_you" : "open", why: a.needs_you || a.why === "health" ? a.why : "", draft: !alone && a.reply ? { text: a.reply, why: a.why || undefined } : null,
  }).eq("id", chatId);
  if (a.needs_you && !chat.practice) await event(shopId, "needs_you", { chat: chatId, name: person.name, why: a.why });

  // The order is saved before Lami says "thank you", so he never thanks for an order that isn't there.
  if (a.order?.ready && !a.needs_you && (alone || how === "write")) await takeOrder(shopId, chat, a.order);
  if (alone && a.reply) {
    const sent = await say(shopId, chat, person.external_id, "lami", a.reply);
    if (!sent.ok) {
      await db.from("lami_chats").update({ status: "needs_you", why: "not_sent", draft: { text: a.reply } }).eq("id", chatId);
      return { ok: false, problem: sent.problem };
    }
    if (!chat.practice) await db.from("lami_chats").update({ unread: 0 }).eq("id", chatId);
  }
  return { ok: !problem || Boolean(a.reply), problem };
}

async function think(shopId: string, chat: Chat, person: Person, f: Awaited<ReturnType<typeof factsOf>>, lines: Message[]) {
  const { think: ask } = await import("./think");
  const t = await ask(shopId, "reply", replyPrompt({
    ...f, channel: chat.channel, chat: lines.map((l) => ({ who: l.who, text: l.kind === "text" || l.kind === "order" ? l.text : `[${l.kind}] ${l.text}` })), customer: person, memo: chat.memo, product_id: chat.product_id,
  }));
  if (!t.ok) return { answer: null, problem: t.problem as string };
  const heard = lines.filter((l) => l.who === "customer").at(-1)?.text ?? "";
  const answer = readAnswer(t.text, heard);
  if (answer) answer.reply = englishLetters(answer.reply, chatLang(lines));
  return { answer, problem: answer ? undefined : "no_thinking" };
}

async function takeOrder(shopId: string, chat: Chat, o: NonNullable<Answer["order"]>) {
  const db = lamiDb();
  // The same customer still talking about the same open order changes that order; it never becomes two.
  const { data: open } = await db.from("lami_orders").select("id, number").eq("chat_id", chat.id).eq("status", "new").eq("product_id", o.product_id!).gte("created_at", new Date(Date.now() - 86_400_000).toISOString()).limit(1).maybeSingle();
  if (open) {
    await db.from("lami_orders").update({ qty: o.qty, name: o.name, phone: o.phone, address: o.address, updated_at: new Date().toISOString() }).eq("id", open.id);
    return;
  }
  const { data, error } = await db.rpc("lami_order", { p_shop: shopId, p: { chat_id: chat.id, ...o } });
  if (error) throw error;
  const made = data as { id: string; number: number };
  await db.from("lami_messages").insert({ shop_id: shopId, chat_id: chat.id, who: "note", kind: "order", text: String(made.number), state: chat.practice ? "practice" : "received" });
  if (!chat.practice) await event(shopId, "order", { order: made.id, number: made.number });
}

/** Lami reads one comment: the shop's own rules first, then his own thinking. */
export async function answerComment(shopId: string, commentId: string): Promise<{ ok: boolean; problem?: string }> {
  const db = lamiDb();
  const [shop, { data }] = await Promise.all([shopById(shopId), db.from("lami_comments").select("*").eq("id", commentId).eq("shop_id", shopId).maybeSingle()]);
  const c = data as (Comment & { external_id: string }) | null;
  if (!shop || !c || c.action !== "waiting") return { ok: false, problem: "no_comment" };
  const f = await factsOf(shop), mode = f.brain.comments;
  if (mode === "off" && !c.practice) return { ok: true };
  const alone = c.practice || mode === "auto";
  const save = (v: Partial<Comment>) => db.from("lami_comments").update(v).eq("id", c.id);

  const rule = commentRule(c.text, f.brain);
  if (rule) {
    await save({ mood: "spam", reason: rule, reply: "", private_text: "", action: "suggested" });
    return alone ? doComment(shopId, c.id, "hide", "", "") : { ok: true };
  }
  const { think: ask } = await import("./think");
  const t = await ask(shopId, "comment", commentPrompt({ ...f, post: c.post_text, author: c.author, text: c.text }));
  const read = t.ok ? readComment(t.text) : null;
  if (!read) {
    const q = quickAnswer(c.text, { shop: f.shop, brain: f.brain, products: f.products, faqs: f.faqs, current: null });
    await save({ action: q ? "suggested" : "needs_you", mood: q ? "question" : null, reply: q?.reply ?? "", reason: q ? "" : "no_answer" });
    return { ok: Boolean(q), problem: t.ok ? "no_thinking" : t.problem };
  }
  const a = checkComment(read, f);
  await save({ mood: a.hide ? "spam" : a.mood, reply: a.hide ? "" : a.reply, private_text: a.private_text, reason: a.reason, action: a.needs_you ? "needs_you" : a.hide || a.reply ? "suggested" : "nothing" });
  if (a.needs_you || !alone) return { ok: true };
  return a.hide ? doComment(shopId, c.id, "hide", "", "") : a.reply ? doComment(shopId, c.id, "reply", a.reply, a.private_text) : { ok: true };
}

/** Really replies to or hides a comment. The row is taken first, so a double press never replies twice. */
export async function doComment(shopId: string, id: string, what: "reply" | "hide" | "nothing", reply: string, priv: string): Promise<{ ok: boolean; problem?: string }> {
  const db = lamiDb();
  const { data } = await db.from("lami_comments").update({ action: what === "reply" ? "replied" : what === "hide" ? "hidden" : "nothing", reply, private_text: priv, problem: null, acted_at: new Date().toISOString() })
    .eq("id", id).eq("shop_id", shopId).in("action", ["waiting", "suggested", "needs_you", "nothing"]).select("*").maybeSingle();
  const c = data as (Comment & { external_id: string }) | null;
  if (!c) return { ok: false, problem: "no_comment" };
  if (c.practice || what === "nothing") return { ok: true };
  const line = await lineFor(shopId, c.channel);
  const r = !line ? { ok: false as const, problem: "reconnect" } : what === "hide" ? await hideComment(line, c.external_id) : await replyComment(line, c.external_id, reply);
  if (!r.ok) {
    await db.from("lami_comments").update({ action: "needs_you", problem: r.problem.slice(0, 300), acted_at: null }).eq("id", id);
    return { ok: false, problem: r.problem };
  }
  if (what === "reply" && priv) {
    const p = await privateReply(line!, c.external_id, priv);
    if (!p.ok) await db.from("lami_comments").update({ problem: p.problem.slice(0, 300) }).eq("id", id);
  }
  await event(shopId, what === "hide" ? "comment_hidden" : "comment_replied", { comment: id, author: c.author });
  return { ok: true };
}

/** Reads what the AI wrote back. A broken answer becomes null, never a guess. */
import { langOf } from "./guard";
import { FORMATS, TOPICS, type Answer, type CommentAnswer, type Format, type SlotIdea, type Step, type Topic } from "./types";

type Loose = Record<string, unknown>;
const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const id = (v: unknown) => (typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v) ? v : null);
const date = (v: unknown) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) ? v : null);
const oneOf = <T extends string>(v: unknown, list: readonly T[], or: T): T => (list.includes(v as T) ? (v as T) : or);

export function json(text: string): Loose | null {
  const from = text.indexOf("{"), to = text.lastIndexOf("}");
  if (from < 0 || to <= from) return null;
  try {
    const v = JSON.parse(text.slice(from, to + 1));
    return v && typeof v === "object" && !Array.isArray(v) ? (v as Loose) : null;
  } catch {
    return null;
  }
}

export function readAnswer(text: string, heard: string): Answer | null {
  const o = json(text);
  if (!o || typeof o.reply !== "string") return null;
  const ord = o.order && typeof o.order === "object" ? (o.order as Loose) : null;
  return {
    reply: str(o.reply, 1500),
    intent: oneOf(o.intent, ["question", "price", "order", "delivery", "complaint", "greeting", "thanks", "not_interested", "other"] as const, "other"),
    product_id: id(o.product_id),
    heat: Number(o.heat) || 0,
    needs_you: o.needs_you === true,
    why: str(o.why, 60),
    lang: oneOf(o.lang, ["si", "sg", "en", "ta"] as const, langOf(heard)),
    memo: str(o.memo, 400),
    order: ord ? { ready: ord.ready === true, product_id: id(ord.product_id) ?? id(o.product_id), qty: Number(ord.qty) || 1, name: str(ord.name, 120), phone: str(ord.phone, 30), address: str(ord.address, 400) } : null,
  };
}

export function readComment(text: string): CommentAnswer | null {
  const o = json(text);
  if (!o || typeof o.reply !== "string") return null;
  return { mood: oneOf(o.mood, ["good", "question", "neutral", "bad", "spam"] as const, "neutral"), hide: o.hide === true, reply: str(o.reply, 400), private_text: str(o.private_text, 900), needs_you: o.needs_you === true, reason: str(o.reason, 200) };
}

function slot(v: unknown): SlotIdea | null {
  const s = (v ?? {}) as Loose;
  const day = date(s.day), title = str(s.title, 120), idea = str(s.idea, 600);
  if (!day || !title || !idea) return null;
  return { day, format: oneOf<Format>(s.format, FORMATS, "post"), topic: oneOf<Topic>(s.topic, TOPICS, "product"), product_id: id(s.product_id), title, idea, why: str(s.why, 300) };
}
/** Only days that were asked for, and never more ideas than there are places. */
export function readPlan(text: string, days: string[], perDay: number, stories: number, products: string[]): SlotIdea[] {
  const list = json(text)?.plan;
  if (!Array.isArray(list)) return [];
  const count = new Map<string, number>();
  return list.map(slot).filter((s): s is SlotIdea => {
    if (!s || !days.includes(s.day)) return false;
    if (s.format === "reel") s.format = "post";
    const k = `${s.day}${s.format}`, n = (count.get(k) ?? 0) + 1;
    if (n > (s.format === "story" ? stories : perDay)) return false;
    count.set(k, n);
    if (s.product_id && !products.includes(s.product_id)) s.product_id = null;
    return true;
  });
}

const PAGES = ["/new", "/inbox", "/comments", "/orders", "/calendar", "/brain", "/reports", "/connect"];
export function readTalk(text: string): { text: string; steps: Step[] } | null {
  const o = json(text);
  const said = str(o?.text, 2000);
  if (!o || !said) return null;
  const steps: Step[] = [];
  for (const raw of Array.isArray(o.steps) ? o.steps.slice(0, 4) : []) {
    const s = (raw ?? {}) as Loose;
    if (s.do === "plan_week") steps.push({ do: "plan_week" });
    else if (s.do === "add_slot") { const v = slot(s.slot); if (v) steps.push({ do: "add_slot", slot: v }); }
    else if (s.do === "teach") { const q = str(s.question, 300), a = str(s.answer, 800); if (q && a) steps.push({ do: "teach", question: q, answer: a }); }
    else if (s.do === "campaign") { const a = date(s.starts), b = date(s.ends), name = str(s.name, 80), offer = str(s.offer, 300); if (a && b && b >= a && name && offer) steps.push({ do: "campaign", name, offer, starts: a, ends: b }); }
    else if (s.do === "set") {
      const key = oneOf(s.key, ["replies", "comments", "autopilot"] as const, "replies"), value = String(s.value);
      if (s.key === key && (key === "autopilot" ? ["off", "ask", "auto"] : ["off", "suggest", "auto"]).includes(value)) steps.push({ do: "set", key, value });
    } else if (s.do === "open" && PAGES.includes(String(s.page))) steps.push({ do: "open", page: String(s.page) });
  }
  return { text: said, steps };
}

/** Lami's brain: the plain shapes shared by the server, the pages and the tests. */

export type Channel = "facebook" | "instagram" | "whatsapp";
export type ChatLang = "si" | "sg" | "en" | "ta";

export type Brain = {
  shop_id: string;
  tone: "friendly" | "funny" | "polite" | "premium";
  reply_length: "short" | "medium";
  emojis: boolean;
  address: string;
  delivery: string;
  payment: string;
  returns: string;
  hours: { always: boolean; from: string; to: string };
  extra: string;
  never_say: string;
  human_words: string[];
  replies: "off" | "suggest" | "auto";
  comments: "off" | "suggest" | "auto";
  take_orders: boolean;
  health_block: boolean;
  comment_rules: { hide_phones: boolean; hide_links: boolean; hide_words: string[]; hide_rude: boolean; private: boolean; first_comment: string };
  autopilot: "off" | "ask" | "auto";
  posts_a_day: number;
  stories_a_day: number;
  post_times: string[];
  story_times: string[];
  mix: Record<Topic, number>;
  limit_answers: number;
};

export const TOPICS = ["product", "offer", "tip", "question", "story", "occasion"] as const;
export type Topic = (typeof TOPICS)[number];
export const FORMATS = ["post", "story", "reel"] as const;
export type Format = (typeof FORMATS)[number];

export const defaultBrain = (shop_id = ""): Brain => ({
  shop_id, tone: "friendly", reply_length: "short", emojis: true, address: "", delivery: "", payment: "", returns: "", hours: { always: true, from: "09:00", to: "20:00" }, extra: "", never_say: "",
  human_words: ["complaint", "refund", "manager", "damaged", "wrong item", "පැමිණිල්ල", "සල්ලි ආපහු", "කැඩිලා"], replies: "suggest", comments: "suggest", take_orders: true, health_block: true,
  comment_rules: { hide_phones: true, hide_links: true, hide_words: [], hide_rude: true, private: true, first_comment: "" }, autopilot: "ask", posts_a_day: 1, stories_a_day: 0,
  post_times: ["18:30"], story_times: ["12:00"], mix: { product: 50, offer: 15, tip: 15, question: 10, story: 10, occasion: 0 }, limit_answers: 500,
});

export type BrainShop = { name: string; about: string; phone: string };
export type BrainProduct = { id: string; name: string; price: string; facts: string };
export type Faq = { question: string; answer: string };
export type Line = { who: "customer" | "lami" | "owner" | "note"; text: string };

export type Answer = {
  reply: string;
  intent: "question" | "price" | "order" | "delivery" | "complaint" | "greeting" | "thanks" | "not_interested" | "other";
  product_id: string | null;
  heat: number;
  needs_you: boolean;
  why: string;
  lang: ChatLang;
  memo: string;
  order: { ready: boolean; product_id: string | null; qty: number; name: string; phone: string; address: string } | null;
};

export type CommentAnswer = { mood: "good" | "question" | "neutral" | "bad" | "spam"; hide: boolean; reply: string; private_text: string; needs_you: boolean; reason: string };
export type SlotIdea = { day: string; format: Format; topic: Topic; product_id: string | null; title: string; idea: string; why: string };
export type Step =
  | { do: "plan_week" }
  | { do: "add_slot"; slot: SlotIdea }
  | { do: "teach"; question: string; answer: string }
  | { do: "campaign"; name: string; offer: string; starts: string; ends: string }
  | { do: "set"; key: "replies" | "comments" | "autopilot"; value: string }
  | { do: "open"; page: string };

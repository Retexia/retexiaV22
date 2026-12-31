import { DESIGNS } from "./business";

/** The choices of the two n8n workflows, word for word (n8n compares them exactly). Shared by server and browser. */

export const SIZES = [
  { value: "Post (4:5)", key: "post", ratio: 4 / 5 },
  { value: "Story or Reel cover (9:16)", key: "tall", ratio: 9 / 16 },
  { value: "Square (1:1)", key: "square", ratio: 1 },
] as const;
export const TALL = "Story or Reel cover (9:16)";
export const ratioOf = (size: string) => SIZES.find((s) => s.value === size)?.ratio ?? 4 / 5;

export const STYLES = [
  { value: "Let Lami choose", key: "choose" },
  { value: "Clean and minimal", key: "clean" },
  { value: "Full and detailed", key: "full" },
  { value: "Dark luxury", key: "dark" },
  { value: "Bright and funny", key: "bright" },
  { value: "Paper cut-out", key: "paper" },
  { value: "Real-life photo", key: "photo" },
  { value: "Big bold letters", key: "bold" },
] as const;
export type StyleKey = (typeof STYLES)[number]["key"];
/** Every look a post can have: the nine detailed designs first, then the simple ones. */
export const LOOKS = [...DESIGNS.map(({ value, key }) => ({ value, key })), ...STYLES];

export const MOODS = [
  { value: "Casual and funny", key: "funny" },
  { value: "Warm and friendly", key: "warm" },
  { value: "Cool and premium", key: "cool" },
  { value: "Big offer", key: "offer" },
] as const;

export const LANGUAGES = ["Sinhala", "English"] as const;

export const MOTIONS = [
  { value: "Surprise me", key: "surprise" },
  { value: "Crazy mix", key: "mix" },
  { value: "Shape storm", key: "shapes" },
  { value: "Liquid splash", key: "splash" },
  { value: "Burst and land", key: "burst" },
  { value: "Super zoom out", key: "zoom" },
  { value: "Big drop", key: "drop" },
  { value: "Paper cut", key: "cut" },
  { value: "Fly through", key: "fly" },
  { value: "Frozen spin", key: "spin" },
  { value: "Funny surprise", key: "joke" },
] as const;
export type MotionKey = (typeof MOTIONS)[number]["key"];

export const ENERGIES = [
  { value: "Crazy", key: "crazy" },
  { value: "Smooth and classy", key: "smooth" },
] as const;

export const MUSIC = [
  { value: "Let Lami choose", key: "choose" },
  { value: "Party beat", key: "party" },
  { value: "Baila style", key: "baila" },
  { value: "Hip-hop", key: "hiphop" },
  { value: "Deep and classy", key: "deep" },
  { value: "Happy and light", key: "happy" },
  { value: "Only sound effects", key: "effects" },
] as const;

export type Lang = "en" | "si";
export type Step = "waiting" | "thinking" | "drawing" | "checking" | "done" | "failed";
export const isRunning = (step: string | null | undefined) => Boolean(step) && step !== "done" && step !== "failed";

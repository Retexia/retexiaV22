import "server-only";

import { z } from "zod";
import { getLami } from "./session";

/** Every answer is a short word the page turns into a friendly sentence. */
export type Done<T = object> = ({ ok: true } & T) | { ok: false; problem: string };

export class Stop extends Error {}
export const line = (max: number) => z.string().trim().transform((s) => s.replace(/\s+/g, " ").slice(0, max));
export const long = (max: number) => z.string().trim().transform((s) => s.slice(0, max));
export const values = <T extends { value: string }>(list: readonly T[]) => list.map((x) => x.value) as [string, ...string[]];
export const DAY = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "day").refine((d) => !Number.isNaN(Date.parse(d)), "day");
export const TIME = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "time");

/** Signed in and on Lami's list, or stop. Every action starts here. */
export async function me() {
  const who = await getLami();
  if (!who.userId || !who.allowed) throw new Stop("no_shop");
  return { ...who, userId: who.userId };
}
export async function myShop() {
  const who = await me();
  if (!who.shop) throw new Stop("no_shop");
  return { ...who, shop: who.shop };
}
export async function safely<T extends object>(work: () => Promise<Done<T>>): Promise<Done<T>> {
  try {
    return await work();
  } catch (error) {
    if (error instanceof Stop) return { ok: false, problem: error.message };
    if (error instanceof z.ZodError) return { ok: false, problem: error.issues[0]?.message?.match(/^[a-zA-Z_]+$/)?.[0] ?? "bad_order" };
    if (error && typeof error === "object" && "digest" in error) throw error;
    console.error("[lami action]", error);
    return { ok: false, problem: "" };
  }
}

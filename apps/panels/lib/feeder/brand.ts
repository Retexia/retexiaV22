/**
 * One engine, two brands (0061): feeder.retexia.com (Feeder resellers, Feeder's shared product
 * list) and metaflow.retexia.com (any business, its own products, its own courier columns). The
 * same pages, tools and workflows serve both; only these names, the products and the courier
 * file's layout differ. Pure: client components use it too.
 */
export type Space = "feeder" | "metaflow";

export type Brand = {
  space: Space;
  /** "Feeder" / "MetaFlow" */
  name: string;
  /** "Retexia Feeder" / "Retexia MetaFlow" */
  full: string;
  /** The WhatsApp assistant's name: "Lingo Feeder" / "Lingo" */
  lingo: string;
  /** The panel's address, without a trailing slash. */
  host: string;
  /** Feeder's shared product list (Feeder) or the customer's own products (MetaFlow). */
  ownProducts: boolean;
};

export const BRANDS: Record<Space, Brand> = {
  feeder: { space: "feeder", name: "Feeder", full: "Retexia Feeder", lingo: "Lingo Feeder", host: "feeder.retexia.com", ownProducts: false },
  metaflow: { space: "metaflow", name: "MetaFlow", full: "Retexia MetaFlow", lingo: "Lingo", host: "metaflow.retexia.com", ownProducts: true },
};

export const isSpace = (v: unknown): v is Space => v === "feeder" || v === "metaflow";

/** retexia.com (sign-in, account). Falls back to localhost only in development. */
export const webUrl = () =>
  (process.env.NEXT_PUBLIC_WEB_URL || (process.env.NODE_ENV === "production" ? "https://retexia.com" : "http://localhost:3000")).replace(/\/+$/, "");

/** admin.retexia.com (where support mode is started and ends). */
export const adminUrl = () =>
  (process.env.ADMIN_URL || process.env.NEXT_PUBLIC_ADMIN_URL || (process.env.NODE_ENV === "production" ? "https://admin.retexia.com" : "http://localhost:3001")).replace(/\/+$/, "");

/** The public shop page site (one page per seller: business + products). Override with FEEDER_SHOP_URL. */
export const shopUrl = (userId: string) =>
  `${(process.env.FEEDER_SHOP_URL || "https://sethosu.vercel.app").trim().replace(/\/+$/, "")}/${encodeURIComponent(userId)}`;

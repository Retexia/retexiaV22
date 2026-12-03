import type { NextConfig } from "next";

const origin = (url: string | undefined) => {
  try {
    return url ? new URL(url).origin : "";
  } catch {
    return "";
  }
};
const supabase = origin(process.env.NEXT_PUBLIC_SUPABASE_URL);
// Resumable (TUS) uploads use the direct storage host: https://<ref>.storage.supabase.co
const storage = supabase.replace(/^https:\/\/([a-z0-9]+)\.supabase\.co$/, "https://$1.storage.supabase.co");
const isDev = process.env.NODE_ENV !== "production";

const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  // https: — Lingo product photos are public links anywhere (WhatsApp downloads them); images only.
  `img-src 'self' data: blob: https: ${supabase}`,
  // R2: Autopublish videos (uploaded in parts from the browser, previewed from a signed link).
  `media-src 'self' blob: ${supabase} https://*.r2.cloudflarestorage.com`,
  `connect-src 'self' ${supabase} ${storage === supabase ? "" : `${storage} `}https://*.r2.cloudflarestorage.com ${supabase.replace(/^http/, "ws")}${isDev ? " ws://localhost:* http://localhost:*" : ""}`,
  "frame-ancestors 'none'",
  "form-action 'self'",
  "base-uri 'self'",
  "object-src 'none'",
].join("; ");

const nextConfig: NextConfig = {
  transpilePackages: ["@retexia/ui", "@retexia/shared", "@retexia/supabase"],
  poweredByHeader: false,
  images: { unoptimized: true },
  // Photos are resized in the browser (max 2048 px) before upload; this leaves room.
  experimental: { serverActions: { bodySizeLimit: "12mb" } },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
        ],
      },
    ];
  },
};

export default nextConfig;

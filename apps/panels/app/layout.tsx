import "./globals.css";

import { createServerClient } from "@retexia/supabase/server";
import { ThemeStyle } from "@retexia/ui/theme-style";
import type { Metadata, Viewport } from "next";
import { DM_Mono, Noto_Sans_Sinhala, Outfit } from "next/font/google";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import { CompanyFooter } from "@/components/company-footer";
import { Providers } from "@/components/providers";
import { SupportBanner } from "@/components/support-banner";

const outfit = Outfit({ subsets: ["latin"], weight: ["300", "400", "500"], variable: "--font-outfit", display: "swap" });
// Our own file, so a build never waits for Google (app/fonts/README.md).
const dmSans = localFont({ src: "./fonts/dm-sans-latin.woff2", weight: "400 600", variable: "--font-dm-sans", display: "swap" });
const dmMono = DM_Mono({ subsets: ["latin"], weight: ["400"], variable: "--font-dm-mono", display: "swap" });
const sinhala = Noto_Sans_Sinhala({ subsets: ["sinhala"], weight: ["400", "500"], variable: "--font-sinhala", display: "swap", preload: false });

export const metadata: Metadata = {
  title: { default: "Retexia", template: "%s · Retexia" },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
};

async function theme() {
  try {
    const supabase = await createServerClient();
    const [{ data: settings }, { data: products }] = await Promise.all([
      supabase.from("site_settings").select("theme").eq("id", 1).maybeSingle(),
      supabase.from("products").select("slug, color_light, color_dark, color_soft_light, color_soft_dark"),
    ]);
    return { overrides: settings?.theme ?? {}, products: products ?? [] };
  } catch {
    return { overrides: {}, products: [] };
  }
}

export default async function RootLayout({ children }: { children: ReactNode }) {
  const t = await theme();
  return (
    <html lang="en" suppressHydrationWarning className={`${outfit.variable} ${dmSans.variable} ${dmMono.variable} ${sinhala.variable}`}>
      <head>
        <ThemeStyle overrides={t.overrides} products={t.products} />
      </head>
      <body className="min-h-dvh bg-surface text-ink antialiased">
        <Providers>{children}</Providers>
        <CompanyFooter />
        <SupportBanner />
      </body>
    </html>
  );
}

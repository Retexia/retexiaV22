import "./lami.css";
import "./dream.css";

import type { Metadata, Viewport } from "next";
import { Noto_Sans_Sinhala, Outfit } from "next/font/google";
import type { ReactNode } from "react";
import { LangProvider } from "@/components/lami/lang";
import { pageLang } from "@/lib/lami/lang";

const head = Outfit({ subsets: ["latin"], weight: ["600"], variable: "--font-lami", display: "swap" });
const headSi = Noto_Sans_Sinhala({ subsets: ["sinhala"], weight: ["700"], variable: "--font-lami-si", display: "swap", preload: false });

export const metadata: Metadata = { title: { absolute: "Lami · Retexia", template: "%s · Lami" }, description: "Your friendly social media manager.", robots: { index: false, follow: false } };
export const viewport: Viewport = { themeColor: "#dfe8ff", viewportFit: "cover" };

export default async function LamiLayout({ children }: { children: ReactNode }) {
  const lang = await pageLang();
  return (
    <div lang={lang} className={`lami lami-in ${head.variable} ${headSi.variable}`}>
      <LangProvider lang={lang}>{children}</LangProvider>
    </div>
  );
}

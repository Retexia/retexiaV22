import { ImageResponse } from "next/og";
import { COMPANY } from "@/lib/company";
import { getSiteSettings } from "@/lib/content";

export const alt = "Retexia: simple tools that run your business busywork";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const bubble = { display: "flex", padding: "18px 26px", borderRadius: 18, fontSize: 30, lineHeight: 1.35, color: "#16264a" } as const;

/** Default link-preview image: the tagline next to a short example conversation, in the site's colours. */
export default async function OpengraphImage() {
  const settings = await getSiteSettings();
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#ffffff", fontFamily: "sans-serif" }}>
        <div style={{ width: 620, display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "64px 48px 56px 72px" }}>
          <div style={{ display: "flex", fontSize: 44, color: "#2a68d9", letterSpacing: -1 }}>{settings.site_name}</div>
          <div style={{ display: "flex", fontSize: 62, lineHeight: 1.12, letterSpacing: -2, color: "#16264a" }}>{settings.tagline ?? settings.site_name}</div>
          <div style={{ display: "flex", fontSize: 24, color: "#56627d" }}>{`www.retexia.com · ${COMPANY.legalName}`}</div>
        </div>
        <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", gap: 20, background: "#f5f7fb", padding: "0 56px" }}>
          <div style={{ ...bubble, alignSelf: "flex-start", background: "#ffffff" }}>Dress eka M size thiyenawada?</div>
          <div style={{ ...bubble, alignSelf: "flex-end", background: "#dbe7fb" }}>Ow, M thiyenawa. LKR 4,850</div>
          <div style={{ ...bubble, alignSelf: "flex-start", background: "#ffffff" }}>Hari, ekak ganna ona</div>
          <div style={{ ...bubble, flexDirection: "column", alignSelf: "stretch", background: "#ffffff", border: "2px solid #8a94ab" }}>
            <div style={{ display: "flex" }}>Order confirmed</div>
            <div style={{ display: "flex", fontSize: 26, color: "#56627d" }}>1 dress, M, LKR 4,850</div>
          </div>
        </div>
      </div>
    ),
    size,
  );
}

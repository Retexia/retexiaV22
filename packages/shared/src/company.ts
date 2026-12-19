/**
 * Who runs Retexia, exactly as registered, shared by the website, every product
 * panel, receipts and the Meta/TikTok app settings. Change it here only.
 */
export const COMPANY = {
  brand: "Retexia",
  legalName: "RETEXIA (PVT) LTD",
  number: "PV 00382666",
  incorporated: "4 December 2026",
  country: "Sri Lanka",
  director: "Isuru Lakshan Chandrasekara",
  address: "No. 238/7, Rendapola Road, Thalangama North, Battaramulla 10120, Sri Lanka",
  addressLines: ["No. 238/7, Rendapola Road", "Thalangama North", "Battaramulla 10120", "Sri Lanka"],
  phone: "+94 77 057 0109",
  phoneHref: "tel:+94770570109",
  supportEmail: "support@retexia.com",
  privacyEmail: "privacy@retexia.com",
  developerEmail: "developer@retexia.com",
  hours: "Monday to Saturday, 9:00 am to 6:00 pm (Sri Lanka time)",
  site: "https://www.retexia.com",
} as const;

/** Links every Retexia site shows in its footer. Absolute, so they work from any subdomain. */
export const LEGAL_LINKS = [
  { label: "About", href: "https://www.retexia.com/about" },
  { label: "Contact", href: "https://www.retexia.com/contact" },
  { label: "Help", href: "https://www.retexia.com/help" },
  { label: "Privacy Policy", href: "https://www.retexia.com/privacy" },
  { label: "Terms of Service", href: "https://www.retexia.com/terms" },
  { label: "Refund Policy", href: "https://www.retexia.com/refund-policy" },
  { label: "Data Deletion", href: "https://www.retexia.com/data-deletion" },
  { label: "Meta integration", href: "https://www.retexia.com/integrations/meta" },
  { label: "TikTok integration", href: "https://www.retexia.com/integrations/tiktok" },
] as const;

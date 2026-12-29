/**
 * Special days for shops in Sri Lanka. Fixed days are certain; Poya, Ramadan, Hajj and other moon days for 2027
 * are estimates until the government prints its list, and are marked so (sure: false).
 */
export type Special = { day: string; en: string; si: string; sure: boolean; quiet?: boolean; tip: { en: string; si: string } };
const buy = { en: "Good for gifts and offers.", si: "තෑගි සහ offers වලට හොඳයි." };
const calm = { en: "Post something calm. No selling.", si: "සන්සුන් post එකක් දාන්න. විකුණන්න එපා." };
const wish = { en: "A warm greeting works best.", si: "ලස්සන සුබ පැතුමක් හොඳම දේ." };
const fixed = (y: number): Special[] => [
  { day: `${y}-01-01`, en: "New Year's Day", si: "අලුත් අවුරුදු දිනය", sure: true, tip: wish },
  { day: `${y}-01-15`, en: "Thai Pongal", si: "තෛපොංගල්", sure: true, tip: wish },
  { day: `${y}-02-04`, en: "Independence Day", si: "නිදහස් දිනය", sure: true, tip: wish },
  { day: `${y}-02-14`, en: "Valentine's Day", si: "ආදරවන්තයින්ගේ දිනය", sure: true, tip: buy },
  { day: `${y}-03-08`, en: "Women's Day", si: "කාන්තා දිනය", sure: true, tip: buy },
  { day: `${y}-04-14`, en: "Sinhala and Tamil New Year", si: "සිංහල හා දෙමළ අලුත් අවුරුද්ද", sure: true, tip: { en: "The biggest buying time. Start 2 weeks before.", si: "වැඩියෙන්ම බඩු ගන්න කාලේ. සති 2කට කලින් පටන් ගන්න." } },
  { day: `${y}-10-01`, en: "Children's Day", si: "ළමා දිනය", sure: true, tip: buy },
  { day: `${y}-10-06`, en: "Teachers' Day", si: "ගුරු දිනය", sure: true, tip: buy },
  { day: `${y}-12-25`, en: "Christmas", si: "නත්තල", sure: true, tip: buy },
  { day: `${y}-12-31`, en: "New Year's Eve", si: "අවුරුද්දේ අන්තිම දවස", sure: true, tip: buy },
];
const poya = (day: string, en: string, si: string): Special => ({ day, en: `${en} Poya`, si: `${si} පෝය`, sure: false, quiet: true, tip: calm });
const MOON: Special[] = [
  poya("2027-01-22", "Duruthu", "දුරුතු"), poya("2027-02-20", "Navam", "නවම්"), poya("2027-03-21", "Madin", "මැදින්"), poya("2027-04-20", "Bak", "බක්"), poya("2027-05-20", "Vesak", "වෙසක්"), poya("2027-06-18", "Poson", "පොසොන්"),
  poya("2027-07-18", "Esala", "ඇසළ"), poya("2027-08-16", "Nikini", "නිකිණි"), poya("2027-09-15", "Binara", "බිනර"), poya("2027-10-15", "Vap", "වප්"), poya("2027-11-13", "Il", "ඉල්"), poya("2027-12-13", "Unduvap", "උඳුවප්"),
  { day: "2027-03-10", en: "Eid al-Fitr", si: "රාමසාන් උත්සවය", sure: false, tip: wish }, { day: "2027-05-17", en: "Eid al-Adha", si: "හජ් උත්සවය", sure: false, tip: wish }, { day: "2027-10-28", en: "Deepavali", si: "දීපවාලි", sure: false, tip: wish },
];
export const special = (from: string, to: string): Special[] =>
  [...fixed(Number(from.slice(0, 4))), ...(to.slice(0, 4) === from.slice(0, 4) ? [] : fixed(Number(to.slice(0, 4)))), ...MOON].filter((s) => s.day >= from && s.day <= to).sort((a, b) => a.day.localeCompare(b.day));

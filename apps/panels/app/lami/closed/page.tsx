import { redirect } from "next/navigation";
import { LangSwitch } from "@/components/lami/lang-switch";
import { Say } from "@/components/lami/face";
import { webUrl } from "@/lib/env";
import { pageText } from "@/lib/lami/lang";
import { getLami } from "@/lib/lami/session";

/** Signed in, but not on Lami's list. */
export default async function Closed() {
  const { userId, allowed } = await getLami();
  if (!userId) redirect("/");
  if (allowed) redirect("/");
  const t = await pageText();
  return (
    <main className="mx-auto grid min-h-[80dvh] w-full max-w-[680px] content-center gap-6 px-5 py-8">
      <Say title={t.closed.title} mood="oops">{t.closed.line}</Say>
      <a href={webUrl()} className="l-main">{t.closed.button}</a>
      <div className="flex justify-center gap-6"><a href={`${webUrl()}/logout`} className="l-link">{t.closed.other}</a><LangSwitch /></div>
    </main>
  );
}

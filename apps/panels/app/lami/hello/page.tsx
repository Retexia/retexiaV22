import { Face } from "@/components/lami/face";
import { LangSwitch } from "@/components/lami/lang-switch";
import { pageText } from "@/lib/lami/lang";

/** The first page for visitors who aren't signed in. The sign-in itself is Retexia's (www.retexia.com/login). */
export default async function Hello() {
  const t = await pageText();
  return (
    <main className="mx-auto grid min-h-[100dvh] w-full max-w-[1080px] content-between gap-10 px-5 py-5 md:px-10 lg:content-center lg:gap-14">
      <div className="flex items-center justify-between lg:absolute lg:inset-x-10 lg:top-6">
        <span className="text-[22px] font-semibold text-[var(--l-blue)] [font-family:var(--l-head)]">Retexia</span>
        <LangSwitch />
      </div>
      <div className="grid items-center gap-10 lg:grid-cols-[1.1fr_1fr] lg:gap-20">
        <div>
          <Face size={112} mood="happy" />
          <h1 className="mt-7 text-[clamp(42px,12vw,76px)] leading-[1.02] font-semibold">{t.hello.title}</h1>
          <p className="mt-4 max-w-[30ch] text-[20px] leading-relaxed text-[var(--l-soft)]">{t.hello.line}</p>
        </div>
        <div className="hidden gap-4 lg:grid" aria-hidden="true">
          <p className="l-you text-[19px]">{t.hello.chat1}</p>
          <div className="l-talk"><Face size={44} mood="think" /><div className="l-bubble text-[19px]" style={{ animationDelay: "700ms" }}>{t.hello.chat2}</div></div>
        </div>
      </div>
      <div className="grid gap-4 lg:max-w-[440px]">
        <a href="/auth/start?next=/" className="l-main">{t.hello.button}</a>
        <p className="l-note text-center lg:text-start">{t.hello.note}</p>
      </div>
    </main>
  );
}

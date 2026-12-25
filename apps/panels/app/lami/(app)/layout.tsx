import Link from "next/link";
import type { ReactNode } from "react";
import { Face } from "@/components/lami/face";
import { LangSwitch } from "@/components/lami/lang-switch";
import { GearLink, Nav } from "@/components/lami/nav";
import { requireShop } from "@/lib/lami/session";

export default async function Shell({ children }: { children: ReactNode }) {
  const { shop } = await requireShop();
  return (
    <div className="l-shell">
      <header className="l-side max-lg:flex max-lg:items-center max-lg:justify-between max-lg:px-4 max-lg:pt-3">
        <Link href="/" className="flex w-fit items-center gap-2.5 rounded-[16px]">
          <Face size={38} />
          <span className="leading-tight">
            <span className="block text-[21px] font-semibold [font-family:var(--l-head)]">Lami</span>
            <span className="block text-[13px] text-[var(--l-soft)]">Retexia</span>
          </span>
        </Link>
        <div className="flex items-center lg:hidden">
          <LangSwitch />
          <GearLink />
        </div>
        <Nav />
        <div className="mt-auto hidden lg:block">
          <LangSwitch />
          <p className="truncate px-2 text-[14px] text-[var(--l-soft)]">{shop.name}</p>
        </div>
      </header>
      <main className="l-page">{children}</main>
    </div>
  );
}

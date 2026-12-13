import Link from "next/link";
import { getSiteSettings } from "@/lib/content";

export async function AnnouncementBar() {
  const settings = await getSiteSettings();
  if (!settings.announcement_enabled || !settings.announcement_text) return null;
  const href = settings.announcement_href;
  return (
    <div className="bg-brand-soft text-brand">
      <div className="mx-auto flex max-w-[calc(var(--rx-container)_+_2_*_var(--rx-gutter))] justify-center px-gutter py-2 text-center type-label">
        {href ? (
          <Link href={href} className="rounded-sm underline underline-offset-4 hover:text-brand-hover focus-visible:focus-ring">
            {settings.announcement_text}
          </Link>
        ) : (
          <p>{settings.announcement_text}</p>
        )}
      </div>
    </div>
  );
}

import { cn } from "@retexia/ui";
import Image from "next/image";
import { payhereEnabled } from "@/lib/payhere.server";
import { getT } from "@/lib/strings.server";

/**
 * "Secure payments by PayHere" with PayHere's own badge (Visa, Mastercard,
 * American Express and the rest), unchanged from payhere.lk. Shown only while
 * card payment is switched on (PAYHERE_ENABLED).
 */
export async function PayhereBadge({ className }: { className?: string }) {
  if (!payhereEnabled()) return null;
  const t = await getT();
  const alt = t("payhere.badge_alt", "PayHere: Visa, Mastercard, American Express and other cards and wallets accepted");
  return (
    <a
      href="https://www.payhere.lk"
      target="_blank"
      rel="noopener noreferrer"
      className={cn("flex w-full max-w-[561px] flex-col gap-2 rounded-sm focus-visible:focus-ring", className)}
    >
      <span className="type-small text-ink-muted">{t("payhere.secure", "Secure payments by PayHere")}</span>
      <Image src="/payhere/payhere-light.png" alt={alt} width={1122} height={100} sizes="561px" className="h-auto w-full dark:hidden" />
      <Image src="/payhere/payhere-dark.png" alt={alt} width={1122} height={100} sizes="561px" className="hidden h-auto w-full dark:block" />
    </a>
  );
}

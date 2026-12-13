import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";

/** Questions as native <details>: the answers are in the page's HTML and open without JavaScript. */
export function FaqList({ items }: { items: { id: string; question: string; answer: ReactNode }[] }) {
  return (
    <div className="rx-faq divide-y divide-line border-y border-line">
      {items.map((item) => (
        <details key={item.id}>
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 rounded-sm py-5 text-ink transition-hover hover:text-brand focus-visible:focus-ring">
            <h3 className="type-h3">{item.question}</h3>
            <ChevronDown aria-hidden size={20} strokeWidth={1.75} className="rx-faq-chevron shrink-0 text-ink-muted transition-[rotate] duration-200 ease-out" />
          </summary>
          <div className="pb-6">{item.answer}</div>
        </details>
      ))}
    </div>
  );
}

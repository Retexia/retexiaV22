import { cn } from "@retexia/ui";
import { Check } from "lucide-react";

export type ChatMessage = { from: "customer" | "business" | "order"; text: string; time?: string };

const EXAMPLE: ChatMessage[] = [
  { from: "customer", text: "Dress eka M size thiyenawada?" },
  { from: "business", text: "Ow, M thiyenawa. Floral midi dress eka LKR 4,850. Colombo delivery LKR 350." },
  { from: "customer", text: "Hari, ekak ganna ona" },
  { from: "order", text: "Order confirmed\n1 × Floral midi dress, M\nLKR 5,200 with delivery" },
];

/** When each line appears, in ms: about three seconds for the usual four lines. */
function timeline(messages: ChatMessage[]) {
  let at = 150;
  return messages.map((m) => {
    const typing = m.from === "business" ? { at, length: 650 } : null;
    if (typing) at += typing.length;
    const shown = at;
    at += m.from === "business" ? 650 : 450;
    return { typing, shown };
  });
}

/**
 * A WhatsApp-style conversation on one of our surfaces. With `play` it runs
 * once when the page opens (homepage only, see globals.css); the finished
 * conversation is always what is in the page itself.
 */
export function ChatThread({
  messages = EXAMPLE,
  name,
  label,
  customerLabel,
  play = false,
  className,
}: {
  messages?: ChatMessage[];
  /** Who replies, for screen readers (e.g. "Lingo"). */
  name: string;
  /** Visible label: "Example conversation". */
  label: string;
  customerLabel: string;
  play?: boolean;
  className?: string;
}) {
  const times = play ? timeline(messages) : null;
  return (
    <figure className={cn("w-full rounded-lg bg-surface-sunk px-4 pt-4 pb-5 sm:px-6 sm:pt-5 sm:pb-7", className)}>
      <figcaption className="type-small text-ink-muted">{label}</figcaption>
      <ol className="mt-4 flex flex-col gap-3">
        {messages.map((m, i) => {
          const time = times?.[i];
          const style = time ? { ["--at" as string]: `${time.shown}ms` } : undefined;
          const moves = time ? "rx-thread-in" : undefined;
          if (m.from === "order") {
            const [title, ...lines] = m.text.split("\n");
            return (
              <li key={i} className={cn("mt-1 rounded-md border border-line-strong bg-surface-raised px-4 py-3", moves)} style={style}>
                <p className="flex items-center gap-2 type-h3 text-ink">
                  <Check aria-hidden size={18} strokeWidth={2.25} className="shrink-0 text-success" />
                  {title}
                </p>
                {lines.map((line) => (
                  <p key={line} className="pl-[26px] type-body text-ink-muted">
                    {line}
                  </p>
                ))}
              </li>
            );
          }
          const ours = m.from === "business";
          return (
            <li key={i} className={cn("relative flex", ours ? "justify-end" : "justify-start")}>
              {time?.typing ? (
                <span
                  aria-hidden
                  className="rx-thread-typing absolute right-0 bottom-0 flex h-[46px] items-center gap-1.5 rounded-[16px] rounded-br-[4px] bg-accent-soft px-4"
                  style={{ ["--at" as string]: `${time.typing.at}ms`, ["--for" as string]: `${time.typing.length}ms` }}
                >
                  <i className="size-1.5 rounded-full bg-ink-muted" />
                  <i className="size-1.5 rounded-full bg-ink-muted" />
                  <i className="size-1.5 rounded-full bg-ink-muted" />
                </span>
              ) : null}
              <p
                className={cn(
                  "max-w-[86%] rounded-[16px] px-4 py-2.5 type-body whitespace-pre-line text-ink",
                  ours ? "rounded-br-[4px] bg-accent-soft" : "rounded-bl-[4px] bg-surface-raised",
                  moves,
                )}
                style={style}
              >
                <span className="sr-only">{ours ? `${name}: ` : `${customerLabel}: `}</span>
                {m.text}
              </p>
            </li>
          );
        })}
      </ol>
    </figure>
  );
}

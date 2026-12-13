import type { ElementType, ReactNode } from "react";
import { cn } from "../cn";

/** Page column (--rx-container wide, --rx-gutter at the sides). */
export function Container({
  children,
  className,
  size = "page",
  as: As = "div",
}: {
  children: ReactNode;
  className?: string;
  size?: "page" | "content" | "measure";
  as?: ElementType;
}) {
  return (
    <As
      className={cn(
        "mx-auto w-full px-gutter",
        size === "page" && "max-w-[calc(var(--rx-container)_+_2_*_var(--rx-gutter))]",
        size === "content" && "max-w-[calc(var(--rx-content)_+_2_*_var(--rx-gutter))]",
        size === "measure" && "max-w-[calc(var(--rx-measure)_+_2_*_var(--rx-gutter))]",
        className,
      )}
    >
      {children}
    </As>
  );
}

export type SectionHeaderProps = {
  title?: string | null;
  subtitle?: string | null;
  /** h1 for the first section of a page, h2 otherwise. */
  as?: "h1" | "h2";
  /** display-xl (hero), display (page titles) or heading-1 (sections). */
  size?: "xl" | "display" | "h1";
  className?: string;
  id?: string;
};

/** A heading and, if there is one, a sentence under it. Left-aligned like everything else on the page. */
export function SectionHeader({ title, subtitle, as: Heading = "h2", size = "h1", className, id }: SectionHeaderProps) {
  if (!title && !subtitle) return null;
  return (
    <header className={cn("flex flex-col gap-3", size === "xl" && "gap-5", className)}>
      {title ? (
        <Heading
          id={id}
          className={cn(
            "max-w-[22ch] text-balance text-ink",
            size === "xl" && "type-display-xl",
            size === "display" && "type-display",
            size === "h1" && "max-w-[28ch] type-h1",
          )}
        >
          {title}
        </Heading>
      ) : null}
      {subtitle ? <p className={cn("max-w-[58ch] text-pretty text-ink-muted", size === "h1" ? "type-body" : "type-body-lg")}>{subtitle}</p> : null}
    </header>
  );
}

/** A page band: surface or sunk background. */
export function Section({
  id,
  background = "surface",
  children,
  className,
  header,
  labelledBy,
}: {
  id?: string;
  background?: "surface" | "sunk";
  children?: ReactNode;
  className?: string;
  header?: SectionHeaderProps;
  labelledBy?: string;
}) {
  const headingId = header?.title ? (id ? `${id}-title` : undefined) : undefined;
  return (
    <section
      id={id}
      aria-labelledby={labelledBy ?? headingId}
      className={cn("py-14 md:py-20", background === "sunk" ? "bg-surface-sunk" : "bg-surface", className)}
    >
      <Container>
        {header ? <SectionHeader {...header} id={header.id ?? headingId} /> : null}
        {children ? <div className={cn(header && (header.title || header.subtitle) && "mt-8 md:mt-10")}>{children}</div> : null}
      </Container>
    </section>
  );
}

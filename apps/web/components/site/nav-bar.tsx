"use client";

import { Button, cn, isExternalHref } from "@retexia/ui";
import { ChevronDown, Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { MobileUserLinks, UserMenu, useAuthUser } from "./user-menu";

export type NavProduct = { slug: string; name: string; tagline?: string | null; href: string };
export type NavLink = { kind: "link"; label: string; href: string; newTab?: boolean };
export type NavProductsMenu = { kind: "products_menu"; label: string; products: NavProduct[]; allHref: string; allLabel: string };
export type NavButton = {
  kind: "button";
  label: string;
  href: string;
  newTab?: boolean;
  /** Shown instead when the visitor is signed in (e.g. "My account" → /account). */
  signedIn?: { label: string; href: string } | null;
};
export type NavItem = NavLink | NavProductsMenu | NavButton;

type Labels = { openMenu: string; closeMenu: string; main: string };

function isActive(pathname: string, href: string) {
  if (isExternalHref(href) || href.includes("#")) return false;
  const path = href.split("?")[0] ?? href;
  return path === "/" ? pathname === "/" : pathname === path || pathname.startsWith(`${path}/`);
}

const linkClass = (active: boolean) =>
  cn(
    "inline-flex min-h-11 items-center gap-1 rounded-sm px-3 type-label transition-hover focus-visible:focus-ring",
    active ? "text-brand" : "text-ink-muted hover:text-ink",
  );

function NavAnchor({ item, className, active, onClick }: { item: Omit<NavLink, "kind">; className: string; active: boolean; onClick?: () => void }) {
  if (isExternalHref(item.href) || item.newTab) {
    return (
      <a href={item.href} className={className} target={item.newTab ? "_blank" : undefined} rel="noopener noreferrer" onClick={onClick}>
        {item.label}
      </a>
    );
  }
  return (
    <Link href={item.href} className={className} aria-current={active ? "page" : undefined} onClick={onClick}>
      {item.label}
    </Link>
  );
}

/** "Products": opens a plain list of every product under the header. */
function ProductsMenu({ item, pathname }: { item: NavProductsMenu; pathname: string }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const active = item.products.some((p) => isActive(pathname, p.href)) || isActive(pathname, item.allHref);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div
      ref={rootRef}
      className="relative"
      onBlur={(e) => {
        if (!rootRef.current?.contains(e.relatedTarget as Node)) setOpen(false);
      }}
    >
      <button ref={buttonRef} type="button" aria-expanded={open} aria-controls={panelId} onClick={() => setOpen((v) => !v)} className={linkClass(active || open)}>
        {item.label}
        <ChevronDown aria-hidden size={16} strokeWidth={1.75} className={cn("transition-[rotate] duration-200 ease-out", open && "rotate-180")} />
      </button>
      <div
        id={panelId}
        hidden={!open}
        className="absolute top-full left-0 z-50 mt-2 w-[380px] rounded-md border border-line bg-surface-raised p-2 shadow-float animate-[rx-fade-in_160ms_var(--ease-out)]"
      >
        <ul>
          {item.products.map((p) => (
            <li key={p.slug}>
              <Link
                href={p.href}
                onClick={() => setOpen(false)}
                className="group flex flex-col rounded-sm px-3 py-2.5 focus-visible:focus-ring"
              >
                <span className="type-h3 text-ink transition-hover group-hover:text-brand">{p.name}</span>
                {p.tagline ? <span className="type-small text-ink-muted">{p.tagline}</span> : null}
              </Link>
            </li>
          ))}
        </ul>
        <Link
          href={item.allHref}
          onClick={() => setOpen(false)}
          className="mt-1 flex min-h-11 items-center border-t border-line px-3 type-label text-brand transition-hover hover:text-brand-hover focus-visible:focus-ring"
        >
          {item.allLabel}
        </Link>
      </div>
    </div>
  );
}

type Props = {
  brand: ReactNode;
  items: NavItem[];
  /** "Get started" goes to the prices of the product being looked at: first path part → link. */
  startLinks: Record<string, string>;
  themeToggle: ReactNode;
  labels: Labels;
};

/** Slim sticky header. On phones the links open in a full-width menu. */
export function NavBar(props: Props) {
  return (
    // The current path is request data on some routes; the links work without it meanwhile.
    <Suspense fallback={<Bar {...props} pathname="" />}>
      <BarWithPath {...props} />
    </Suspense>
  );
}

function BarWithPath(props: Props) {
  return <Bar {...props} pathname={usePathname() ?? ""} />;
}

function Bar({ brand, items, startLinks, themeToggle, labels, pathname }: Props & { pathname: string }) {
  const auth = useAuthUser();
  const [menuOpen, setMenuOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const menuId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (menuOpen && !dialog.open) dialog.showModal();
    if (!menuOpen && dialog.open) dialog.close();
  }, [menuOpen]);

  const closeMenu = () => setMenuOpen(false);
  const links = items.filter((i): i is NavLink | NavProductsMenu => i.kind !== "button");
  const start = startLinks[pathname.split("/")[1] ?? ""];
  const buttons = items
    .filter((i): i is NavButton => i.kind === "button")
    .map((b) => (auth.status === "user" && b.signedIn ? { ...b, ...b.signedIn } : { ...b, href: start ?? b.href }));

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-surface">
      <div className="mx-auto flex h-16 w-full max-w-[calc(var(--rx-container)_+_2_*_var(--rx-gutter))] items-center gap-4 px-gutter">
        {brand}
        <nav aria-label={labels.main} className="ml-6 hidden items-center lg:flex">
          {links.map((item) =>
            item.kind === "products_menu" ? (
              <ProductsMenu key={item.label} item={item} pathname={pathname} />
            ) : (
              <NavAnchor key={item.label} item={item} active={isActive(pathname, item.href)} className={linkClass(isActive(pathname, item.href))} />
            ),
          )}
        </nav>
        <div className="ml-auto flex items-center gap-1 sm:gap-2">
          {themeToggle}
          <div className="hidden items-center gap-2 lg:flex">
            <UserMenu auth={auth} pathname={pathname} />
            {buttons.map((b) => (
              <Button key={b.label} href={b.href} size="sm" target={b.newTab ? "_blank" : undefined}>
                {b.label}
              </Button>
            ))}
          </div>
          <button
            type="button"
            className="-mr-2 inline-flex size-11 items-center justify-center rounded-sm text-ink focus-visible:focus-ring lg:hidden"
            aria-expanded={menuOpen}
            aria-controls={menuId}
            onClick={() => setMenuOpen(true)}
          >
            <Menu aria-hidden size={24} strokeWidth={1.75} />
            <span className="sr-only">{labels.openMenu}</span>
          </button>
        </div>
      </div>

      <dialog
        ref={dialogRef}
        id={menuId}
        aria-label={labels.main}
        onClose={closeMenu}
        onCancel={(e) => {
          e.preventDefault();
          closeMenu();
        }}
        className="m-0 h-dvh max-h-none w-full max-w-none bg-surface p-0 text-ink open:animate-[rx-fade-in_200ms_var(--ease-out)] backdrop:bg-transparent lg:hidden"
      >
        {menuOpen ? (
          <div className="flex h-full flex-col">
            <div className="flex h-16 shrink-0 items-center justify-between gap-4 border-b border-line px-gutter">
              <div className="flex min-w-0 items-center" onClick={closeMenu}>
                {brand}
              </div>
              <button type="button" onClick={closeMenu} className="-mr-2 inline-flex size-11 items-center justify-center rounded-sm focus-visible:focus-ring">
                <X aria-hidden size={24} strokeWidth={1.75} />
                <span className="sr-only">{labels.closeMenu}</span>
              </button>
            </div>
            <div
              className="flex-1 overflow-y-auto px-gutter pt-2 pb-8"
              onClick={(e) => {
                if ((e.target as HTMLElement).closest("a")) closeMenu();
              }}
            >
              <nav aria-label={labels.main}>
                <ul className="divide-y divide-line">
                  {links.flatMap((item) =>
                    item.kind === "products_menu"
                      ? item.products.map((p) => (
                          <li key={p.slug}>
                            <NavAnchor
                              item={{ label: p.name, href: p.href }}
                              active={isActive(pathname, p.href)}
                              className={cn("flex min-h-12 items-center type-h3 focus-visible:focus-ring", isActive(pathname, p.href) ? "text-brand" : "text-ink")}
                            />
                          </li>
                        ))
                      : [
                          <li key={item.label}>
                            <NavAnchor
                              item={item}
                              active={isActive(pathname, item.href)}
                              className={cn("flex min-h-12 items-center type-body focus-visible:focus-ring", isActive(pathname, item.href) ? "text-brand" : "text-ink")}
                            />
                          </li>,
                        ],
                  )}
                </ul>
              </nav>
              <div className="mt-6 flex flex-col gap-3">
                {buttons.map((b) => (
                  <Button key={b.label} href={b.href} size="lg" fullWidth>
                    {b.label}
                  </Button>
                ))}
                <MobileUserLinks auth={auth} pathname={pathname} />
              </div>
            </div>
          </div>
        ) : null}
      </dialog>
    </header>
  );
}

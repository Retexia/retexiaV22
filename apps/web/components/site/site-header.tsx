import { Logo, ThemeToggle } from "@retexia/ui";
import { freePanelUrl, getNavigation, getProducts, getSiteSettings, getStartingPrices, productHref } from "@/lib/content";
import { getT } from "@/lib/strings.server";
import { NavBar, type NavItem } from "./nav-bar";

export async function SiteHeader() {
  const [settings, navigation, allProducts, prices, t] = await Promise.all([
    getSiteSettings(),
    getNavigation(),
    getProducts(),
    getStartingPrices(),
    getT(),
  ]);

  const products = allProducts.filter((p) => p.status === "live");
  const navProducts = products.map((p) => ({ slug: p.slug, name: p.name, tagline: p.tagline, href: productHref(p) }));

  // On a product's page "Get started" goes to that product's prices; a free product has none, so to its account page.
  const startLinks = Object.fromEntries(
    products.map((p) => [
      p.page_slug ?? p.slug,
      freePanelUrl(p, prices[p.id]) ? "/signup" : `${productHref(p)}#pricing`,
    ]),
  );

  const items: NavItem[] = navigation
    .filter((n) => n.location === "header")
    .flatMap((n): NavItem[] => {
      if (n.kind === "products_menu") {
        return navProducts.length
          ? [{ kind: "products_menu", label: n.label, products: navProducts, allHref: "/products", allLabel: t("nav.all_products", "All products") }]
          : [];
      }
      if (!n.href) return [];
      if (n.kind === "button") {
        return [
          {
            kind: "button",
            label: n.label,
            href: n.href,
            newTab: n.open_in_new_tab,
            signedIn: n.signed_in_label ? { label: n.signed_in_label, href: n.signed_in_href || "/account" } : null,
          },
        ];
      }
      return [{ kind: "link", label: n.label, href: n.href, newTab: n.open_in_new_tab }];
    });

  return (
    <NavBar
      brand={
        <Logo
          name={settings.site_name}
          src={settings.logo_url}
          darkSrc={settings.logo_dark_url}
          homeLabel={t("nav.home", "{site} home", { site: settings.site_name })}
          className="min-h-11"
        />
      }
      items={items}
      startLinks={startLinks}
      themeToggle={
        <ThemeToggle
          className="size-11"
          labels={{
            light: t("theme.light", "Light theme"),
            dark: t("theme.dark", "Dark theme"),
            switchTo: t("theme.switch", "Switch theme"),
          }}
        />
      }
      labels={{
        openMenu: t("nav.open_menu", "Open menu"),
        closeMenu: t("nav.close_menu", "Close menu"),
        main: t("nav.main", "Main"),
      }}
    />
  );
}

"use client";

import { Avatar, Button, DropdownMenu } from "@retexia/ui";
import { createBrowserClient } from "@retexia/supabase/browser";
import { supabaseEnv } from "@retexia/supabase";
import type { User } from "@retexia/supabase";
import { LayoutGrid, LogOut, Package, UserRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useT } from "@/lib/strings-context";

/** "anon" until the browser session says otherwise, so the page's HTML is the signed-out header. */
export type AuthState = { status: "anon" } | { status: "user"; user: User };

/** Signed-in state from the browser session (the header is cached, so this runs client-side). */
export function useAuthUser(): AuthState {
  const [state, setState] = useState<AuthState>({ status: "anon" });
  useEffect(() => {
    if (!supabaseEnv().configured) return;
    const supabase = createBrowserClient();
    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (active) setState(data.session ? { status: "user", user: data.session.user } : { status: "anon" });
    });
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      if (active) setState(session ? { status: "user", user: session.user } : { status: "anon" });
    });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);
  return state;
}

function displayName(user: User) {
  const meta = user.user_metadata as { full_name?: string; name?: string } | undefined;
  return meta?.full_name || meta?.name || user.email || "";
}

async function signOut(router: ReturnType<typeof useRouter>) {
  await createBrowserClient().auth.signOut();
  router.push("/");
  router.refresh();
}

/** /login, coming back to this page afterwards. */
function loginHref(pathname: string) {
  return pathname && pathname !== "/" && !pathname.startsWith("/login") ? `/login?next=${encodeURIComponent(pathname)}` : "/login";
}

/** "Sign in" link, or an avatar menu (Account, Products, Sign out). */
export function UserMenu({ auth, pathname }: { auth: AuthState; pathname: string }) {
  const t = useT();
  const router = useRouter();

  if (auth.status === "anon") {
    return (
      <Button href={loginHref(pathname)} variant="ghost" size="sm">
        {t("nav.sign_in", "Sign in")}
      </Button>
    );
  }

  const name = displayName(auth.user);
  return (
    <DropdownMenu
      triggerLabel={t("nav.account_menu", "Account menu")}
      triggerClassName="inline-flex size-11 items-center justify-center rounded-full focus-visible:focus-ring"
      trigger={<Avatar name={name} size={36} />}
      header={
        <div className="flex flex-col">
          <span className="truncate type-label text-ink">{name}</span>
          {auth.user.email && auth.user.email !== name ? (
            <span className="truncate type-small text-ink-muted">{auth.user.email}</span>
          ) : null}
        </div>
      }
      items={[
        { href: "/account", label: t("nav.account", "Account"), icon: <LayoutGrid aria-hidden size={18} strokeWidth={1.5} className="mt-0.5 text-ink-muted" /> },
        { href: "/account/products", label: t("nav.my_products", "My products"), icon: <Package aria-hidden size={18} strokeWidth={1.5} className="mt-0.5 text-ink-muted" /> },
        { href: "/account/profile", label: t("nav.profile", "Profile"), icon: <UserRound aria-hidden size={18} strokeWidth={1.5} className="mt-0.5 text-ink-muted" /> },
        { type: "separator" },
        {
          type: "button",
          label: t("nav.sign_out", "Sign out"),
          icon: <LogOut aria-hidden size={18} strokeWidth={1.5} className="mt-0.5 text-ink-muted" />,
          onSelect: () => void signOut(router),
        },
      ]}
    />
  );
}

/** Account links at the bottom of the mobile menu. */
export function MobileUserLinks({ auth, pathname }: { auth: AuthState; pathname: string }) {
  const t = useT();
  const router = useRouter();
  if (auth.status === "anon") {
    return (
      <Button href={loginHref(pathname)} variant="secondary" size="lg" fullWidth>
        {t("nav.sign_in", "Sign in")}
      </Button>
    );
  }
  return (
    <div className="flex flex-col gap-3">
      <Button href="/account" variant="secondary" size="lg" fullWidth>
        {t("nav.account", "Account")}
      </Button>
      <Button variant="ghost" size="lg" fullWidth onClick={() => void signOut(router)}>
        {t("nav.sign_out", "Sign out")}
      </Button>
    </div>
  );
}

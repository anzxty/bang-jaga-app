"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import {
  ShoppingCart01, Receipt, BarChart10, Grid01, Cube01, Users01, Settings01, LogOut01, DotsHorizontal, XClose,
} from "@untitledui/icons";
import { useStore } from "@/lib/store";
import { useCurrentMember, useHydrated } from "@/lib/use-hydrated";
import { Avatar, cx, type Icon } from "./ui";
import { Logo, LogoMark } from "./logo";
import { Toaster } from "./toast";

interface NavItem { href: string; label: string; icon: Icon }
const sections: { title: string; items: NavItem[] }[] = [
  {
    title: "Main menu",
    items: [
      { href: "/sell", label: "Sell", icon: ShoppingCart01 },
      { href: "/orders", label: "Orders", icon: Receipt },
      { href: "/summary", label: "Summary", icon: BarChart10 },
    ],
  },
  {
    title: "Management",
    items: [
      { href: "/menu", label: "Menu", icon: Grid01 },
      { href: "/stock", label: "Stock", icon: Cube01 },
    ],
  },
  {
    title: "Shop",
    items: [
      { href: "/team", label: "Team", icon: Users01 },
      { href: "/settings", label: "Settings", icon: Settings01 },
    ],
  },
];
const all = sections.flatMap((s) => s.items);
const mobilePrimary = ["/sell", "/orders", "/menu", "/stock"];

export function AppShell({ children }: { children: ReactNode }) {
  const ready = useHydrated();
  const member = useCurrentMember();
  const router = useRouter();
  const pathname = usePathname();
  const shopName = useStore((s) => s.tenant.name);
  const logout = useStore((s) => s.logout);
  // The "More" sheet belongs to the page it was opened on, so navigating closes it.
  const [moreOpenOn, setMoreOpenOn] = useState<string | null>(null);
  const moreOpen = moreOpenOn === pathname;
  const setMoreOpen = (v: boolean) => setMoreOpenOn(v ? pathname : null);

  useEffect(() => {
    if (ready && !member) router.replace("/login");
  }, [ready, member, router]);

  if (!ready || !member) {
    // The page still renders (so Next.js can check it), but each page draws nothing
    // until the session is known; see withSession.
    return (
      <div className="flex min-h-dvh items-center justify-center">
        <LogoMark className="animate-pulse" />
        {children}
      </div>
    );
  }

  const isActive = (href: string) => pathname === href || pathname.startsWith(href + "/");
  const signOut = () => {
    logout();
    router.replace("/login");
  };

  return (
    <div className="flex min-h-dvh">
      {/* Sidebar: icon rail on tablet, full on desktop */}
      <aside className="no-print sticky top-0 hidden h-dvh w-20 shrink-0 flex-col border-r border-secondary bg-primary md:flex xl:w-68">
        <div className="flex h-18 items-center justify-center px-5 xl:justify-start">
          <span className="xl:hidden"><Logo compact /></span>
          <span className="hidden xl:block"><Logo /></span>
        </div>
        <nav className="flex flex-1 flex-col gap-5 overflow-y-auto px-3 pt-2 xl:px-4" aria-label="Main">
          {sections.map((s) => (
            <div key={s.title}>
              <p className="mb-1 hidden px-3 text-xs font-semibold uppercase tracking-wide text-quaternary xl:block">{s.title}</p>
              <ul className="flex flex-col gap-0.5">
                {s.items.map((it) => (
                  <li key={it.href}>
                    <NavLink item={it} active={isActive(it.href)} />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
        <div className="border-t border-secondary p-3 xl:p-4">
          <div className="flex items-center gap-3 rounded-xl xl:p-2 xl:ring-1 xl:ring-secondary">
            <span className="hidden xl:contents"><Avatar name={member.name} /></span>
            <div className="hidden min-w-0 flex-1 xl:block">
              <p className="truncate text-sm font-semibold text-primary">{member.name}</p>
              <p className="truncate text-sm text-tertiary">{shopName}</p>
            </div>
            <button
              type="button"
              onClick={signOut}
              title="Log out"
              aria-label="Log out"
              className="mx-auto flex size-10 cursor-pointer items-center justify-center rounded-lg text-fg-quaternary hover:bg-primary_hover hover:text-fg-quaternary_hover xl:mx-0 xl:size-9"
            >
              <LogOut01 className="size-5" />
            </button>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col pb-[calc(4rem+env(safe-area-inset-bottom))] md:pb-0">
        {/* Phone top bar */}
        <header className="no-print sticky top-0 z-30 flex h-14 items-center justify-between border-b border-secondary bg-primary px-4 md:hidden">
          <Logo />
          <Avatar name={member.name} size="sm" />
        </header>
        {children}
      </div>

      {/* Phone bottom nav */}
      <nav className="no-print fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-secondary bg-primary pb-[env(safe-area-inset-bottom)] md:hidden" aria-label="Main">
        {mobilePrimary.map((href) => {
          const it = all.find((x) => x.href === href)!;
          const I = it.icon;
          const active = isActive(href);
          return (
            <Link key={href} href={href} className={cx("flex h-16 flex-col items-center justify-center gap-1 text-xs font-medium", active ? "text-brand-secondary" : "text-tertiary")}>
              <I className={cx("size-6", active ? "text-fg-brand-primary" : "text-fg-quaternary")} aria-hidden />
              {it.label}
            </Link>
          );
        })}
        <button type="button" onClick={() => setMoreOpen(true)} className={cx("flex h-16 cursor-pointer flex-col items-center justify-center gap-1 text-xs font-medium", ["/summary", "/team", "/settings"].some(isActive) ? "text-brand-secondary" : "text-tertiary")}>
          <DotsHorizontal className="size-6 text-fg-quaternary" aria-hidden />
          More
        </button>
      </nav>

      {moreOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div className="absolute inset-0 bg-overlay/70" onClick={() => setMoreOpen(false)} aria-hidden />
          <div role="dialog" aria-label="More" className="absolute inset-x-0 bottom-0 rounded-t-2xl bg-primary p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-xl">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Avatar name={member.name} />
                <div>
                  <p className="text-sm font-semibold text-primary">{member.name}</p>
                  <p className="text-sm text-tertiary">{member.email}</p>
                </div>
              </div>
              <button type="button" onClick={() => setMoreOpen(false)} className="cursor-pointer rounded-lg p-2 text-fg-quaternary hover:bg-primary_hover" aria-label="Close"><XClose className="size-5" /></button>
            </div>
            <ul className="flex flex-col gap-0.5">
              {all.filter((x) => !mobilePrimary.includes(x.href)).map((it) => (
                <li key={it.href}><NavLink item={it} active={isActive(it.href)} full /></li>
              ))}
              <li>
                <button type="button" onClick={signOut} className="flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-md font-semibold text-secondary hover:bg-primary_hover">
                  <LogOut01 className="size-5 text-fg-quaternary" /> Log out
                </button>
              </li>
            </ul>
          </div>
        </div>
      )}
      <Toaster />
    </div>
  );
}

function NavLink({ item, active, full }: { item: NavItem; active: boolean; full?: boolean }) {
  const I = item.icon;
  return (
    <Link
      href={item.href}
      title={item.label}
      aria-current={active ? "page" : undefined}
      className={cx(
        "group flex items-center gap-3 rounded-lg px-3 py-2.5 font-semibold transition-colors",
        full ? "text-md" : "justify-center text-md xl:justify-start",
        active ? "bg-brand-primary_alt text-brand-secondary" : "text-secondary hover:bg-primary_hover",
      )}
    >
      <I className={cx("size-5 shrink-0", active ? "text-fg-brand-primary" : "text-fg-quaternary")} aria-hidden />
      <span className={full ? "" : "hidden xl:inline"}>{item.label}</span>
    </Link>
  );
}

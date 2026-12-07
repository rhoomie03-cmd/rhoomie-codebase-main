"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Logo } from "@/components/Logo";
import { Icon, type IconName } from "@/components/Icon";
import { getSupabase } from "@/lib/supabase/client";
import { checkIsAdmin } from "@/lib/admin";

// Figma "App header" (D · Chat). After login a member has two paths:
// the city chatrooms and "Find a roommate" (Discover, matches, 1:1 chat).
const TABS: { href: string; label: string; icon: IconName }[] = [
  { href: "/home", label: "Home", icon: "home" },
  { href: "/rooms", label: "City rooms", icon: "building" },
  { href: "/roommates", label: "Find a roommate", icon: "people" },
  { href: "/messages", label: "Messages", icon: "chat" },
];

export function AppHeader({ name }: { name: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const initial = (name.trim()[0] ?? "?").toUpperCase();
  const [isAdmin, setIsAdmin] = useState(false);
  useEffect(() => {
    // Only shows the link; the admin pages and database check again.
    checkIsAdmin().then(setIsAdmin).catch(() => setIsAdmin(false));
  }, []);
  return (
    <header className="flex h-16 shrink-0 items-center justify-between border-b border-line bg-bg px-5 md:h-[72px] md:px-10 xl:px-20">
      <Logo href="/home" size="sm" />
      <nav className="flex items-center gap-1 sm:gap-3 lg:gap-8" aria-label="Main">
        {TABS.map((t) => {
          const on =
            pathname === t.href ||
            pathname.startsWith(`${t.href}/`) ||
            (t.href === "/roommates" && pathname.startsWith("/profile"));
          return (
            <Link
              key={t.href}
              href={t.href}
              aria-current={on ? "page" : undefined}
              title={t.label}
              className={[
                "flex items-center gap-1.5 border-b-2 px-1.5 py-2 text-label-m font-semibold transition-colors",
                on ? "border-teal text-teal" : "border-transparent text-muted hover:text-ink",
              ].join(" ")}
            >
              <Icon name={t.icon} size={20} className="lg:hidden" />
              <span className="sr-only lg:not-sr-only">{t.label}</span>
            </Link>
          );
        })}
      </nav>
      <div className="flex items-center gap-3 md:gap-4">
        {isAdmin ? (
          <Link href="/admin" className="hidden text-label-m font-semibold text-teal hover:underline sm:inline">
            Admin
          </Link>
        ) : null}
        <span
          className="hidden size-9 items-center justify-center sm:flex rounded-full bg-marigold text-label-m font-bold text-on-cta"
          title={name}
          aria-label={`Logged in as ${name}`}
        >
          {initial}
        </span>
        <button
          type="button"
          className="text-muted hover:text-ink"
          aria-label="Log out"
          title="Log out"
          onClick={async () => {
            await getSupabase().auth.signOut();
            router.replace("/login");
          }}
        >
          <Icon name="logout" size={22} />
        </button>
      </div>
    </header>
  );
}

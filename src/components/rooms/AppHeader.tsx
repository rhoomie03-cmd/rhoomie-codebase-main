"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Logo } from "@/components/Logo";
import { Icon, type IconName } from "@/components/Icon";
import { Avatar } from "@/components/roommates/ui";
import { CountBadge, NotificationBell } from "@/components/app/Notifications";
import { getSupabase } from "@/lib/supabase/client";
import { checkIsAdmin } from "@/lib/admin";
import { fetchMatches } from "@/lib/roommates";
import { maskPhone } from "@/lib/phone";

// Figma "App header": Discover · Matches · Messages, the notifications bell and
// the "Me" avatar menu. Home and City rooms are the two-path additions.
const TABS: { href: string; label: string; icon: IconName }[] = [
  { href: "/home", label: "Home", icon: "home" },
  { href: "/rooms", label: "City rooms", icon: "building" },
  { href: "/roommates", label: "Discover", icon: "people" },
  { href: "/matches", label: "Matches", icon: "handshake" },
  { href: "/messages", label: "Messages", icon: "chat" },
];

export async function signOut(router: ReturnType<typeof useRouter>) {
  await getSupabase().auth.signOut();
  router.replace("/signed-out");
}

export function AppHeader({
  name,
  photo,
  email,
  phone,
}: {
  name: string;
  photo?: string | null;
  email?: string | null;
  phone?: string | null;
}) {
  const pathname = usePathname();
  const [isAdmin, setIsAdmin] = useState(false);
  const [unread, setUnread] = useState(0);
  useEffect(() => {
    // Only shows the link; the admin pages and database check again.
    checkIsAdmin().then(setIsAdmin).catch(() => setIsAdmin(false));
  }, []);
  useEffect(() => {
    fetchMatches()
      .then((m) => setUnread(m.reduce((n, x) => n + (x.unread ?? 0), 0)))
      .catch(() => setUnread(0));
  }, [pathname]);
  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-2 border-b border-line bg-bg px-4 md:h-[72px] md:px-10 xl:px-20">
      <span className="hidden sm:block">
        <Logo href="/roommates" size="sm" />
      </span>
      <nav className="flex items-center gap-0.5 sm:gap-2 lg:gap-6" aria-label="Main">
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
                "relative flex items-center gap-1.5 border-b-2 px-1.5 py-2 text-label-m font-semibold transition-colors",
                on ? "border-teal text-teal" : "border-transparent text-muted hover:text-ink",
              ].join(" ")}
            >
              <Icon name={t.icon} size={20} className="lg:hidden" />
              <span className="sr-only lg:not-sr-only">{t.label}</span>
              {t.href === "/messages" && unread ? <CountBadge n={unread} className="absolute -right-1.5 -top-0.5 lg:static" /> : null}
            </Link>
          );
        })}
      </nav>
      <div className="flex items-center gap-1 md:gap-3">
        <NotificationBell />
        <MeMenu name={name} photo={photo} email={email} phone={phone} isAdmin={isAdmin} />
      </div>
    </header>
  );
}

// Figma "Account menu": Edit my profile, Notifications, Account settings, Help & contact, Sign out.
function MeMenu({
  name,
  photo,
  email,
  phone,
  isAdmin,
}: {
  name: string;
  photo?: string | null;
  email?: string | null;
  phone?: string | null;
  isAdmin: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  const items: { href: string; label: string; icon: IconName }[] = [
    { href: "/profile/1", label: "Edit my profile", icon: "user" },
    { href: "/notifications", label: "Notifications", icon: "bell" },
    { href: "/account", label: "Account settings", icon: "settings" },
    { href: "/help", label: "Help & contact", icon: "help" },
    ...(isAdmin ? [{ href: "/admin", label: "Admin dashboard", icon: "shield" as IconName }] : []),
  ];
  const sub = email || (phone ? maskPhone(phone.startsWith("+") ? phone : `+${phone}`) : null);

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Me: ${name}`}
        title="Me"
        className="flex items-center gap-1 rounded-full p-0.5 hover:ring-2 hover:ring-mist"
      >
        <Avatar name={name} path={photo} size={36} />
        <span className="sr-only">Me</span>
      </button>
      {open ? (
        <div role="menu" className="absolute right-0 top-12 z-40 w-64 rounded-card bg-bg py-2 shadow-e3">
          <div className="flex items-center gap-3 border-b border-line px-4 pb-3 pt-1">
            <Avatar name={name} path={photo} size={36} />
            <div className="min-w-0">
              <p className="truncate text-label-m font-semibold text-ink">{name}</p>
              {sub ? <p className="truncate text-body-s text-muted">{sub}</p> : null}
            </div>
          </div>
          <div className="flex flex-col py-1">
            {items.map((i) => (
              <Link
                key={i.href}
                role="menuitem"
                href={i.href}
                onClick={() => setOpen(false)}
                className="flex items-center gap-3 px-4 py-2.5 text-label-m text-ink hover:bg-surface"
              >
                <Icon name={i.icon} size={18} /> {i.label}
              </Link>
            ))}
          </div>
          <div className="border-t border-line pt-1">
            <button
              type="button"
              role="menuitem"
              onClick={() => signOut(router)}
              className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-label-m font-semibold text-error hover:bg-surface"
            >
              <Icon name="logout" size={18} /> Sign out
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

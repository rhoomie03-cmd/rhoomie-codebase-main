"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Logo } from "@/components/Logo";
import { Icon } from "@/components/Icon";
import { getSupabase } from "@/lib/supabase/client";
import { checkIsAdmin } from "@/lib/admin";

// Figma "App header" (D · Chat). Discover and Matches arrive in phase 2,
// so for now the only tab is the city rooms.
export function AppHeader({ name }: { name: string }) {
  const router = useRouter();
  const initial = (name.trim()[0] ?? "?").toUpperCase();
  const [isAdmin, setIsAdmin] = useState(false);
  useEffect(() => {
    // Only shows the link; the admin pages and database check again.
    checkIsAdmin().then(setIsAdmin).catch(() => setIsAdmin(false));
  }, []);
  return (
    <header className="flex h-16 shrink-0 items-center justify-between border-b border-line bg-bg px-5 md:h-[72px] md:px-10 xl:px-20">
      <Logo href="/rooms" size="sm" />
      <nav className="hidden items-center gap-8 md:flex" aria-label="Main">
        <span className="flex items-center gap-1.5 border-b-2 border-teal py-2 text-label-m font-semibold text-teal">
          City rooms
        </span>
      </nav>
      <div className="flex items-center gap-4">
        {isAdmin ? (
          <Link href="/admin" className="text-label-m font-semibold text-teal hover:underline">
            Admin
          </Link>
        ) : null}
        <span
          className="flex size-9 items-center justify-center rounded-full bg-marigold text-label-m font-bold text-on-cta"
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

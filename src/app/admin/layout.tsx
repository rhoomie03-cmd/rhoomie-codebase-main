"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Logo } from "@/components/Logo";
import { Icon } from "@/components/Icon";
import { Alert } from "@/components/Alert";
import { LoadError } from "@/components/LoadError";
import { ButtonLink, Spinner } from "@/components/Button";
import { getSupabase } from "@/lib/supabase/client";
import { checkIsAdmin } from "@/lib/admin";
import { useSession } from "@/lib/useSession";

// Admin area. This page only decides what to SHOW: the real protection is in
// the database, where every admin function refuses anyone not in public.admins.
const TABS = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/reports", label: "Reports" },
  { href: "/admin/users", label: "Users" },
  { href: "/admin/cities", label: "Cities" },
];

export default function AdminLayout({ children }: { children: ReactNode }) {
  const session = useSession();
  const router = useRouter();
  const pathname = usePathname();
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (session === null) {
      router.replace("/login");
      return;
    }
    if (!session) return;
    checkIsAdmin()
      .then(setAllowed)
      .catch((e) => setError(e.message));
  }, [session, router]);

  if (error) {
    return (
      <div className="m-auto flex max-w-md flex-col gap-4 p-6">
        {/is_admin|function/i.test(error) ? (
          <Alert tone="error">The admin setup hasn&apos;t been run in Supabase yet. Run the admin SQL file first.</Alert>
        ) : (
          <LoadError error={error} />
        )}
      </div>
    );
  }
  if (allowed === null) {
    return (
      <div className="m-auto p-10 text-teal">
        <Spinner className="size-6" />
      </div>
    );
  }
  if (!allowed) {
    return (
      <div className="m-auto flex max-w-md flex-col items-center gap-4 p-6 text-center">
        <Icon name="lock" size={32} className="text-muted" />
        <h1 className="text-h3 font-bold text-ink">Admins only</h1>
        <p className="text-body-m text-muted">This area is for the Rhoomie team.</p>
        <ButtonLink href="/rooms" variant="dark" size="medium">
          Back to city rooms
        </ButtonLink>
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col bg-surface">
      <header className="sticky top-0 z-30 border-b border-line bg-bg">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5">
          <div className="flex items-center gap-3">
            <Logo href="/admin" size="sm" />
            <span className="rounded-full bg-teal px-2.5 py-0.5 text-label-s font-semibold text-on-dark">Admin</span>
          </div>
          <div className="flex items-center gap-4">
            <Link href="/rooms" className="text-label-m font-semibold text-teal hover:underline">
              Open the site
            </Link>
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
        </div>
        <nav className="mx-auto flex max-w-6xl gap-6 overflow-x-auto px-5" aria-label="Admin">
          {TABS.map((t) => {
            const on = t.href === "/admin" ? pathname === "/admin" : pathname.startsWith(t.href);
            return (
              <Link
                key={t.href}
                href={t.href}
                aria-current={on ? "page" : undefined}
                className={`whitespace-nowrap border-b-2 py-3 text-label-m font-semibold ${
                  on ? "border-teal text-teal" : "border-transparent text-muted hover:text-ink"
                }`}
              >
                {t.label}
              </Link>
            );
          })}
        </nav>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-6">{children}</main>
    </div>
  );
}

"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { ButtonLink } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { Logo } from "@/components/Logo";
import { LEGAL } from "@/lib/legal";
import { useSession } from "@/lib/useSession";

// Shared header, footer and Back button for the public pages
// (home, Company, Help & contact, Privacy, Terms, Signed out, Paused).

export const NAV = [
  { href: "/#how", label: "How it works" },
  { href: "/roommates", label: "Find roommates" },
  { href: "/#safety", label: "Safety" },
  { href: "/#stories", label: "Stories" },
  { href: "/#faq", label: "FAQ" },
];

// Figma footer: Product · Company (About us, Press; no Careers) · Help. Every link goes somewhere real.
export const FOOTER_COLUMNS: { title: string; links: [string, string][] }[] = [
  {
    title: "Product",
    links: [
      ["How it works", "/#how"],
      ["Find roommates", "/roommates"],
      ["Safety", "/#safety"],
      ["Write a review", "/?review=1#stories"],
    ],
  },
  { title: "Company", links: [["About us", "/company#about"], ["Press", "/company#press"]] },
  {
    title: "Help",
    links: [
      ["FAQ", "/#faq"],
      ["Contact us", "/help#contact"],
      ["Report a profile", "/help?topic=safety#contact"],
    ],
  },
];

export function PublicHeader() {
  const session = useSession();
  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-line bg-bg px-5 md:h-20 md:px-10 xl:px-20">
      <Logo />
      <nav className="hidden items-center gap-9 text-label-m font-semibold text-ink lg:flex" aria-label="Main">
        {NAV.map((n) => (
          <Link key={n.label} href={n.href} className="hover:text-teal">
            {n.label}
          </Link>
        ))}
      </nav>
      <div className="flex items-center gap-2 md:gap-3 [&_a]:whitespace-nowrap">
        {session ? (
          <ButtonLink href="/roommates" size="medium">
            Go to Discover
          </ButtonLink>
        ) : (
          <>
            <span className="hidden sm:contents">
              <ButtonLink href="/login" variant="ghost" size="medium">
                Log in
              </ButtonLink>
            </span>
            <ButtonLink href="/signup" size="medium">
              Sign up free
            </ButtonLink>
          </>
        )}
      </div>
    </header>
  );
}

export function PublicFooter({ compact = false }: { compact?: boolean }) {
  if (compact) {
    return (
      <footer className="flex flex-col items-start justify-between gap-4 bg-teal-deep px-5 py-8 sm:flex-row sm:items-center md:px-10 xl:px-20">
        <Logo reverse size="sm" />
        <p className="text-body-s text-on-dark-muted">© 2026 {LEGAL.company} · Made in Bengaluru</p>
      </footer>
    );
  }
  return (
    <footer className="flex flex-col gap-10 bg-teal-deep px-5 pb-8 pt-16 md:px-10 md:pt-[72px] xl:px-20">
      <div className="flex flex-col justify-between gap-10 md:flex-row">
        <div className="flex max-w-[360px] flex-col gap-4">
          <Logo reverse />
          <p className="text-body-s text-on-dark-muted">Roommate matching for India&apos;s cities. Made in Bengaluru.</p>
        </div>
        <div className="flex flex-wrap gap-x-[72px] gap-y-6">
          {FOOTER_COLUMNS.map((col) => (
            <div key={col.title} className="flex flex-col gap-3">
              <p className="text-label-m font-semibold text-on-dark">{col.title}</p>
              {col.links.map(([label, href]) => (
                <Link key={label} href={href} className="text-body-s text-on-dark-muted hover:text-on-dark">
                  {label}
                </Link>
              ))}
            </div>
          ))}
        </div>
      </div>
      <div className="h-px w-full bg-white/15" />
      <div className="flex flex-col justify-between gap-3 sm:flex-row">
        <p className="text-body-s text-on-dark-muted">© 2026 {LEGAL.company}</p>
        <div className="flex gap-6">
          <Link href="/privacy" className="text-body-s text-on-dark-muted hover:text-on-dark">
            Privacy policy
          </Link>
          <Link href="/terms" className="text-body-s text-on-dark-muted hover:text-on-dark">
            Terms of use
          </Link>
        </div>
      </div>
    </footer>
  );
}

/** "‹ Back to home", or "‹ Back to Discover" once signed in. */
export function SmartBack({ onDark = false }: { onDark?: boolean }) {
  const session = useSession();
  const signedIn = !!session;
  return (
    <Link
      href={signedIn ? "/roommates" : "/"}
      className={`inline-flex items-center gap-1.5 self-start rounded-full border-[1.5px] px-4 py-2 text-label-s font-semibold transition-colors ${
        onDark ? "border-bg bg-bg text-teal hover:bg-mist" : "border-teal bg-bg text-teal hover:bg-mist"
      }`}
    >
      <Icon name="back" size={16} /> {signedIn ? "Back to Discover" : "Back to home"}
    </Link>
  );
}

/** Teal gradient band at the top of Company / Help (Figma). */
export function PageHero({ overline, title, children }: { overline: string; title: string; children?: ReactNode }) {
  return (
    <section className="bg-gradient-teal-hero px-5 pb-14 pt-8 md:px-10 md:pb-20 md:pt-12 xl:px-20">
      <div className="flex max-w-[1100px] flex-col gap-4">
        <SmartBack onDark />
        <p className="text-overline font-bold uppercase tracking-[0.08em] text-marigold">{overline}</p>
        <h1 className="text-display-m font-extrabold tracking-[-0.02em] text-on-dark md:text-display-l">{title}</h1>
        {children ? <div className="max-w-[860px] text-body-l text-on-dark-muted">{children}</div> : null}
      </div>
    </section>
  );
}

/** Centered card used by Signed out, Paused and Deleted screens. */
export function StatusCard({ icon, title, children }: { icon: Parameters<typeof Icon>[0]["name"]; title: string; children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-surface">
      <PublicHeader />
      <main className="flex flex-1 items-start justify-center px-5 py-12 md:py-20">
        <div className="flex w-full max-w-[460px] flex-col items-center gap-4 rounded-card bg-bg p-8 text-center shadow-e1 md:p-10">
          <span className="flex size-14 items-center justify-center rounded-full bg-mist text-teal">
            <Icon name={icon} size={24} />
          </span>
          <h1 className="text-h2 font-bold text-ink">{title}</h1>
          {children}
        </div>
      </main>
    </div>
  );
}

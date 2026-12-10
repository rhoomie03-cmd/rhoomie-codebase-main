import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "./Logo";
import { LEGAL } from "@/lib/legal";
import { SmartBack } from "./site/PublicChrome";

// Shared layout for /privacy and /terms: plain, readable, works without logging in.
export function LegalPage({ title, intro, children }: { title: string; intro: ReactNode; children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-1 flex-col bg-bg">
      <header className="flex h-[61px] items-center justify-between border-b border-line px-5 md:px-10">
        <Logo size="sm" />
        <nav className="flex gap-5 text-label-m font-semibold">
          <Link href="/privacy" className="text-muted hover:text-teal">
            Privacy
          </Link>
          <Link href="/terms" className="text-muted hover:text-teal">
            Terms
          </Link>
        </nav>
      </header>
      <main className="mx-auto flex w-full max-w-[760px] flex-col gap-8 px-5 py-10 md:px-10 md:py-14">
        <div className="flex flex-col gap-3">
          <SmartBack />
          <h1 className="text-h2 font-bold tracking-[-0.01em] text-ink">{title}</h1>
          <p className="text-body-s text-muted">Last updated: {LEGAL.updated}</p>
          <div className="text-body-m text-ink">{intro}</div>
        </div>
        <div className="legal flex flex-col gap-8 text-body-m text-ink">{children}</div>
      </main>
      <footer className="border-t border-line px-5 py-6 text-body-s text-muted md:px-10">
        © 2026 {LEGAL.company}. {LEGAL.address}
      </footer>
    </div>
  );
}

export function Section({ id, title, children }: { id?: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="flex scroll-mt-6 flex-col gap-3">
      <h2 className="text-h4 font-bold text-ink">{title}</h2>
      {children}
    </section>
  );
}

export function List({ children }: { children: ReactNode }) {
  return <ul className="flex list-disc flex-col gap-2 pl-5 marker:text-muted">{children}</ul>;
}

export function Mail({ to }: { to: string }) {
  return (
    <a href={`mailto:${to}`} className="font-semibold text-teal hover:underline">
      {to}
    </a>
  );
}

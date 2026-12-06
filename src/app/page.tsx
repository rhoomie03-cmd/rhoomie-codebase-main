"use client";

import { useEffect } from "react";
import { ButtonLink } from "@/components/Button";
import { Logo } from "@/components/Logo";
import { Icon } from "@/components/Icon";
import { track } from "@/lib/analytics";

// Placeholder landing page. The full Figma landing (Hero, How it works,
// Stories, FAQ…) is a separate piece of work.
export default function Home() {
  useEffect(() => track("landing_viewed"), []);
  return (
    <div className="flex min-h-dvh flex-col bg-gradient-mist">
      <header className="flex h-16 items-center justify-between px-5 md:h-20 md:px-10 xl:px-20">
        <Logo />
        <ButtonLink href="/login" variant="ghost" size="medium">
          Log in
        </ButtonLink>
      </header>
      <main className="flex flex-1 flex-col items-center justify-center gap-6 px-5 py-16 text-center">
        <span className="inline-flex items-center gap-2 rounded-full bg-marigold-soft px-3 py-1 text-overline font-semibold uppercase tracking-wider text-warning">
          <Icon name="pin" size={14} /> Now open in Bangalore, Hyderabad, Pune and Delhi NCR
        </span>
        <h1 className="max-w-3xl text-display-m font-extrabold tracking-[-0.02em] text-ink md:text-display-l lg:text-display-xl">
          Find your <span className="text-teal">people</span>
        </h1>
        <p className="max-w-xl text-body-l text-muted">
          Join your city&apos;s room and meet people looking for a flatmate, right now.
        </p>
        <div className="flex w-full max-w-sm flex-col gap-3 sm:flex-row sm:justify-center">
          <ButtonLink href="/signup">Create free account</ButtonLink>
          <ButtonLink href="/login" variant="secondary">
            Log in
          </ButtonLink>
        </div>
      </main>
    </div>
  );
}

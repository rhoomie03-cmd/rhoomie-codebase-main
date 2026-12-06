import type { ReactNode } from "react";
import { Logo } from "./Logo";
import { ConfigWarning } from "./ConfigWarning";

// Layout for Sign up / Log in / Verify (Figma "D · Sign up" etc.).
// Desktop: 640px visual panel on the left, form on the right.
// Tablet / mobile: top bar with the logo, form below.
export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-1 bg-bg">
      <aside className="relative hidden w-[640px] shrink-0 flex-col justify-end overflow-hidden bg-gradient-teal-hero p-10 lg:flex">
        {/* TODO: swap in the Figma photo (D · Sign up → Visual) once exported to /public/images. */}
        <div className="pointer-events-none absolute -right-24 -top-24 size-[420px] rounded-full bg-teal opacity-40" />
        <div className="pointer-events-none absolute left-16 top-24 size-40 rounded-full bg-marigold opacity-90" />
        <div className="relative flex w-full flex-col gap-3 rounded-card bg-teal-deep p-6">
          <p className="text-h4 font-bold text-on-dark">
            “Found Ananya in a week. We split chores by spreadsheet now.”
          </p>
          <div className="flex items-center gap-2.5">
            <span className="flex size-8 items-center justify-center rounded-full bg-marigold text-label-s font-bold text-on-cta">
              P
            </span>
            <span className="text-body-s text-on-dark-muted">Priya, Koramangala</span>
          </div>
        </div>
      </aside>
      <div className="flex flex-1 flex-col">
        <header className="flex h-[61px] items-center border-b border-line px-5 md:px-10 lg:hidden">
          <Logo size="sm" />
        </header>
        <main className="flex flex-1 items-start justify-center px-5 py-8 md:px-10 lg:items-center lg:p-10">
          <div className="flex w-full max-w-[440px] flex-col gap-5">
            <div className="hidden lg:block">
              <Logo />
            </div>
            <ConfigWarning />
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}

export function AuthHeading({ title, subtitle }: { title: string; subtitle?: ReactNode }) {
  return (
    <>
      <h1 className="text-h2 font-bold tracking-[-0.01em] text-ink">{title}</h1>
      {subtitle ? <p className="text-body-m text-muted">{subtitle}</p> : null}
    </>
  );
}

export function OrDivider() {
  return (
    <div className="flex items-center gap-3">
      <span className="h-px flex-1 bg-line" />
      <span className="text-body-s text-muted">or</span>
      <span className="h-px flex-1 bg-line" />
    </div>
  );
}

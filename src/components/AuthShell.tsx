import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "./Logo";
import { ConfigWarning } from "./ConfigWarning";
import { Icon } from "./Icon";

const SLIDES = ["/auth/moving-in.jpg", "/landing/hero-1.jpg", "/landing/hero-2.jpg", "/landing/hero-3.jpg"];

// Layout for Sign up / Log in / Verify (Figma "D · Sign up" etc.).
// Desktop: 640px visual panel on the left, form on the right.
// Tablet / mobile: top bar with the logo, form below.
export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-1 bg-bg">
      <aside className="relative hidden w-[640px] shrink-0 flex-col justify-between overflow-hidden bg-teal-deep p-10 lg:flex">
        {/* Slideshow of flatmates moving in together (photos from the Figma file). */}
        <div className="absolute inset-0" aria-hidden="true">
          {SLIDES.map((src) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={src} src={src} alt="" className="auth-slide absolute inset-0 size-full object-cover" />
          ))}
        </div>
        <div className="absolute inset-0 bg-gradient-to-b from-teal-deep/10 via-transparent to-teal-deep/70" aria-hidden="true" />
        <span className="relative inline-flex items-center gap-2 self-start rounded-full bg-bg/90 px-3 py-1.5 text-label-s font-semibold text-ink">
          <Icon name="shield" size={14} className="text-teal" /> Real flatmates, matched on Rhoomie
        </span>
        <div className="relative flex w-full flex-col gap-3 rounded-card border border-white/20 bg-teal-deep/70 p-6 backdrop-blur-sm">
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
        <header className="flex h-[61px] items-center justify-between border-b border-line px-5 md:px-10 lg:hidden">
          <Logo size="sm" />
          <Link href="/" className="inline-flex items-center gap-1 text-label-s font-semibold text-teal">
            <Icon name="back" size={16} /> Home
          </Link>
        </header>
        <main className="flex flex-1 items-start justify-center px-5 py-8 md:px-10 lg:items-center lg:p-10">
          <div className="flex w-full max-w-[440px] flex-col gap-5">
            <div className="hidden items-center justify-between lg:flex">
              <Logo />
              <Link href="/" className="inline-flex items-center gap-1 text-label-s font-semibold text-teal hover:underline">
                <Icon name="back" size={16} /> Back to home
              </Link>
            </div>
            <ConfigWarning />
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}

export function AuthHeading({ title, subtitle, required = false }: { title: string; subtitle?: ReactNode; required?: boolean }) {
  return (
    <>
      <h1 className="text-h2 font-bold tracking-[-0.01em] text-ink">{title}</h1>
      {subtitle ? <p className="text-body-m text-muted">{subtitle}</p> : null}
      {required ? (
        <p className="-mt-2 text-body-s text-muted">
          Fields marked <span className="text-error">*</span> are required.
        </p>
      ) : null}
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

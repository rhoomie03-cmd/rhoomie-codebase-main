"use client";

import Link from "next/link";
import { Icon } from "@/components/Icon";
import { RequiredMark } from "@/components/TextField";
import { usePhotoUrl } from "@/lib/roommates";

// Small building blocks from the Figma design system used by the roommate path:
// Chip (single / multi select), Stepper, Match pill, Tag and Avatar.

export function ChipGroup<T extends string>({
  label,
  hint,
  options,
  value,
  onChange,
  required,
}: {
  label: string;
  hint?: string;
  required?: boolean;
  options: { value: T; label: string }[];
  value: T | null | undefined;
  onChange: (v: T) => void;
}) {
  return (
    <fieldset className="flex flex-col gap-2.5">
      <legend className="mb-2.5 text-label-m font-semibold text-ink">
        {label}
        {required ? <RequiredMark /> : null}
        {hint ? <span className="block text-body-s font-normal text-muted">{hint}</span> : null}
      </legend>
      <div className="flex flex-wrap gap-2.5" role="radiogroup" aria-label={label}>
        {options.map((o) => (
          <Chip key={o.value} on={value === o.value} onClick={() => onChange(o.value)} role="radio">
            {o.label}
          </Chip>
        ))}
      </div>
    </fieldset>
  );
}

export function Chip({
  on,
  onClick,
  children,
  role = "checkbox",
  small = false,
}: {
  on: boolean;
  onClick: () => void;
  children: React.ReactNode;
  role?: "radio" | "checkbox";
  small?: boolean;
}) {
  return (
    <button
      type="button"
      role={role}
      aria-checked={on}
      onClick={onClick}
      className={[
        "inline-flex items-center gap-1.5 rounded-full font-semibold transition-colors",
        small ? "px-3 py-1.5 text-label-s" : "px-4 py-2.5 text-label-m",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal",
        on ? "bg-teal text-on-dark" : "border border-line-strong bg-bg text-ink hover:border-teal",
      ].join(" ")}
    >
      {on ? <Icon name="check" size={16} /> : null}
      {children}
    </button>
  );
}

const STEP_NAMES = ["Basics", "Lifestyle", "Budget & area", "Photos & bio"];

// Figma stepper: numbered circles joined by lines; done = teal check, current = marigold.
/** Profile steps 1-4. Each step is a link, so people can jump between steps freely. */
export function Stepper({ step }: { step: number }) {
  return (
    <nav aria-label="Profile steps">
      <ol className="flex items-center justify-center gap-2 sm:gap-3">
        {STEP_NAMES.map((name, i) => {
          const n = i + 1;
          const state = n < step ? "done" : n === step ? "current" : "todo";
          return (
            <li key={name} className="flex items-center gap-2 sm:gap-3">
              {i > 0 ? <span className={`h-px w-4 sm:w-8 ${n <= step ? "bg-teal" : "bg-line-strong"}`} aria-hidden="true" /> : null}
              <Link
                href={`/profile/${n}`}
                aria-current={state === "current" ? "step" : undefined}
                aria-label={`Step ${n}: ${name}`}
                title={name}
                className="group -m-1.5 flex items-center gap-2 rounded-full p-1.5 focus-visible:outline-2 focus-visible:outline-teal"
              >
                <span
                  className={[
                    "flex size-6 shrink-0 items-center justify-center rounded-full text-label-s font-semibold transition-colors",
                    state === "done"
                      ? "bg-teal text-on-dark group-hover:opacity-80"
                      : state === "current"
                        ? "bg-marigold text-on-cta"
                        : "border border-line-strong text-muted group-hover:border-teal group-hover:text-teal",
                  ].join(" ")}
                >
                  {state === "done" ? <Icon name="check" size={14} /> : n}
                </span>
                <span
                  className={`hidden text-label-m group-hover:underline md:inline ${state === "todo" ? "text-muted" : "font-semibold text-ink"}`}
                >
                  {name}
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

// Score bands for the match score (see match_score in the matching-score migration).
// A food, smoking or pets clash caps the score at 40, so it lands in "Some differences".
export function matchBand(score: number): string {
  if (score >= 80) return "Great match";
  if (score >= 60) return "Good match";
  return "Some differences";
}

// Figma "Match pill": marigold with a sparkle.
export function MatchPill({ score, size = "md", suffix = "match" }: { score: number; size?: "md" | "lg"; suffix?: string }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 self-start rounded-full bg-marigold font-semibold text-on-cta ${
        size === "lg" ? "px-3 py-1 text-label-s" : "px-2.5 py-1 text-overline"
      }`}
      title={`${matchBand(score)}: lifestyle habits, budget, area, move-in date and room type`}
    >
      <Icon name="sparkle" size={size === "lg" ? 14 : 12} />
      {score}% {suffix}
    </span>
  );
}

// Save = bookmark (the heart is gone; connecting uses the handshake).
export function BookmarkButton({ saved, onToggle, label }: { saved: boolean; onToggle: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={saved}
      aria-label={saved ? `Unsave ${label}` : `Save ${label}`}
      title={saved ? "Saved" : "Save"}
      className="flex size-8 items-center justify-center rounded-full bg-bg text-teal shadow-e1 transition-colors hover:bg-mist"
    >
      <Icon name="bookmark" size={18} className={saved ? "[&_path]:fill-teal" : ""} />
    </button>
  );
}

/** Teal badge = confirmed phone number. */
export function VerifiedBadge({ size = 18 }: { size?: number }) {
  return (
    <span className="inline-flex shrink-0 text-teal-deep" title="Verified profile: phone number confirmed" aria-label="Verified profile">
      <Icon name="verified" size={size} />
    </span>
  );
}

/** Small "Photo verified" chip: the member's selfie matched their profile photos. */
export function PhotoVerifiedTag({ onDark = false }: { onDark?: boolean }) {
  return (
    <span
      title="Photo verified: a live selfie matched these photos"
      className={`inline-flex shrink-0 items-center gap-1 self-start rounded-full px-2 py-0.5 text-label-s font-semibold ${
        onDark ? "bg-bg/15 text-on-dark" : "bg-mist text-teal-deep"
      }`}
    >
      <Icon name="camera" size={12} /> Photo verified
    </span>
  );
}

/** "‹ Back to Discover" pill used at the top of every page. */
export function BackLink({ href = "/roommates", label = "Back to Discover", onDark = false }: { href?: string; label?: string; onDark?: boolean }) {
  return (
    <Link
      href={href}
      className={`inline-flex items-center gap-1.5 self-start rounded-full border-[1.5px] px-4 py-2 text-label-s font-semibold transition-colors ${
        onDark ? "border-bg bg-bg text-teal hover:bg-mist" : "border-teal bg-bg text-teal hover:bg-mist"
      }`}
    >
      <Icon name="back" size={16} /> {label}
    </Link>
  );
}

export function Tag({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center rounded-full bg-mist px-2.5 py-1 text-label-s font-semibold text-teal-deep">
      {children}
    </span>
  );
}

export function Avatar({
  name,
  path,
  size = 48,
  rounded = "full",
}: {
  name: string | null;
  path: string | null | undefined;
  size?: number;
  rounded?: "full" | "card";
}) {
  const url = usePhotoUrl(path);
  const initial = ((name ?? "?").trim()[0] ?? "?").toUpperCase();
  const r = rounded === "full" ? "rounded-full" : "rounded-card";
  if (url) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={url}
        alt=""
        width={size}
        height={size}
        style={{ width: size, height: size }}
        className={`${r} shrink-0 object-cover`}
      />
    );
  }
  return (
    <span
      style={{ width: size, height: size, fontSize: Math.round(size * 0.4) }}
      className={`${r} flex shrink-0 items-center justify-center bg-marigold font-bold text-on-cta`}
      aria-hidden="true"
    >
      {initial}
    </span>
  );
}

/** A private profile photo. Shows nothing until its signed link is ready. */
export function Photo({ path, alt = "", className }: { path: string | null | undefined; alt?: string; className?: string }) {
  const url = usePhotoUrl(path);
  // eslint-disable-next-line @next/next/no-img-element
  return url ? <img src={url} alt={alt} className={className} /> : null;
}

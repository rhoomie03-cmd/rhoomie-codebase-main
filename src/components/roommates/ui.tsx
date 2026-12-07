"use client";

import { Icon } from "@/components/Icon";
import { photoUrl } from "@/lib/roommates";

// Small building blocks from the Figma design system used by the roommate path:
// Chip (single / multi select), Stepper, Match pill, Tag and Avatar.

export function ChipGroup<T extends string>({
  label,
  hint,
  options,
  value,
  onChange,
}: {
  label: string;
  hint?: string;
  options: { value: T; label: string }[];
  value: T | null | undefined;
  onChange: (v: T) => void;
}) {
  return (
    <fieldset className="flex flex-col gap-2.5">
      <legend className="mb-2.5 text-label-m font-semibold text-ink">
        {label}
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
}: {
  on: boolean;
  onClick: () => void;
  children: React.ReactNode;
  role?: "radio" | "checkbox";
}) {
  return (
    <button
      type="button"
      role={role}
      aria-checked={on}
      onClick={onClick}
      className={[
        "inline-flex items-center gap-1.5 rounded-full px-4 py-2.5 text-label-m font-semibold transition-colors",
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

export function Stepper({ step }: { step: number }) {
  return (
    <ol className="flex w-full items-center gap-2" aria-label={`Step ${step} of 4`}>
      {STEP_NAMES.map((name, i) => {
        const n = i + 1;
        const state = n < step ? "done" : n === step ? "current" : "todo";
        return (
          <li key={name} className="flex flex-1 flex-col gap-1.5" aria-current={state === "current" ? "step" : undefined}>
            <span
              className={`h-1.5 rounded-full ${state === "todo" ? "bg-line" : state === "done" ? "bg-teal" : "bg-marigold"}`}
            />
            <span
              className={`hidden text-label-s font-semibold sm:block ${state === "todo" ? "text-muted" : "text-ink"}`}
            >
              {n}. {name}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export function MatchPill({ score, size = "md" }: { score: number; size?: "md" | "lg" }) {
  const tone = score >= 75 ? "bg-success-bg text-success" : score >= 50 ? "bg-marigold-soft text-warning" : "bg-surface text-muted";
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 self-start rounded-full font-bold ${tone} ${
        size === "lg" ? "px-3.5 py-1.5 text-label-m" : "px-2.5 py-1 text-label-s"
      }`}
      title="Match score: lifestyle, budget, area and move-in date"
    >
      <Icon name="sparkle" size={size === "lg" ? 16 : 14} />
      {score}% match
    </span>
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
  const url = photoUrl(path);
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

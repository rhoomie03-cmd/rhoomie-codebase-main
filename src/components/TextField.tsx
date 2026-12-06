"use client";

import { useId, type InputHTMLAttributes } from "react";
import { Icon, type IconName } from "./Icon";

// Figma "Input": default, focus, filled, error.
// Errors use colour + icon + a written fix.
type Props = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  icon?: IconName;
  hint?: string;
  error?: string | null;
};

export function TextField({ label, icon, hint, error, id, className = "", ...rest }: Props) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const hintId = `${inputId}-hint`;
  return (
    <div className={`flex w-full flex-col gap-2 ${className}`}>
      <label htmlFor={inputId} className="text-label-m font-semibold text-ink">
        {label}
      </label>
      <div
        className={[
          "flex items-center gap-2.5 rounded-field bg-bg px-4 py-3.5 transition-colors",
          error
            ? "border-2 border-error"
            : "border border-line-strong focus-within:border-2 focus-within:border-teal focus-within:px-[15px] focus-within:py-[13px]",
        ].join(" ")}
      >
        {icon ? <Icon name={icon} size={20} className="shrink-0 text-muted" /> : null}
        <input
          id={inputId}
          aria-invalid={error ? true : undefined}
          aria-describedby={hint || error ? hintId : undefined}
          className="min-w-0 flex-1 bg-transparent text-body-m text-ink outline-none placeholder:text-muted"
          {...rest}
        />
      </div>
      {error ? (
        <p id={hintId} className="flex items-center gap-1.5 text-body-s text-error" role="alert">
          <Icon name="warn" size={16} className="shrink-0" />
          {error}
        </p>
      ) : hint ? (
        <p id={hintId} className="text-body-s text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export function Checkbox({
  checked,
  onChange,
  children,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  children: React.ReactNode;
}) {
  return (
    <label className="flex cursor-pointer items-start gap-2.5 text-body-s text-muted">
      <input
        type="checkbox"
        className="peer sr-only"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span
        className={[
          "mt-px flex size-5 shrink-0 items-center justify-center rounded-md transition-colors",
          "peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-teal",
          checked ? "bg-teal text-on-dark" : "border border-line-strong bg-bg",
        ].join(" ")}
        aria-hidden="true"
      >
        {checked ? <Icon name="check" size={14} /> : null}
      </span>
      <span>{children}</span>
    </label>
  );
}

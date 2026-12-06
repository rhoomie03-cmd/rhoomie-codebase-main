import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";

// Figma "Button": 5 variants × 2 sizes. Primary (marigold) = the one main action per view.
type Variant = "primary" | "secondary" | "dark" | "light" | "ghost";
type Size = "large" | "medium";

const variants: Record<Variant, string> = {
  primary: "bg-marigold text-on-cta hover:bg-marigold-hover",
  secondary:
    "bg-bg text-teal border-[1.5px] border-teal hover:bg-mist",
  dark: "bg-teal text-on-dark hover:bg-teal-hover",
  light: "bg-bg text-teal-deep hover:bg-mist",
  ghost: "bg-transparent text-teal hover:bg-mist",
};

const sizes: Record<Size, string> = {
  large: "px-7 py-4",
  medium: "px-5 py-[11px]",
};

export function buttonClass(
  variant: Variant = "primary",
  size: Size = "large",
  full = false,
) {
  return [
    "inline-flex items-center justify-center gap-2 rounded-field text-button font-bold transition-colors",
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal",
    "disabled:cursor-not-allowed disabled:opacity-60",
    variants[variant],
    sizes[size],
    full ? "w-full" : "",
  ].join(" ");
}

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  size?: Size;
  full?: boolean;
  loading?: boolean;
  children: ReactNode;
};

export function Button({
  variant = "primary",
  size = "large",
  full = false,
  loading = false,
  className = "",
  children,
  disabled,
  ...rest
}: Props) {
  return (
    <button
      className={`${buttonClass(variant, size, full)} ${className}`}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading ? <Spinner /> : null}
      {children}
    </button>
  );
}

export function ButtonLink({
  href,
  variant = "primary",
  size = "large",
  full = false,
  children,
}: {
  href: string;
  variant?: Variant;
  size?: Size;
  full?: boolean;
  children: ReactNode;
}) {
  return (
    <Link href={href} className={buttonClass(variant, size, full)}>
      {children}
    </Link>
  );
}

export function Spinner({ className = "" }: { className?: string }) {
  return (
    <span
      className={`inline-block size-4 animate-spin rounded-full border-2 border-current border-r-transparent ${className}`}
      aria-hidden="true"
    />
  );
}

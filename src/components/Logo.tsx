import Link from "next/link";

// Threshold mark + "rhoomie" wordmark (Figma: Logo, Tone=On light / On teal).
export function LogoMark({
  width = 26.4,
  reverse = false,
}: {
  width?: number;
  reverse?: boolean;
}) {
  const body = reverse ? "#FFFFFF" : "#0B6E69";
  return (
    <svg
      width={width}
      height={(width * 48) / 44}
      viewBox="0 0 44 48"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M0 48V22C0 16.1652 2.31785 10.5695 6.44365 6.44365C10.5695 2.31785 16.1652 0 22 0C27.8348 0 33.4305 2.31785 37.5564 6.44365C41.6821 10.5695 44 16.1652 44 22V48H32V27.5C32 24.8478 30.9464 22.3043 29.0711 20.4289C27.1957 18.5536 24.6522 17.5 22 17.5C19.3478 17.5 16.8043 18.5536 14.9289 20.4289C13.0536 22.3043 12 24.8478 12 27.5V48H0Z"
        fill={body}
      />
      <path d="M23 16.6667H21V48H23V16.6667Z" fill={body} />
      <path
        d="M22 14.3333C24.3932 14.3333 26.3333 12.3932 26.3333 10C26.3333 7.60677 24.3932 5.66667 22 5.66667C19.6068 5.66667 17.6667 7.60677 17.6667 10C17.6667 12.3932 19.6068 14.3333 22 14.3333Z"
        fill="#FFB627"
      />
    </svg>
  );
}

export function Logo({
  size = "md",
  reverse = false,
  href = "/",
}: {
  size?: "sm" | "md" | "lg";
  reverse?: boolean;
  href?: string;
}) {
  const s = { sm: 0.85, md: 1, lg: 1.083 }[size];
  return (
    <Link
      href={href}
      className="inline-flex items-center rounded-[10px]"
      style={{ gap: 15 * s }}
      aria-label="Rhoomie home"
    >
      <LogoMark width={26.4 * s} reverse={reverse} />
      <span
        className={`font-extrabold leading-none tracking-[-0.03em] ${reverse ? "text-on-dark" : "text-ink"}`}
        style={{ fontSize: 25.32 * s }}
      >
        rh<span className={reverse ? "text-marigold" : "text-teal"}>oo</span>mie
      </span>
    </Link>
  );
}

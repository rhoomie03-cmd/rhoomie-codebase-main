// Icon set from the Figma "Icons / library" frame (24×24, 2px stroke).
// Icons use currentColor, so set the colour with a text-* class.
import type { SVGProps } from "react";

const stroke = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

const icons = {
  user: (
    <>
      <path {...stroke} d="M16 8C16 10.2091 14.2091 12 12 12C9.79086 12 8 10.2091 8 8C8 5.79086 9.79086 4 12 4C14.2091 4 16 5.79086 16 8Z" />
      <path {...stroke} d="M4 21C5 17 8 15 12 15C16 15 19 17 20 21" />
    </>
  ),
  phone: (
    <>
      <path {...stroke} d="M9 2H15C16.1046 2 17 2.89543 17 4V20C17 21.1046 16.1046 22 15 22H9C7.89543 22 7 21.1046 7 20V4C7 2.89543 7.89543 2 9 2Z" />
      <path {...stroke} d="M11 18H13" />
    </>
  ),
  lock: (
    <>
      <path {...stroke} d="M6 10H18C19.1046 10 20 10.8954 20 12V19C20 20.1046 19.1046 21 18 21H6C4.89543 21 4 20.1046 4 19V12C4 10.8954 4.89543 10 6 10Z" />
      <path {...stroke} d="M8 10V7C8 5.93913 8.42143 4.92172 9.17157 4.17157C9.92172 3.42143 10.9391 3 12 3C13.0609 3 14.0783 3.42143 14.8284 4.17157C15.5786 4.92172 16 5.93913 16 7V10" />
    </>
  ),
  mail: (
    <>
      <path {...stroke} d="M5 5H19C20.1046 5 21 5.89543 21 7V17C21 18.1046 20.1046 19 19 19H5C3.89543 19 3 18.1046 3 17V7C3 5.89543 3.89543 5 5 5Z" />
      <path {...stroke} d="M3 7L12 13L21 7" />
    </>
  ),
  handshake: (
    <>
      <path {...stroke} d="m11 17 2 2a1 1 0 1 0 3-3" />
      <path {...stroke} d="m14 14 2.5 2.5a1 1 0 1 0 3-3l-3.88-3.88a3 3 0 0 0-4.24 0l-.88.88a1 1 0 1 1-3-3l2.81-2.81a5.79 5.79 0 0 1 7.06-.87l.47.28a2 2 0 0 0 1.42.25L21 4" />
      <path {...stroke} d="m21 3 1 11h-2" />
      <path {...stroke} d="M3 3 2 14l6.5 6.5a1 1 0 1 0 3-3" />
      <path {...stroke} d="M3 4h8" />
    </>
  ),
  heart: <path {...stroke} d="M12 20C12 20 3 14.5 3 8.5C3 6 5 4 7.5 4C9.5 4 11 5.2 12 6.8C13 5.2 14.5 4 16.5 4C19 4 21 6 21 8.5C21 14.5 12 20 12 20Z" />,
  bookmark: <path {...stroke} d="M6 3H18V21L12 16.5L6 21V3Z" />,
  bell: (
    <>
      <path {...stroke} d="M6 9C6 5.68629 8.68629 3 12 3C15.3137 3 18 5.68629 18 9V14L20 17H4L6 14V9Z" />
      <path {...stroke} d="M10 20C10.5 21 11.2 21.5 12 21.5C12.8 21.5 13.5 21 14 20" />
    </>
  ),
  settings: (
    <>
      <circle {...stroke} cx="12" cy="12" r="3" />
      <path {...stroke} d="M12 2.5V5M12 19V21.5M21.5 12H19M5 12H2.5M18.7 5.3L17 7M7 17L5.3 18.7M18.7 18.7L17 17M7 7L5.3 5.3" />
    </>
  ),
  help: (
    <>
      <circle {...stroke} cx="12" cy="12" r="9" />
      <path {...stroke} d="M9.5 9.5C9.5 8.1 10.6 7 12 7C13.4 7 14.5 8.1 14.5 9.5C14.5 11.5 12 11.5 12 13.5M12 17H12.01" />
    </>
  ),
  trash: <path {...stroke} d="M4 7H20M9 7V4H15V7M6 7L7 20H17L18 7M10 11V16M14 11V16" />,
  pause: <path {...stroke} d="M9 6V18M15 6V18" />,
  image: (
    <>
      <path {...stroke} d="M4 5H20V19H4V5Z" />
      <circle {...stroke} cx="9" cy="10" r="1.5" />
      <path {...stroke} d="M4 17L9.5 12.5L13 15.5L16 13L20 16.5" />
    </>
  ),
  thumb: <path {...stroke} d="M7 11V20H4V11H7ZM7 11L11 3C12.7 3 13.5 4 13.5 5.5V9H18.5C19.6 9 20.4 10 20.2 11.1L19 18.3C18.8 19.3 18 20 17 20H7" />,
  rupee: <path {...stroke} d="M7 4H17M7 8.5H17M7 4H10C12.5 4 14 5.8 14 8C14 10.2 12.5 12 10 12H7L15 20" />,
  checks: <path {...stroke} d="M2.5 12.5L7 17L16 7M12 16L13 17L22 7" />,
  verified: (
    <>
      <path fill="currentColor" d="M12 2L14.4 3.8L17.4 3.6L18.4 6.4L21 8L20.2 11L21 14L18.4 15.6L17.4 18.4L14.4 18.2L12 20L9.6 18.2L6.6 18.4L5.6 15.6L3 14L3.8 11L3 8L5.6 6.4L6.6 3.6L9.6 3.8L12 2Z" />
      <path fill="none" stroke="#FFB627" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" d="M8.5 11L11 13.5L15.5 9" />
    </>
  ),
  home: <path {...stroke} d="M3 11L12 4L21 11M5 9.5V20H10V14H14V20H19V9.5" />,
  filter: <path {...stroke} d="M4 6H20M7 12H17M10 18H14" />,
  camera: (
    <>
      <path {...stroke} d="M4 8H7.5L9 5.5H15L16.5 8H20V19H4V8Z" />
      <circle {...stroke} cx="12" cy="13" r="3.5" />
    </>
  ),
  sparkle: <path {...stroke} d="M12 3L13.8 9.2L20 11L13.8 12.8L12 19L10.2 12.8L4 11L10.2 9.2L12 3Z" />,
  calendar: <path {...stroke} d="M4 6H20V20H4V6ZM4 10H20M8 3V7M16 3V7" />,
  search: <path {...stroke} d="M11 18C14.866 18 18 14.866 18 11C18 7.13401 14.866 4 11 4C7.13401 4 4 7.13401 4 11C4 14.866 7.13401 18 11 18ZM16 16L20 20" />,
  plus: <path {...stroke} d="M12 5V19M5 12H19" />,
  check: <path {...stroke} d="M5 12.5L10 17L19 7" />,
  back: <path {...stroke} d="M15 5L8 12L15 19" />,
  chev: <path {...stroke} d="M9 5L16 12L9 19" />,
  close: <path {...stroke} d="M6 6L18 18M18 6L6 18" />,
  send: <path {...stroke} d="M4 12L20 4L14 20L11 13L4 12Z" />,
  chat: <path {...stroke} d="M4 5H20V16H9L4 20V5Z" />,
  flag: <path {...stroke} d="M5 21V4H16L14 8L16 12H5" />,
  menu: <path {...stroke} d="M4 7H20M4 12H20M4 17H20" />,
  logout: <path {...stroke} d="M15 4H19V20H15M10 16L6 12L10 8M6 12H16" />,
  arrow: <path {...stroke} d="M5 12H19M13 18L19 12L13 6" />,
  edit: <path {...stroke} d="M4 20H8L19 9L15 5L4 16V20Z" />,
  shield: (
    <>
      <path {...stroke} d="M12 3L4 6V12C4 17 7.5 20 12 21C16.5 20 20 17 20 12V6L12 3Z" />
      <path {...stroke} d="M8.5 12L11 14.5L15.5 9.5" />
    </>
  ),
  pin: (
    <>
      <path {...stroke} d="M12 21C12 21 5 14.8 5 10C5 8.14348 5.7375 6.36301 7.05025 5.05025C8.36301 3.7375 10.1435 3 12 3C13.8565 3 15.637 3.7375 16.9497 5.05025C18.2625 6.36301 19 8.14348 19 10C19 14.8 12 21 12 21Z" />
      <path {...stroke} d="M14.5 10C14.5 11.3807 13.3807 12.5 12 12.5C10.6193 12.5 9.5 11.3807 9.5 10C9.5 8.61929 10.6193 7.5 12 7.5C13.3807 7.5 14.5 8.61929 14.5 10Z" />
    </>
  ),
  people: (
    <>
      <path {...stroke} d="M12.5 8C12.5 9.933 10.933 11.5 9 11.5C7.067 11.5 5.5 9.933 5.5 8C5.5 6.067 7.067 4.5 9 4.5C10.933 4.5 12.5 6.067 12.5 8Z" />
      <path {...stroke} d="M19.5 9C19.5 10.3807 18.3807 11.5 17 11.5C15.6193 11.5 14.5 10.3807 14.5 9C14.5 7.61929 15.6193 6.5 17 6.5C18.3807 6.5 19.5 7.61929 19.5 9Z" />
      <path {...stroke} d="M2.5 20C3.3 16.5 5.8 14.5 9 14.5C12.2 14.5 14.7 16.5 15.5 20M15.5 14.6C18.5 14.6 20.5 16.4 21.3 20" />
    </>
  ),
  info: (
    <>
      <path {...stroke} d="M21 12C21 16.9706 16.9706 21 12 21C7.02944 21 3 16.9706 3 12C3 7.02944 7.02944 3 12 3C16.9706 3 21 7.02944 21 12Z" />
      <path {...stroke} d="M12 11V17M12 7H12.01" />
    </>
  ),
  warn: (
    <>
      <path {...stroke} d="M12 3L2 21H22L12 3Z" />
      <path {...stroke} d="M12 10V15M12 18H12.01" />
    </>
  ),
  building: <path {...stroke} d="M4 21V5L12 2V21M12 8L20 11V21M8 8V9M8 12V13M8 16V17M16 13V14M16 17V18M2 21H22" />,
  star: <path {...stroke} d="M12 3.5L14.6 8.8L20.5 9.6L16.2 13.7L17.3 19.5L12 16.7L6.7 19.5L7.8 13.7L3.5 9.6L9.4 8.8L12 3.5Z" />,
  key: (
    <>
      <circle {...stroke} cx="8" cy="15" r="4" />
      <path {...stroke} d="M11 12L20 3M16.5 6.5L19 9M14 9L16 11" />
    </>
  ),
  eye: (
    <>
      <path {...stroke} d="M3 12C3 12 7 6 12 6C17 6 21 12 21 12C21 12 17 18 12 18C7 18 3 12 3 12Z" />
      <circle {...stroke} cx="12" cy="12" r="2.5" />
    </>
  ),
  eyeoff: <path {...stroke} d="M3 3L21 21M10.6 6.1C11.0637 6.03325 11.5315 5.99983 12 6C17 6 21 12 21 12C20.1821 13.3407 19.1713 14.5537 18 15.6M6.6 6.6C4.1 8.2 3 12 3 12C3 12 7 18 12 18C13.5365 18.015 15.0513 17.6363 16.4 16.9" />,
  more: (
    <>
      <circle cx="5" cy="12" r="1.5" fill="currentColor" />
      <circle cx="12" cy="12" r="1.5" fill="currentColor" />
      <circle cx="19" cy="12" r="1.5" fill="currentColor" />
    </>
  ),
  google: (
    <>
      <path fill="#4285F4" d="M21.8 12.23C21.8 11.53 21.74 10.86 21.62 10.21H12V14.04H17.5C17.3856 14.6646 17.1459 15.2595 16.7953 15.7889C16.4447 16.3182 15.9904 16.7711 15.46 17.12V19.68H18.76C20.69 17.9 21.8 15.28 21.8 12.23Z" />
      <path fill="#34A853" d="M12 22C14.76 22 17.08 21.08 18.77 19.52L15.47 16.96C14.55 17.58 13.38 17.94 12 17.94C9.32998 17.94 7.06998 16.14 6.25998 13.72H2.84998V16.36C3.67994 18.0736 4.9819 19.5147 6.60279 20.5138C8.22368 21.5129 10.0961 22.0285 12 22Z" />
      <path fill="#FBBC05" d="M6.26002 13.72C5.83936 12.4746 5.83936 11.1254 6.26002 9.87999V7.23999H2.85002C2.12693 8.65126 1.74982 10.2143 1.74982 11.8C1.74982 13.3857 2.12693 14.9487 2.85002 16.36L6.26002 13.72Z" />
      <path fill="#EA4335" d="M12 5.97998C13.5 5.97998 14.85 6.49998 15.92 7.50998L18.85 4.57998C16.9856 2.86753 14.5308 1.94297 12 1.99998C10.1381 1.93437 8.29492 2.39017 6.67823 3.31602C5.06153 4.24186 3.73562 5.60092 2.84998 7.23998L6.25998 9.87998C7.06998 7.46998 9.32998 5.97998 12 5.97998Z" />
    </>
  ),
} as const;

export type IconName = keyof typeof icons;

export function Icon({
  name,
  size = 24,
  ...rest
}: { name: IconName; size?: number } & Omit<SVGProps<SVGSVGElement>, "name">) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      {icons[name]}
    </svg>
  );
}

// Helpers for Indian mobile numbers.

/** Turns "98450 34210", "+91-98450-34210" or "098450 34210" into "+919845034210". Returns null if invalid. */
export function toE164India(input: string): string | null {
  const digits = input.replace(/\D/g, "");
  let local = digits;
  if (local.length === 12 && local.startsWith("91")) local = local.slice(2);
  else if (local.length === 11 && local.startsWith("0")) local = local.slice(1);
  if (!/^[6-9]\d{9}$/.test(local)) return null;
  return `+91${local}`;
}

/** "+919845034210" → "+91 98450 •••10" (as on the Figma Verify screen). */
export function maskPhone(e164: string): string {
  const local = e164.replace(/^\+91/, "");
  if (local.length !== 10) return e164;
  return `+91 ${local.slice(0, 5)} •••${local.slice(8)}`;
}

export const looksLikeEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.trim());

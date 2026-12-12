"use client";

// Runs a Supabase call with a time limit and turns every failure
// (missing settings, no internet, server error, timeout) into a plain message,
// so buttons never spin forever.

const TIMEOUT_MS = 20000;

export const SESSION_EXPIRED = "You've been logged out. Please log in again.";

type Result<T> = { data: T | null; error: string | null };

export async function safeCall<T = unknown>(
  fn: () => PromiseLike<{ data?: unknown; error: { message: string } | null }>,
): Promise<Result<T>> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error("timeout")), TIMEOUT_MS);
    });
    const res = await Promise.race([fn(), timeout]);
    if (res.error) return { data: null, error: friendly(res.error.message) };
    return { data: (res.data ?? null) as T | null, error: null };
  } catch (e) {
    return { data: null, error: friendly(e instanceof Error ? e.message : String(e)) };
  } finally {
    clearTimeout(timer);
  }
}

/** True when the error means the login itself has run out, not a network or data problem. */
export function isSessionExpired(raw: string) {
  return /jwt expired|invalid jwt|"exp" claim|token is expired|refresh token|auth session missing|log in again/i.test(raw);
}

export function friendly(raw: string): string {
  const m = raw.toLowerCase();
  if (isSessionExpired(raw)) return SESSION_EXPIRED;
  if (m.includes("not configured"))
    return "The site isn't connected to its database yet (missing Supabase settings). Please tell the Rhoomie team.";
  if (m === "timeout") return "This is taking too long. Check your internet and try again.";
  if (m.includes("failed to fetch") || m.includes("network") || m.includes("load failed"))
    return "Couldn't reach Rhoomie. Check your internet and try again.";
  if (m.includes("sms") || m.includes("otp") || m.includes("twilio") || m.includes("provider"))
    // Keep Supabase's own reason on screen: "SMS failed" alone hides whether the
    // test number didn't match, its "valid until" date passed, or Twilio refused.
    return `We couldn't send the SMS code right now. Real SMS isn't switched on yet; only test numbers work. (Details: ${raw.trim()})`;
  if (m.includes("rate limit") || m.includes("too many") || m.includes("security purposes"))
    return "Too many tries. Please wait a minute and try again.";
  if (m.includes("already registered") || m.includes("already exists"))
    return "This number already has an account. Log in instead.";
  return raw;
}

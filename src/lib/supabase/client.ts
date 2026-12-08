"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

// These two values come from Supabase → Project settings → API.
// Both are safe to ship to browsers: the database's Row Level Security rules
// (see supabase/migrations) decide what any visitor can read or write.
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(url && anonKey);

let client: SupabaseClient | null = null;

// ── Expired logins ──────────────────────────────────────────────
// Supabase logins last an hour and the browser renews them in the background.
// If the laptop slept, the tab was frozen or the connection dropped when the
// renewal was due, the next request can go out with an old token and the
// server answers "JWT expired". Instead of showing that, we renew the login
// once and repeat the request. Only if renewing fails for good (the login was
// revoked) do we sign out, which sends the person to the log-in page.
const EXPIRED = /jwt expired|invalid jwt|"exp" claim|token is expired/i;
let refreshing: Promise<string | null> | null = null;

function renewLogin(): Promise<string | null> {
  if (!refreshing) {
    refreshing = (async () => {
      const sb = getSupabase();
      const { data, error } = await sb.auth.refreshSession();
      if (data.session) return data.session.access_token;
      // A network failure is worth retrying later; a refused refresh token is not.
      const status = error?.status ?? 0;
      if (error && error.name !== "AuthRetryableFetchError" && status >= 400 && status < 500) {
        await sb.auth.signOut({ scope: "local" });
      }
      return null;
    })().finally(() => {
      refreshing = null;
    });
  }
  return refreshing;
}

async function sessionAwareFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const res = await fetch(input, init);
  const href = typeof input === "string" ? input : input instanceof URL ? input.href : null;
  // Leave the auth endpoints alone, and Request objects (their body can't be re-sent).
  if (!href || href.includes("/auth/v1/") || ![400, 401, 403].includes(res.status)) return res;
  const body = await res
    .clone()
    .text()
    .catch(() => "");
  if (!EXPIRED.test(body)) return res;
  const token = await renewLogin();
  if (!token) return res;
  const headers = new Headers(init?.headers);
  headers.set("Authorization", `Bearer ${token}`);
  return fetch(input, { ...init, headers });
}

export function getSupabase(): SupabaseClient {
  if (!url || !anonKey) {
    throw new Error(
      "Supabase is not configured. Copy .env.example to .env.local and fill in NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.",
    );
  }
  if (!client) client = createBrowserClient(url, anonKey, { global: { fetch: sessionAwareFetch } });
  return client;
}

"use client";

import { useEffect } from "react";
import { getSupabase, isSupabaseConfigured } from "@/lib/supabase/client";

// "Keep me logged in" (Figma Log in screen). If the person unticked it,
// we sign them out the next time they open the browser.
export const SESSION_ONLY_KEY = "rh_session_only";

export function rememberLoginChoice(keep: boolean) {
  if (keep) {
    localStorage.removeItem(SESSION_ONLY_KEY);
  } else {
    localStorage.setItem(SESSION_ONLY_KEY, "1");
    sessionStorage.setItem(SESSION_ONLY_KEY, "1");
  }
}

export function SessionGuard() {
  useEffect(() => {
    if (!isSupabaseConfigured) return;
    if (localStorage.getItem(SESSION_ONLY_KEY) && !sessionStorage.getItem(SESSION_ONLY_KEY)) {
      localStorage.removeItem(SESSION_ONLY_KEY);
      getSupabase().auth.signOut();
    }
  }, []);
  return null;
}

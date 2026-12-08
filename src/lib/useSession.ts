"use client";

import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { getSupabase, isSupabaseConfigured } from "./supabase/client";

/** Current login session. `undefined` while loading, `null` when logged out. */
export function useSession() {
  const [session, setSession] = useState<Session | null | undefined>(
    isSupabaseConfigured ? undefined : null,
  );
  useEffect(() => {
    if (!isSupabaseConfigured) return;
    const supabase = getSupabase();
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    // Back online after a drop: renew the login now rather than at the next timer tick.
    const online = () => void supabase.auth.startAutoRefresh();
    window.addEventListener("online", online);
    return () => {
      data.subscription.unsubscribe();
      window.removeEventListener("online", online);
    };
  }, []);
  return session;
}

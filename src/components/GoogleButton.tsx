"use client";

import { useState } from "react";
import { buttonClass, Spinner } from "./Button";
import { Icon } from "./Icon";
import { getSupabase } from "@/lib/supabase/client";
import { track } from "@/lib/analytics";
import { useToast } from "./Alert";
import { friendly } from "@/lib/safe";

export function GoogleButton() {
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  return (
    <button
      type="button"
      className={buttonClass("secondary", "medium", true)}
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        track("signup_started", { method: "google" });
        try {
          const { error } = await getSupabase().auth.signInWithOAuth({
            provider: "google",
            options: { redirectTo: `${window.location.origin}/auth/callback` },
          });
          if (error) throw error;
        } catch (e) {
          setBusy(false);
          toast(e instanceof Error ? friendly(e.message) : "Google sign-in isn't available right now.", "error");
        }
      }}
    >
      {busy ? <Spinner /> : null}
      Continue with Google
      <Icon name="google" size={18} />
    </button>
  );
}

"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Alert } from "@/components/Alert";
import { Button } from "@/components/Button";
import { friendly, isSessionExpired } from "@/lib/safe";
import { getSupabase, isSupabaseConfigured } from "@/lib/supabase/client";

/**
 * Full-page "couldn't load" state for logged-in screens. Never shows raw
 * server text such as "JWT expired": an ended login offers "Log in again",
 * anything else (usually a dropped connection) offers "Try again".
 */
export function LoadError({ error, onRetry }: { error: string; onRetry?: () => void }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const expired = isSessionExpired(error);

  async function logInAgain() {
    setBusy(true);
    if (isSupabaseConfigured) await getSupabase().auth.signOut({ scope: "local" }).catch(() => {});
    router.replace("/login");
  }

  return (
    <div className="m-auto flex w-full max-w-md flex-col gap-4 p-6">
      <Alert tone="error">{friendly(error)}</Alert>
      {expired ? (
        <Button onClick={logInAgain} loading={busy} full>
          Log in again
        </Button>
      ) : (
        <Button variant="secondary" onClick={() => (onRetry ? onRetry() : window.location.reload())} full>
          Try again
        </Button>
      )}
    </div>
  );
}

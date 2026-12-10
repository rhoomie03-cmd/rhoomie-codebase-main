"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { StatusCard } from "@/components/site/PublicChrome";
import { fetchMatches, reactivateAccount } from "@/lib/roommates";
import { friendly } from "@/lib/safe";
import { track } from "@/lib/analytics";
import { useSession } from "@/lib/useSession";
import { getSupabase } from "@/lib/supabase/client";

// Figma "Account deactivated": shown to a deactivated member until they reactivate.
export default function PausedPage() {
  const session = useSession();
  const router = useRouter();
  const [matches, setMatches] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (session === null) router.replace("/login");
    if (!session) return;
    fetchMatches()
      .then((m) => setMatches(m.length))
      .catch(() => setMatches(null));
  }, [session, router]);

  return (
    <StatusCard icon="pause" title="Your account is paused">
      <p className="text-body-m text-muted">
        You&apos;re hidden from Discover.{" "}
        {matches ? `Your ${matches} ${matches === 1 ? "match" : "matches"} and all your chats are saved` : "Your matches and chats are saved"}, so you
        can pick up right where you left off.
      </p>
      {error ? <p className="text-body-s text-error">{error}</p> : null}
      <Button
        full
        loading={busy}
        disabled={!session}
        onClick={async () => {
          setBusy(true);
          try {
            await reactivateAccount();
            track("account_reactivated");
            router.replace("/roommates");
          } catch (e) {
            setBusy(false);
            setError(friendly(e instanceof Error ? e.message : String(e)));
          }
        }}
      >
        Reactivate my account
      </Button>
      <Link
        href="/"
        onClick={() => getSupabase().auth.signOut()}
        className="inline-flex items-center gap-1.5 self-start rounded-full border-[1.5px] border-teal px-4 py-2 text-label-s font-semibold text-teal hover:bg-mist"
      >
        <Icon name="back" size={16} /> Sign out and go home
      </Link>
    </StatusCard>
  );
}

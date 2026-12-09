"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Spinner } from "@/components/Button";
import { Alert, useToast } from "@/components/Alert";
import { Icon } from "@/components/Icon";
import { Avatar } from "@/components/roommates/ui";
import { ConfirmDialog } from "@/components/roommates/Dialogs";
import { friendly } from "@/lib/safe";
import { track } from "@/lib/analytics";
import { fetchBlocked, unblock, type BlockedRow } from "@/lib/roommates";

function blockedOn(iso: string) {
  return `Blocked ${new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}`;
}

// Blocked profiles: everyone I've blocked, with a way to unblock them.
export default function BlockedPage() {
  const toast = useToast();
  const [list, setList] = useState<BlockedRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<BlockedRow | null>(null);

  useEffect(() => {
    fetchBlocked()
      .then(setList)
      .catch((e) => {
        setError(friendly(e.message));
        setList([]);
      });
  }, []);

  return (
    <main className="flex flex-1 flex-col bg-surface px-5 py-8 md:px-10 md:py-12 xl:px-20">
      <div className="mx-auto flex w-full max-w-[720px] flex-col gap-7">
        <div className="flex flex-col gap-2">
          <Link href="/profile/1" className="flex items-center gap-1 self-start text-label-s font-semibold text-teal hover:underline">
            <Icon name="back" size={16} /> My profile
          </Link>
          <h1 className="text-h2 font-bold text-ink md:text-display-m">Blocked profiles</h1>
          <p className="text-body-l text-muted">
            People you block can&apos;t see you, say hi or message you, and you won&apos;t see them either.
          </p>
        </div>

        {error ? <Alert tone="error">{error}</Alert> : null}

        {list === null ? (
          <div className="self-center p-10 text-teal">
            <Spinner className="size-6" />
          </div>
        ) : list.length === 0 && !error ? (
          <div className="flex flex-col items-center gap-3 rounded-card bg-bg p-10 text-center shadow-e1">
            <Icon name="shield" size={32} className="text-muted" />
            <p className="text-body-m text-muted">You haven&apos;t blocked anyone.</p>
          </div>
        ) : (
          <ul className="flex flex-col divide-y divide-line rounded-card bg-bg shadow-e1">
            {list.map((b) => (
              <li key={b.id} className="flex items-center gap-4 px-5 py-4">
                <Avatar name={b.full_name} path={null} size={48} />
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-label-m font-semibold text-ink">{b.full_name ?? "Rhoomie member"}</span>
                  <span className="text-body-s text-muted">{blockedOn(b.blocked_at)}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setConfirming(b)}
                  className="rounded-field border-[1.5px] border-teal px-4 py-2 text-label-m font-semibold text-teal hover:bg-mist"
                >
                  Unblock
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {confirming ? (
        <ConfirmDialog
          title={`Unblock ${confirming.full_name?.split(" ")[0] ?? "this person"}?`}
          body="You'll be able to see each other in Discover again, and if you'd matched, your chat comes back."
          confirm="Unblock"
          onClose={() => setConfirming(null)}
          onConfirm={async () => {
            const who = confirming;
            try {
              await unblock(who.id);
              track("user_unblocked");
              setList((l) => (l ?? []).filter((x) => x.id !== who.id));
              toast(`${who.full_name?.split(" ")[0] ?? "Member"} unblocked`, "success");
            } catch (e) {
              toast(friendly(e instanceof Error ? e.message : "Couldn't unblock. Try again."), "error");
            }
            setConfirming(null);
          }}
        />
      ) : null}
    </main>
  );
}

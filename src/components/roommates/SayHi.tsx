"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { Button, ButtonLink } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { useToast } from "@/components/Alert";
import { useMember } from "@/components/app/MemberShell";
import { getSupabase } from "@/lib/supabase/client";
import { safeCall } from "@/lib/safe";
import { track } from "@/lib/analytics";
import { fetchRoommate } from "@/lib/roommates";
import { Avatar } from "./ui";

// "Say hi" button + the Figma "Match" moment when both people have said hi.
export function SayHiButton({
  targetId,
  targetName,
  targetPhoto,
  saidHi,
  theySaidHi,
  matchId,
  onChange,
  full = false,
}: {
  targetId: string;
  targetName: string | null;
  targetPhoto: string | null | undefined;
  saidHi: boolean;
  theySaidHi: boolean;
  matchId?: number | null;
  onChange: (saidHi: boolean, matchId: number | null) => void;
  full?: boolean;
}) {
  const { profile } = useMember();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [match, setMatch] = useState<number | null>(null);

  async function sayHi() {
    setBusy(true);
    const { error } = await safeCall(() => getSupabase().from("likes").insert({ to_user: targetId }));
    if (error && !/duplicate/i.test(error)) {
      setBusy(false);
      toast(/row-level security/i.test(error) ? "You can't say hi to this person right now." : error, "error");
      return;
    }
    track("said_hi");
    let mid: number | null = null;
    if (theySaidHi) {
      const r = await fetchRoommate(targetId).catch(() => null);
      mid = r?.match_id ?? null;
      if (mid) {
        track("match_made");
        setMatch(mid);
      }
    } else {
      toast(`Hi sent to ${targetName?.split(" ")[0] ?? "them"}. You'll match when they say hi back.`, "success");
    }
    setBusy(false);
    onChange(true, mid);
  }

  let content: ReactNode = null;
  if (matchId) {
    content = (
      <ButtonLink href={`/messages/${matchId}`} variant="dark" size="medium" full={full}>
        <Icon name="chat" size={18} /> Message
      </ButtonLink>
    );
  } else if (saidHi) {
    content = (
      <span className={`inline-flex items-center justify-center gap-1.5 rounded-field bg-surface px-5 py-[11px] text-button font-bold text-muted ${full ? "w-full" : ""}`}>
        <Icon name="check" size={18} /> Hi sent
      </span>
    );
  } else if (!profile.is_live) {
    content = (
      <ButtonLink href="/profile" variant="secondary" size="medium" full={full}>
        Finish profile to say hi
      </ButtonLink>
    );
  }

  return (
    <>
      {content ?? (
        <Button size="medium" onClick={sayHi} loading={busy} full={full}>
          <Icon name="heart" size={18} /> {theySaidHi ? "Say hi back" : "Say hi"}
        </Button>
      )}
      {match ? (
        <MatchDialog
          matchId={match}
          me={{ name: profile.full_name, photo: profile.photo_paths?.[0] }}
          them={{ name: targetName, photo: targetPhoto }}
          onClose={() => setMatch(null)}
        />
      ) : null}
    </>
  );
}

function MatchDialog({
  matchId,
  me,
  them,
  onClose,
}: {
  matchId: number;
  me: { name: string | null; photo: string | null | undefined };
  them: { name: string | null; photo: string | null | undefined };
  onClose: () => void;
}) {
  const first = them.name?.split(" ")[0] ?? "They";
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-ink/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="match-title"
      onClick={onClose}
    >
      <div
        className="flex w-full max-w-[420px] flex-col items-center gap-5 rounded-card bg-gradient-teal-hero p-8 text-center shadow-e3"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center">
          <span className="rounded-full ring-4 ring-teal-deep">
            <Avatar name={me.name} path={me.photo} size={72} />
          </span>
          <span className="-ml-4 rounded-full ring-4 ring-teal-deep">
            <Avatar name={them.name} path={them.photo} size={72} />
          </span>
        </div>
        <div className="flex flex-col gap-1.5">
          <h2 id="match-title" className="text-h2 font-extrabold text-on-dark">
            It&apos;s a match!
          </h2>
          <p className="text-body-m text-on-dark-muted">
            You and {first} both said hi. Your chat is private, and phone numbers stay hidden until you meet.
          </p>
        </div>
        <ButtonLink href={`/messages/${matchId}`} full>
          Send a message
        </ButtonLink>
        <Link href="#" onClick={(e) => { e.preventDefault(); onClose(); }} className="text-label-m font-semibold text-on-dark hover:underline">
          Keep browsing
        </Link>
      </div>
    </div>
  );
}

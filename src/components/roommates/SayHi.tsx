"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Button, ButtonLink } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { useToast } from "@/components/Alert";
import { useMember } from "@/components/app/MemberShell";
import { getSupabase } from "@/lib/supabase/client";
import { safeCall } from "@/lib/safe";
import { track } from "@/lib/analytics";
import { fetchReasons, fetchRoommate } from "@/lib/roommates";
import { Avatar, MatchPill } from "./ui";

// "Say hi" button, the "Hi sent" toast, and the Figma "Match" pop-up when both people have said hi.
export function SayHiButton({
  targetId,
  targetName,
  targetPhoto,
  saidHi,
  theySaidHi,
  matchId,
  score,
  onChange,
  full = false,
  size = "medium",
}: {
  targetId: string;
  targetName: string | null;
  targetPhoto: string | null | undefined;
  saidHi: boolean;
  theySaidHi: boolean;
  matchId?: number | null;
  score?: number;
  onChange: (saidHi: boolean, matchId: number | null) => void;
  full?: boolean;
  size?: "medium" | "large";
}) {
  const { profile } = useMember();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [match, setMatch] = useState<number | null>(null);
  const first = targetName?.split(" ")[0] ?? "them";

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
      toast(`Hi sent to ${first}. You'll match if they say hi back.`, "success");
    }
    setBusy(false);
    onChange(true, mid);
  }

  let content: ReactNode = null;
  if (matchId) {
    content = (
      <ButtonLink href={`/messages/${matchId}`} variant="dark" size={size} full={full}>
        Message <Icon name="chat" size={18} />
      </ButtonLink>
    );
  } else if (saidHi) {
    content = (
      <span
        className={`inline-flex items-center justify-center gap-1.5 rounded-field bg-mist px-4 py-[11px] text-button font-bold text-teal ${full ? "w-full" : ""}`}
      >
        <Icon name="check" size={18} /> Hi sent
      </span>
    );
  } else if (!profile.is_live) {
    content = (
      <ButtonLink href="/profile" size={size} full={full}>
        Say hi
      </ButtonLink>
    );
  }

  return (
    <>
      {content ?? (
        <Button size={size} onClick={sayHi} loading={busy} full={full}>
          {theySaidHi ? "Say hi back" : "Say hi"} {size === "large" ? <Icon name="chat" size={18} /> : null}
        </Button>
      )}
      {match ? (
        <MatchDialog
          matchId={match}
          targetId={targetId}
          score={score}
          me={{ name: profile.full_name, photo: profile.photo_paths?.[0] }}
          them={{ name: targetName, photo: targetPhoto }}
          onClose={() => setMatch(null)}
        />
      ) : null}
    </>
  );
}

// "Start with what you share: early mornings, a vegetarian kitchen…" (Figma Match).
const SHARED: Record<string, string> = {
  "Both early risers": "early mornings",
  "Both night owls": "late nights",
  "Same bedtime": "similar bedtimes",
  "Both vegetarian": "a vegetarian kitchen",
  "Both vegan": "a vegan kitchen",
  "Both eggetarian": "an eggetarian kitchen",
  "Both non-veg": "a non-veg kitchen",
  "Spotless, both": "a spotless home",
  "Tidy enough, both": "a tidy home",
  "Relaxed, both": "a relaxed home",
};

function MatchDialog({
  matchId,
  targetId,
  score,
  me,
  them,
  onClose,
}: {
  matchId: number;
  targetId: string;
  score?: number;
  me: { name: string | null; photo: string | null | undefined };
  them: { name: string | null; photo: string | null | undefined };
  onClose: () => void;
}) {
  const first = them.name?.split(" ")[0] ?? "They";
  const [shared, setShared] = useState<string | null>(null);
  useEffect(() => {
    fetchReasons(targetId)
      .then((rs) => {
        const notes = rs
          .filter((r) => r.fit === 100)
          .map((r) => SHARED[r.note])
          .filter((x): x is string => !!x);
        setShared(notes.length ? new Intl.ListFormat("en", { type: "conjunction" }).format(notes) : null);
      })
      .catch(() => setShared(null));
  }, [targetId]);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-ink/60 p-4" role="dialog" aria-modal="true" aria-labelledby="match-title" onClick={onClose}>
      <div
        className="flex w-full max-w-[520px] flex-col items-center gap-4 rounded-card bg-gradient-teal-hero px-8 py-9 text-center shadow-e3"
        onClick={(e) => e.stopPropagation()}
      >
        <p className="text-overline font-bold uppercase tracking-wider text-marigold">It&apos;s a match</p>
        <div className="flex items-center">
          <span className="rounded-full ring-[3px] ring-bg">
            <Avatar name={me.name} path={me.photo} size={112} />
          </span>
          <span className="-ml-3 rounded-full ring-[3px] ring-bg">
            <Avatar name={them.name} path={them.photo} size={112} />
          </span>
        </div>
        <span className="flex size-12 items-center justify-center rounded-full bg-marigold text-on-cta">
          <Icon name="handshake" size={22} />
        </span>
        <h2 id="match-title" className="text-h2 font-bold text-on-dark">
          You and {first} both said hi
        </h2>
        {score != null ? (
          <span className="self-center">
            <MatchPill score={score} suffix="compatible" />
          </span>
        ) : null}
        <p className="text-body-m text-on-dark-muted">
          {shared ? `Start with what you share: ${shared}.` : "Say hello and plan a visit. Phone numbers stay hidden until you share them."}
        </p>
        <ButtonLink href={`/messages/${matchId}`} full>
          Send a message <Icon name="send" size={18} />
        </ButtonLink>
        <Button variant="light" full onClick={onClose}>
          Keep browsing
        </Button>
      </div>
    </div>
  );
}

"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useMember } from "@/components/app/MemberShell";
import { Spinner } from "@/components/Button";
import { Alert, useToast } from "@/components/Alert";
import { Icon } from "@/components/Icon";
import { Avatar, MatchPill, Tag } from "@/components/roommates/ui";
import { SayHiButton } from "@/components/roommates/SayHi";
import { ConfirmDialog, ReportUserDialog } from "@/components/roommates/Dialogs";
import { getSupabase } from "@/lib/supabase/client";
import { safeCall } from "@/lib/safe";
import { track } from "@/lib/analytics";
import {
  fetchRoommate,
  formatBudget,
  formatMoveIn,
  GENDER_LABEL,
  photoUrl,
  type RoommateDetail,
} from "@/lib/roommates";

const ROOM_LABEL = { "own-room": "Own room", "shared-room": "Shared room", either: "Own or shared room" } as const;

// Figma "Roommate profile".
export default function RoommateProfilePage() {
  const { id } = useParams<{ id: string }>();
  const { session, profile, cities } = useMember();
  const router = useRouter();
  const toast = useToast();
  const [r, setR] = useState<RoommateDetail | null | undefined>(undefined);
  const [photo, setPhoto] = useState(0);
  const [menu, setMenu] = useState<null | "report" | "block">(null);

  useEffect(() => {
    fetchRoommate(id)
      .then((x) => {
        setR(x);
        if (x) track("roommate_viewed");
      })
      .catch(() => setR(null));
  }, [id]);

  if (r === undefined) {
    return (
      <div className="m-auto p-10 text-teal">
        <Spinner className="size-6" />
      </div>
    );
  }
  if (r === null) {
    return (
      <div className="m-auto flex max-w-md flex-col gap-4 p-6">
        <Alert tone="info">This profile isn&apos;t available. They may have paused it.</Alert>
        <Link href="/roommates" className="text-label-m font-semibold text-teal">← Back to Discover</Link>
      </div>
    );
  }

  const isMe = r.id === session.user.id;
  const city = cities.find((c) => c.slug === r.city_slug);
  const photos = r.photo_paths ?? [];
  const current = photoUrl(photos[photo]);
  const first = r.full_name?.split(" ")[0] ?? "them";

  return (
    <main className="flex flex-1 flex-col bg-surface px-5 py-6 md:px-10 md:py-10 xl:px-20">
      <div className="mx-auto flex w-full max-w-[1040px] flex-col gap-5">
        <button type="button" onClick={() => router.back()} className="flex items-center gap-1 self-start text-label-m font-semibold text-teal">
          <Icon name="back" size={18} /> Back
        </button>
        <div className="grid gap-6 lg:grid-cols-[minmax(0,440px)_1fr]">
          {/* Photos */}
          <div className="flex flex-col gap-3">
            <div className="relative aspect-[4/5] overflow-hidden rounded-card bg-mist">
              {current ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={current} alt={`${r.full_name ?? "Member"}, photo ${photo + 1}`} className="size-full object-cover" />
              ) : (
                <span className="flex size-full items-center justify-center">
                  <Avatar name={r.full_name} path={null} size={140} />
                </span>
              )}
            </div>
            {photos.length > 1 ? (
              <div className="flex gap-2">
                {photos.map((p, i) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPhoto(i)}
                    aria-label={`Show photo ${i + 1}`}
                    aria-pressed={i === photo}
                    className={`size-16 overflow-hidden rounded-field ${i === photo ? "ring-2 ring-teal" : "opacity-70 hover:opacity-100"}`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={photoUrl(p) ?? ""} alt="" className="size-full object-cover" />
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          {/* Details */}
          <div className="flex flex-col gap-5 rounded-card bg-bg p-6 shadow-e1 md:p-8">
            <div className="flex flex-col gap-2">
              {!isMe && profile.is_live ? <MatchPill score={r.score} size="lg" /> : null}
              <h1 className="text-h2 font-extrabold text-ink">
                {r.full_name ?? "Member"}
                {r.age ? `, ${r.age}` : ""}
              </h1>
              <p className="text-body-m text-muted">
                {[r.gender && r.gender !== "prefer-not" ? GENDER_LABEL[r.gender] : null, r.occupation, [r.neighbourhood, city?.name].filter(Boolean).join(", ")]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
              {r.said_hi_to_me && !r.match_id ? (
                <p className="inline-flex items-center gap-1.5 self-start rounded-full bg-marigold-soft px-3 py-1 text-label-s font-bold text-warning">
                  <Icon name="heart" size={14} /> {first} said hi to you
                </p>
              ) : null}
            </div>

            {!isMe ? (
              <div className="flex flex-wrap items-center gap-3">
                <SayHiButton
                  targetId={r.id}
                  targetName={r.full_name}
                  targetPhoto={photos[0]}
                  saidHi={r.i_said_hi}
                  theySaidHi={r.said_hi_to_me}
                  matchId={r.match_id}
                  onChange={(saidHi, matchId) => setR({ ...r, i_said_hi: saidHi, match_id: matchId ?? r.match_id })}
                />
              </div>
            ) : (
              <Link href="/profile/1" className="text-label-m font-semibold text-teal hover:underline">
                This is you · Edit my profile
              </Link>
            )}

            <dl className="grid grid-cols-2 gap-4 rounded-field bg-surface p-4">
              <Fact label="Budget" value={formatBudget(r.budget_min, r.budget_max) ? `${formatBudget(r.budget_min, r.budget_max)}/month` : "—"} />
              <Fact label="Moving in" value={formatMoveIn(r.move_in)} />
              <Fact label="Looking for" value={r.room_type ? ROOM_LABEL[r.room_type] : "—"} />
              <Fact label="Preferred areas" value={r.areas?.length ? r.areas.join(", ") : "Open to any"} />
            </dl>

            {r.bio ? (
              <section className="flex flex-col gap-2">
                <h2 className="text-h4 font-bold text-ink">About {isMe ? "me" : first}</h2>
                <p className="whitespace-pre-wrap text-body-m text-ink">{r.bio}</p>
              </section>
            ) : null}

            {r.tags.length ? (
              <section className="flex flex-col gap-2">
                <h2 className="text-h4 font-bold text-ink">Lifestyle</h2>
                <div className="flex flex-wrap gap-2">
                  {r.tags.map((t) => <Tag key={t}>{t}</Tag>)}
                </div>
              </section>
            ) : null}

            {r.interests?.length ? (
              <section className="flex flex-col gap-2">
                <h2 className="text-h4 font-bold text-ink">Things {isMe ? "I" : first} love{isMe ? "" : "s"}</h2>
                <div className="flex flex-wrap gap-2">
                  {r.interests.map((t) => (
                    <span key={t} className="rounded-full border border-line-strong px-3 py-1 text-label-s font-semibold text-ink">{t}</span>
                  ))}
                </div>
              </section>
            ) : null}

            <div className="flex items-start gap-2.5 rounded-otp bg-marigold-soft px-3.5 py-3 text-body-s text-ink">
              <Icon name="shield" size={18} className="mt-0.5 shrink-0" />
              <p>Meet in a public place first, and never pay a deposit before you&apos;ve seen the flat in person.</p>
            </div>

            {!isMe ? (
              <div className="flex gap-5 border-t border-line pt-4">
                <button type="button" onClick={() => setMenu("report")} className="flex items-center gap-1.5 text-label-s font-semibold text-muted hover:text-error">
                  <Icon name="flag" size={16} /> Report
                </button>
                <button type="button" onClick={() => setMenu("block")} className="flex items-center gap-1.5 text-label-s font-semibold text-muted hover:text-error">
                  <Icon name="eyeoff" size={16} /> Block
                </button>
              </div>
            ) : null}
          </div>
        </div>
      </div>

      {menu === "report" ? (
        <ReportUserDialog
          name={r.full_name}
          userId={r.id}
          onClose={() => setMenu(null)}
          onDone={() => {
            setMenu(null);
            toast("Reported. Our team will take a look.", "success");
          }}
        />
      ) : null}
      {menu === "block" ? (
        <ConfirmDialog
          title={`Block ${first}?`}
          body="You won't see each other in Discover or Messages, and any chat between you closes. They aren't told."
          confirm="Block"
          onClose={() => setMenu(null)}
          onConfirm={async () => {
            const { error } = await safeCall(() => getSupabase().from("blocks").insert({ blocked_id: r.id }));
            if (error && !/duplicate/i.test(error)) {
              toast("Couldn't block. Try again.", "error");
              return;
            }
            track("user_blocked");
            toast(`Blocked ${first}.`, "success");
            router.replace("/roommates");
          }}
        />
      ) : null}
    </main>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-label-s font-semibold text-muted">{label}</dt>
      <dd className="text-body-m font-semibold text-ink">{value}</dd>
    </div>
  );
}

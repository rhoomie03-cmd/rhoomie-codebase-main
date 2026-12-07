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
  fetchReasons,
  fetchRoommate,
  formatBudget,
  formatRent,
  photoUrl,
  setSaved,
  type MatchReason,
  type RoommateDetail,
} from "@/lib/roommates";

const pronoun = (g: string | null) => (g === "woman" ? "Her" : g === "man" ? "His" : "Their");

// Figma "Roommate profile".
export default function RoommateProfilePage() {
  const { id } = useParams<{ id: string }>();
  const { session, profile } = useMember();
  const router = useRouter();
  const toast = useToast();
  const [r, setR] = useState<RoommateDetail | null | undefined>(undefined);
  const [reasons, setReasons] = useState<MatchReason[]>([]);
  const [photo, setPhoto] = useState(0);
  const [menu, setMenu] = useState<null | "report" | "block">(null);

  useEffect(() => {
    fetchRoommate(id)
      .then((x) => {
        setR(x);
        if (x) track("roommate_viewed");
      })
      .catch(() => setR(null));
    fetchReasons(id)
      .then(setReasons)
      .catch(() => setReasons([]));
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
        <Link href="/roommates" className="text-label-m font-semibold text-teal">
          ← Back to results
        </Link>
      </div>
    );
  }

  const isMe = r.id === session.user.id;
  const photos = r.photo_paths ?? [];
  const current = photoUrl(photos[photo]);
  const first = r.full_name?.split(" ")[0] ?? "them";
  const moving = r.move_in ? `Moving in ${new Date(r.move_in).toLocaleDateString("en-IN", { month: "long" })}` : null;
  const tags = [...r.tags, ...(r.interests ?? [])];
  const offering = r.looking_for === "roommate" && (r.place_bhk || r.place_rent);

  async function toggleSave() {
    if (!r) return;
    const next = !r.saved;
    setR({ ...r, saved: next });
    try {
      await setSaved(r.id, next);
      toast(next ? "Saved" : "Removed from saved", "success");
    } catch {
      setR({ ...r, saved: !next });
      toast("Couldn't save. Try again.", "error");
    }
  }

  return (
    <main className="flex flex-1 flex-col bg-surface px-5 py-6 md:px-10 md:py-8 xl:px-20">
      <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-5">
        <button type="button" onClick={() => router.back()} className="flex items-center gap-1 self-start text-label-s font-semibold text-teal">
          <Icon name="back" size={16} /> Back to results
        </button>
        <div className="grid gap-7 lg:grid-cols-[minmax(0,560px)_1fr]">
          {/* Photos */}
          <div className="flex flex-col gap-3">
            <div className="relative aspect-[9/10] overflow-hidden rounded-card bg-mist">
              {current ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={current} alt={`${r.full_name ?? "Member"}, photo ${photo + 1}`} className="absolute inset-0 size-full object-cover" />
              ) : (
                <span className="flex size-full items-center justify-center">
                  <Avatar name={r.full_name} path={null} size={140} />
                </span>
              )}
            </div>
            {photos.length > 1 ? (
              <div className="flex gap-3">
                {photos.map((p, i) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPhoto(i)}
                    aria-label={`Show photo ${i + 1}`}
                    aria-pressed={i === photo}
                    className={`size-20 overflow-hidden rounded-field ${i === photo ? "ring-2 ring-teal" : "opacity-80 hover:opacity-100"}`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={photoUrl(p) ?? ""} alt="" className="size-full object-cover" />
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          {/* Details */}
          <div className="flex flex-col gap-6">
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="text-h2 font-bold text-ink md:text-display-m">
                  {r.full_name?.split(" ")[0] ?? "Member"}
                  {r.age ? `, ${r.age}` : ""}
                </h1>
                {!isMe && profile.is_live ? <MatchPill score={r.score} size="lg" /> : null}
              </div>
              <p className="text-body-l text-muted">{[r.occupation, r.neighbourhood, moving].filter(Boolean).join(" · ")}</p>
              {r.said_hi_to_me && !r.match_id ? (
                <p className="inline-flex items-center gap-1.5 self-start rounded-full bg-mist px-3 py-1 text-label-s font-bold text-teal">
                  <Icon name="handshake" size={14} /> {first} said hi to you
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
                  score={r.score}
                  size="large"
                  onChange={(saidHi, matchId) => setR({ ...r, i_said_hi: saidHi, match_id: matchId ?? r.match_id })}
                />
                <button
                  type="button"
                  onClick={toggleSave}
                  aria-pressed={r.saved}
                  className="flex items-center gap-2 rounded-field border-[1.5px] border-teal bg-bg px-6 py-[14px] text-button font-bold text-teal hover:bg-mist"
                >
                  {r.saved ? "Saved" : "Save"} <Icon name="heart" size={18} className={r.saved ? "[&_path]:fill-teal" : ""} />
                </button>
                <button
                  type="button"
                  onClick={() => setMenu("report")}
                  aria-label={`Report ${first}`}
                  title="Report"
                  className="flex size-11 items-center justify-center rounded-full border border-line-strong bg-bg text-ink hover:text-error"
                >
                  <Icon name="flag" size={18} />
                </button>
              </div>
            ) : (
              <Link href="/profile/1" className="text-label-m font-semibold text-teal hover:underline">
                This is you · Edit my profile
              </Link>
            )}

            {!isMe && reasons.length ? (
              <section className="flex flex-col gap-4 rounded-card bg-bg p-6 shadow-e1">
                <h2 className="text-h3 font-bold text-ink">Why you match</h2>
                {reasons.map((x) => (
                  <div key={x.topic} className="flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-label-m font-semibold text-ink">{x.topic}</span>
                      <span className={`text-label-s font-semibold ${x.good ? "text-success" : "text-warning"}`}>{x.note}</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-surface">
                      <div className="h-1.5 rounded-full bg-teal" style={{ width: `${Math.max(x.fit, 4)}%` }} />
                    </div>
                  </div>
                ))}
              </section>
            ) : null}

            {r.bio || tags.length ? (
              <section className="flex flex-col gap-3">
                <h2 className="text-h4 font-bold text-ink">About {isMe ? "me" : first}</h2>
                {r.bio ? <p className="whitespace-pre-wrap text-body-m text-muted">{r.bio}</p> : null}
                {tags.length ? (
                  <div className="flex flex-wrap gap-2">
                    {tags.map((t) => (
                      <Tag key={t}>{t}</Tag>
                    ))}
                  </div>
                ) : null}
              </section>
            ) : null}

            {offering ? (
              <section className="flex flex-col gap-3 rounded-card bg-bg p-6 shadow-e1">
                <h2 className="text-h4 font-bold text-ink">{pronoun(r.gender)} place</h2>
                <p className="text-body-m text-muted">
                  {[
                    r.place_bhk,
                    r.place_rent ? `${formatRent(r.place_rent)} a month each` : null,
                    r.place_furnished == null ? null : r.place_furnished ? "Furnished" : "Unfurnished",
                    r.place_available
                      ? `Available ${new Date(r.place_available).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                <div className="flex h-36 items-center justify-center rounded-field bg-mist">
                  <span className="flex size-24 items-center justify-center rounded-full bg-teal/20 text-teal">
                    <Icon name="pin" size={24} />
                  </span>
                </div>
                <p className="flex items-center gap-2 text-body-s text-muted">
                  <Icon name="lock" size={16} /> {r.neighbourhood ?? "Neighbourhood"}. Exact address shared only if you both agree.
                </p>
              </section>
            ) : (
              <section className="flex flex-col gap-3 rounded-card bg-bg p-6 shadow-e1">
                <h2 className="text-h4 font-bold text-ink">Looking for</h2>
                <p className="text-body-m text-muted">
                  {[
                    "A room",
                    formatBudget(r.budget_min, r.budget_max) ? `${formatBudget(r.budget_min, r.budget_max)} a month` : null,
                    r.areas?.length ? r.areas.join(", ") : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </section>
            )}

            {!isMe ? (
              <button type="button" onClick={() => setMenu("block")} className="flex items-center gap-1.5 self-start text-label-s font-semibold text-muted hover:text-error">
                <Icon name="eyeoff" size={16} /> Block {first}
              </button>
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

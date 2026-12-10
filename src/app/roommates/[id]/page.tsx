"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useMember } from "@/components/app/MemberShell";
import { Spinner } from "@/components/Button";
import { Alert, useToast } from "@/components/Alert";
import { Icon } from "@/components/Icon";
import { Avatar, BackLink, MatchPill, Photo, PhotoVerifiedTag, Tag } from "@/components/roommates/ui";
import { MatchDialog, SayHiButton } from "@/components/roommates/SayHi";
import { ConfirmDialog, ReportUserDialog } from "@/components/roommates/Dialogs";
import { getSupabase } from "@/lib/supabase/client";
import { safeCall } from "@/lib/safe";
import { track } from "@/lib/analytics";
import {
  fetchReasons,
  fetchRoommate,
  formatBudget,
  formatMoveIn,
  reasonAnswer,
  reasonLabel,
  RELATIONSHIP_LABEL,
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
  // Arrived from "Say hi back" in a notification: show the "You're connected" pop-up.
  const [connected, setConnected] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (new URLSearchParams(window.location.search).get("connected")) setConnected(true);
  }, []);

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
        <BackLink />
      </div>
    );
  }

  const isMe = r.id === session.user.id;
  const photos = r.photo_paths ?? [];
  const current = photos[photo];
  const first = r.full_name?.split(" ")[0] ?? "them";
  // Lifestyle tags and interests, without duplicates.
  const tags = [...new Set([...r.tags, ...(r.interests ?? [])])];
  const offering = r.looking_for === "roommate" && !!r.place_bhk;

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

  const rent = formatBudget(r.budget_min, r.budget_max);
  const active = activeLabel(r.last_seen_at);
  const roomRows: [string, string | null][] = offering
    ? [
        ["Size", r.place_bhk],
        ["Area", r.neighbourhood],
        ["Rent, each", rent ? `${rent} a month` : null],
        ["Move in", r.move_in ? formatMoveIn(r.move_in) : "Flexible"],
      ]
    : [
        ["Wants", ROOM_TYPE[r.room_type ?? "either"]],
        ["Areas", r.areas?.length ? r.areas.join(", ") : r.neighbourhood],
        ["Budget", rent ? `${rent} a month` : null],
        ["Move in", r.move_in ? formatMoveIn(r.move_in) : "Flexible"],
      ];

  return (
    <main className="flex flex-1 flex-col bg-bg">
      {/* Teal gradient header */}
      <section className="bg-gradient-teal-hero px-5 pb-10 pt-6 md:px-10 md:pb-14 xl:px-20">
        <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-6">
          <BackLink onDark />
          <div className="grid items-center gap-8 lg:grid-cols-[minmax(0,440px)_1fr] lg:gap-12">
            {/* Photos */}
            <div className="flex flex-col gap-3">
              <div className="relative aspect-[4/5] overflow-hidden rounded-card bg-teal-deep shadow-e3">
                {current ? (
                  <Photo path={current} alt={`${r.full_name ?? "Member"}, photo ${photo + 1}`} className="absolute inset-0 size-full object-cover" />
                ) : (
                  <span className="flex size-full items-center justify-center">
                    <Avatar name={r.full_name} path={null} size={140} />
                  </span>
                )}
                {r.verified || r.photo_verified ? (
                  <span className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-ink/60 px-3 py-1.5 text-label-s font-semibold text-on-dark backdrop-blur-sm">
                    <Icon name={r.photo_verified ? "camera" : "shield"} size={14} />
                    {r.photo_verified ? "Photo verified" : "Verified profile"}
                  </span>
                ) : null}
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
                      className={`size-16 overflow-hidden rounded-field ${i === photo ? "ring-2 ring-marigold" : "opacity-70 hover:opacity-100"}`}
                    >
                      <Photo path={p} className="size-full object-cover" />
                    </button>
                  ))}
                </div>
              ) : null}
            </div>

            {/* Who */}
            <div className="flex flex-col gap-5">
              <div className="flex flex-wrap items-center gap-3">
                {!isMe && profile.is_live ? <MatchPill score={r.score} size="lg" /> : null}
                {active ? (
                  <span className="inline-flex items-center gap-1.5 text-label-s font-semibold text-on-dark-muted">
                    <span className="size-2 rounded-full bg-success" /> {active}
                  </span>
                ) : null}
                {r.said_hi_to_me && !r.match_id ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-marigold px-3 py-1 text-label-s font-bold text-on-cta">
                    <Icon name="handshake" size={14} /> {first} said hi to you
                  </span>
                ) : null}
              </div>
              <h1 className="flex items-center gap-3 text-display-m font-extrabold tracking-[-0.02em] text-on-dark">
                {r.full_name?.split(" ")[0] ?? "Member"}
                {r.age ? `, ${r.age}` : ""}
                {r.verified ? (
                  <span className="text-marigold">
                    <Icon name="verified" size={28} />
                  </span>
                ) : null}
              </h1>
              <p className="text-body-l text-on-dark-muted">
                {[r.occupation, r.relationship_status ? RELATIONSHIP_LABEL[r.relationship_status] : null, offering ? `Has a ${r.place_bhk} to share` : "Looking for a room"]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
              {r.photo_verified ? <PhotoVerifiedTag onDark /> : null}
              <dl className="grid grid-cols-3 divide-x divide-white/20 rounded-card border border-white/20 bg-white/5">
                {[
                  [offering ? "Rent" : "Budget", rent ?? "Ask"],
                  ["Move in", r.move_in ? formatMoveIn(r.move_in) : "Flexible"],
                  ["Area", r.neighbourhood ?? "—"],
                ].map(([k, v]) => (
                  <div key={k} className="flex min-w-0 flex-col gap-1 px-4 py-3.5">
                    <dt className="text-overline font-bold uppercase tracking-wider text-on-dark-muted">{k}</dt>
                    <dd className="truncate text-label-m font-bold text-on-dark md:text-h4">{v}</dd>
                  </div>
                ))}
              </dl>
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
                    onChange={(saidHi, matchId) => setR({ ...r, i_said_hi: saidHi, match_id: matchId ?? r.match_id })}
                  />
                  <button
                    type="button"
                    onClick={toggleSave}
                    aria-pressed={r.saved}
                    className="flex items-center gap-2 rounded-field bg-bg px-5 py-[11px] text-button font-bold text-teal-deep hover:bg-mist"
                  >
                    {r.saved ? "Saved" : "Save"}{" "}
                    <Icon name="bookmark" size={18} className={r.saved ? "[&_path]:fill-teal-deep" : ""} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setMenu("report")}
                    aria-label={`Report ${first}`}
                    title="Report"
                    className="flex size-11 items-center justify-center rounded-full border border-white/40 text-on-dark hover:bg-white/10"
                  >
                    <Icon name="flag" size={18} />
                  </button>
                </div>
              ) : (
                <Link href="/profile/1" className="self-start text-label-m font-semibold text-marigold hover:underline">
                  This is you · Edit my profile
                </Link>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Body */}
      <section className="px-5 py-10 md:px-10 md:py-14 xl:px-20">
        <div className="mx-auto grid w-full max-w-[1280px] gap-10 lg:grid-cols-[1fr_400px]">
          <div className="flex flex-col gap-10">
            {r.bio || tags.length ? (
              <div className="flex flex-col gap-3">
                <p className="text-overline font-bold uppercase tracking-[0.08em] text-teal">About</p>
                <h2 className="text-h2 font-bold text-ink">About {isMe ? "me" : first}</h2>
                {r.bio ? <p className="whitespace-pre-wrap text-body-l text-muted">{r.bio}</p> : null}
                {tags.length ? (
                  <div className="flex flex-wrap gap-2">
                    {tags.map((t) => (
                      <Tag key={t}>{t}</Tag>
                    ))}
                  </div>
                ) : null}
              </div>
            ) : null}

            {!isMe && reasons.length ? (
              <div className="flex flex-col gap-3">
                <p className="text-overline font-bold uppercase tracking-[0.08em] text-teal">Compatibility</p>
                <h2 className="text-h2 font-bold text-ink">Why you match</h2>
                <p className="text-body-m text-muted">
                  {first}&apos;s answers from {pronoun(r.gender).toLowerCase()} lifestyle quiz. The bar shows how closely they fit yours.
                </p>
                <div className="flex flex-col gap-4 rounded-card bg-surface p-5 md:p-6">
                  {reasons.map((x) => (
                    <div key={x.topic} className="flex flex-col gap-2">
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-label-m font-semibold text-ink">{x.topic}</span>
                        <span className={`text-label-s font-semibold ${x.good ? "text-success" : "text-warning"}`} title={reasonLabel(x)}>
                          {reasonAnswer(x)}
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-line">
                        <div className={`h-1.5 rounded-full ${x.good ? "bg-teal" : "bg-warning"}`} style={{ width: `${Math.max(x.fit, 4)}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </div>

          <aside className="flex flex-col gap-4">
            <div className="flex flex-col gap-3 rounded-card border border-line bg-bg p-5 shadow-e1">
              <div className="flex h-36 items-center justify-center rounded-field bg-gradient-sunrise text-teal">
                <Icon name={offering ? "home" : "key"} size={40} />
              </div>
              <p className="text-overline font-bold uppercase tracking-[0.08em] text-teal">{offering ? "The room" : "Looking for"}</p>
              <h2 className="text-h4 font-bold text-ink">
                {offering ? `${r.place_bhk}${r.neighbourhood ? ` in ${r.neighbourhood}` : ""}` : `A room${r.neighbourhood ? ` near ${r.neighbourhood}` : ""}`}
              </h2>
              <dl className="flex flex-col">
                {roomRows
                  .filter((row): row is [string, string] => !!row[1])
                  .map(([k, v]) => (
                    <div key={k} className="flex items-start justify-between gap-4 border-t border-line py-3">
                      <dt className="text-body-s text-muted">{k}</dt>
                      <dd className="text-right text-label-m font-semibold text-ink">{v}</dd>
                    </div>
                  ))}
              </dl>
              <p className="flex items-center gap-2 text-body-s text-muted">
                <Icon name="lock" size={16} /> Exact address shared only if you both agree.
              </p>
            </div>
            <div className="flex items-start gap-2.5 rounded-card bg-mist p-4 text-body-s text-ink">
              <Icon name="shield" size={18} className="mt-0.5 shrink-0 text-teal" />
              <p>Meet in a public place first and visit the flat before you pay anything.</p>
            </div>
            {!isMe ? (
              <button type="button" onClick={() => setMenu("block")} className="flex items-center gap-1.5 self-start text-label-s font-semibold text-muted hover:text-error">
                <Icon name="eyeoff" size={16} /> Block {first}
              </button>
            ) : null}
          </aside>
        </div>
      </section>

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
          body="You won't see each other in Discover or Messages, and any chat between you closes. They aren't told. You can unblock them later from Blocked profiles on your profile page."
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
      {connected && r.match_id ? (
        <MatchDialog
          matchId={r.match_id}
          targetId={r.id}
          score={r.score}
          me={{ name: profile.full_name, photo: profile.photo_paths?.[0] }}
          them={{ name: r.full_name, photo: photos[0] }}
          onClose={() => setConnected(false)}
        />
      ) : null}
    </main>
  );
}

const ROOM_TYPE: Record<string, string> = { "own-room": "Own room", "shared-room": "Shared room", either: "Own or shared room" };

function activeLabel(iso: string | null) {
  if (!iso) return null;
  const days = (Date.now() - new Date(iso).getTime()) / 86400000;
  if (days < 1) return "Active today";
  if (days < 2) return "Active yesterday";
  if (days < 7) return "Active this week";
  return null;
}

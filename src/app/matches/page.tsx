"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Spinner } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { Avatar, BackLink, Chip } from "@/components/roommates/ui";
import { fetchMatches, fetchSaved, type MatchRow, type SavedRow } from "@/lib/roommates";

type Tab = "all" | "new" | "unread" | "saved";
const NEW_MS = 3 * 24 * 3600 * 1000;

const isNew = (m: MatchRow) => !m.last_at && Date.now() - new Date(m.matched_at).getTime() < NEW_MS;

function matchedAgo(iso: string) {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
  if (days <= 0) return "Matched today";
  if (days === 1) return "Matched yesterday";
  if (days < 7) return `Matched ${days} days ago`;
  return "Matched last week";
}

// Figma "Matches", "Matches · New", "Matches · Unread", "Matches · Saved".
export default function MatchesPage() {
  const [matches, setMatches] = useState<MatchRow[] | null>(null);
  const [saved, setSaved] = useState<SavedRow[]>([]);
  const [tab, setTab] = useState<Tab>("all");

  useEffect(() => {
    fetchMatches()
      .then(setMatches)
      .catch(() => setMatches([]));
    fetchSaved()
      .then(setSaved)
      .catch(() => setSaved([]));
  }, []);

  if (!matches) {
    return (
      <div className="m-auto p-10 text-teal">
        <Spinner className="size-6" />
      </div>
    );
  }

  const fresh = matches.filter(isNew);
  const unread = matches.filter((m) => m.unread > 0);
  const list = tab === "new" ? fresh : tab === "unread" ? unread : matches;
  const tabs: { id: Tab; label: string; n: number }[] = [
    { id: "all", label: "All", n: matches.length },
    { id: "new", label: "New", n: fresh.length },
    { id: "unread", label: "Unread", n: unread.length },
    { id: "saved", label: "Saved", n: saved.length },
  ];

  return (
    <main className="flex flex-1 flex-col bg-surface px-5 py-8 md:px-10 md:py-12 xl:px-20">
      <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-7">
        <BackLink />
        <div className="flex flex-col gap-2">
          <h1 className="text-h2 font-bold text-ink md:text-display-m">Your matches</h1>
          <p className="text-body-l text-muted">
            {matches.length
              ? `${matches.length} ${matches.length === 1 ? "person" : "people"} said hi back. Start a conversation while it's fresh.`
              : "When you and someone both say hi, they show up here."}
          </p>
        </div>

        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Show">
          {tabs.map((t) => (
            <Chip key={t.id} role="radio" on={tab === t.id} onClick={() => setTab(t.id)}>
              {t.label} · {t.n}
            </Chip>
          ))}
        </div>

        {tab !== "saved" && matches.length ? (
          <section className="flex flex-col gap-3">
            <h2 className="text-h4 font-bold text-ink">New and recent</h2>
            <ul className="flex gap-4 overflow-x-auto pb-1">
              {matches.slice(0, 8).map((m) => (
                <li key={m.match_id}>
                  <Link href={`/messages/${m.match_id}`} className="flex w-20 flex-col items-center gap-1.5">
                    <span className={`rounded-full ring-[3px] ${isNew(m) ? "ring-marigold" : "ring-teal"}`}>
                      <Avatar name={m.other_name} path={m.other_photo} size={64} />
                    </span>
                    <span className="max-w-full truncate text-label-s font-semibold text-ink">{m.other_name?.split(" ")[0]}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <section className="flex flex-col gap-3">
          <h2 className="text-h4 font-bold text-ink">
            {tab === "saved" ? "Saved profiles" : tab === "unread" ? "Unread messages" : tab === "new" ? "New matches" : "All matches"}
          </h2>
          {tab === "saved" ? (
            saved.length ? (
              <ul className="grid gap-4 lg:grid-cols-2">
                {saved.map((s) => {
                  const m = matches.find((x) => x.other_id === s.id);
                  return (
                    <li key={s.id}>
                      <Row
                        name={s.full_name}
                        age={s.age}
                        photo={s.photo_path}
                        line1={`${s.score}% match · ${[s.occupation, s.neighbourhood].filter(Boolean).join(" · ") || "Saved"}`}
                        line2={m ? "You've matched" : "Not matched yet"}
                        profileHref={`/roommates/${s.id}`}
                        action={m ? { href: `/messages/${m.match_id}`, label: "Message" } : { href: `/roommates/${s.id}`, label: "Say hi" }}
                      />
                    </li>
                  );
                })}
              </ul>
            ) : (
              <Empty text="Tap the bookmark on someone's card to save them for later." />
            )
          ) : list.length ? (
            <ul className="grid gap-4 lg:grid-cols-2">
              {list.map((m) => (
                <li key={m.match_id}>
                  <Row
                    name={m.other_name}
                    age={m.other_age}
                    photo={m.other_photo}
                    isNew={isNew(m)}
                    line1={`${m.score != null ? `${m.score}% match · ` : ""}${matchedAgo(m.matched_at)}`}
                    line2={
                      m.last_body
                        ? `${m.last_from_me ? "You: " : "“"}${m.last_body}${m.last_from_me ? "" : "”"}${m.unread ? ` · ${m.unread} unread` : ""}`
                        : "Say hello 👋"
                    }
                    profileHref={`/roommates/${m.other_id}`}
                    action={{ href: `/messages/${m.match_id}`, label: "Message" }}
                  />
                </li>
              ))}
            </ul>
          ) : (
            <Empty
              text={
                tab === "new" ? "No new matches right now." : tab === "unread" ? "You're all caught up." : "No matches yet. Say hi to people you like on Discover."
              }
            />
          )}
        </section>

        <div className="flex items-center gap-3 rounded-field bg-mist px-5 py-4 text-body-s text-ink">
          <Icon name="shield" size={18} className="shrink-0" />
          <p>Matches expire after 14 days without a message, so nobody is left waiting. You can report or block anyone from their chat.</p>
        </div>
      </div>
    </main>
  );
}

function Row({
  name,
  age,
  photo,
  isNew = false,
  line1,
  line2,
  profileHref,
  action,
}: {
  name: string | null;
  age: number | null;
  photo: string | null;
  isNew?: boolean;
  line1: string;
  line2: string;
  profileHref: string;
  action: { href: string; label: string };
}) {
  return (
    <article
      className={`flex flex-col gap-4 rounded-card bg-bg p-5 sm:flex-row sm:items-center ${isNew ? "border-[1.5px] border-marigold" : "border border-line"}`}
    >
      <div className="flex min-w-0 flex-1 items-center gap-4">
        <Avatar name={name} path={photo} size={56} />
        <div className="flex min-w-0 flex-col gap-0.5">
          <p className="flex items-center gap-2 text-h4 font-bold text-ink">
            <span className="truncate">
              {name ?? "Member"}
              {age ? `, ${age}` : ""}
            </span>
            {isNew ? <span className="rounded-full bg-marigold px-2 py-0.5 text-overline font-bold text-on-cta">NEW</span> : null}
          </p>
          <p className="text-body-s text-success">{line1}</p>
          <p className="line-clamp-2 text-body-s text-muted">{line2}</p>
        </div>
      </div>
      <div className="flex shrink-0 gap-2.5">
        <Link href={profileHref} className="rounded-field border-[1.5px] border-teal px-4 py-[9px] text-button font-bold text-teal hover:bg-mist">
          Profile
        </Link>
        <Link
          href={action.href}
          className="flex items-center gap-2 rounded-field bg-marigold px-4 py-[11px] text-button font-bold text-on-cta hover:bg-marigold-hover"
        >
          {action.label} <Icon name="chat" size={18} />
        </Link>
      </div>
    </article>
  );
}

function Empty({ text }: { text: string }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-card bg-bg p-10 text-center">
      <Icon name="handshake" size={32} className="text-muted" />
      <p className="text-body-m text-muted">{text}</p>
      <Link href="/roommates" className="text-label-m font-bold text-teal hover:underline">
        Go to Discover →
      </Link>
    </div>
  );
}

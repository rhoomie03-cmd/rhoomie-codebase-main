"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useMember } from "@/components/app/MemberShell";
import { Icon, type IconName } from "@/components/Icon";
import { buttonClass } from "@/components/Button";
import {
  fetchLifestyle,
  fetchMatches,
  fetchPreferences,
  fetchWelcomeStats,
  nextProfileStep,
  type WelcomeStats,
} from "@/lib/roommates";
import { Avatar } from "@/components/roommates/ui";
import { track } from "@/lib/analytics";

// The choice after login: two ways to use Rhoomie.
//  1. City chatrooms (group chat for everyone moving to a city)
//  2. Find a roommate (profile → Discover → say hi → match → 1:1 chat)
export default function HomePage() {
  const { profile, cities } = useMember();
  const city = cities.find((c) => c.slug === profile.city_slug);
  const [step, setStep] = useState<ReturnType<typeof nextProfileStep> | null>(null);
  const [matches, setMatches] = useState<number | null>(null);
  const [stats, setStats] = useState<WelcomeStats | null>(null);

  useEffect(() => {
    track("home_viewed");
    Promise.all([fetchLifestyle(), fetchPreferences()])
      .then(([l, p]) => setStep(nextProfileStep(profile, l, p)))
      .catch(() => setStep(1));
    fetchMatches()
      .then((m) => setMatches(m.length))
      .catch(() => setMatches(null));
  }, [profile]);

  // Figma "Welcome back": what changed since the last visit (live profiles only).
  const live = profile.is_live;
  useEffect(() => {
    if (!live) return;
    fetchWelcomeStats()
      .then(setStats)
      .catch(() => setStats(null));
  }, [live]);

  const first = (profile.full_name ?? "").trim().split(" ")[0];
  const roommateCta =
    step === null
      ? null
      : step === "done"
        ? { href: "/roommates", label: "Discover roommates" }
        : step === 1
          ? { href: "/profile/1", label: "Build my profile" }
          : { href: `/profile/${step}`, label: `Continue profile (step ${step} of 4)` };

  return (
    <main className="flex flex-1 flex-col bg-gradient-mist px-5 py-10 md:px-10 md:py-16 xl:px-20">
      <div className="mx-auto flex w-full max-w-[1040px] flex-col gap-8">
        {stats && stats.since ? (
          <WelcomeBack name={first} photo={profile.photo_paths?.[0]} fullName={profile.full_name} stats={stats} />
        ) : null}
        <div className="flex flex-col gap-2">
          <p className="text-overline font-semibold uppercase tracking-wider text-teal">
            {city ? `Moving to ${city.name}` : "Welcome"}
          </p>
          <h1 className={`font-extrabold text-ink ${stats?.since ? "text-h2" : "text-h2 md:text-display-m"}`}>
            {first && !stats?.since ? `Hi ${first}, what would you like to do?` : "What would you like to do?"}
          </h1>
          <p className="text-body-l text-muted">You can switch between these any time from the top bar.</p>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          <PathCard
            icon="building"
            tone="teal"
            title="City chatrooms"
            body={`Chat with everyone moving to ${city?.name ?? "your city"}. Ask about areas, rents and flats, and read every other city's room.`}
            points={["One group room per city", "Phone numbers hidden automatically"]}
            cta={{ href: city ? `/rooms/${city.slug}` : "/rooms", label: `Open ${city?.name ?? "my city"} room` }}
            secondary={{ href: "/rooms", label: "See all rooms" }}
            onOpen={() => track("home_path_chosen", { path: "rooms" })}
          />
          <PathCard
            icon="handshake"
            tone="marigold"
            title="Find a roommate"
            body="Build your profile in 4 quick steps and see people in your city ranked by how well you'd live together."
            points={[
              "Match score from lifestyle, budget and area",
              "Say hi; when you both do, a private chat opens",
            ]}
            cta={roommateCta}
            secondary={
              step === "done"
                ? { href: "/messages", label: matches ? `Messages (${matches})` : "Messages" }
                : step && step !== 1
                  ? { href: "/roommates", label: "Browse first" }
                  : undefined
            }
            onOpen={() => track("home_path_chosen", { path: "roommates" })}
          />
        </div>
      </div>
    </main>
  );
}

function PathCard({
  icon,
  tone,
  title,
  body,
  points,
  cta,
  secondary,
  onOpen,
}: {
  icon: IconName;
  tone: "teal" | "marigold";
  title: string;
  body: string;
  points: string[];
  cta: { href: string; label: string } | null;
  secondary?: { href: string; label: string };
  onOpen: () => void;
}) {
  return (
    <section className="flex flex-col gap-5 rounded-card border border-line bg-bg p-6 shadow-e1 md:p-8">
      <span
        className={`flex size-14 items-center justify-center rounded-2xl ${
          tone === "teal" ? "bg-teal text-on-dark" : "bg-marigold text-on-cta"
        }`}
      >
        <Icon name={icon} size={28} />
      </span>
      <div className="flex flex-col gap-2">
        <h2 className="text-h3 font-bold text-ink">{title}</h2>
        <p className="text-body-m text-muted">{body}</p>
      </div>
      <ul className="flex flex-col gap-2">
        {points.map((p) => (
          <li key={p} className="flex items-start gap-2 text-body-s text-ink">
            <Icon name="check" size={18} className="mt-0.5 shrink-0 text-success" />
            {p}
          </li>
        ))}
      </ul>
      <div className="mt-auto flex flex-col gap-3 pt-2 sm:flex-row sm:items-center">
        {cta ? (
          <Link href={cta.href} onClick={onOpen} className={buttonClass(tone === "teal" ? "dark" : "primary", "large")}>
            {cta.label}
            <Icon name="arrow" size={20} />
          </Link>
        ) : (
          <span className={`${buttonClass("secondary", "large")} opacity-60`}>Loading…</span>
        )}
        {secondary ? (
          <Link href={secondary.href} className="text-label-m font-semibold text-teal hover:underline sm:ml-2">
            {secondary.label}
          </Link>
        ) : null}
      </div>
    </section>
  );
}

function WelcomeBack({
  name,
  fullName,
  photo,
  stats,
}: {
  name: string;
  fullName: string | null;
  photo: string | undefined;
  stats: WelcomeStats;
}) {
  const when = sinceLabel(stats.since);
  const tiles: { icon: IconName; n: number; label: string; href: string }[] = [
    { icon: "handshake", n: stats.new_matches, label: stats.new_matches === 1 ? "new match" : "new matches", href: "/matches" },
    {
      icon: "chat",
      n: stats.unread,
      label: `unread ${stats.unread === 1 ? "message" : "messages"}${stats.unread_from ? ` from ${stats.unread_from.split(" ")[0]}` : ""}`,
      href: "/messages",
    },
    { icon: "sparkle", n: stats.new_people, label: "new people near you", href: "/roommates" },
  ];
  return (
    <section className="flex flex-col items-center gap-5 rounded-card bg-bg p-6 text-center shadow-e2 md:p-8">
      <span className="rounded-full ring-2 ring-marigold ring-offset-2">
        <Avatar name={fullName} path={photo} size={56} />
      </span>
      <div className="flex flex-col gap-1">
        <h2 className="text-h2 font-bold text-ink">Welcome back{name ? `, ${name}` : ""}</h2>
        <p className="text-body-m text-muted">Here&apos;s what happened since {when}.</p>
      </div>
      <div className="grid w-full max-w-[560px] grid-cols-3 gap-3">
        {tiles.map((t) => (
          <Link key={t.label} href={t.href} className="flex flex-col items-start gap-1 rounded-field bg-mist p-4 text-left hover:bg-line">
            <Icon name={t.icon} size={18} className="text-teal" />
            <span className="text-h2 font-bold text-teal-deep">{t.n}</span>
            <span className="text-label-s text-ink">{t.label}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}

function sinceLabel(iso: string | null) {
  if (!iso) return "your last visit";
  const since = new Date(iso);
  const days = (Date.now() - since.getTime()) / 86400000;
  if (days < 1) return "earlier today";
  if (days < 7) return since.toLocaleDateString("en-IN", { weekday: "long" });
  return since.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

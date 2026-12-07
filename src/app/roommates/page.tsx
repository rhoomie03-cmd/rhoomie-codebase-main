"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useMember } from "@/components/app/MemberShell";
import { Button, Spinner } from "@/components/Button";
import { Alert } from "@/components/Alert";
import { Icon } from "@/components/Icon";
import { Avatar, Chip, MatchPill, Tag } from "@/components/roommates/ui";
import { SayHiButton } from "@/components/roommates/SayHi";
import { track } from "@/lib/analytics";
import {
  discover,
  formatBudget,
  formatMoveIn,
  photoUrl,
  type DiscoverFilters,
  type RoommateCard,
} from "@/lib/roommates";

// Figma "Discover" + "Filters": people in your city, best match first.
export default function DiscoverPage() {
  const { profile, cities } = useMember();
  const city = cities.find((c) => c.slug === profile.city_slug);
  const [filters, setFilters] = useState<DiscoverFilters>({});
  const [showFilters, setShowFilters] = useState(false);
  const [rows, setRows] = useState<RoommateCard[] | null>(null);
  const [more, setMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    track("discover_viewed", { city: profile.city_slug ?? undefined });
  }, [profile.city_slug]);

  // Reload whenever the filters change.
  useEffect(() => {
    let alive = true;
    discover(filters)
      .then((r) => {
        if (!alive) return;
        setRows(r);
        setMore(r.length === 30);
        setError(null);
      })
      .catch((e) => alive && setError(e instanceof Error ? e.message : "Couldn't load roommates."));
    return () => {
      alive = false;
    };
  }, [filters]);

  const activeCount = Object.values(filters).filter((v) => v != null).length;

  function set<K extends keyof DiscoverFilters>(k: K, v: DiscoverFilters[K]) {
    setRows(null);
    setFilters((f) => ({ ...f, [k]: f[k] === v ? undefined : v }));
  }

  return (
    <main className="flex flex-1 flex-col bg-surface px-5 py-8 md:px-10 xl:px-20">
      <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h1 className="text-h2 font-extrabold text-ink">Roommates in {city?.name ?? "your city"}</h1>
            <p className="text-body-m text-muted">Best match first, based on lifestyle, budget, area and move-in date.</p>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/profile/1" className="text-label-m font-semibold text-teal hover:underline">
              Edit my profile
            </Link>
            <Button variant="secondary" size="medium" onClick={() => setShowFilters((s) => !s)} aria-expanded={showFilters}>
              <Icon name="filter" size={18} /> Filters{activeCount ? ` (${activeCount})` : ""}
            </Button>
          </div>
        </div>

        {!profile.is_live ? (
          <div className="flex flex-col gap-3 rounded-card bg-marigold-soft p-5 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-body-m text-ink">
              <span className="font-bold">Your profile isn&apos;t live yet.</span> Finish the 4 steps to see your match
              score with each person and say hi.
            </p>
            <Link href="/profile" className="shrink-0 text-label-m font-bold text-teal hover:underline">
              Finish my profile →
            </Link>
          </div>
        ) : null}

        {showFilters ? (
          <div className="flex flex-col gap-5 rounded-card bg-bg p-5 shadow-e1 md:p-6">
            <FilterRow label="Gender">
              <Chip on={filters.gender === "woman"} onClick={() => set("gender", "woman")}>Women</Chip>
              <Chip on={filters.gender === "man"} onClick={() => set("gender", "man")}>Men</Chip>
              <Chip on={filters.gender === "non-binary"} onClick={() => set("gender", "non-binary")}>Non-binary</Chip>
            </FilterRow>
            <FilterRow label="Budget up to">
              {[10000, 15000, 20000, 30000].map((b) => (
                <Chip key={b} on={filters.budgetMax === b} onClick={() => set("budgetMax", b)}>
                  ₹{b / 1000}k
                </Chip>
              ))}
            </FilterRow>
            <FilterRow label="Food">
              <Chip on={filters.food === "veg"} onClick={() => set("food", "veg")}>Vegetarian</Chip>
              <Chip on={filters.food === "egg"} onClick={() => set("food", "egg")}>Eggetarian</Chip>
              <Chip on={filters.food === "non-veg"} onClick={() => set("food", "non-veg")}>Non-veg</Chip>
            </FilterRow>
            <FilterRow label="Smoking">
              <Chip on={filters.smoking === "no"} onClick={() => set("smoking", "no")}>Non-smoker</Chip>
              <Chip on={filters.smoking === "outside"} onClick={() => set("smoking", "outside")}>Only outside</Chip>
            </FilterRow>
            <FilterRow label="Sleep">
              <Chip on={filters.sleep === "early"} onClick={() => set("sleep", "early")}>Early bird</Chip>
              <Chip on={filters.sleep === "night"} onClick={() => set("sleep", "night")}>Night owl</Chip>
              <Chip on={filters.sleep === "flexible"} onClick={() => set("sleep", "flexible")}>Flexible</Chip>
            </FilterRow>
            {activeCount ? (
              <button type="button" onClick={() => {
                  setRows(null);
                  setFilters({});
                }} className="self-start text-label-m font-semibold text-teal hover:underline">
                Clear all filters
              </button>
            ) : null}
          </div>
        ) : null}

        {error ? <Alert tone="error">{error}</Alert> : null}

        {rows === null && !error ? (
          <div className="flex justify-center p-10 text-teal">
            <Spinner className="size-6" />
          </div>
        ) : rows && rows.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-card bg-bg p-10 text-center">
            <Icon name="people" size={36} className="text-muted" />
            <p className="text-h4 font-bold text-ink">
              {activeCount ? "Nobody matches these filters yet" : `No live profiles in ${city?.name ?? "your city"} yet`}
            </p>
            <p className="max-w-md text-body-m text-muted">
              {activeCount
                ? "Try removing a filter or two."
                : "You're early! Meanwhile, say hello in the city chatroom; new people join every day."}
            </p>
            {activeCount ? null : (
              <Link href={city ? `/rooms/${city.slug}` : "/rooms"} className="text-label-m font-bold text-teal hover:underline">
                Open the {city?.name ?? "city"} room →
              </Link>
            )}
          </div>
        ) : rows ? (
          <>
            <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {rows.map((r) => (
                <li key={r.id}>
                  <Card
                    r={r}
                    showScore={profile.is_live}
                    onChange={(saidHi, matchId) =>
                      setRows((list) => list?.map((x) => (x.id === r.id ? { ...x, i_said_hi: saidHi, match_id: matchId } : x)) ?? null)
                    }
                  />
                </li>
              ))}
            </ul>
            {more ? (
              <Button
                variant="secondary"
                className="self-center"
                loading={loadingMore}
                onClick={async () => {
                  setLoadingMore(true);
                  const next = await discover(filters, rows.length).catch(() => []);
                  setRows([...rows, ...next]);
                  setMore(next.length === 30);
                  setLoadingMore(false);
                }}
              >
                Show more
              </Button>
            ) : null}
          </>
        ) : null}
      </div>
    </main>
  );
}

function FilterRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2.5 md:flex-row md:items-center">
      <span className="w-32 shrink-0 text-label-m font-semibold text-ink">{label}</span>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

function Card({
  r,
  showScore,
  onChange,
}: {
  r: RoommateCard;
  showScore: boolean;
  onChange: (saidHi: boolean, matchId: number | null) => void;
}) {
  const url = photoUrl(r.photo_path);
  const budget = formatBudget(r.budget_min, r.budget_max);
  return (
    <article className="flex h-full flex-col overflow-hidden rounded-card bg-bg shadow-e1">
      <Link href={`/roommates/${r.id}`} className="relative block aspect-[4/3] bg-mist">
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt="" className="size-full object-cover" />
        ) : (
          <span className="flex size-full items-center justify-center">
            <Avatar name={r.full_name} path={null} size={96} />
          </span>
        )}
        {showScore ? (
          <span className="absolute left-3 top-3">
            <MatchPill score={r.score} />
          </span>
        ) : null}
        {r.said_hi_to_me && !r.i_said_hi ? (
          <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-marigold px-2.5 py-1 text-label-s font-bold text-on-cta">
            <Icon name="heart" size={14} /> Said hi to you
          </span>
        ) : null}
      </Link>
      <div className="flex flex-1 flex-col gap-3 p-5">
        <div className="flex flex-col gap-0.5">
          <Link href={`/roommates/${r.id}`} className="text-h4 font-bold text-ink hover:underline">
            {r.full_name ?? "Member"}
            {r.age ? `, ${r.age}` : ""}
          </Link>
          <p className="text-body-s text-muted">
            {[r.occupation, r.neighbourhood].filter(Boolean).join(" · ") || "Rhoomie member"}
          </p>
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-body-s text-ink">
          {budget ? <span><span className="font-semibold">{budget}</span>/month</span> : null}
          <span>Moving {formatMoveIn(r.move_in)}</span>
        </div>
        {r.tags.length ? (
          <div className="flex flex-wrap gap-1.5">
            {r.tags.slice(0, 3).map((t) => (
              <Tag key={t}>{t}</Tag>
            ))}
          </div>
        ) : null}
        <div className="mt-auto flex items-center gap-3 pt-2">
          <SayHiButton
            targetId={r.id}
            targetName={r.full_name}
            targetPhoto={r.photo_path}
            saidHi={r.i_said_hi}
            theySaidHi={r.said_hi_to_me}
            matchId={r.match_id}
            onChange={onChange}
          />
          <Link href={`/roommates/${r.id}`} className="text-label-m font-semibold text-teal hover:underline">
            View profile
          </Link>
        </div>
      </div>
    </article>
  );
}

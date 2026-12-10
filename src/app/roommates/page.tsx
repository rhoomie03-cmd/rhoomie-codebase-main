"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useMember } from "@/components/app/MemberShell";
import { Button, Spinner } from "@/components/Button";
import { useToast } from "@/components/Alert";
import { Icon } from "@/components/Icon";
import { Avatar, BookmarkButton, Chip, MatchPill, PhotoVerifiedTag, Tag, VerifiedBadge } from "@/components/roommates/ui";
import { WelcomeTour } from "@/components/roommates/WelcomeTour";
import { SayHiButton } from "@/components/roommates/SayHi";
import { track } from "@/lib/analytics";
import {
  CITY_AREAS,
  discover,
  fetchPreferences,
  formatBudget,
  usePhotoUrl,
  setSaved,
  RELATIONSHIP_LABEL,
  type DiscoverFilters,
  type PetsFilter,
  type Relationship,
  type Preferences,
  type RoommateCard,
  type SortBy,
} from "@/lib/roommates";
import { friendly } from "@/lib/safe";
import { LoadError } from "@/components/LoadError";

const SORTS: { value: SortBy; label: string }[] = [
  { value: "match", label: "Best match" },
  { value: "newest", label: "Newest" },
  { value: "rent", label: "Lowest rent" },
  { value: "nearest", label: "Nearest" },
];

// Figma "Discover", "Discover · First visit", "Filters" and "Sort".
export default function DiscoverPage() {
  const { profile, cities } = useMember();
  const toast = useToast();
  const city = cities.find((c) => c.slug === profile.city_slug);
  const [prefs, setPrefs] = useState<Preferences | null>(null);
  const [filters, setFilters] = useState<DiscoverFilters>({});
  const [sort, setSort] = useState<SortBy>("match");
  const [sortOpen, setSortOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [rows, setRows] = useState<RoommateCard[] | null>(null);
  const [more, setMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    track("discover_viewed", { city: profile.city_slug ?? undefined });
    fetchPreferences()
      .then(setPrefs)
      .catch(() => setPrefs(null));
  }, [profile.city_slug]);

  useEffect(() => {
    let alive = true;
    discover(filters, sort)
      .then((r) => {
        if (!alive) return;
        setRows(r);
        setMore(r.length === 30);
        setError(null);
      })
      .catch((e) => alive && setError(e instanceof Error ? friendly(e.message) : "Couldn't load roommates."));
    return () => {
      alive = false;
    };
  }, [filters, sort]);

  function update(f: DiscoverFilters) {
    setRows(null);
    setFilters(f);
  }

  async function toggleSave(r: RoommateCard) {
    const next = !r.saved;
    setRows((l) => l?.map((x) => (x.id === r.id ? { ...x, saved: next } : x)) ?? null);
    try {
      await setSaved(r.id, next);
      if (next) toast("Saved", "success");
    } catch {
      setRows((l) => l?.map((x) => (x.id === r.id ? { ...x, saved: !next } : x)) ?? null);
      toast("Couldn't save. Try again.", "error");
    }
  }

  const total = rows?.[0]?.total ?? rows?.length ?? 0;
  const areas = filters.areas?.length ? filters.areas : prefs?.areas ?? [];
  const budget = prefs ? formatRange(prefs.budget_min, prefs.budget_max) : null;
  const where = areas.length ? new Intl.ListFormat("en", { type: "conjunction" }).format(areas.slice(0, 2)) : city?.name;
  const sidebar = (
    <FilterPanel
      filters={filters}
      onChange={update}
      budget={budget}
      areaOptions={[...new Set([...(prefs?.areas ?? []), ...(filters.areas ?? []), ...(CITY_AREAS[profile.city_slug ?? ""] ?? [])])].slice(0, Math.max(6, (prefs?.areas?.length ?? 0) + (filters.areas?.length ?? 0)))}
    />
  );

  return (
    <main className="flex flex-1 flex-col bg-surface px-5 py-6 md:px-10 md:py-8 xl:px-20">
      <WelcomeTour />
      <div className="mx-auto flex w-full max-w-[1280px] gap-7">
        <aside className="hidden w-[280px] shrink-0 lg:block">
          <div className="sticky top-6 rounded-card bg-bg p-6 shadow-e1">{sidebar}</div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col gap-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex flex-col gap-1">
              <h1 className="text-h3 font-bold text-ink md:text-h2">
                {rows === null ? "Finding people…" : total ? `${total} ${total === 1 ? "person matches" : "people match"} your lifestyle` : "No matches yet"}
              </h1>
              <p className="text-body-s text-muted">{[where, budget].filter(Boolean).join(" · ")}</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setFiltersOpen(true)}
                className="flex items-center gap-1.5 rounded-full border border-line bg-bg px-4 py-2 text-label-s font-semibold text-ink lg:hidden"
              >
                <Icon name="filter" size={16} /> Filters
              </button>
              <button
                type="button"
                onClick={() => setSortOpen(true)}
                className="flex items-center gap-1.5 rounded-full border border-line bg-bg px-4 py-2 text-label-s font-semibold text-ink hover:border-teal"
                aria-haspopup="dialog"
                aria-label={`Sort by: ${SORTS.find((s) => s.value === sort)?.label}`}
              >
                {SORTS.find((s) => s.value === sort)?.label}
                <Icon name="chev" size={14} className="rotate-90" />
              </button>
            </div>
          </div>

          {!profile.is_live ? (
            <div className="flex flex-col gap-3 rounded-card bg-marigold-soft p-5 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-body-m text-ink">
                <span className="font-bold">Finish your profile to say hi.</span> It takes about 3 minutes, and your match
                scores get much better.
              </p>
              <Link href="/profile" className="shrink-0 text-label-m font-bold text-teal hover:underline">
                Finish my profile →
              </Link>
            </div>
          ) : null}

          {error ? <LoadError error={error} /> : null}

          {rows === null && !error ? (
            <div className="flex justify-center p-10 text-teal">
              <Spinner className="size-6" />
            </div>
          ) : rows && rows.length === 0 ? (
            <div className="flex flex-col items-center gap-3 rounded-card bg-bg p-10 text-center">
              <Icon name="people" size={36} className="text-muted" />
              <p className="text-h4 font-bold text-ink">Nobody here yet</p>
              <p className="max-w-md text-body-m text-muted">
                Try removing a filter. If you&apos;re early, say hello in the {city?.name ?? "city"} room while more people join.
              </p>
              <Link href={city ? `/rooms/${city.slug}` : "/rooms"} className="text-label-m font-bold text-teal hover:underline">
                Open the {city?.name ?? "city"} room →
              </Link>
            </div>
          ) : rows ? (
            <>
              <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {rows.map((r) => (
                  <li key={r.id}>
                    <Card
                      r={r}
                      onSave={() => toggleSave(r)}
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
                    const next = await discover(filters, sort, rows.length).catch(() => []);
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
      </div>

      {sortOpen ? (
        <SortDialog
          value={sort}
          onClose={() => setSortOpen(false)}
          onApply={(v) => {
            setSortOpen(false);
            if (v !== sort) {
              setRows(null);
              setSort(v);
            }
          }}
        />
      ) : null}
      {filtersOpen ? (
        <div className="fixed inset-0 z-40 flex items-end bg-ink/40 lg:hidden" role="dialog" aria-modal="true" aria-label="Filters" onClick={() => setFiltersOpen(false)}>
          <div className="max-h-[85dvh] w-full overflow-y-auto rounded-t-card bg-bg p-6" onClick={(e) => e.stopPropagation()}>
            <div className="mb-2 flex justify-end">
              <button type="button" onClick={() => setFiltersOpen(false)} aria-label="Close filters" className="text-ink">
                <Icon name="close" size={22} />
              </button>
            </div>
            {sidebar}
            <Button full className="mt-6" onClick={() => setFiltersOpen(false)}>
              {rows === null ? "Show results" : `Show ${total} ${total === 1 ? "person" : "people"}`}
            </Button>
          </div>
        </div>
      ) : null}
    </main>
  );
}

function formatRange(min: number, max: number) {
  const k = (n: number) => `₹${Math.round(n / 1000)}k`;
  return max >= 100000 ? `${k(min)}+` : `${k(min)} – ${k(max)}`;
}

function FilterPanel({
  filters,
  onChange,
  budget,
  areaOptions,
}: {
  filters: DiscoverFilters;
  onChange: (f: DiscoverFilters) => void;
  budget: string | null;
  areaOptions: string[];
}) {
  const areas = filters.areas ?? [];
  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between">
        <h2 className="text-h4 font-bold text-ink">Filters</h2>
        {Object.values(filters).some((v) => (Array.isArray(v) ? v.length : v)) ? (
          <button type="button" onClick={() => onChange({})} className="text-label-s font-semibold text-teal hover:underline">
            Clear
          </button>
        ) : null}
      </div>
      {budget ? (
        <p className="text-label-m text-ink">
          Budget: <span className="font-semibold">{budget}</span>{" "}
          <Link href="/profile/3" className="text-label-s font-semibold text-teal hover:underline">
            Change
          </Link>
        </p>
      ) : null}
      <Group label="Neighbourhood">
        {areaOptions.map((a) => (
          <Chip
            small
            key={a}
            on={areas.includes(a)}
            onClick={() => onChange({ ...filters, areas: areas.includes(a) ? areas.filter((x) => x !== a) : [...areas, a] })}
          >
            {a}
          </Chip>
        ))}
      </Group>
      {/* Gender, relationship status, drinking and pets take one choice; neighbourhood and lifestyle take several. */}
      <Group label="Gender">
        <Chip small role="radio" on={filters.gender === "woman"} onClick={() => onChange({ ...filters, gender: "woman" })}>Women</Chip>
        <Chip small role="radio" on={filters.gender === "man"} onClick={() => onChange({ ...filters, gender: "man" })}>Men</Chip>
        <Chip small role="radio" on={!filters.gender} onClick={() => onChange({ ...filters, gender: undefined })}>Any</Chip>
      </Group>
      <Group label="Relationship status">
        {(Object.keys(RELATIONSHIP_LABEL) as Relationship[]).map((r) => (
          <Chip
            small
            role="radio"
            key={r}
            on={filters.relationship?.[0] === r}
            onClick={() => onChange({ ...filters, relationship: [r] })}
          >
            {RELATIONSHIP_LABEL[r]}
          </Chip>
        ))}
        <Chip small role="radio" on={!filters.relationship?.length} onClick={() => onChange({ ...filters, relationship: undefined })}>
          Any
        </Chip>
      </Group>
      <Group label="Drinking">
        <Chip small role="radio" on={!filters.drinking} onClick={() => onChange({ ...filters, drinking: undefined })}>Any</Chip>
        <Chip small role="radio" on={filters.drinking === "no"} onClick={() => onChange({ ...filters, drinking: "no" })}>Doesn&apos;t drink</Chip>
        <Chip small role="radio" on={filters.drinking === "occasionally"} onClick={() => onChange({ ...filters, drinking: "occasionally" })}>
          Occasionally is fine
        </Chip>
      </Group>
      <Group label="Pets">
        {PETS.map(([v, label]) => (
          <Chip small role="radio" key={v} on={filters.pets?.[0] === v} onClick={() => onChange({ ...filters, pets: [v] })}>
            {label}
          </Chip>
        ))}
        <Chip small role="radio" on={!filters.pets?.length} onClick={() => onChange({ ...filters, pets: undefined })}>
          Any
        </Chip>
      </Group>
      <Group label="Lifestyle">
        <Chip small on={!!filters.early} onClick={() => onChange({ ...filters, early: !filters.early })}>Early riser</Chip>
        <Chip small on={!!filters.veg} onClick={() => onChange({ ...filters, veg: !filters.veg })}>Vegetarian</Chip>
        <Chip small on={!!filters.nonsmoker} onClick={() => onChange({ ...filters, nonsmoker: !filters.nonsmoker })}>Non-smoker</Chip>
      </Group>
    </div>
  );
}

const PETS: [PetsFilter, string][] = [
  ["has", "Has pets"],
  ["none", "Doesn't have pets"],
  ["fine", "Fine with pets"],
];

function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-2.5">
      <legend className="mb-2.5 text-label-m font-semibold text-ink">{label}</legend>
      <div className="flex flex-wrap gap-2">{children}</div>
    </fieldset>
  );
}

function SortDialog({ value, onClose, onApply }: { value: SortBy; onClose: () => void; onApply: (v: SortBy) => void }) {
  const [v, setV] = useState(value);
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-ink/40 p-4" role="dialog" aria-modal="true" aria-labelledby="sort-title" onClick={onClose}>
      <div className="w-full max-w-[440px] rounded-card bg-bg p-6 shadow-e3" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h2 id="sort-title" className="text-h3 font-bold text-ink">Sort by</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="text-ink">
            <Icon name="close" size={22} />
          </button>
        </div>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Sort by">
          {SORTS.map((s) => (
            <Chip key={s.value} role="radio" on={v === s.value} onClick={() => setV(s.value)}>
              {s.label}
            </Chip>
          ))}
        </div>
        <p className="my-4 text-body-s text-muted">
          {v === "match"
            ? "Best match ranks people by how well your lifestyles fit."
            : v === "newest"
              ? "Newest shows people who joined most recently."
              : v === "rent"
                ? "Lowest rent shows the smallest budgets first."
                : "Nearest shows people who want the same neighbourhoods as you first."}
        </p>
        <Button full onClick={() => onApply(v)}>
          Show results
        </Button>
      </div>
    </div>
  );
}

function Card({
  r,
  onSave,
  onChange,
}: {
  r: RoommateCard;
  onSave: () => void;
  onChange: (saidHi: boolean, matchId: number | null) => void;
}) {
  const url = usePhotoUrl(r.photo_path);
  const budget = formatBudget(r.budget_min, r.budget_max);
  const first = r.full_name?.split(" ")[0] ?? "Member";
  return (
    <article className="flex h-full flex-col overflow-hidden rounded-card bg-bg shadow-e1 transition-[transform,box-shadow] duration-300 hover:-translate-y-1 hover:shadow-e2 motion-reduce:hover:translate-y-0">
      <div className="relative aspect-[5/4] shrink-0 overflow-hidden bg-mist">
        <Link href={`/roommates/${r.id}`} className="absolute inset-0 block" aria-label={`View ${first}'s profile`}>
          {url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={url} alt="" className="absolute inset-0 size-full object-cover" />
          ) : (
            <span className="flex size-full items-center justify-center">
              <Avatar name={r.full_name} path={null} size={96} />
            </span>
          )}
        </Link>
        <span className="absolute left-3 top-3">
          <MatchPill score={r.score} />
        </span>
        <span className="absolute right-3 top-3">
          <BookmarkButton saved={r.saved} onToggle={onSave} label={first} />
        </span>
        {r.said_hi_to_me && !r.i_said_hi ? (
          <span className="absolute bottom-3 left-3 inline-flex items-center gap-1 rounded-full bg-teal px-2.5 py-1 text-overline font-bold text-on-dark">
            <Icon name="handshake" size={12} /> Said hi to you
          </span>
        ) : null}
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="flex flex-col gap-1.5">
          <Link href={`/roommates/${r.id}`} className="flex items-center gap-1.5 text-h4 font-bold text-ink hover:underline">
            {r.full_name?.split(" ")[0] ?? "Member"}
            {r.age ? `, ${r.age}` : ""}
            {r.verified ? <VerifiedBadge /> : null}
          </Link>
          <p className="text-body-s text-muted">{[r.occupation, r.neighbourhood].filter(Boolean).join(" · ") || "Rhoomie member"}</p>
          {r.photo_verified ? (
            <span className="self-start">
              <PhotoVerifiedTag />
            </span>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {r.tags.slice(0, 2).map((t) => (
            <Tag key={t}>{t}</Tag>
          ))}
          {budget ? <Tag>{budget}</Tag> : null}
        </div>
        <div className="mt-auto grid grid-cols-2 gap-2.5 pt-1">
          <Link
            href={`/roommates/${r.id}`}
            className="flex items-center justify-center rounded-field border-[1.5px] border-teal px-3 py-[9px] text-button font-bold text-teal hover:bg-mist"
          >
            View profile
          </Link>
          <SayHiButton
            targetId={r.id}
            targetName={r.full_name}
            targetPhoto={r.photo_path}
            saidHi={r.i_said_hi}
            theySaidHi={r.said_hi_to_me}
            matchId={r.match_id}
            score={r.score}
            onChange={onChange}
            full
          />
        </div>
      </div>
    </article>
  );
}

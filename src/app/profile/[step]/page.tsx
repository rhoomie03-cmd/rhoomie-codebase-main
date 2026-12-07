"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useMember } from "@/components/app/MemberShell";
import { Button, Spinner } from "@/components/Button";
import { Alert, useToast } from "@/components/Alert";
import { Icon, type IconName } from "@/components/Icon";
import { Avatar, Chip, ChipGroup, Stepper } from "@/components/roommates/ui";
import { getSupabase } from "@/lib/supabase/client";
import { safeCall } from "@/lib/safe";
import { track } from "@/lib/analytics";
import {
  CITY_AREAS,
  fetchLifestyle,
  fetchPreferences,
  GENDER_LABEL,
  photoUrl,
  removePhoto,
  uploadPhoto,
  type Gender,
  type Lifestyle,
  type MyProfile,
} from "@/lib/roommates";

// Figma "Profile 1 · Basics", "Profile 2 · Lifestyle", "Profile 3 · Budget & area",
// "Profile 4 · Photos & bio". Each step saves on its own, so people can stop
// ("Save and exit") and come back later.
export default function ProfileStepPage() {
  const { step } = useParams<{ step: string }>();
  const n = Number(step);
  if (![1, 2, 3, 4].includes(n)) {
    return (
      <div className="m-auto max-w-md p-6">
        <Alert tone="info">
          That step doesn&apos;t exist.{" "}
          <Link href="/profile/1" className="font-semibold underline">
            Start at step 1
          </Link>
          .
        </Alert>
      </div>
    );
  }
  return (
    <main className="flex flex-1 flex-col items-center gap-6 bg-gradient-mist px-4 pb-12 pt-2 md:px-10">
      <Stepper step={n} />
      <div className="w-full max-w-[720px] rounded-card bg-bg p-6 shadow-e2 md:p-10">
        {n === 1 ? <Basics /> : n === 2 ? <LifestyleStep /> : n === 3 ? <BudgetStep /> : <PhotosStep />}
      </div>
    </main>
  );
}

function StepHeading({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="mb-7 flex flex-col gap-3">
      <h1 className="text-h2 font-bold text-ink">{title}</h1>
      <p className="text-body-m text-muted">{subtitle}</p>
    </div>
  );
}

function StepFooter({ n, busy, label, disabled }: { n: number; busy: boolean; label?: string; disabled?: boolean }) {
  return (
    <div className="mt-8 flex items-center justify-between gap-3">
      {n > 1 ? (
        <Link
          href={`/profile/${n - 1}`}
          className="rounded-field border-[1.5px] border-teal px-5 py-[9px] text-button font-bold text-teal hover:bg-mist"
        >
          Back
        </Link>
      ) : (
        <Link
          href="/home"
          className="rounded-field border-[1.5px] border-teal px-5 py-[9px] text-button font-bold text-teal hover:bg-mist"
        >
          Back
        </Link>
      )}
      <Button type="submit" size="medium" loading={busy} disabled={disabled}>
        {label ?? "Continue"} <Icon name="arrow" size={18} />
      </Button>
    </div>
  );
}

function Loading() {
  return (
    <div className="flex justify-center p-10 text-teal">
      <Spinner className="size-6" />
    </div>
  );
}

function Field({
  label,
  icon,
  children,
  htmlFor,
}: {
  label: string;
  icon?: IconName;
  children: ReactNode;
  htmlFor: string;
}) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={htmlFor} className="text-label-m font-semibold text-ink">
        {label}
      </label>
      <div className="flex items-center gap-2.5 rounded-field border border-line-strong bg-bg px-4 py-3 focus-within:border-2 focus-within:border-teal focus-within:px-[15px] focus-within:py-[11px]">
        {icon ? <Icon name={icon} size={20} className="shrink-0 text-muted" /> : null}
        {children}
      </div>
    </div>
  );
}

const inputCls = "min-w-0 flex-1 bg-transparent text-body-m text-ink outline-none placeholder:text-muted";

// ─── Step 1: Basics ──────────────────────────────────────────
function Basics() {
  const { session, profile, cities, refresh } = useMember();
  const router = useRouter();
  const [name, setName] = useState(profile.full_name ?? "");
  const [age, setAge] = useState(profile.age?.toString() ?? "");
  const [gender, setGender] = useState<Gender | null>(profile.gender);
  const [city, setCity] = useState(profile.city_slug ?? "");
  const [occupation, setOccupation] = useState(profile.occupation ?? "");
  const [lookingFor, setLookingFor] = useState<MyProfile["looking_for"]>(profile.looking_for);
  const [photos, setPhotos] = useState<string[]>(profile.photo_paths ?? []);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);

  const ageNum = Number(age);
  const ageBad = !!age && (!Number.isInteger(ageNum) || ageNum < 18 || ageNum > 99);

  async function onPhoto(f: File | undefined) {
    if (!f) return;
    setUploading(true);
    setError(null);
    try {
      const path = await uploadPhoto(session.user.id, f);
      // The profile photo is the first photo; it replaces the old first one.
      const old = photos[0];
      const next = [path, ...photos.slice(1)].slice(0, 4);
      const { error } = await safeCall(() =>
        getSupabase().from("profiles").update({ photo_paths: next }).eq("id", session.user.id),
      );
      if (error) throw new Error(error);
      if (old) removePhoto(old);
      setPhotos(next);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't upload that photo.");
    }
    setUploading(false);
    if (file.current) file.current.value = "";
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!name.trim() || !age || ageBad || !gender || !city || !lookingFor) {
      setError(ageBad ? "Rhoomie is for people 18 and over." : "Please fill in every field and choose what you're looking for.");
      return;
    }
    setBusy(true);
    const { error } = await safeCall(() =>
      getSupabase()
        .from("profiles")
        .update({
          full_name: name.trim().slice(0, 80),
          age: ageNum,
          gender,
          city_slug: city,
          occupation: occupation.trim().slice(0, 60) || null,
          looking_for: lookingFor,
        })
        .eq("id", session.user.id),
    );
    setBusy(false);
    if (error) return setError(error);
    track("profile_step_completed", { step: 1 });
    await refresh();
    router.push("/profile/2");
  }

  return (
    <form onSubmit={save} noValidate>
      <StepHeading title="Let's start with you" subtitle="Real names and photos get 4× more replies." />
      <div className="flex flex-col gap-6">
        {error ? <Alert tone="error">{error}</Alert> : null}
        <div className="flex items-center gap-4">
          <span className="rounded-full ring-2 ring-marigold ring-offset-2">
            <Avatar name={name || profile.full_name} path={photos[0]} size={80} />
          </span>
          <div className="flex flex-col gap-1">
            <span className="text-label-m font-semibold text-ink">Profile photo</span>
            <button
              type="button"
              onClick={() => file.current?.click()}
              disabled={uploading}
              className="flex items-center gap-1.5 text-label-s font-semibold text-teal hover:underline"
            >
              {uploading ? <Spinner className="size-4" /> : <Icon name="camera" size={16} />}
              {photos[0] ? "Change photo" : "Add photo"}
            </button>
            <input ref={file} type="file" accept="image/*" className="sr-only" tabIndex={-1} onChange={(e) => onPhoto(e.target.files?.[0])} />
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Full name" icon="user" htmlFor="f-name">
            <input id="f-name" className={inputCls} value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoComplete="name" />
          </Field>
          <Field label="Age" icon="user" htmlFor="f-age">
            <input
              id="f-age"
              className={inputCls}
              inputMode="numeric"
              value={age}
              onChange={(e) => setAge(e.target.value.replace(/\D/g, "").slice(0, 2))}
              aria-invalid={ageBad || undefined}
            />
          </Field>
        </div>
        <ChipGroup<Gender>
          label="I am"
          options={(Object.keys(GENDER_LABEL) as Gender[]).map((g) => ({ value: g, label: GENDER_LABEL[g] }))}
          value={gender}
          onChange={setGender}
        />
        <Field label="What do you do?" icon="building" htmlFor="f-job">
          <input
            id="f-job"
            className={inputCls}
            placeholder="e.g. UX researcher at a fintech startup"
            value={occupation}
            onChange={(e) => setOccupation(e.target.value)}
            maxLength={60}
          />
        </Field>
        <Field label="City" icon="pin" htmlFor="f-city">
          <select id="f-city" className={`${inputCls} appearance-none`} value={city} onChange={(e) => setCity(e.target.value)}>
            {cities.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.name}
              </option>
            ))}
          </select>
          <Icon name="chev" size={18} className="rotate-90 text-muted" />
        </Field>
        <ChipGroup<"room" | "roommate">
          label="I'm looking for"
          options={[
            { value: "room", label: "A room in someone's flat" },
            { value: "roommate", label: "A roommate for my flat" },
          ]}
          value={lookingFor}
          onChange={setLookingFor}
        />
      </div>
      <StepFooter n={1} busy={busy} disabled={uploading} />
    </form>
  );
}

// ─── Step 2: Lifestyle ───────────────────────────────────────
const LIFESTYLE_Q: { key: keyof Lifestyle; label: string; options: { value: string; label: string }[] }[] = [
  { key: "sleep", label: "When do you usually sleep?", options: [{ value: "early", label: "Before 11 pm" }, { value: "late", label: "11 pm – 1 am" }, { value: "night", label: "After 1 am" }] },
  { key: "cleanliness", label: "How tidy are you?", options: [{ value: "very-tidy", label: "Spotless" }, { value: "tidy", label: "Tidy enough" }, { value: "relaxed", label: "Relaxed" }] },
  { key: "food", label: "Food at home", options: [{ value: "veg", label: "Vegetarian" }, { value: "egg", label: "Eggetarian" }, { value: "non-veg", label: "Non-vegetarian" }, { value: "vegan", label: "Vegan" }] },
  { key: "guests", label: "Guests over", options: [{ value: "rarely", label: "Rarely" }, { value: "weekends", label: "Weekends" }, { value: "often", label: "Often" }] },
  { key: "smoking", label: "Smoking", options: [{ value: "no", label: "No" }, { value: "outside", label: "Outside only" }, { value: "yes", label: "Yes" }] },
  { key: "drinking", label: "Drinking", options: [{ value: "no", label: "No" }, { value: "occasionally", label: "Occasionally" }, { value: "socially", label: "Socially" }] },
  { key: "pets", label: "Pets", options: [{ value: "love", label: "Love them" }, { value: "allergic", label: "Allergic" }, { value: "have", label: "Have one" }, { value: "none", label: "Don't have pets" }] },
];

function LifestyleStep() {
  const { session } = useMember();
  const router = useRouter();
  const [answers, setAnswers] = useState<Partial<Lifestyle> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetchLifestyle()
      .then((l) => setAnswers(l ?? {}))
      .catch((e) => setError(e.message));
  }, []);

  if (!answers) return error ? <Alert tone="error">{error}</Alert> : <Loading />;
  const missing = LIFESTYLE_Q.filter((q) => !answers[q.key]).length;

  async function save(e: FormEvent) {
    e.preventDefault();
    if (missing) return setError("Please answer every question. They power your match score.");
    setBusy(true);
    const { error } = await safeCall(() =>
      getSupabase()
        .from("lifestyle_answers")
        .upsert({ user_id: session.user.id, ...answers, updated_at: new Date().toISOString() }, { onConflict: "user_id" }),
    );
    setBusy(false);
    if (error) return setError(error);
    track("profile_step_completed", { step: 2 });
    router.push("/profile/3");
  }

  return (
    <form onSubmit={save} noValidate>
      <StepHeading title="How do you live?" subtitle="There are no wrong answers. Honest ones get better matches." />
      <div className="flex flex-col gap-6">
        {error ? <Alert tone="error">{error}</Alert> : null}
        {LIFESTYLE_Q.map((q) => (
          <ChipGroup
            key={q.key}
            label={q.label}
            options={q.options}
            value={answers[q.key] ?? null}
            onChange={(v) => setAnswers((a) => ({ ...a, [q.key]: v }))}
          />
        ))}
      </div>
      <StepFooter n={2} busy={busy} />
    </form>
  );
}

// ─── Step 3: Budget & area ───────────────────────────────────
const MIN = 5000;
const MAX = 35000;
const STEP = 500;

function BudgetStep() {
  const { session, profile, refresh } = useMember();
  const router = useRouter();
  const [loaded, setLoaded] = useState(false);
  const [lo, setLo] = useState(12000);
  const [hi, setHi] = useState(18000);
  const [areas, setAreas] = useState<string[]>([]);
  const [custom, setCustom] = useState("");
  const [moveIn, setMoveIn] = useState("");
  const [bhk, setBhk] = useState(profile.place_bhk ?? "");
  const [rent, setRent] = useState(profile.place_rent?.toString() ?? "");
  const [furnished, setFurnished] = useState<"yes" | "no" | null>(
    profile.place_furnished == null ? null : profile.place_furnished ? "yes" : "no",
  );
  const [available, setAvailable] = useState(profile.place_available ?? "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const offering = profile.looking_for === "roommate";
  const preset = CITY_AREAS[profile.city_slug ?? ""] ?? [];

  useEffect(() => {
    fetchPreferences()
      .then((p) => {
        if (p) {
          setLo(Math.max(MIN, Math.min(p.budget_min, MAX)));
          setHi(Math.max(MIN, Math.min(p.budget_max, MAX)));
          setAreas(p.areas ?? []);
          setMoveIn(p.move_in ?? "");
        }
        setLoaded(true);
      })
      .catch((e) => setError(e.message));
  }, []);

  if (!loaded) return error ? <Alert tone="error">{error}</Alert> : <Loading />;

  const chips = [...preset, ...areas.filter((a) => !preset.includes(a))];
  function toggleArea(a: string) {
    setAreas((list) => (list.includes(a) ? list.filter((x) => x !== a) : list.length < 6 ? [...list, a] : list));
  }
  function addCustom() {
    const a = custom.trim().slice(0, 40);
    if (a && !areas.some((x) => x.toLowerCase() === a.toLowerCase()) && areas.length < 6) setAreas([...areas, a]);
    setCustom("");
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!areas.length) return setError("Pick at least one neighbourhood.");
    const rentN = Number(rent);
    if (offering && rent && (rentN < 1000 || rentN > 500000)) return setError("Enter the rent for each person, between ₹1,000 and ₹5,00,000.");
    setBusy(true);
    const sb = getSupabase();
    const prefs = await safeCall(() =>
      sb.from("preferences").upsert(
        {
          user_id: session.user.id,
          budget_min: lo,
          // ₹35k+ means "no upper limit" in practice.
          budget_max: hi >= MAX ? 100000 : hi,
          areas,
          move_in: moveIn || null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id" },
      ),
    );
    const prof = prefs.error
      ? prefs
      : await safeCall(() =>
          sb
            .from("profiles")
            .update({
              // Others only see a neighbourhood, never an address.
              neighbourhood: areas[0],
              ...(offering
                ? {
                    place_bhk: bhk || null,
                    place_rent: rent ? rentN : null,
                    place_furnished: furnished == null ? null : furnished === "yes",
                    place_available: available || null,
                  }
                : {}),
            })
            .eq("id", session.user.id),
        );
    setBusy(false);
    if (prof.error) return setError(prof.error);
    track("profile_step_completed", { step: 3 });
    await refresh();
    router.push("/profile/4");
  }

  const pct = (v: number) => ((v - MIN) / (MAX - MIN)) * 100;
  const label = (v: number) => (v >= MAX ? "₹35,000+" : `₹${v.toLocaleString("en-IN")}`);

  return (
    <form onSubmit={save} noValidate>
      <StepHeading title="Budget and area" subtitle="We'll only show people whose budget overlaps with yours." />
      <div className="flex flex-col gap-7">
        {error ? <Alert tone="error">{error}</Alert> : null}
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <span className="text-label-m font-semibold text-ink">Monthly rent, your share</span>
            <span className="text-h4 font-bold text-teal">
              {label(lo)} – {label(hi)}
            </span>
          </div>
          <div className="relative h-6">
            <div className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-line" />
            <div
              className="absolute top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-teal"
              style={{ left: `${pct(lo)}%`, right: `${100 - pct(hi)}%` }}
            />
            <input
              type="range"
              aria-label="Lowest rent"
              min={MIN}
              max={MAX}
              step={STEP}
              value={lo}
              onChange={(e) => setLo(Math.min(Number(e.target.value), hi - STEP))}
              className="range-thumb absolute inset-0 w-full"
            />
            <input
              type="range"
              aria-label="Highest rent"
              min={MIN}
              max={MAX}
              step={STEP}
              value={hi}
              onChange={(e) => setHi(Math.max(Number(e.target.value), lo + STEP))}
              className="range-thumb absolute inset-0 w-full"
            />
          </div>
          <div className="flex justify-between text-label-s text-muted">
            <span>₹5k</span>
            <span>₹15k</span>
            <span>₹25k</span>
            <span>₹35k+</span>
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          <span className="text-label-m font-semibold text-ink">Preferred neighbourhoods</span>
          <div className="flex flex-wrap gap-2.5">
            {chips.map((a) => (
              <Chip key={a} on={areas.includes(a)} onClick={() => toggleArea(a)}>
                {a}
              </Chip>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <input
              value={custom}
              onChange={(e) => setCustom(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addCustom();
                }
              }}
              placeholder="Another area"
              aria-label="Add another neighbourhood"
              className="w-48 rounded-full border border-line-strong px-4 py-2 text-label-m text-ink outline-none placeholder:text-muted focus:border-teal"
            />
            <button type="button" onClick={addCustom} className="flex items-center gap-1 text-label-m font-semibold text-teal">
              <Icon name="plus" size={16} /> Add
            </button>
          </div>
        </div>

        <Field label="Move-in date" icon="calendar" htmlFor="f-move">
          <input id="f-move" type="date" className={inputCls} value={moveIn} onChange={(e) => setMoveIn(e.target.value)} />
        </Field>

        {offering ? (
          <div className="flex flex-col gap-5 rounded-field border border-line p-5">
            <div>
              <h2 className="text-h4 font-bold text-ink">Your place</h2>
              <p className="text-body-s text-muted">Shown on your profile so people looking for a room know what you offer.</p>
            </div>
            <ChipGroup
              label="Size"
              options={["1BHK", "2BHK", "3BHK", "4BHK+"].map((v) => ({ value: v, label: v }))}
              value={bhk}
              onChange={setBhk}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Rent for each person (₹)" htmlFor="f-rent">
                <input
                  id="f-rent"
                  className={inputCls}
                  inputMode="numeric"
                  placeholder="16500"
                  value={rent}
                  onChange={(e) => setRent(e.target.value.replace(/\D/g, "").slice(0, 6))}
                />
              </Field>
              <Field label="Available from" icon="calendar" htmlFor="f-avail">
                <input id="f-avail" type="date" className={inputCls} value={available} onChange={(e) => setAvailable(e.target.value)} />
              </Field>
            </div>
            <ChipGroup<"yes" | "no">
              label="Furnishing"
              options={[
                { value: "yes", label: "Furnished" },
                { value: "no", label: "Unfurnished" },
              ]}
              value={furnished}
              onChange={setFurnished}
            />
          </div>
        ) : null}

        <div className="flex items-start gap-3 rounded-field bg-mist px-4 py-3.5 text-body-s text-ink">
          <Icon name="lock" size={18} className="mt-0.5 shrink-0" />
          <p>Others only see your neighbourhood. Your exact address is never shown unless you share it in a chat.</p>
        </div>
      </div>
      <StepFooter n={3} busy={busy} />
    </form>
  );
}

// ─── Step 4: Photos & bio ────────────────────────────────────
const INTERESTS = [
  "Filter coffee", "Board games", "Morning walks", "Cooking", "Indie music", "Plants",
  "Fitness", "Yoga", "Reading", "Movies", "Travel", "Cricket", "Gaming", "Trekking", "Art", "Startups",
];
const BIO_MAX = 300;

function PhotosStep() {
  const { session, profile, refresh } = useMember();
  const router = useRouter();
  const toast = useToast();
  const [photos, setPhotos] = useState<string[]>(profile.photo_paths ?? []);
  const [bio, setBio] = useState(profile.bio ?? "");
  const [interests, setInterests] = useState<string[]>(profile.interests ?? []);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  async function onFiles(files: FileList | null) {
    if (!files?.length) return;
    setUploading(true);
    setError(null);
    const added: string[] = [];
    try {
      for (const f of Array.from(files).slice(0, 4 - photos.length)) {
        if (!f.type.startsWith("image/")) continue;
        added.push(await uploadPhoto(session.user.id, f));
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't upload that photo.");
    }
    setPhotos((p) => [...p, ...added].slice(0, 4));
    setUploading(false);
    if (fileInput.current) fileInput.current.value = "";
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    if (photos.length < 2 || bio.trim().length < 10) {
      setError("Add at least two photos and a short bio.");
      return;
    }
    setBusy(true);
    setError(null);
    const { error } = await safeCall(() =>
      getSupabase()
        .from("profiles")
        .update({ photo_paths: photos, bio: bio.trim().slice(0, BIO_MAX), interests })
        .eq("id", session.user.id),
    );
    if (error) {
      setBusy(false);
      return setError(error);
    }
    for (const p of profile.photo_paths ?? []) if (!photos.includes(p)) removePhoto(p);
    track("profile_step_completed", { step: 4 });
    if (profile.is_live) {
      await refresh();
      setBusy(false);
      toast("Saved", "success");
      router.push("/roommates");
      return;
    }
    const live = await safeCall(() => getSupabase().rpc("go_live"));
    setBusy(false);
    if (live.error) return setError(live.error);
    track("profile_live");
    await refresh();
    router.push("/profile/live");
  }

  return (
    <form onSubmit={save} noValidate>
      <StepHeading title="Show people the real you" subtitle="Add at least two photos and a short bio." />
      <div className="flex flex-col gap-6">
        {error ? <Alert tone="error">{error}</Alert> : null}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {photos.map((p, i) => (
            <div key={p} className="relative aspect-[4/5] overflow-hidden rounded-field bg-surface">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photoUrl(p) ?? ""} alt={`Photo ${i + 1}`} className="absolute inset-0 size-full object-cover" />
              <button
                type="button"
                onClick={() => setPhotos(photos.filter((x) => x !== p))}
                className="absolute right-2 top-2 flex size-7 items-center justify-center rounded-full bg-bg/90 text-ink shadow-e1 hover:text-error"
                aria-label={`Remove photo ${i + 1}`}
              >
                <Icon name="close" size={16} />
              </button>
            </div>
          ))}
          {photos.length < 4 ? (
            <button
              type="button"
              onClick={() => fileInput.current?.click()}
              disabled={uploading}
              className="flex aspect-[4/5] flex-col items-center justify-center gap-1.5 rounded-field border-2 border-dashed border-teal/50 bg-mist text-label-s font-semibold text-teal hover:border-teal"
            >
              {uploading ? <Spinner className="size-5" /> : <Icon name="plus" size={24} />}
              {uploading ? "Uploading…" : "Add"}
            </button>
          ) : null}
        </div>
        <input ref={fileInput} type="file" accept="image/*" multiple className="sr-only" onChange={(e) => onFiles(e.target.files)} tabIndex={-1} />
        <div className="flex flex-col gap-2">
          <label htmlFor="bio" className="text-label-m font-semibold text-ink">
            About you
          </label>
          <textarea
            id="bio"
            rows={3}
            maxLength={BIO_MAX}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="Your routine, what you're like at home, and what you're looking for in a flatmate."
            className="rounded-field border border-line-strong bg-bg px-4 py-3 text-body-m text-ink outline-none placeholder:text-muted focus:border-2 focus:border-teal focus:px-[15px] focus:py-[11px]"
          />
          <span className="text-label-s text-muted">
            {bio.length} / {BIO_MAX}
          </span>
        </div>
        <div className="flex flex-col gap-2.5">
          <span className="text-label-m font-semibold text-ink">Things you love</span>
          <div className="flex flex-wrap gap-2.5">
            {INTERESTS.map((t) => {
              const on = interests.includes(t);
              return (
                <Chip
                  key={t}
                  on={on}
                  onClick={() => setInterests(on ? interests.filter((x) => x !== t) : interests.length < 8 ? [...interests, t] : interests)}
                >
                  {t}
                </Chip>
              );
            })}
          </div>
        </div>
      </div>
      <StepFooter n={4} busy={busy} disabled={uploading} label={profile.is_live ? "Save changes" : "Publish profile"} />
    </form>
  );
}

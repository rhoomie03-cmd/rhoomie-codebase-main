"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useMember } from "@/components/app/MemberShell";
import { Button, Spinner } from "@/components/Button";
import { Alert, useToast } from "@/components/Alert";
import { Icon } from "@/components/Icon";
import { TextField } from "@/components/TextField";
import { Chip, ChipGroup, Stepper } from "@/components/roommates/ui";
import { getSupabase } from "@/lib/supabase/client";
import { safeCall } from "@/lib/safe";
import { track } from "@/lib/analytics";
import {
  fetchLifestyle,
  fetchPreferences,
  GENDER_LABEL,
  photoUrl,
  removePhoto,
  uploadPhoto,
  type Gender,
  type Lifestyle,
  type Preferences,
} from "@/lib/roommates";

// Figma "Profile steps 1–4": Basics, Lifestyle, Budget & area, Photos & bio.
// Each step saves on its own, so people can stop and come back later.
export default function ProfileStepPage() {
  const { step } = useParams<{ step: string }>();
  const n = Number(step);
  if (![1, 2, 3, 4].includes(n)) {
    return (
      <div className="m-auto max-w-md p-6">
        <Alert tone="info">That step doesn&apos;t exist. <Link href="/profile/1" className="font-semibold underline">Start at step 1</Link>.</Alert>
      </div>
    );
  }
  return (
    <main className="flex flex-1 justify-center bg-surface px-5 py-8 md:px-10 md:py-12">
      <div className="flex w-full max-w-[640px] flex-col gap-6">
        <Stepper step={n} />
        <div className="rounded-card bg-bg p-6 shadow-e1 md:p-8">
          {n === 1 ? <Basics /> : n === 2 ? <LifestyleStep /> : n === 3 ? <BudgetStep /> : <PhotosStep />}
        </div>
      </div>
    </main>
  );
}

function StepHeading({ n, title, subtitle }: { n: number; title: string; subtitle: string }) {
  return (
    <div className="mb-6 flex flex-col gap-1.5">
      <p className="text-overline font-semibold uppercase tracking-wider text-teal">Step {n} of 4</p>
      <h1 className="text-h2 font-extrabold text-ink">{title}</h1>
      <p className="text-body-m text-muted">{subtitle}</p>
    </div>
  );
}

function StepFooter({ n, busy, label, disabled }: { n: number; busy: boolean; label?: string; disabled?: boolean }) {
  return (
    <div className="mt-8 flex items-center justify-between gap-3">
      {n > 1 ? (
        <Link href={`/profile/${n - 1}`} className="flex items-center gap-1 text-label-m font-semibold text-teal">
          <Icon name="back" size={18} /> Back
        </Link>
      ) : (
        <Link href="/home" className="text-label-m font-semibold text-muted hover:text-ink">
          Do this later
        </Link>
      )}
      <Button type="submit" loading={busy} disabled={disabled}>
        {label ?? "Save and continue"}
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

// ─── Step 1: Basics ──────────────────────────────────────────
function Basics() {
  const { session, profile, cities, refresh } = useMember();
  const router = useRouter();
  const [name, setName] = useState(profile.full_name ?? "");
  const [age, setAge] = useState(profile.age?.toString() ?? "");
  const [gender, setGender] = useState<Gender | null>(profile.gender);
  const [city, setCity] = useState(profile.city_slug);
  const [occupation, setOccupation] = useState(profile.occupation ?? "");
  const [area, setArea] = useState(profile.neighbourhood ?? "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const ageNum = Number(age);
  const ageError = age && (!Number.isInteger(ageNum) || ageNum < 18 || ageNum > 99) ? "Rhoomie is for people 18 and over." : null;

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!name.trim() || !age || ageError || !gender || !city) {
      setError("Please fill in your name, age, gender and city.");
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
          neighbourhood: area.trim().slice(0, 60) || null,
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
      <StepHeading n={1} title="The basics" subtitle="This is what people see first on your card. Your phone number is never shown." />
      <div className="flex flex-col gap-5">
        {error ? <Alert tone="error">{error}</Alert> : null}
        <TextField label="Full name" icon="user" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoComplete="name" />
        <TextField
          label="Age"
          inputMode="numeric"
          value={age}
          onChange={(e) => setAge(e.target.value.replace(/\D/g, "").slice(0, 2))}
          error={ageError}
          hint="You must be 18 or older."
        />
        <ChipGroup<Gender>
          label="Gender"
          options={(Object.keys(GENDER_LABEL) as Gender[]).map((g) => ({ value: g, label: GENDER_LABEL[g] }))}
          value={gender}
          onChange={setGender}
        />
        <ChipGroup
          label="City you're moving to"
          hint="You'll see roommates in this city, and post in its chatroom."
          options={cities.map((c) => ({ value: c.slug, label: c.name }))}
          value={city}
          onChange={setCity}
        />
        <TextField
          label="What do you do? (optional)"
          placeholder="e.g. Product designer, MBA student"
          value={occupation}
          onChange={(e) => setOccupation(e.target.value)}
          maxLength={60}
        />
        <TextField
          label="Neighbourhood (optional)"
          icon="pin"
          placeholder="e.g. Koramangala"
          hint="Just the area. Never share your exact address."
          value={area}
          onChange={(e) => setArea(e.target.value)}
          maxLength={60}
        />
      </div>
      <StepFooter n={1} busy={busy} />
    </form>
  );
}

// ─── Step 2: Lifestyle ───────────────────────────────────────
const LIFESTYLE_Q: { key: keyof Lifestyle; label: string; options: { value: string; label: string }[] }[] = [
  { key: "sleep", label: "Your sleep schedule", options: [{ value: "early", label: "Early bird" }, { value: "night", label: "Night owl" }, { value: "flexible", label: "Flexible" }] },
  { key: "food", label: "Food at home", options: [{ value: "veg", label: "Vegetarian" }, { value: "egg", label: "Eggetarian" }, { value: "non-veg", label: "Non-veg" }] },
  { key: "guests", label: "Guests over", options: [{ value: "rarely", label: "Rarely" }, { value: "sometimes", label: "Sometimes" }, { value: "often", label: "Often" }] },
  { key: "cleanliness", label: "How tidy are you?", options: [{ value: "relaxed", label: "Relaxed" }, { value: "tidy", label: "Tidy" }, { value: "very-tidy", label: "Very tidy" }] },
  { key: "smoking", label: "Smoking", options: [{ value: "no", label: "No" }, { value: "outside", label: "Only outside" }, { value: "yes", label: "Yes" }] },
  { key: "drinking", label: "Drinking", options: [{ value: "no", label: "No" }, { value: "socially", label: "Socially" }, { value: "yes", label: "Yes" }] },
  { key: "pets", label: "Pets", options: [{ value: "no", label: "No pets please" }, { value: "ok", label: "Pets are fine" }, { value: "have", label: "I have a pet" }] },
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
      <StepHeading
        n={2}
        title="How you live"
        subtitle="Only you see these answers. Others just see your match score and a few tags like “Early bird”."
      />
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
function BudgetStep() {
  const { session } = useMember();
  const router = useRouter();
  const [loaded, setLoaded] = useState(false);
  const [min, setMin] = useState("");
  const [max, setMax] = useState("");
  const [areas, setAreas] = useState<string[]>([]);
  const [areaDraft, setAreaDraft] = useState("");
  const [moveIn, setMoveIn] = useState("");
  const [room, setRoom] = useState<Preferences["room_type"]>("either");
  const [who, setWho] = useState<Preferences["roommate_gender"]>("any");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetchPreferences()
      .then((p) => {
        if (p) {
          setMin(String(p.budget_min));
          setMax(String(p.budget_max));
          setAreas(p.areas ?? []);
          setMoveIn(p.move_in ? p.move_in.slice(0, 7) : "");
          setRoom(p.room_type);
          setWho(p.roommate_gender);
        }
        setLoaded(true);
      })
      .catch((e) => setError(e.message));
  }, []);

  if (!loaded) return error ? <Alert tone="error">{error}</Alert> : <Loading />;

  function addArea() {
    const a = areaDraft.trim().slice(0, 40);
    if (a && areas.length < 6 && !areas.some((x) => x.toLowerCase() === a.toLowerCase())) setAreas([...areas, a]);
    setAreaDraft("");
  }

  const minN = Number(min);
  const maxN = Number(max);
  const budgetError =
    min && max && maxN < minN
      ? "The top of your budget should be more than the bottom."
      : (min && minN < 1000) || (max && maxN > 500000)
        ? "Enter a monthly rent between ₹1,000 and ₹5,00,000."
        : null;

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!min || !max || budgetError) return setError(budgetError ?? "Please enter your monthly budget.");
    setBusy(true);
    const { error } = await safeCall(() =>
      getSupabase()
        .from("preferences")
        .upsert(
          {
            user_id: session.user.id,
            budget_min: minN,
            budget_max: maxN,
            areas: areaDraft.trim() ? [...areas, areaDraft.trim()].slice(0, 6) : areas,
            move_in: moveIn ? `${moveIn}-01` : null,
            room_type: room,
            roommate_gender: who,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "user_id" },
        ),
    );
    setBusy(false);
    if (error) return setError(error);
    track("profile_step_completed", { step: 3 });
    router.push("/profile/4");
  }

  return (
    <form onSubmit={save} noValidate>
      <StepHeading n={3} title="Budget & area" subtitle="Your rent share per month, and where you'd like to live." />
      <div className="flex flex-col gap-5">
        {error ? <Alert tone="error">{error}</Alert> : null}
        <div className="grid grid-cols-2 gap-3">
          <TextField label="Budget from (₹)" inputMode="numeric" placeholder="12000" value={min} onChange={(e) => setMin(e.target.value.replace(/\D/g, "").slice(0, 6))} />
          <TextField label="Budget up to (₹)" inputMode="numeric" placeholder="18000" value={max} onChange={(e) => setMax(e.target.value.replace(/\D/g, "").slice(0, 6))} error={budgetError} />
        </div>
        <div className="flex flex-col gap-2">
          <TextField
            label="Preferred areas (up to 6)"
            icon="pin"
            placeholder="Type an area and press Enter"
            value={areaDraft}
            onChange={(e) => setAreaDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === ",") {
                e.preventDefault();
                addArea();
              }
            }}
            onBlur={addArea}
          />
          {areas.length ? (
            <div className="flex flex-wrap gap-2">
              {areas.map((a) => (
                <button
                  key={a}
                  type="button"
                  onClick={() => setAreas(areas.filter((x) => x !== a))}
                  className="inline-flex items-center gap-1 rounded-full bg-mist px-3 py-1.5 text-label-s font-semibold text-teal-deep hover:bg-line"
                  aria-label={`Remove ${a}`}
                >
                  {a} <Icon name="close" size={14} />
                </button>
              ))}
            </div>
          ) : null}
        </div>
        <TextField label="Moving in (month)" type="month" value={moveIn} onChange={(e) => setMoveIn(e.target.value)} hint="Leave empty if you're flexible." />
        <ChipGroup<Preferences["room_type"]>
          label="Room"
          options={[
            { value: "own-room", label: "Own room" },
            { value: "shared-room", label: "Shared room" },
            { value: "either", label: "Either" },
          ]}
          value={room}
          onChange={setRoom}
        />
        <ChipGroup<Preferences["roommate_gender"]>
          label="I'd like to live with"
          options={[
            { value: "any", label: "Anyone" },
            { value: "women", label: "Women only" },
            { value: "men", label: "Men only" },
          ]}
          value={who}
          onChange={setWho}
        />
      </div>
      <StepFooter n={3} busy={busy} />
    </form>
  );
}

// ─── Step 4: Photos & bio ────────────────────────────────────
const INTERESTS = [
  "Cooking", "Fitness", "Music", "Gaming", "Reading", "Movies", "Travel", "Cricket",
  "Football", "Yoga", "Art", "Startups", "Photography", "Trekking", "Board games", "Coffee",
];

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
    setBusy(true);
    setError(null);
    const { error } = await safeCall(() =>
      getSupabase()
        .from("profiles")
        .update({ photo_paths: photos, bio: bio.trim().slice(0, 500) || null, interests })
        .eq("id", session.user.id),
    );
    if (error) {
      setBusy(false);
      return setError(error);
    }
    // Clean up photos removed from the profile.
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
      <StepHeading n={4} title="Photos & bio" subtitle="Profiles with a clear photo get far more replies. Photos are optional." />
      <div className="flex flex-col gap-6">
        {error ? <Alert tone="error">{error}</Alert> : null}
        <div className="flex flex-col gap-2.5">
          <span className="text-label-m font-semibold text-ink">Photos (up to 4)</span>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {photos.map((p, i) => (
              <div key={p} className="relative aspect-square overflow-hidden rounded-field bg-surface">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photoUrl(p) ?? ""} alt={`Photo ${i + 1}`} className="size-full object-cover" />
                {i === 0 ? (
                  <span className="absolute left-2 top-2 rounded-full bg-ink/70 px-2 py-0.5 text-overline font-semibold text-on-dark">Main</span>
                ) : null}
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
                className="flex aspect-square flex-col items-center justify-center gap-1.5 rounded-field border-2 border-dashed border-line-strong text-label-s font-semibold text-teal hover:border-teal hover:bg-mist"
              >
                {uploading ? <Spinner className="size-5" /> : <Icon name="camera" size={24} />}
                {uploading ? "Uploading…" : "Add photo"}
              </button>
            ) : null}
          </div>
          <input ref={fileInput} type="file" accept="image/*" multiple className="sr-only" onChange={(e) => onFiles(e.target.files)} tabIndex={-1} />
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor="bio" className="text-label-m font-semibold text-ink">About you</label>
          <textarea
            id="bio"
            rows={4}
            maxLength={500}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="A few lines: your routine, what you're like at home, what you're looking for in a flatmate."
            className="rounded-field border border-line-strong bg-bg px-4 py-3 text-body-m text-ink outline-none placeholder:text-muted focus:border-2 focus:border-teal focus:px-[15px] focus:py-[11px]"
          />
          <span className="self-end text-label-s text-muted">{bio.length}/500</span>
        </div>
        <Section label="Things you love (up to 8)">
          <div className="flex flex-wrap gap-2.5">
            {INTERESTS.map((t) => {
              const on = interests.includes(t);
              return (
                <Chip
                  key={t}
                  on={on}
                  onClick={() =>
                    setInterests(on ? interests.filter((x) => x !== t) : interests.length < 8 ? [...interests, t] : interests)
                  }
                >
                  {t}
                </Chip>
              );
            })}
          </div>
        </Section>
      </div>
      <StepFooter n={4} busy={busy} disabled={uploading} label={profile.is_live ? "Save changes" : "Make my profile live"} />
    </form>
  );
}

function Section({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2.5">
      <span className="text-label-m font-semibold text-ink">{label}</span>
      {children}
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import { getSupabase } from "./supabase/client";

// "Find a roommate" path: profile steps, Discover, matches and 1:1 chat.
// The match score and tags are worked out by the database
// (supabase/migrations/20261207120000_roommate_matching.sql), so nobody's
// private answers ever reach another person's browser.

export type Gender = "woman" | "man" | "non-binary" | "prefer-not";
export type Relationship = "single" | "relationship" | "married";

export type MyProfile = {
  id: string;
  full_name: string | null;
  city_slug: string | null;
  age: number | null;
  gender: Gender | null;
  occupation: string | null;
  neighbourhood: string | null;
  bio: string | null;
  interests: string[];
  photo_paths: string[];
  is_live: boolean;
  looking_for: "room" | "roommate" | null;
  place_bhk: string | null;
  place_rent: number | null;
  place_furnished: boolean | null;
  place_available: string | null;
  relationship_status: Relationship | null;
  deactivated_at: string | null;
  selfie_status: "pending" | "verified" | "rejected" | null;
};

export type Lifestyle = {
  sleep: "early" | "late" | "night";
  food: "veg" | "egg" | "non-veg" | "vegan";
  guests: "rarely" | "weekends" | "often";
  cleanliness: "very-tidy" | "tidy" | "relaxed";
  smoking: "no" | "outside" | "yes";
  drinking: "no" | "occasionally" | "regularly";
  pets: "love" | "allergic" | "have" | "none";
};

export type Preferences = {
  budget_min: number;
  budget_max: number;
  areas: string[];
  move_in: string | null;
  room_type: "own-room" | "shared-room" | "either";
  roommate_gender: "any" | "women" | "men";
};

export type RoommateCard = {
  id: string;
  full_name: string | null;
  age: number | null;
  gender: Gender | null;
  occupation: string | null;
  neighbourhood: string | null;
  city_slug: string | null;
  photo_path: string | null;
  budget_min: number | null;
  budget_max: number | null;
  move_in: string | null;
  tags: string[];
  score: number;
  i_said_hi: boolean;
  said_hi_to_me: boolean;
  match_id: number | null;
  saved: boolean;
  verified: boolean;
  /** Selfie matched the profile photos (automatic face check). */
  photo_verified?: boolean;
  total?: number;
};

export type RoommateDetail = Omit<RoommateCard, "photo_path"> & {
  bio: string | null;
  interests: string[];
  photo_paths: string[];
  areas: string[] | null;
  room_type: Preferences["room_type"] | null;
  looking_for: MyProfile["looking_for"];
  place_bhk: string | null;
  place_rent: number | null;
  place_furnished: boolean | null;
  place_available: string | null;
  relationship_status: Relationship | null;
  last_seen_at: string | null;
};

export type MatchReason = { topic: string; fit: number; note: string; good: boolean; answer: string | null };

export type SavedRow = {
  id: string;
  full_name: string | null;
  age: number | null;
  photo_path: string | null;
  occupation: string | null;
  neighbourhood: string | null;
  score: number;
  saved_at: string;
};

export type WelcomeStats = {
  since: string | null;
  new_matches: number;
  unread: number;
  unread_from: string | null;
  new_people: number;
};

export type MatchRow = {
  match_id: number;
  other_id: string;
  other_name: string | null;
  other_age: number | null;
  other_photo: string | null;
  score: number | null;
  matched_at: string;
  last_body: string | null;
  last_at: string | null;
  last_from_me: boolean | null;
  unread: number;
  other_read_at: string | null;
  saved: boolean;
};

export type DirectMessage = {
  id: number;
  match_id: number;
  sender_id: string;
  body: string;
  hidden: boolean;
  created_at: string;
};

export type SortBy = "match" | "newest" | "rent" | "nearest";

export type PetsFilter = "has" | "none" | "fine";

/** Discover filters: gender and drinking take one choice, everything else several. */
export type DiscoverFilters = {
  gender?: "woman" | "man";
  areas?: string[];
  drinking?: "no" | "occasionally";
  early?: boolean;
  veg?: boolean;
  nonsmoker?: boolean;
  relationship?: Relationship[];
  pets?: PetsFilter[];
};

const PROFILE_COLS =
  "id,full_name,city_slug,age,gender,occupation,neighbourhood,bio,interests,photo_paths,is_live," +
  "looking_for,place_bhk,place_rent,place_furnished,place_available";
// Added by rhoomie-launch-ready-setup.sql; read separately so the app still loads before it's run.
const PROFILE_COLS_NEW = "relationship_status,deactivated_at,selfie_status";

export async function fetchFullProfile(userId: string): Promise<MyProfile | null> {
  const { data, error } = await getSupabase()
    .from("profiles")
    .select(PROFILE_COLS)
    .eq("id", userId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const extra = await getSupabase().from("profiles").select(PROFILE_COLS_NEW).eq("id", userId).maybeSingle();
  return {
    relationship_status: null,
    deactivated_at: null,
    selfie_status: null,
    ...(data as object),
    ...((extra.data as object | null) ?? {}),
  } as MyProfile;
}

export async function fetchLifestyle(): Promise<Lifestyle | null> {
  const { data, error } = await getSupabase()
    .from("lifestyle_answers")
    .select("sleep,food,guests,cleanliness,smoking,drinking,pets")
    .maybeSingle();
  if (error) throw error;
  return data as Lifestyle | null;
}

export async function fetchPreferences(): Promise<Preferences | null> {
  const { data, error } = await getSupabase()
    .from("preferences")
    .select("budget_min,budget_max,areas,move_in,room_type,roommate_gender")
    .maybeSingle();
  if (error) throw error;
  return data as Preferences | null;
}

/** First profile step that still needs answers (1–4), or "live"/"done". */
export function nextProfileStep(
  p: MyProfile,
  lifestyle: Lifestyle | null,
  prefs: Preferences | null,
): 1 | 2 | 3 | 4 | "done" {
  if (!p.full_name || !p.age || !p.gender || !p.city_slug || !p.looking_for || !p.relationship_status) return 1;
  if (!lifestyle) return 2;
  if (!prefs) return 3;
  if (!p.is_live) return 4;
  return "done";
}

export async function discover(filters: DiscoverFilters, sort: SortBy, offset = 0): Promise<RoommateCard[]> {
  const { data, error } = await getSupabase().rpc("discover_roommates", {
    f_gender: filters.gender ?? null,
    f_areas: filters.areas?.length ? filters.areas : null,
    f_drinking: filters.drinking ?? null,
    f_early: !!filters.early,
    f_veg: !!filters.veg,
    f_nonsmoker: !!filters.nonsmoker,
    f_relationship: filters.relationship?.length ? filters.relationship : null,
    f_pets: filters.pets?.length ? filters.pets : null,
    sort_by: sort,
    page_size: 30,
    page_offset: offset,
  });
  if (error) throw error;
  return (data ?? []) as RoommateCard[];
}

export async function fetchRoommate(id: string): Promise<RoommateDetail | null> {
  const { data, error } = await getSupabase().rpc("get_roommate", { target: id });
  if (error) throw error;
  return ((data ?? []) as RoommateDetail[])[0] ?? null;
}

export async function fetchMatches(): Promise<MatchRow[]> {
  const { data, error } = await getSupabase().rpc("my_matches");
  if (error) throw error;
  return (data ?? []) as MatchRow[];
}

export async function fetchReasons(id: string): Promise<MatchReason[]> {
  const { data, error } = await getSupabase().rpc("match_reasons", { target: id });
  if (error) throw error;
  return (data ?? []) as MatchReason[];
}

export async function fetchSaved(): Promise<SavedRow[]> {
  const { data, error } = await getSupabase().rpc("my_saved");
  if (error) throw error;
  return (data ?? []) as SavedRow[];
}

export async function fetchWelcomeStats(): Promise<WelcomeStats | null> {
  const { data, error } = await getSupabase().rpc("welcome_stats");
  if (error) throw error;
  return ((data ?? []) as WelcomeStats[])[0] ?? null;
}

export async function markRead(matchId: number) {
  await getSupabase().rpc("mark_match_read", { m: matchId });
}

export type BlockedRow = { id: string; full_name: string | null; blocked_at: string };

/** People I've blocked, newest first (supabase/migrations/20261209200000_blocked_profiles.sql). */
export async function fetchBlocked(): Promise<BlockedRow[]> {
  const { data, error } = await getSupabase().rpc("my_blocked");
  if (error) throw error;
  return (data ?? []) as BlockedRow[];
}

export async function unblock(id: string) {
  const { error } = await getSupabase().from("blocks").delete().eq("blocked_id", id);
  if (error) throw error;
}

/** Bookmark / Save. Returns the new saved state. */
export async function setSaved(id: string, save: boolean): Promise<boolean> {
  const sb = getSupabase();
  const { error } = save
    ? await sb.from("saves").insert({ saved_id: id })
    : await sb.from("saves").delete().eq("saved_id", id);
  if (error && !/duplicate/i.test(error.message)) throw error;
  return save;
}

/** Neighbourhood suggestions per city now live in ./areas (kept exported here for old imports). */
export { CITY_AREAS } from "./areas";

export function formatRent(n: number | null | undefined) {
  if (n == null) return null;
  return `₹${n.toLocaleString("en-IN")}`;
}

export const DM_PAGE = 50;

export async function fetchDirectMessages(matchId: number, before?: string): Promise<DirectMessage[]> {
  let q = getSupabase()
    .from("direct_messages")
    .select("id,match_id,sender_id,body,hidden,created_at")
    .eq("match_id", matchId)
    .order("created_at", { ascending: false })
    .limit(DM_PAGE);
  if (before) q = q.lt("created_at", before);
  const { data, error } = await q;
  if (error) throw error;
  return ((data ?? []) as DirectMessage[]).reverse();
}

// Profile photos are private: only logged-in members who are allowed to see that
// profile can open them (see supabase/migrations/20261209120000_private_profiles.sql).
// The browser gets short-lived signed links, fetched in batches and cached.
const PHOTO_LINK_SECONDS = 60 * 60;
const photoLinks = new Map<string, { url: string | null; expires: number }>();
let queued: Map<string, ((url: string | null) => void)[]> | null = null;

function cachedPhotoUrl(path: string): string | null | undefined {
  const hit = photoLinks.get(path);
  // Reuse a link while it still has at least 10 minutes left.
  return hit && hit.expires - Date.now() > 10 * 60 * 1000 ? hit.url : undefined;
}

async function signQueued() {
  const batch = queued!;
  queued = null;
  const paths = [...batch.keys()];
  const { data } = await getSupabase()
    .storage.from("profile-photos")
    .createSignedUrls(paths, PHOTO_LINK_SECONDS)
    .catch(() => ({ data: null }));
  const expires = Date.now() + PHOTO_LINK_SECONDS * 1000;
  for (const path of paths) {
    const url = data?.find((d) => d.path === path)?.signedUrl ?? null;
    if (url) photoLinks.set(path, { url, expires });
    for (const done of batch.get(path)!) done(url);
  }
}

export function signedPhotoUrl(path: string): Promise<string | null> {
  const hit = cachedPhotoUrl(path);
  if (hit !== undefined) return Promise.resolve(hit);
  return new Promise((resolve) => {
    if (!queued) {
      queued = new Map();
      setTimeout(signQueued, 0);
    }
    queued.set(path, [...(queued.get(path) ?? []), resolve]);
  });
}

/** A viewable link for a profile photo, or null while loading / if not allowed. */
export function usePhotoUrl(path: string | null | undefined): string | null {
  const [state, setState] = useState<{ path: string; url: string | null } | null>(null);
  useEffect(() => {
    if (!path || cachedPhotoUrl(path) !== undefined) return;
    let live = true;
    signedPhotoUrl(path).then((url) => {
      if (live) setState({ path, url });
    });
    return () => {
      live = false;
    };
  }, [path]);
  if (!path) return null;
  const hit = cachedPhotoUrl(path);
  if (hit !== undefined) return hit;
  return state?.path === path ? state.url : null;
}

/** Shrinks a photo in the browser to roughly 150 KB (max 1080 px) before upload. */
export async function shrinkImage(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1080 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  for (const quality of [0.82, 0.7, 0.6]) {
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", quality));
    if (blob && (blob.size <= 180_000 || quality === 0.6)) return blob;
  }
  throw new Error("Couldn't read that photo. Try a JPG or PNG.");
}

export async function uploadPhoto(userId: string, file: File): Promise<string> {
  const blob = await shrinkImage(file);
  const path = `${userId}/${crypto.randomUUID()}.jpg`;
  const { error } = await getSupabase()
    .storage.from("profile-photos")
    .upload(path, blob, { contentType: "image/jpeg", upsert: false });
  if (error) throw error;
  return path;
}

export async function removePhoto(path: string) {
  await getSupabase().storage.from("profile-photos").remove([path]);
}

/**
 * Deletes the account and everything in it: photos first (files can only be
 * removed through Storage), then the database rows and the login itself.
 */
export async function deleteMyAccount(userId: string) {
  const sb = getSupabase();
  const { data: files } = await sb.storage.from("profile-photos").list(userId, { limit: 100 });
  if (files?.length) {
    const { error } = await sb.storage.from("profile-photos").remove(files.map((f) => `${userId}/${f.name}`));
    if (error) throw error;
  }
  const { error } = await sb.rpc("delete_my_account");
  if (error) throw error;
  await sb.auth.signOut({ scope: "local" }).catch(() => {});
}

// Labels shared by the profile steps, cards and filters.
export const GENDER_LABEL: Record<Gender, string> = {
  woman: "Woman",
  man: "Man",
  "non-binary": "Non-binary",
  "prefer-not": "Prefer not to say",
};

/** The budget slider tops out here; a saved maximum at or above it means "no upper limit". */
export const BUDGET_TOP = 35000;

/** "₹12–18k", or "₹12k+" when the maximum is the slider's top ("35k+"). */
export function formatBudget(min: number | null, max: number | null) {
  if (min == null || max == null) return null;
  const k = (n: number) => `${Math.round(n / 100) / 10}`;
  if (max >= BUDGET_TOP) return `₹${k(min)}k+`;
  return `₹${k(min)}–${k(max)}k`;
}

const ordinal = (n: number) =>
  n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th");
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "16th Feb, 2026". Missing or impossible dates (e.g. year 3 typed by mistake) read "Flexible". */
export function formatMoveIn(d: string | null) {
  if (!d) return "Flexible";
  // A plain date ("2027-02-15") is read as local time so it never slips a day.
  const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(d) ? `${d}T00:00:00` : d);
  if (Number.isNaN(date.getTime())) return "Flexible";
  const y = date.getFullYear();
  if (y < 2020 || y > 2100) return "Flexible";
  const day = date.getDate();
  return `${day}${ordinal(day)} ${MONTHS[date.getMonth()]}, ${y}`;
}

/** Move-in dates members can pick: today up to two years ahead (YYYY-MM-DD). */
export function moveInRange() {
  const iso = (dt: Date) =>
    `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
  const now = new Date();
  const later = new Date(now);
  later.setFullYear(now.getFullYear() + 2);
  return { min: iso(now), max: iso(later) };
}

// Plain-English labels for the "Why you match" card. The database sends short
// codes like "Different kitchens"; these read better to members.
const REASON_LABELS: Record<string, string> = {
  "Different hours": "Different sleep times",
  "Same bedtime": "Similar bedtimes",
  "Different kitchens": "Different food habits",
  "Different standards": "Different tidiness levels",
  "Spotless, both": "Both very tidy",
  "Tidy enough, both": "Both fairly tidy",
  "Relaxed, both": "Both relaxed about tidiness",
  "Same comfort level": "Same comfort with guests",
};

export function reasonLabel(r: MatchReason) {
  if (r.note === "Close enough") {
    return r.topic === "Food" ? "Mostly compatible diets" : r.topic === "Cleanliness" ? "Similar tidiness" : "Close bedtimes";
  }
  // "She prefers fewer" → "She prefers fewer guests"
  if (r.topic === "Guests" && /(fewer|more)$/.test(r.note)) return `${r.note} guests`;
  return REASON_LABELS[r.note] ?? r.note;
}

export const RELATIONSHIP_LABEL: Record<Relationship, string> = {
  single: "Single",
  relationship: "In a relationship",
  married: "Married",
};

// Each lifestyle answer in words, as on profile step 2. Used for "Why you match".
export const ANSWER_LABELS: Record<keyof Lifestyle, Record<string, string>> = {
  sleep: { early: "Before 11 pm", late: "11 pm – 1 am", night: "After 1 am" },
  cleanliness: { "very-tidy": "Spotless", tidy: "Tidy enough", relaxed: "Relaxed" },
  food: { veg: "Vegetarian", egg: "Eggetarian", "non-veg": "Non-vegetarian", vegan: "Vegan" },
  guests: { rarely: "Rarely", weekends: "Weekends", often: "Often" },
  smoking: { no: "No", outside: "Outside only", yes: "Yes" },
  drinking: { no: "No", occasionally: "Occasionally", regularly: "Regularly" },
  pets: { love: "Love them", allergic: "Allergic", have: "Have one", none: "Don't have" },
};

const TOPIC_KEY: Record<string, keyof Lifestyle> = {
  "Sleep schedule": "sleep",
  Food: "food",
  Cleanliness: "cleanliness",
  Guests: "guests",
  Smoking: "smoking",
  Drinking: "drinking",
  Pets: "pets",
};

/** The other person's own answer for a "Why you match" row, e.g. "Before 11 pm" or "₹14,000 – ₹18,000". */
export function reasonAnswer(r: MatchReason): string {
  if (!r.answer) return reasonLabel(r);
  if (r.topic === "Budget") {
    const [lo, hi] = r.answer.split("-").map(Number);
    if (!Number.isFinite(lo) || !Number.isFinite(hi)) return reasonLabel(r);
    const f = (n: number) => `₹${n.toLocaleString("en-IN")}`;
    return hi >= 100000 ? `${f(lo)}+` : `${f(lo)} – ${f(hi)}`;
  }
  const key = TOPIC_KEY[r.topic];
  return (key && ANSWER_LABELS[key][r.answer]) || reasonLabel(r);
}

// ─── Notifications (bell, pop-ups) ───────────────────────────
export type NotificationRow = {
  id: number;
  kind: "hi" | "liked" | "match";
  created_at: string;
  read_at: string | null;
  match_id: number | null;
  actor_id: string;
  actor_name: string | null;
  actor_photo: string | null;
  actor_occupation: string | null;
  actor_neighbourhood: string | null;
  score: number | null;
  i_said_hi: boolean;
};

export async function fetchNotifications(): Promise<NotificationRow[]> {
  const { data, error } = await getSupabase().rpc("my_notifications");
  if (error) throw error;
  return (data ?? []) as NotificationRow[];
}

export async function markNotificationsRead(ids?: number[]) {
  await getSupabase().rpc("mark_notifications_read", { ids: ids ?? null });
}

/** "2 min", "1 h", "Yesterday", "Tue", "3 Dec". */
export function timeAgo(iso: string) {
  const d = new Date(iso);
  const mins = Math.max(0, Math.round((Date.now() - d.getTime()) / 60000));
  if (mins < 1) return "now";
  if (mins < 60) return `${mins} min`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} h`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "Yesterday";
  if (days < 7) return d.toLocaleDateString("en-IN", { weekday: "short" });
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

// ─── Account: deactivate / reactivate ────────────────────────
export async function deactivateAccount() {
  const { error } = await getSupabase().rpc("deactivate_account");
  if (error) throw error;
}

export async function reactivateAccount() {
  const { error } = await getSupabase().rpc("reactivate_account");
  if (error) throw error;
}

// ─── Plan a visit: sent as a chat message, shown as a card ───
export const VISIT_PREFIX = "📅 Visit proposal · ";
export const VISIT_OK_PREFIX = "✅ Visit confirmed · ";

export function parseVisit(body: string): { kind: "proposal" | "confirmed"; when: string; note: string } | null {
  for (const [prefix, kind] of [[VISIT_PREFIX, "proposal"], [VISIT_OK_PREFIX, "confirmed"]] as const) {
    if (body.startsWith(prefix)) {
      const [when, ...rest] = body.slice(prefix.length).split("\n");
      return { kind, when: when.trim(), note: rest.join("\n").trim() };
    }
  }
  return null;
}

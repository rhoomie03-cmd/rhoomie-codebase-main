"use client";

import { useEffect, useState } from "react";
import { getSupabase } from "./supabase/client";

// "Find a roommate" path: profile steps, Discover, matches and 1:1 chat.
// The match score and tags are worked out by the database
// (supabase/migrations/20261207120000_roommate_matching.sql), so nobody's
// private answers ever reach another person's browser.

export type Gender = "woman" | "man" | "non-binary" | "prefer-not";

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
};

export type Lifestyle = {
  sleep: "early" | "late" | "night";
  food: "veg" | "egg" | "non-veg" | "vegan";
  guests: "rarely" | "weekends" | "often";
  cleanliness: "very-tidy" | "tidy" | "relaxed";
  smoking: "no" | "outside" | "yes";
  drinking: "no" | "occasionally" | "socially";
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
};

export type MatchReason = { topic: string; fit: number; note: string; good: boolean };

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

export type DiscoverFilters = {
  gender?: "woman" | "man";
  areas?: string[];
  drinking?: "no" | "occasionally";
  early?: boolean;
  veg?: boolean;
  nonsmoker?: boolean;
  pets?: boolean;
};

const PROFILE_COLS =
  "id,full_name,city_slug,age,gender,occupation,neighbourhood,bio,interests,photo_paths,is_live," +
  "looking_for,place_bhk,place_rent,place_furnished,place_available";

export async function fetchFullProfile(userId: string): Promise<MyProfile | null> {
  const { data, error } = await getSupabase()
    .from("profiles")
    .select(PROFILE_COLS)
    .eq("id", userId)
    .maybeSingle();
  if (error) throw error;
  return data as MyProfile | null;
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
  if (!p.full_name || !p.age || !p.gender || !p.city_slug || !p.looking_for) return 1;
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
    f_pets: !!filters.pets,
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

/** Heart / Save. Returns the new saved state. */
export async function setSaved(id: string, save: boolean): Promise<boolean> {
  const sb = getSupabase();
  const { error } = save
    ? await sb.from("saves").insert({ saved_id: id })
    : await sb.from("saves").delete().eq("saved_id", id);
  if (error && !/duplicate/i.test(error.message)) throw error;
  return save;
}

/** Popular neighbourhoods per city, shown as chips in step 3 and on Discover. */
export const CITY_AREAS: Record<string, string[]> = {
  bangalore: ["Koramangala", "HSR Layout", "Indiranagar", "BTM Layout", "Jayanagar", "Whitefield", "Bellandur", "Marathahalli"],
  hyderabad: ["Gachibowli", "Madhapur", "Hitech City", "Kondapur", "Banjara Hills", "Jubilee Hills", "Kukatpally"],
  pune: ["Koregaon Park", "Viman Nagar", "Baner", "Hinjewadi", "Kharadi", "Aundh", "Wakad"],
  "delhi-ncr": ["Gurugram Sector 43", "DLF Phase 3", "Hauz Khas", "Saket", "Noida Sector 62", "Lajpat Nagar", "Indirapuram"],
  mumbai: ["Andheri West", "Bandra West", "Powai", "Lower Parel", "Goregaon", "Malad"],
  chennai: ["Adyar", "Velachery", "OMR", "T. Nagar", "Anna Nagar", "Nungambakkam"],
};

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

export function formatBudget(min: number | null, max: number | null) {
  if (min == null || max == null) return null;
  const k = (n: number) => `${Math.round(n / 100) / 10}`;
  return `₹${k(min)}–${k(max)}k`;
}

/** "15 Feb", or "15 Feb 2028" when it isn't this year. */
export function formatMoveIn(d: string | null) {
  if (!d) return "Flexible";
  // A plain date ("2027-02-15") is read as local time so it never slips a day.
  const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(d) ? `${d}T00:00:00` : d);
  if (Number.isNaN(date.getTime())) return "Flexible";
  const sameYear = date.getFullYear() === new Date().getFullYear();
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short", ...(sameYear ? {} : { year: "numeric" }) });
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

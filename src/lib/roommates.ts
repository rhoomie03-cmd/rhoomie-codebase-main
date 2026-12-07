"use client";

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
};

export type Lifestyle = {
  sleep: "early" | "night" | "flexible";
  food: "veg" | "egg" | "non-veg";
  guests: "rarely" | "sometimes" | "often";
  cleanliness: "relaxed" | "tidy" | "very-tidy";
  smoking: "no" | "outside" | "yes";
  drinking: "no" | "socially" | "yes";
  pets: "no" | "ok" | "have";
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
};

export type RoommateDetail = Omit<RoommateCard, "photo_path"> & {
  bio: string | null;
  interests: string[];
  photo_paths: string[];
  areas: string[] | null;
  room_type: Preferences["room_type"] | null;
};

export type MatchRow = {
  match_id: number;
  other_id: string;
  other_name: string | null;
  other_photo: string | null;
  score: number | null;
  matched_at: string;
  last_body: string | null;
  last_at: string | null;
  last_from_me: boolean | null;
};

export type DirectMessage = {
  id: number;
  match_id: number;
  sender_id: string;
  body: string;
  hidden: boolean;
  created_at: string;
};

export type DiscoverFilters = {
  gender?: Gender;
  budgetMax?: number;
  food?: Lifestyle["food"];
  smoking?: Lifestyle["smoking"];
  sleep?: Lifestyle["sleep"];
};

const PROFILE_COLS =
  "id,full_name,city_slug,age,gender,occupation,neighbourhood,bio,interests,photo_paths,is_live";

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
  if (!p.full_name || !p.age || !p.gender || !p.city_slug) return 1;
  if (!lifestyle) return 2;
  if (!prefs) return 3;
  if (!p.is_live) return 4;
  return "done";
}

export async function discover(filters: DiscoverFilters, offset = 0): Promise<RoommateCard[]> {
  const { data, error } = await getSupabase().rpc("discover_roommates", {
    f_gender: filters.gender ?? null,
    f_budget_max: filters.budgetMax ?? null,
    f_food: filters.food ?? null,
    f_smoking: filters.smoking ?? null,
    f_sleep: filters.sleep ?? null,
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

export function photoUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  return getSupabase().storage.from("profile-photos").getPublicUrl(path).data.publicUrl;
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

// Labels shared by the profile steps, cards and filters.
export const GENDER_LABEL: Record<Gender, string> = {
  woman: "Woman",
  man: "Man",
  "non-binary": "Non-binary",
  "prefer-not": "Prefer not to say",
};

export function formatBudget(min: number | null, max: number | null) {
  if (min == null || max == null) return null;
  const k = (n: number) => (n >= 1000 ? `${Math.round(n / 100) / 10}k` : `${n}`);
  return `₹${k(min)}–${k(max)}`;
}

export function formatMoveIn(d: string | null) {
  if (!d) return "Flexible";
  return new Date(d).toLocaleDateString("en-IN", { month: "short", year: "numeric" });
}

"use client";

import { getSupabase } from "./supabase/client";
import type { City, ChatMessage, Profile } from "./types";

export const PAGE_SIZE = 50;

export async function fetchActiveCities(): Promise<City[]> {
  const { data, error } = await getSupabase()
    .from("cities")
    .select("slug,name,active,sort_order")
    .eq("active", true)
    .order("sort_order");
  if (error) throw error;
  return data ?? [];
}

/** Names of cities that exist but are switched off ("coming soon"). */
export async function fetchComingSoonCities(): Promise<string[]> {
  const { data, error } = await getSupabase()
    .from("cities")
    .select("name")
    .eq("active", false)
    .order("sort_order");
  if (error) throw error;
  return (data ?? []).map((c) => c.name);
}

export async function fetchMyProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await getSupabase()
    .from("profiles")
    .select("id,full_name,city_slug")
    .eq("id", userId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

/** Newest `PAGE_SIZE` messages older than `before` (or the latest ones), returned oldest → newest. */
export async function fetchMessages(city: string, before?: string): Promise<ChatMessage[]> {
  let q = getSupabase()
    .from("chat_messages")
    .select("id,city_slug,user_id,sender_name,body,hidden,created_at")
    .eq("city_slug", city)
    .eq("hidden", false)
    .order("created_at", { ascending: false })
    .limit(PAGE_SIZE);
  if (before) q = q.lt("created_at", before);
  const { data, error } = await q;
  if (error) throw error;
  return (data ?? []).reverse();
}

export async function fetchLastMessage(city: string): Promise<ChatMessage | null> {
  const { data } = await getSupabase()
    .from("chat_messages")
    .select("id,city_slug,user_id,sender_name,body,hidden,created_at")
    .eq("city_slug", city)
    .eq("hidden", false)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return data;
}

export function formatTime(iso: string) {
  const d = new Date(iso);
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  if (sameDay) return d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: false });
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
  const diffDays = (now.getTime() - d.getTime()) / 86400000;
  if (diffDays < 7) return d.toLocaleDateString("en-IN", { weekday: "short" });
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

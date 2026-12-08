"use client";

import { getSupabase } from "./supabase/client";
import type { City, ChatMessage, Profile, SubRoom } from "./types";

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

/**
 * Rooms inside cities, grouped by city. If the sub-rooms SQL hasn't been run yet
 * this returns nothing, and every city shows as one room like before.
 */
export async function fetchSubRooms(): Promise<Record<string, SubRoom[]>> {
  const { data, error } = await getSupabase()
    .from("city_sub_rooms")
    .select("city_slug,slug,name,sort_order")
    .order("sort_order");
  if (error || !data) return {};
  const byCity: Record<string, SubRoom[]> = {};
  for (const r of data) (byCity[r.city_slug] ??= []).push(r);
  return byCity;
}

/** A city's room key: the city-wide room is "general". */
export const GENERAL_ROOM = "general";

export async function fetchMyProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await getSupabase()
    .from("profiles")
    .select("id,full_name,city_slug")
    .eq("id", userId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export const MESSAGE_COLUMNS = "id,city_slug,user_id,sender_name,body,hidden,created_at";

/**
 * Newest `PAGE_SIZE` messages older than `before` (or the latest ones), returned oldest → newest.
 * `room` is only passed for cities that have rooms inside them.
 */
export async function fetchMessages(city: string, before?: string, room?: string): Promise<ChatMessage[]> {
  let q = getSupabase()
    .from("chat_messages")
    .select(MESSAGE_COLUMNS)
    .eq("city_slug", city)
    .eq("hidden", false)
    .order("created_at", { ascending: false })
    .limit(PAGE_SIZE);
  if (room) q = q.eq("room", room);
  if (before) q = q.lt("created_at", before);
  const { data, error } = await q;
  if (error) throw error;
  return (data ?? []).reverse();
}

/** Latest message in a city (any room), or in one room of it when `room` is given. */
export async function fetchLastMessage(city: string, room?: string): Promise<ChatMessage | null> {
  let q = getSupabase()
    .from("chat_messages")
    .select(MESSAGE_COLUMNS)
    .eq("city_slug", city)
    .eq("hidden", false);
  if (room) q = q.eq("room", room);
  const { data } = await q.order("created_at", { ascending: false }).limit(1).maybeSingle();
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

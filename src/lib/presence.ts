"use client";

import { useEffect, useState } from "react";
import { getSupabase } from "./supabase/client";

// "Online now" in chat. Every logged-in member announces themselves on their own
// presence channel (online:<their id>) while a Rhoomie tab is open; a chat listens
// on the other person's channel. Nothing is stored.

export function useAnnounceOnline(userId: string | null | undefined) {
  useEffect(() => {
    if (!userId) return;
    const supabase = getSupabase();
    const channel = supabase.channel(`online:${userId}`, { config: { presence: { key: userId } } });
    channel.subscribe((status) => {
      if (status === "SUBSCRIBED") channel.track({ at: Date.now() }).catch(() => {});
    });
    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId]);
}

export function useIsOnline(userId: string | null | undefined) {
  const [online, setOnline] = useState(false);
  useEffect(() => {
    if (!userId) return;
    const supabase = getSupabase();
    // A different key, so listening never counts as "them" being online.
    const channel = supabase.channel(`online:${userId}`, { config: { presence: { key: `watch-${crypto.randomUUID()}` } } });
    channel
      .on("presence", { event: "sync" }, () => {
        setOnline(Object.keys(channel.presenceState()).includes(userId));
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
      setOnline(false);
    };
  }, [userId]);
  return online;
}

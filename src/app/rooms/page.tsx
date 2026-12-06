"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useRooms } from "@/components/rooms/RoomsContext";

// /rooms: on phones and tablets this shows the list of city rooms (from the layout).
// On desktop, where the list is always visible, jump straight into your own city.
export default function RoomsIndex() {
  const { profile } = useRooms();
  const router = useRouter();
  useEffect(() => {
    if (window.matchMedia("(min-width: 1024px)").matches && profile.city_slug) {
      router.replace(`/rooms/${profile.city_slug}`);
    }
  }, [profile.city_slug, router]);
  return null;
}

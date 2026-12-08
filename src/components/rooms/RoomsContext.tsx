"use client";

import { createContext, useContext } from "react";
import type { Session } from "@supabase/supabase-js";
import type { City, Profile, SubRoom } from "@/lib/types";

export type RoomsState = {
  session: Session;
  profile: Profile;
  cities: City[];
  /** Rooms inside each city, keyed by city slug. Cities without any are a single room. */
  subRooms: Record<string, SubRoom[]>;
};

export const RoomsCtx = createContext<RoomsState | null>(null);

export function useRooms() {
  const v = useContext(RoomsCtx);
  if (!v) throw new Error("useRooms must be used inside the rooms layout");
  return v;
}

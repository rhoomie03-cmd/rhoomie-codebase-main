"use client";

import { createContext, useContext } from "react";
import type { Session } from "@supabase/supabase-js";
import type { City, Profile } from "@/lib/types";

export type RoomsState = {
  session: Session;
  profile: Profile;
  cities: City[];
};

export const RoomsCtx = createContext<RoomsState | null>(null);

export function useRooms() {
  const v = useContext(RoomsCtx);
  if (!v) throw new Error("useRooms must be used inside the rooms layout");
  return v;
}

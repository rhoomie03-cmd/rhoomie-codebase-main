"use client";

import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { AppHeader } from "@/components/rooms/AppHeader";
import { Spinner } from "@/components/Button";
import { Alert } from "@/components/Alert";
import { fetchActiveCities } from "@/lib/rooms";
import { fetchFullProfile, type MyProfile } from "@/lib/roommates";
import { useSession } from "@/lib/useSession";
import type { City } from "@/lib/types";

// Logged-in pages outside the city rooms (Home, profile steps, Discover, Messages).
// Sends logged-out visitors to /login and people without a city to /choose-city.
export type MemberState = {
  session: Session;
  profile: MyProfile;
  cities: City[];
  refresh: () => Promise<void>;
};

const MemberCtx = createContext<MemberState | null>(null);

export function useMember() {
  const v = useContext(MemberCtx);
  if (!v) throw new Error("useMember must be used inside MemberShell");
  return v;
}

export function MemberShell({ children, fill = false }: { children: ReactNode; fill?: boolean }) {
  const session = useSession();
  const router = useRouter();
  const [profile, setProfile] = useState<MyProfile | null>(null);
  const [cities, setCities] = useState<City[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!session) return;
    const [c, p] = await Promise.all([fetchActiveCities(), fetchFullProfile(session.user.id)]);
    if (!p?.city_slug) {
      router.replace(`/choose-city?next=${encodeURIComponent(window.location.pathname)}`);
      return;
    }
    setCities(c);
    setProfile(p);
  }, [session, router]);

  useEffect(() => {
    if (session === null) {
      router.replace("/login");
      return;
    }
    if (!session) return;
    let alive = true;
    Promise.all([fetchActiveCities(), fetchFullProfile(session.user.id)])
      .then(([c, p]) => {
        if (!alive) return;
        if (!p?.city_slug) {
          router.replace(`/choose-city?next=${encodeURIComponent(window.location.pathname)}`);
          return;
        }
        setCities(c);
        setProfile(p);
      })
      .catch((e) => alive && setError(e.message));
    return () => {
      alive = false;
    };
  }, [session, router]);

  if (error) {
    return (
      <div className="m-auto max-w-md p-6">
        <Alert tone="error">{error}</Alert>
      </div>
    );
  }
  if (!session || !profile) {
    return (
      <div className="m-auto p-10 text-teal">
        <Spinner className="size-6" />
      </div>
    );
  }

  return (
    <MemberCtx.Provider value={{ session, profile, cities, refresh: load }}>
      <div className={`flex flex-col ${fill ? "h-dvh" : "min-h-dvh"}`}>
        <AppHeader name={profile.full_name ?? "You"} />
        <div className={`flex flex-1 flex-col ${fill ? "min-h-0" : ""}`}>{children}</div>
      </div>
    </MemberCtx.Provider>
  );
}

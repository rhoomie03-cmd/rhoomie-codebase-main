"use client";

import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import Link from "next/link";
import { AppHeader } from "@/components/rooms/AppHeader";
import { NotificationsProvider } from "@/components/app/Notifications";
import { Icon } from "@/components/Icon";
import { Logo } from "@/components/Logo";
import { Spinner } from "@/components/Button";
import { LoadError } from "@/components/LoadError";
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

export function MemberShell({
  children,
  fill = false,
  flow = false,
}: {
  children: ReactNode;
  fill?: boolean;
  /** Onboarding screens (profile steps): the logo, "Progress saved" and "Go to Discover", as in Figma. */
  flow?: boolean;
}) {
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
        // A deactivated (paused) account sees only the "Your account is paused" screen.
        if (p.deactivated_at) {
          router.replace("/paused");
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

  if (error) return <LoadError error={error} />;
  if (!session || !profile) {
    return (
      <div className="m-auto p-10 text-teal">
        <Spinner className="size-6" />
      </div>
    );
  }

  return (
    <MemberCtx.Provider value={{ session, profile, cities, refresh: load }}>
      <NotificationsProvider userId={session.user.id}>
        <div className={`flex flex-col ${fill ? "h-dvh" : "min-h-dvh"}`}>
          {flow ? (
            // Every step saves as you go, so leaving keeps your progress and you stay signed in.
            <header className="flex h-16 shrink-0 items-center justify-between gap-3 px-5 md:h-20 md:px-10 xl:px-20">
              <Logo href="/roommates" size="sm" />
              <div className="flex items-center gap-3 md:gap-4">
                <span className="hidden items-center gap-1.5 text-body-s text-muted sm:inline-flex">
                  <Icon name="check" size={16} /> Progress saved
                </span>
                <Link
                  href="/roommates"
                  className="inline-flex items-center gap-1.5 rounded-field border-[1.5px] border-teal px-4 py-2 text-label-m font-bold text-teal hover:bg-mist"
                >
                  Go to Discover <Icon name="arrow" size={16} />
                </Link>
              </div>
            </header>
          ) : (
            <AppHeader
              name={profile.full_name ?? "You"}
              photo={profile.photo_paths?.[0]}
              email={session.user.email}
              phone={session.user.phone}
            />
          )}
          <div className={`flex flex-1 flex-col ${fill ? "min-h-0" : ""}`}>{children}</div>
        </div>
      </NotificationsProvider>
    </MemberCtx.Provider>
  );
}

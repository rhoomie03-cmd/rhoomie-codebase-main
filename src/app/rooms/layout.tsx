"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { AppHeader } from "@/components/rooms/AppHeader";
import { NotificationsProvider } from "@/components/app/Notifications";
import { RoomList } from "@/components/rooms/RoomList";
import { RoomsCtx, type RoomsState } from "@/components/rooms/RoomsContext";
import { Spinner } from "@/components/Button";
import { LoadError } from "@/components/LoadError";
import { fetchActiveCities, fetchMyProfile, fetchSubRooms } from "@/lib/rooms";
import { useSession } from "@/lib/useSession";

// Logged-in area. Desktop: list of city rooms on the left, chat on the right
// (Figma "D · Chat"). Mobile/tablet: list and chat are separate screens
// (Figma "M · Messages" and "M · Chat").
export default function RoomsLayout({ children }: { children: ReactNode }) {
  const session = useSession();
  const router = useRouter();
  const pathname = usePathname();
  const [state, setState] = useState<RoomsState | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (session === null) {
      router.replace("/login");
      return;
    }
    if (!session) return;
    Promise.all([fetchActiveCities(), fetchMyProfile(session.user.id), fetchSubRooms()])
      .then(([cities, profile, subRooms]) => {
        if (!profile?.city_slug) {
          router.replace("/choose-city?next=/rooms");
          return;
        }
        setState({ session, profile, cities, subRooms });
      })
      .catch((e) => setError(e.message));
  }, [session, router]);

  if (error) return <LoadError error={error} />;
  if (!state) {
    return (
      <div className="m-auto p-10 text-teal">
        <Spinner className="size-6" />
      </div>
    );
  }

  const [, , current, currentRoom] = pathname.split("/");
  const onList = !current;

  return (
    <RoomsCtx.Provider value={state}>
      <NotificationsProvider userId={state.session.user.id}>
      <div className="flex h-dvh flex-col">
        <AppHeader name={state.profile.full_name ?? "You"} email={state.session.user.email} phone={state.session.user.phone} />
        <div className="flex min-h-0 flex-1">
          <aside
            className={`${onList ? "flex" : "hidden"} w-full shrink-0 flex-col overflow-y-auto border-line bg-bg lg:flex lg:w-[380px] lg:border-r`}
          >
            <RoomList
              cities={state.cities}
              subRooms={state.subRooms}
              current={current}
              currentRoom={currentRoom}
              homeCity={state.profile.city_slug}
            />
          </aside>
          <section className={`${onList ? "hidden lg:flex" : "flex"} min-w-0 flex-1 flex-col`}>
            {children}
          </section>
        </div>
      </div>
      </NotificationsProvider>
    </RoomsCtx.Provider>
  );
}

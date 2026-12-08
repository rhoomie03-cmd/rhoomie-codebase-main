"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AuthHeading, AuthShell } from "@/components/AuthShell";
import { Button } from "@/components/Button";
import { Alert } from "@/components/Alert";
import { Icon } from "@/components/Icon";
import { getSupabase } from "@/lib/supabase/client";
import { fetchActiveCities, fetchComingSoonCities, fetchMyProfile } from "@/lib/rooms";
import { useSession } from "@/lib/useSession";
import type { City } from "@/lib/types";
import { friendly, safeCall } from "@/lib/safe";

export default function ChooseCityPage() {
  const router = useRouter();
  const session = useSession();
  const [cities, setCities] = useState<City[]>([]);
  const [soon, setSoon] = useState<string[]>([]);
  const [picked, setPicked] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (session === null) router.replace("/login");
    if (!session) return;
    Promise.all([fetchActiveCities(), fetchMyProfile(session.user.id), fetchComingSoonCities()])
      .then(([c, p, s]) => {
        setCities(c);
        setSoon(s);
        if (p?.city_slug) setPicked(p.city_slug);
      })
      .catch((e) => setError(friendly(e.message)));
  }, [session, router]);

  async function save() {
    if (!session || !picked) return;
    setBusy(true);
    const { error } = await safeCall(() =>
      getSupabase().from("profiles").update({ city_slug: picked }).eq("id", session.user.id),
    );
    setBusy(false);
    if (error) {
      setError(error);
      return;
    }
    // Back to where they came from (e.g. the rooms' "Change my city"), else the Home choice.
    const next = new URLSearchParams(window.location.search).get("next");
    router.replace(next && next.startsWith("/") && !next.startsWith("//") ? next : "/home");
  }

  return (
    <AuthShell>
      <AuthHeading
        title="Which city are you moving in?"
        subtitle="You'll post in this city's room. You can read every city's room."
      />
      {error ? <Alert tone="error">{error}</Alert> : null}
      <div className="flex flex-wrap gap-3" role="radiogroup" aria-label="City">
        {cities.map((c) => {
          const on = picked === c.slug;
          return (
            <button
              key={c.slug}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => setPicked(c.slug)}
              className={[
                "inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-label-m font-semibold transition-colors",
                on ? "bg-teal text-on-dark" : "border border-line-strong bg-bg text-ink hover:border-teal",
              ].join(" ")}
            >
              {on ? <Icon name="check" size={18} /> : <Icon name="pin" size={18} className="text-muted" />}
              {c.name}
            </button>
          );
        })}
      </div>
      {soon.length ? (
        <p className="text-body-s text-muted">
          {soon.length === 1 ? soon[0] : `${soon.slice(0, -1).join(", ")} and ${soon[soon.length - 1]}`}{" "}
          {soon.length === 1 ? "is" : "are"} coming soon.
        </p>
      ) : null}
      <Button full onClick={save} disabled={!picked} loading={busy}>
        Join the room
      </Button>
    </AuthShell>
  );
}

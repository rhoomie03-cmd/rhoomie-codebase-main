"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AuthHeading, AuthShell } from "@/components/AuthShell";
import { Button } from "@/components/Button";
import { Alert } from "@/components/Alert";
import { Icon } from "@/components/Icon";
import { getSupabase } from "@/lib/supabase/client";
import { fetchActiveCities, fetchMyProfile } from "@/lib/rooms";
import { useSession } from "@/lib/useSession";
import type { City } from "@/lib/types";
import { safeCall } from "@/lib/safe";

export default function ChooseCityPage() {
  const router = useRouter();
  const session = useSession();
  const [cities, setCities] = useState<City[]>([]);
  const [picked, setPicked] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (session === null) router.replace("/login");
    if (!session) return;
    Promise.all([fetchActiveCities(), fetchMyProfile(session.user.id)])
      .then(([c, p]) => {
        setCities(c);
        if (p?.city_slug) setPicked(p.city_slug);
      })
      .catch((e) => setError(e.message));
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
    router.replace(`/rooms/${picked}`);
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
      <p className="text-body-s text-muted">Mumbai and Chennai are coming soon.</p>
      <Button full onClick={save} disabled={!picked} loading={busy}>
        Join the room
      </Button>
    </AuthShell>
  );
}

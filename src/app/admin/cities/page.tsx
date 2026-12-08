"use client";

import { useCallback, useEffect, useState } from "react";
import { Alert, useToast } from "@/components/Alert";
import { Spinner } from "@/components/Button";
import { fetchStats, setCityActive, type CityStat } from "@/lib/admin";
import { friendly } from "@/lib/safe";

// Switch each city's chatroom on or off.
export default function AdminCities() {
  const toast = useToast();
  const [cities, setCities] = useState<CityStat[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(() => {
    fetchStats()
      .then((s) => setCities(s.cities))
      .catch((e) => setError(friendly(e.message)));
  }, []);

  useEffect(load, [load]);

  async function toggle(c: CityStat) {
    const next = !c.active;
    if (
      !next &&
      !confirm(
        `Turn off ${c.name}? Its room disappears for everyone and its ${c.members} members can't post until you turn it back on. Nothing is deleted.`,
      )
    )
      return;
    setBusy(c.slug);
    try {
      await setCityActive(c.slug, next);
      toast(`${c.name} is now ${next ? "on" : "off"}.`, "success");
      load();
    } catch (e) {
      toast(friendly((e as Error).message), "error");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-h2 font-bold text-ink">Cities</h1>
        <p className="mt-1 text-body-s text-muted">
          A city that is on shows its chatroom and appears when people pick their city. Turning one off hides it but
          keeps all its messages.
        </p>
      </div>
      {error ? <Alert tone="error">{error}</Alert> : null}
      {cities === null && !error ? (
        <div className="p-10 text-center text-teal">
          <Spinner className="size-6" />
        </div>
      ) : (
        <ul className="flex flex-col divide-y divide-line rounded-card bg-bg shadow-e1">
          {cities?.map((c) => (
            <li key={c.slug} className="flex items-center gap-4 px-5 py-4">
              <div className="flex-1">
                <div className="text-body-m font-semibold text-ink">{c.name}</div>
                <div className="text-label-s text-muted">
                  {c.members} members · {c.messages} messages
                </div>
              </div>
              <span className={`text-label-s font-semibold ${c.active ? "text-success" : "text-muted"}`}>
                {c.active ? "On" : "Off"}
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={c.active}
                aria-label={`${c.name} chatroom`}
                disabled={busy !== null}
                onClick={() => toggle(c)}
                className={`relative h-7 w-12 shrink-0 rounded-full transition-colors disabled:opacity-60 ${
                  c.active ? "bg-teal" : "bg-line-strong"
                }`}
              >
                {busy === c.slug ? (
                  <Spinner className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-on-dark" />
                ) : (
                  <span
                    className={`absolute top-1 size-5 rounded-full bg-bg shadow-e1 transition-all ${
                      c.active ? "left-6" : "left-1"
                    }`}
                  />
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

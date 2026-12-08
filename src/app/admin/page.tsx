"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Alert } from "@/components/Alert";
import { Spinner } from "@/components/Button";
import { fetchStats, type AdminStats } from "@/lib/admin";
import { friendly } from "@/lib/safe";

// Overview: headline numbers, sign-ups per day and activity per city.
export default function AdminOverview() {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchStats()
      .then(setStats)
      .catch((e) => setError(friendly(e.message)));
  }, []);

  if (error) return <Alert tone="error">{error}</Alert>;
  if (!stats) {
    return (
      <div className="p-10 text-center text-teal">
        <Spinner className="size-6" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-h2 font-bold text-ink">Overview</h1>

      {stats.open_reports > 0 ? (
        <Link href="/admin/reports" className="block">
          <Alert tone="error">
            {stats.open_reports} open {stats.open_reports === 1 ? "report needs" : "reports need"} a look. Open the
            queue →
          </Alert>
        </Link>
      ) : null}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Tile label="Members" value={stats.total_users} sub={`${stats.banned_users} banned`} />
        <Tile label="New today" value={stats.signups_today} sub={`${stats.signups_7d} in 7 days`} />
        <Tile label="New in 30 days" value={stats.signups_30d} />
        <Tile label="Messages, 7 days" value={stats.messages_7d} sub={`${stats.total_messages} all time`} />
      </div>

      <SignupChart days={stats.signups_by_day} />
      <CityTable stats={stats} />
    </div>
  );
}

function Tile({ label, value, sub }: { label: string; value: number; sub?: string }) {
  return (
    <div className="flex flex-col gap-1 rounded-card bg-bg p-4 shadow-e1">
      <span className="text-label-s font-semibold text-muted">{label}</span>
      <span className="text-h2 font-bold text-ink tabular-nums">{value.toLocaleString("en-IN")}</span>
      {sub ? <span className="text-label-s text-muted">{sub}</span> : null}
    </div>
  );
}

function shortDay(iso: string) {
  return new Date(`${iso}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

function SignupChart({ days }: { days: AdminStats["signups_by_day"] }) {
  const peak = Math.max(0, ...days.map((d) => d.count));
  const max = Math.max(1, peak);
  const total = days.reduce((s, d) => s + d.count, 0);
  const [showTable, setShowTable] = useState(false);
  return (
    <section className="rounded-card bg-bg p-5 shadow-e1">
      <div className="mb-4 flex items-baseline justify-between gap-3">
        <h2 className="text-h4 font-bold text-ink">Sign-ups per day, last 30 days</h2>
        <button
          type="button"
          className="text-label-s font-semibold text-teal hover:underline"
          onClick={() => setShowTable((v) => !v)}
        >
          {showTable ? "Show chart" : "Show as table"}
        </button>
      </div>
      {showTable ? (
        <div className="max-h-72 overflow-y-auto">
          <table className="w-full text-body-s">
            <thead>
              <tr className="text-left text-muted">
                <th className="py-1 font-semibold">Day</th>
                <th className="py-1 text-right font-semibold">Sign-ups</th>
              </tr>
            </thead>
            <tbody>
              {[...days].reverse().map((d) => (
                <tr key={d.day} className="border-t border-line">
                  <td className="py-1.5 text-ink">{shortDay(d.day)}</td>
                  <td className="py-1.5 text-right tabular-nums text-ink">{d.count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <>
          <div className="flex h-40 items-end gap-[2px] border-b border-line-strong" role="img" aria-label={`${total} sign-ups in the last 30 days`}>
            {days.map((d) => (
              <div key={d.day} className="group relative flex h-full flex-1 items-end">
                <div
                  className="w-full rounded-t-[4px] bg-teal transition-colors group-hover:bg-teal-deep"
                  style={{ height: d.count ? `${(d.count / max) * 100}%` : "0" }}
                />
                <span className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 whitespace-nowrap rounded-field bg-ink px-2 py-1 text-label-s text-on-dark group-hover:block">
                  {shortDay(d.day)}: {d.count}
                </span>
              </div>
            ))}
          </div>
          <div className="mt-1.5 flex justify-between text-label-s text-muted">
            <span>{days[0] ? shortDay(days[0].day) : ""}</span>
            <span>Peak {peak} a day</span>
            <span>Today</span>
          </div>
        </>
      )}
    </section>
  );
}

function CityTable({ stats }: { stats: AdminStats }) {
  const max = Math.max(1, ...stats.cities.map((c) => c.messages_7d));
  return (
    <section className="rounded-card bg-bg p-5 shadow-e1">
      <h2 className="mb-3 text-h4 font-bold text-ink">Cities</h2>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[520px] text-body-s">
          <thead>
            <tr className="text-left text-muted">
              <th className="py-2 font-semibold">City</th>
              <th className="py-2 text-right font-semibold">Members</th>
              <th className="py-2 text-right font-semibold">Messages (all time)</th>
              <th className="w-[35%] py-2 pl-6 font-semibold">Messages, last 7 days</th>
            </tr>
          </thead>
          <tbody>
            {stats.cities.map((c) => (
              <tr key={c.slug} className="border-t border-line">
                <td className="py-2.5 font-semibold text-ink">
                  {c.name}
                  {!c.active ? <span className="ml-2 text-label-s font-normal text-muted">(off)</span> : null}
                </td>
                <td className="py-2.5 text-right tabular-nums text-ink">{c.members}</td>
                <td className="py-2.5 text-right tabular-nums text-ink">{c.messages}</td>
                <td className="py-2.5 pl-6">
                  <div className="flex items-center gap-2">
                    <div className="h-3 flex-1">
                      <div
                        className="h-full rounded-r-[4px] bg-teal"
                        style={{ width: `${(c.messages_7d / max) * 100}%` }}
                      />
                    </div>
                    <span className="w-10 text-right tabular-nums text-ink">{c.messages_7d}</span>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

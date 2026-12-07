"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Icon } from "@/components/Icon";
import { fetchLastMessage, formatTime } from "@/lib/rooms";
import type { ChatMessage, City } from "@/lib/types";

// Left pane: Figma "Conversation list", with one thread per city.
export function RoomList({
  cities,
  current,
  homeCity,
}: {
  cities: City[];
  current?: string;
  homeCity: string | null;
}) {
  const [last, setLast] = useState<Record<string, ChatMessage | null>>({});

  useEffect(() => {
    let alive = true;
    Promise.all(cities.map((c) => fetchLastMessage(c.slug).then((m) => [c.slug, m] as const))).then(
      (rows) => alive && setLast(Object.fromEntries(rows)),
    );
    return () => {
      alive = false;
    };
  }, [cities, current]);

  return (
    <div className="flex flex-col">
      <div className="flex items-center justify-between p-5">
        <h2 className="text-h3 font-bold text-ink">City rooms</h2>
        <Link href="/choose-city?next=/rooms" className="text-label-s font-semibold text-teal">
          Change my city
        </Link>
      </div>
      <ul>
        {cities.map((c) => {
          const m = last[c.slug];
          const active = c.slug === current;
          return (
            <li key={c.slug}>
              <Link
                href={`/rooms/${c.slug}`}
                aria-current={active ? "page" : undefined}
                className={`flex items-center gap-3 px-5 py-3.5 ${active ? "bg-mist" : "bg-bg hover:bg-surface"}`}
              >
                <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-teal text-on-dark">
                  <Icon name="building" size={24} />
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 text-label-m font-semibold text-ink">
                      {c.name}
                      {c.slug === homeCity ? (
                        <span className="rounded-full bg-marigold-soft px-2 py-0.5 text-overline font-semibold text-warning">
                          Your city
                        </span>
                      ) : null}
                    </span>
                    {m ? <span className="shrink-0 text-body-s text-muted">{formatTime(m.created_at)}</span> : null}
                  </span>
                  <span className="truncate text-body-s text-muted">
                    {m === undefined
                      ? " "
                      : m
                        ? `${m.sender_name.split(" ")[0]}: ${m.body}`
                        : "No messages yet. Say hello!"}
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { Icon } from "@/components/Icon";
import { fetchLastMessage, formatTime, GENERAL_ROOM } from "@/lib/rooms";
import type { ChatMessage, City, SubRoom } from "@/lib/types";

// Left pane: Figma "Conversation list". Cities with rooms inside them (Hyderabad,
// Bangalore) are a group that opens to show those rooms; other cities are one room.
export function RoomList({
  cities,
  subRooms,
  current,
  currentRoom,
  homeCity,
}: {
  cities: City[];
  subRooms: Record<string, SubRoom[]>;
  current?: string;
  currentRoom?: string;
  homeCity: string | null;
}) {
  // Key: "city" for a whole city, "city/room" for a room inside it.
  const [last, setLast] = useState<Record<string, ChatMessage | null>>({});
  // Groups start closed, except the city whose room is open now. Once someone opens
  // or closes a group themselves, that choice sticks.
  const [opened, setOpened] = useState<Record<string, boolean>>({});
  const isOpen = (slug: string) => opened[slug] ?? slug === current;

  useEffect(() => {
    let alive = true;
    const jobs: Promise<readonly [string, ChatMessage | null]>[] = [];
    for (const c of cities) {
      jobs.push(fetchLastMessage(c.slug).then((m) => [c.slug, m] as const));
      if (subRooms[c.slug]) {
        jobs.push(fetchLastMessage(c.slug, GENERAL_ROOM).then((m) => [`${c.slug}/${GENERAL_ROOM}`, m] as const));
        for (const r of subRooms[c.slug]) {
          jobs.push(fetchLastMessage(c.slug, r.slug).then((m) => [`${c.slug}/${r.slug}`, m] as const));
        }
      }
    }
    Promise.all(jobs).then((rows) => alive && setLast(Object.fromEntries(rows)));
    return () => {
      alive = false;
    };
  }, [cities, subRooms, current, currentRoom]);

  function toggle(slug: string) {
    setOpened((o) => ({ ...o, [slug]: !isOpen(slug) }));
  }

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
          const rooms = subRooms[c.slug];
          const badge = c.slug === homeCity ? <YourCity /> : null;

          if (!rooms?.length) {
            return (
              <li key={c.slug}>
                <RoomRow
                  href={`/rooms/${c.slug}`}
                  active={c.slug === current}
                  title={c.name}
                  badge={badge}
                  message={last[c.slug]}
                />
              </li>
            );
          }

          const expanded = isOpen(c.slug);
          const groupId = `rooms-in-${c.slug}`;
          return (
            <li key={c.slug}>
              <button
                type="button"
                onClick={() => toggle(c.slug)}
                aria-expanded={expanded}
                aria-controls={groupId}
                className="flex w-full items-center gap-3 bg-bg px-5 py-3.5 text-left hover:bg-surface"
              >
                <CityIcon />
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="flex items-center gap-2 text-label-m font-semibold text-ink">
                    {c.name}
                    {badge}
                  </span>
                  <span className="text-body-s text-muted">{rooms.length + 1} chatrooms</span>
                </span>
                <Icon
                  name="chev"
                  size={20}
                  className={`shrink-0 text-muted transition-transform ${expanded ? "-rotate-90" : "rotate-90"}`}
                />
              </button>
              <ul id={groupId} hidden={!expanded} className="ml-11 border-l-2 border-mist">
                <li>
                  <RoomRow
                    nested
                    href={`/rooms/${c.slug}`}
                    active={c.slug === current && !currentRoom}
                    title={`All of ${c.name}`}
                    message={last[`${c.slug}/${GENERAL_ROOM}`]}
                  />
                </li>
                {rooms.map((r) => (
                  <li key={r.slug}>
                    <RoomRow
                      nested
                      href={`/rooms/${c.slug}/${r.slug}`}
                      active={c.slug === current && r.slug === currentRoom}
                      title={r.name}
                      message={last[`${c.slug}/${r.slug}`]}
                    />
                  </li>
                ))}
              </ul>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function YourCity() {
  return (
    <span className="rounded-full bg-marigold-soft px-2 py-0.5 text-overline font-semibold text-warning">
      Your city
    </span>
  );
}

function CityIcon() {
  return (
    <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-teal text-on-dark">
      <Icon name="building" size={24} />
    </span>
  );
}

function RoomRow({
  href,
  active,
  title,
  badge,
  message,
  nested,
}: {
  href: string;
  active: boolean;
  title: string;
  badge?: ReactNode;
  message: ChatMessage | null | undefined;
  nested?: boolean;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`flex items-center gap-3 ${nested ? "py-3 pl-4 pr-5" : "px-5 py-3.5"} ${active ? "bg-mist" : "bg-bg hover:bg-surface"}`}
    >
      {nested ? (
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-mist text-teal">
          <Icon name="chat" size={18} />
        </span>
      ) : (
        <CityIcon />
      )}
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex items-center justify-between gap-2">
          <span className="flex min-w-0 items-center gap-2 text-label-m font-semibold text-ink">
            <span className="truncate">{title}</span>
            {badge}
          </span>
          {message ? <span className="shrink-0 text-body-s text-muted">{formatTime(message.created_at)}</span> : null}
        </span>
        <span className="truncate text-body-s text-muted">
          {message === undefined
            ? " "
            : message
              ? `${message.sender_name.split(" ")[0]}: ${message.body}`
              : "No messages yet. Say hello!"}
        </span>
      </span>
    </Link>
  );
}

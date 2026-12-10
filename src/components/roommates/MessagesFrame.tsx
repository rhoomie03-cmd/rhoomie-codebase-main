"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { Spinner } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { getSupabase } from "@/lib/supabase/client";
import { formatTime } from "@/lib/rooms";
import { fetchMatches, type MatchRow } from "@/lib/roommates";
import { Avatar } from "./ui";

const MatchesCtx = createContext<{ matches: MatchRow[] | null; reload: () => void }>({
  matches: null,
  reload: () => {},
});
export const useMatches = () => useContext(MatchesCtx);

export function MessagesFrame({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const current = pathname.split("/")[2];
  const onList = !current;
  const [matches, setMatches] = useState<MatchRow[] | null>(null);
  const [q, setQ] = useState("");

  const reload = useCallback(() => {
    fetchMatches()
      .then(setMatches)
      .catch(() => setMatches([]));
  }, []);

  useEffect(() => {
    reload();
    // New messages in any of my chats (the database only sends me my own chats).
    const supabase = getSupabase();
    const channel = supabase
      .channel("my-dms")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "direct_messages" }, () => reload())
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [reload]);

  return (
    <MatchesCtx.Provider value={{ matches, reload }}>
      <div className="flex min-h-0 flex-1">
        <aside
          className={`${onList ? "flex" : "hidden"} w-full shrink-0 flex-col overflow-y-auto border-line bg-bg lg:flex lg:w-[380px] lg:border-r`}
        >
          <div className="flex flex-col gap-3 p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-h3 font-bold text-ink">Messages</h2>
              <Link href="/matches" aria-label="All matches" title="All matches" className="text-ink hover:text-teal">
                <Icon name="edit" size={20} />
              </Link>
            </div>
            <label className="flex items-center gap-2 rounded-full bg-surface px-4 py-2.5">
              <Icon name="search" size={18} className="text-muted" />
              <span className="sr-only">Search matches</span>
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search matches"
                className="min-w-0 flex-1 bg-transparent text-body-s text-ink outline-none placeholder:text-muted"
              />
            </label>
          </div>
          {matches === null ? (
            <div className="flex justify-center p-6 text-teal">
              <Spinner className="size-6" />
            </div>
          ) : matches.length === 0 ? (
            <div className="flex flex-col items-center gap-3 px-6 py-10 text-center">
              <Icon name="handshake" size={32} className="text-muted" />
              <p className="text-body-m text-muted">
                No matches yet. When you and someone else both say hi, your chat shows up here.
              </p>
              <Link href="/roommates" className="text-label-m font-bold text-teal hover:underline">
                Discover roommates →
              </Link>
            </div>
          ) : (
            <ul>
              {matches.filter((m) => !q.trim() || (m.other_name ?? "").toLowerCase().includes(q.trim().toLowerCase())).map((m) => {
                const active = String(m.match_id) === current;
                return (
                  <li key={m.match_id}>
                    <Link
                      href={`/messages/${m.match_id}`}
                      aria-current={active ? "page" : undefined}
                      className={`flex items-center gap-3 px-5 py-3.5 ${active ? "bg-mist" : "bg-bg hover:bg-surface"}`}
                    >
                      <Avatar name={m.other_name} path={m.other_photo} size={48} />
                      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <span className="flex items-center justify-between gap-2">
                          <span className="truncate text-label-m font-semibold text-ink">{m.other_name ?? "Member"}</span>
                          <span className={`shrink-0 text-body-s ${m.unread ? "font-semibold text-teal" : "text-muted"}`}>
                            {formatTime(m.last_at ?? m.matched_at)}
                          </span>
                        </span>
                        <span className="flex items-center justify-between gap-2">
                          <span className={`truncate text-body-s ${m.unread ? "font-semibold text-ink" : "text-muted"}`}>
                            {m.last_body ? `${m.last_from_me ? "You: " : ""}${m.last_body}` : "You're connected! Say hello 👋"}
                          </span>
                          {m.unread ? (
                            <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-error px-1.5 text-overline font-bold text-on-dark">
                              {m.unread}
                            </span>
                          ) : null}
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </aside>
        <section className={`${onList ? "hidden lg:flex" : "flex"} min-w-0 flex-1 flex-col`}>{children}</section>
      </div>
    </MatchesCtx.Provider>
  );
}

"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Icon, type IconName } from "@/components/Icon";
import { Avatar } from "@/components/roommates/ui";
import { getSupabase } from "@/lib/supabase/client";
import { safeCall } from "@/lib/safe";
import { track } from "@/lib/analytics";
import { useAnnounceOnline } from "@/lib/presence";
import { fetchNotifications, markNotificationsRead, timeAgo, type NotificationRow } from "@/lib/roommates";

// Figma "Notifications", "Said hi popup" and "Liked popup".
// The bell shows a red count of unread notifications; new ones arrive live and
// pop up in the corner for a few seconds.

type Ctx = {
  items: NotificationRow[] | null;
  unread: number;
  reload: () => void;
  markAll: () => void;
  markOne: (id: number) => void;
};

const NotifCtx = createContext<Ctx>({ items: null, unread: 0, reload: () => {}, markAll: () => {}, markOne: () => {} });
export const useNotifications = () => useContext(NotifCtx);

export function NotificationsProvider({ userId, children }: { userId: string; children: ReactNode }) {
  const [items, setItems] = useState<NotificationRow[] | null>(null);
  const [popup, setPopup] = useState<NotificationRow | null>(null);
  const seen = useRef<Set<number> | null>(null);
  useAnnounceOnline(userId);

  const reload = useCallback(() => {
    fetchNotifications()
      .then((rows) => {
        setItems(rows);
        // First load: remember what's there. Later loads: pop up anything new and unread.
        if (seen.current) {
          const fresh = rows.find((r) => !seen.current!.has(r.id) && !r.read_at && r.kind !== "match");
          if (fresh) setPopup(fresh);
        }
        seen.current = new Set(rows.map((r) => r.id));
      })
      // Before the launch-ready SQL is run there's no notifications table: just show none.
      .catch(() => setItems([]));
  }, []);

  useEffect(() => {
    reload();
    const supabase = getSupabase();
    const channel = supabase
      .channel(`notifications:${userId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${userId}` },
        () => reload(),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId, reload]);

  useEffect(() => {
    if (!popup) return;
    const t = setTimeout(() => setPopup(null), 8000);
    return () => clearTimeout(t);
  }, [popup]);

  const markAll = useCallback(() => {
    setItems((l) => l?.map((n) => ({ ...n, read_at: n.read_at ?? new Date().toISOString() })) ?? l);
    markNotificationsRead();
  }, []);
  const markOne = useCallback((id: number) => {
    setItems((l) => l?.map((n) => (n.id === id ? { ...n, read_at: n.read_at ?? new Date().toISOString() } : n)) ?? l);
    markNotificationsRead([id]);
  }, []);

  const unread = items?.filter((n) => !n.read_at).length ?? 0;

  return (
    <NotifCtx.Provider value={{ items, unread, reload, markAll, markOne }}>
      {children}
      {popup ? <Popup n={popup} onClose={() => setPopup(null)} /> : null}
    </NotifCtx.Provider>
  );
}

const first = (n: NotificationRow) => n.actor_name?.split(" ")[0] ?? "Someone";

function title(n: NotificationRow) {
  if (n.kind === "hi") return `${first(n)} said hi`;
  if (n.kind === "liked") return `${first(n)} liked your profile`;
  return `${first(n)} said hi back`;
}

function detail(n: NotificationRow) {
  if (n.kind === "match") return "You're connected. Plan a visit together.";
  const bits = [n.score != null ? `${n.score}% match` : null, [n.actor_occupation, n.actor_neighbourhood].filter(Boolean).join(", ") || null];
  return bits.filter(Boolean).join(" · ");
}

const KIND_ICON: Record<NotificationRow["kind"], IconName> = { hi: "chat", liked: "bookmark", match: "handshake" };

/** Says hi back from a notification. Returns the match id when it made a match. */
async function sayHiBack(n: NotificationRow): Promise<boolean> {
  const { error } = await safeCall(() => getSupabase().from("likes").insert({ to_user: n.actor_id }));
  if (error && !/duplicate/i.test(error)) return false;
  track("said_hi");
  return true;
}

function Action({ n, onDone }: { n: NotificationRow; onDone: () => void }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const cls =
    "inline-flex items-center gap-1.5 self-start rounded-field bg-marigold px-4 py-2 text-label-s font-bold text-on-cta hover:bg-marigold-hover disabled:opacity-60";
  if (n.match_id) {
    return (
      <Link href={`/messages/${n.match_id}`} onClick={onDone} className={cls}>
        Message <Icon name="chat" size={16} />
      </Link>
    );
  }
  if (n.i_said_hi) {
    return (
      <Link href={`/roommates/${n.actor_id}`} onClick={onDone} className={cls}>
        View profile
      </Link>
    );
  }
  return (
    <button
      type="button"
      disabled={busy}
      className={cls}
      onClick={async () => {
        setBusy(true);
        const ok = await sayHiBack(n);
        setBusy(false);
        onDone();
        router.push(ok ? `/roommates/${n.actor_id}?connected=1` : `/roommates/${n.actor_id}`);
      }}
    >
      {n.kind === "hi" ? "Say hi back" : "Say hi"}
    </button>
  );
}

function Row({ n, onDone }: { n: NotificationRow; onDone: () => void }) {
  const { markOne } = useNotifications();
  const unread = !n.read_at;
  return (
    <li className={`flex gap-3 px-4 py-3 ${unread ? "bg-mist/60" : ""}`}>
      <Link href={`/roommates/${n.actor_id}`} onClick={() => { markOne(n.id); onDone(); }} className="relative shrink-0">
        <Avatar name={n.actor_name} path={n.actor_photo} size={40} />
        <span className="absolute -bottom-0.5 -right-0.5 flex size-4 items-center justify-center rounded-full bg-teal text-on-dark ring-2 ring-bg">
          <Icon name={KIND_ICON[n.kind]} size={10} />
        </span>
      </Link>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex items-start justify-between gap-2">
          <p className="text-label-m font-semibold text-ink">{title(n)}</p>
          <span className={`flex shrink-0 flex-col items-end gap-1 text-label-s ${unread ? "text-error" : "text-muted"}`}>
            {timeAgo(n.created_at)}
            {unread ? <span className="size-2 rounded-full bg-error" aria-label="Unread" /> : null}
          </span>
        </div>
        {detail(n) ? <p className="text-body-s text-muted">{detail(n)}</p> : null}
        <Action n={n} onDone={() => { markOne(n.id); onDone(); }} />
      </div>
    </li>
  );
}

/** The list itself, used by the bell's panel and the /notifications page. */
export function NotificationList({ onNavigate = () => {} }: { onNavigate?: () => void }) {
  const { items } = useNotifications();
  if (items === null) return <p className="p-6 text-center text-body-s text-muted">Loading…</p>;
  if (!items.length) {
    return (
      <div className="flex flex-col items-center gap-2 px-6 py-10 text-center">
        <Icon name="bell" size={28} className="text-muted" />
        <p className="text-body-s text-muted">Nothing yet. When someone says hi or likes your profile, you&apos;ll see it here.</p>
      </div>
    );
  }
  const fresh = items.filter((n) => !n.read_at);
  const earlier = items.filter((n) => n.read_at);
  return (
    <div className="flex flex-col">
      {fresh.length ? (
        <>
          <p className="px-4 pb-1 pt-3 text-overline font-bold uppercase tracking-wider text-muted">New</p>
          <ul>{fresh.map((n) => <Row key={n.id} n={n} onDone={onNavigate} />)}</ul>
        </>
      ) : null}
      {earlier.length ? (
        <>
          <p className="px-4 pb-1 pt-3 text-overline font-bold uppercase tracking-wider text-muted">Earlier</p>
          <ul>{earlier.map((n) => <Row key={n.id} n={n} onDone={onNavigate} />)}</ul>
        </>
      ) : null}
    </div>
  );
}

/** The bell in the app header and its drop-down panel. */
export function NotificationBell() {
  const { unread, markAll } = useNotifications();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
        aria-expanded={open}
        className="relative flex size-10 items-center justify-center rounded-full text-ink hover:bg-surface"
      >
        <Icon name="bell" size={22} />
        {unread ? <CountBadge n={unread} className="absolute -right-0.5 -top-0.5" /> : null}
      </button>
      {open ? (
        <div className="fixed inset-x-3 top-[68px] z-40 max-h-[75dvh] overflow-y-auto rounded-card bg-bg shadow-e3 sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:w-[380px]">
          <div className="flex items-center justify-between gap-3 px-4 pb-1 pt-4">
            <p className="flex items-center gap-2 text-h4 font-bold text-ink">
              Notifications
              {unread ? <span className="rounded-full bg-error px-2 py-0.5 text-overline font-bold text-on-dark">{unread} new</span> : null}
            </p>
            <div className="flex items-center gap-3">
              {unread ? (
                <button type="button" onClick={markAll} className="text-label-s font-semibold text-teal hover:underline">
                  Mark all read
                </button>
              ) : null}
              <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="text-ink">
                <Icon name="close" size={20} />
              </button>
            </div>
          </div>
          <NotificationList onNavigate={() => setOpen(false)} />
          <Link href="/notifications" onClick={() => setOpen(false)} className="block border-t border-line px-4 py-3 text-center text-label-s font-semibold text-teal hover:bg-surface">
            See all notifications
          </Link>
        </div>
      ) : null}
    </div>
  );
}

/** Red count badge (unread notifications and messages). */
export function CountBadge({ n, className = "" }: { n: number; className?: string }) {
  return (
    <span
      className={`flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-error px-1 text-[11px] font-bold leading-none text-on-dark ring-2 ring-bg ${className}`}
    >
      {n > 9 ? "9+" : n}
    </span>
  );
}

function Popup({ n, onClose }: { n: NotificationRow; onClose: () => void }) {
  return (
    <div className="fixed bottom-4 right-4 z-50 w-[calc(100%-2rem)] max-w-[400px] rounded-card bg-bg p-4 shadow-e3 sm:bottom-6 sm:right-6" role="status">
      <div className="flex gap-3">
        <Avatar name={n.actor_name} path={n.actor_photo} size={44} />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <p className="flex items-center gap-2">
            <span className="rounded-full bg-error px-2 py-0.5 text-overline font-bold text-on-dark">NEW</span>
            {n.score != null ? <span className="text-label-s font-semibold text-teal">{n.score}% match</span> : null}
          </p>
          <p className="text-label-m font-bold text-ink">
            {title(n)} {n.kind === "hi" ? "👋" : ""}
          </p>
          {detail(n) ? <p className="text-body-s text-muted">{detail(n)}</p> : null}
        </div>
        <button type="button" onClick={onClose} aria-label="Close" className="self-start text-muted hover:text-ink">
          <Icon name="close" size={18} />
        </button>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2.5 [&>*]:justify-center [&>*]:self-stretch">
        <Action n={n} onDone={onClose} />
        <Link
          href="/notifications"
          onClick={onClose}
          className="flex items-center justify-center rounded-field border-[1.5px] border-teal px-4 py-2 text-label-s font-bold text-teal hover:bg-mist"
        >
          See all
        </Link>
      </div>
    </div>
  );
}

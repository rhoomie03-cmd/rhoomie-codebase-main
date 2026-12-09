"use client";

import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { Icon } from "@/components/Icon";
import { Button, Spinner } from "@/components/Button";
import { useToast } from "@/components/Alert";
import { getSupabase } from "@/lib/supabase/client";
import { fetchMessages, formatTime, GENERAL_ROOM, MESSAGE_COLUMNS, PAGE_SIZE } from "@/lib/rooms";
import { track } from "@/lib/analytics";
import { friendly, safeCall } from "@/lib/safe";
import type { ChatMessage, City, SubRoom } from "@/lib/types";
import { useRooms } from "./RoomsContext";

const MAX_LEN = 1000;

/**
 * One chatroom. For a city with rooms inside it (`grouped`), `room` is the room
 * that's open, or undefined for the city-wide "All of <city>" room.
 */
export function ChatRoom({ city, room, grouped = false }: { city: City; room?: SubRoom; grouped?: boolean }) {
  const { session, profile } = useRooms();
  // Only filter by room in cities that have rooms, so other cities work even
  // before the sub-rooms SQL is run.
  const roomKey = grouped ? (room?.slug ?? GENERAL_ROOM) : undefined;
  const title = room ? room.name : grouped ? `All of ${city.name}` : `${city.name} room`;
  const shortName = room ? room.name : city.name;
  const toast = useToast();
  const me = session.user.id;
  const canPost = profile.city_slug === city.slug;

  const [messages, setMessages] = useState<ChatMessage[] | null>(null);
  const [hasOlder, setHasOlder] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [reporting, setReporting] = useState<ChatMessage | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const stickToBottom = useRef(true);

  // First page + live updates
  useEffect(() => {
    let alive = true;
    fetchMessages(city.slug, undefined, roomKey)
      .then((rows) => {
        if (!alive) return;
        setMessages(rows);
        setHasOlder(rows.length === PAGE_SIZE);
      })
      .catch((e) => toast(friendly(e.message), "error"));
    track("city_room_opened", { city: city.slug, room: roomKey ?? GENERAL_ROOM, own_city: canPost });

    const supabase = getSupabase();
    const channel = supabase
      .channel(`room:${city.slug}:${roomKey ?? GENERAL_ROOM}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "chat_messages", filter: `city_slug=eq.${city.slug}` },
        (payload) => {
          const m = payload.new as ChatMessage;
          if (m.hidden) return;
          if (roomKey && (m.room ?? GENERAL_ROOM) !== roomKey) return;
          setMessages((list) => (list && !list.some((x) => x.id === m.id) ? [...list, m] : list));
        },
      )
      .subscribe();
    return () => {
      alive = false;
      supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [city.slug, roomKey]);

  // Keep the view pinned to the newest message unless the reader scrolled up.
  useLayoutEffect(() => {
    const el = scroller.current;
    if (el && stickToBottom.current) el.scrollTop = el.scrollHeight;
  }, [messages]);

  const loadOlder = useCallback(async () => {
    if (!messages?.length) return;
    const el = scroller.current;
    const prevHeight = el?.scrollHeight ?? 0;
    setLoadingOlder(true);
    try {
      const older = await fetchMessages(city.slug, messages[0].created_at, roomKey);
      setHasOlder(older.length === PAGE_SIZE);
      stickToBottom.current = false;
      setMessages((list) => [...older, ...(list ?? [])]);
      requestAnimationFrame(() => {
        if (el) el.scrollTop = el.scrollHeight - prevHeight;
      });
    } finally {
      setLoadingOlder(false);
    }
  }, [city.slug, messages, roomKey]);

  async function send(e: FormEvent) {
    e.preventDefault();
    const body = draft.trim();
    if (!body || sending) return;
    setSending(true);
    const { data, error } = await safeCall<ChatMessage>(() =>
      getSupabase()
        .from("chat_messages")
        .insert(room ? { city_slug: city.slug, room: room.slug, body } : { city_slug: city.slug, body })
        .select(MESSAGE_COLUMNS)
        .single(),
    );
    setSending(false);
    if (error || !data) {
      toast(
        error && /suspended/i.test(error)
          ? "Your account has been suspended, so you can't post."
          : error && /keep it clean/i.test(error)
            ? "Please keep it clean. That message has words that aren't allowed in Rhoomie rooms."
            : error && /too many|rate/i.test(error)
            ? "Slow down a little. Try again in a few seconds."
            : "Couldn't send that. Check your connection and try again.",
        "error",
      );
      return;
    }
    setDraft("");
    stickToBottom.current = true;
    setMessages((list) => (list && !list.some((x) => x.id === data.id) ? [...list, data] : list));
    track("chat_message_sent", { city: city.slug, room: roomKey ?? GENERAL_ROOM });
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Chat header */}
      <div className="flex shrink-0 items-center gap-3 border-b border-line bg-bg px-4 py-3.5 md:px-6">
        <Link href="/rooms" className="text-ink lg:hidden" aria-label="All city rooms">
          <Icon name="back" size={24} />
        </Link>
        <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-teal text-on-dark">
          <Icon name="building" size={22} />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <h1 className="truncate text-h4 font-bold text-ink">{title}</h1>
          <p className={`text-body-s ${canPost ? "text-success" : "text-muted"}`}>
            {room ? `${city.name} · ` : ""}
            {canPost ? "Your city · say hi to people moving here" : "Read only · you post in your own city"}
          </p>
        </div>
      </div>

      {/* Messages */}
      <div
        ref={scroller}
        onScroll={(e) => {
          const el = e.currentTarget;
          stickToBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
        }}
        className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 py-5 md:px-7"
      >
        <div className="mt-auto" />
        {hasOlder ? (
          <button
            type="button"
            onClick={loadOlder}
            className="self-center rounded-full border border-line-strong px-4 py-2 text-label-s font-semibold text-teal hover:bg-mist"
            disabled={loadingOlder}
          >
            {loadingOlder ? <Spinner /> : "Load earlier messages"}
          </button>
        ) : null}
        <div className="flex items-start gap-2.5 rounded-otp bg-marigold-soft px-3.5 py-3 text-body-s text-ink">
          <Icon name="shield" size={18} className="mt-0.5 shrink-0" />
          <p>
            This is a public room. Phone numbers are hidden automatically. Keep chats on Rhoomie until
            you&apos;ve met in person, and never pay a deposit before visiting.
          </p>
        </div>
        {messages === null ? (
          <div className="self-center p-6 text-teal">
            <Spinner className="size-6" />
          </div>
        ) : messages.length === 0 ? (
          <p className="self-center py-6 text-body-s text-muted">
            No messages yet in {shortName}. {canPost ? "Start the conversation!" : ""}
          </p>
        ) : (
          messages.map((m) => (
            <Bubble key={m.id} m={m} mine={m.user_id === me} onReport={() => setReporting(m)} />
          ))
        )}
      </div>

      {/* Composer */}
      {canPost ? (
        <form
          onSubmit={send}
          className="flex shrink-0 items-center gap-2.5 border-t border-line bg-bg px-4 pb-4 pt-3 md:px-7"
        >
          <label htmlFor="composer" className="sr-only">
            Message the {shortName} room
          </label>
          <input
            id="composer"
            value={draft}
            maxLength={MAX_LEN}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={`Message ${shortName}…`}
            autoComplete="off"
            className="min-w-0 flex-1 rounded-full bg-surface px-4 py-3 text-body-m text-ink outline-none placeholder:text-muted focus:ring-2 focus:ring-teal"
          />
          <button
            type="submit"
            disabled={!draft.trim() || sending}
            aria-label="Send"
            className="flex size-11 shrink-0 items-center justify-center rounded-full bg-teal text-on-dark transition-colors hover:bg-teal-hover disabled:opacity-50"
          >
            {sending ? <Spinner /> : <Icon name="send" size={20} />}
          </button>
        </form>
      ) : (
        <div className="shrink-0 border-t border-line bg-surface px-4 py-4 text-center text-body-s text-muted md:px-7">
          You can read every city&apos;s room, but you post only in your own.{" "}
          <Link href={`/choose-city?next=/rooms/${city.slug}`} className="font-semibold text-teal">
            Moving to {city.name}?
          </Link>
        </div>
      )}

      {reporting ? (
        <ReportDialog
          message={reporting}
          onClose={() => setReporting(null)}
          onDone={() => {
            setReporting(null);
            toast("Reported. Our team will take a look.", "success");
          }}
        />
      ) : null}
    </div>
  );
}

function Bubble({ m, mine, onReport }: { m: ChatMessage; mine: boolean; onReport: () => void }) {
  return (
    <div className={`group flex w-full flex-col gap-1 ${mine ? "items-end" : "items-start"}`}>
      {!mine ? <span className="px-1 text-label-s font-semibold text-teal">{m.sender_name}</span> : null}
      <div className={`flex max-w-[85%] items-center gap-1 md:max-w-[352px] ${mine ? "flex-row-reverse" : ""}`}>
        <div
          className={[
            "whitespace-pre-wrap break-words px-4 py-3 text-body-m",
            mine
              ? "rounded-[18px] rounded-br-[6px] bg-teal text-on-dark"
              : "rounded-[18px] rounded-bl-[6px] bg-surface text-ink",
          ].join(" ")}
        >
          {m.body}
        </div>
        {!mine ? (
          <button
            type="button"
            onClick={onReport}
            className="shrink-0 rounded-full p-1 text-muted opacity-100 hover:bg-surface hover:text-error md:opacity-0 md:group-hover:opacity-100 md:focus:opacity-100"
            aria-label={`Report message from ${m.sender_name}`}
            title="Report"
          >
            <Icon name="flag" size={18} />
          </button>
        ) : null}
      </div>
      <span className="px-1 text-label-s font-semibold text-muted">{formatTime(m.created_at)}</span>
    </div>
  );
}

const REASONS = ["Spam or scam", "Harassment or hate", "Asking for money", "Fake profile", "Something else"];

function ReportDialog({
  message,
  onClose,
  onDone,
}: {
  message: ChatMessage;
  onClose: () => void;
  onDone: () => void;
}) {
  const [reason, setReason] = useState(REASONS[0]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-ink/40 p-4 md:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-title"
      onClick={onClose}
    >
      <div className="w-full max-w-[440px] rounded-card bg-bg p-6 shadow-e3" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h2 id="report-title" className="text-h3 font-bold text-ink">
            Report this message
          </h2>
          <button type="button" onClick={onClose} aria-label="Close" className="text-muted hover:text-ink">
            <Icon name="close" size={22} />
          </button>
        </div>
        <p className="mb-4 line-clamp-3 rounded-field bg-surface px-4 py-3 text-body-s text-ink">
          <span className="font-semibold">{message.sender_name}:</span> {message.body}
        </p>
        <fieldset className="mb-5 flex flex-col gap-2">
          <legend className="mb-2 text-label-m font-semibold text-ink">What&apos;s wrong?</legend>
          {REASONS.map((r) => (
            <label key={r} className="flex cursor-pointer items-center gap-2.5 text-body-m text-ink">
              <input
                type="radio"
                name="reason"
                value={r}
                checked={reason === r}
                onChange={() => setReason(r)}
                className="size-4 accent-teal"
              />
              {r}
            </label>
          ))}
        </fieldset>
        {error ? <p className="mb-3 text-body-s text-error">{error}</p> : null}
        <Button
          full
          variant="dark"
          loading={busy}
          onClick={async () => {
            setBusy(true);
            const { error } = await safeCall(() =>
              getSupabase()
                .from("reports")
                .insert({ message_id: message.id, reported_user_id: message.user_id, reason }),
            );
            setBusy(false);
            if (error) {
              setError("Couldn't send the report. Try again.");
              return;
            }
            track("message_reported", { reason });
            onDone();
          }}
        >
          Send report
        </Button>
      </div>
    </div>
  );
}

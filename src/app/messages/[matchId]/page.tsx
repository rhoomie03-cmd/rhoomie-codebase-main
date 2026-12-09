"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { useMember } from "@/components/app/MemberShell";
import { useMatches } from "@/components/roommates/MessagesFrame";
import { Avatar } from "@/components/roommates/ui";
import { ConfirmDialog, ReportUserDialog } from "@/components/roommates/Dialogs";
import { Spinner } from "@/components/Button";
import { Alert, useToast } from "@/components/Alert";
import { Icon } from "@/components/Icon";
import { getSupabase } from "@/lib/supabase/client";
import { formatTime } from "@/lib/rooms";
import { friendly, safeCall } from "@/lib/safe";
import { track } from "@/lib/analytics";
import { DM_PAGE, fetchDirectMessages, markRead, type DirectMessage } from "@/lib/roommates";

const QUICK = [
  { label: "Propose a visit", text: "Would you like to visit the flat together this weekend? Saturday morning works for me." },
  { label: "Share my schedule", text: "My usual week: I'm up early, work from office most days and I'm usually home by 7 pm." },
  { label: "Ask about rent split", text: "How would we split rent, deposit and bills like electricity and wifi?" },
];

// Figma "1:1 Chat" between two matched members. Live updates, phone numbers
// hidden by the database, report and block from the header.
export default function DirectChatPage() {
  const { matchId } = useParams<{ matchId: string }>();
  const id = Number(matchId);
  const { session } = useMember();
  const { matches, reload } = useMatches();
  const router = useRouter();
  const toast = useToast();
  const me = session.user.id;
  const match = matches?.find((m) => m.match_id === id);

  const [messages, setMessages] = useState<DirectMessage[] | null>(null);
  const [hasOlder, setHasOlder] = useState(false);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [menu, setMenu] = useState<null | "open" | "report" | "block">(null);
  const scroller = useRef<HTMLDivElement>(null);
  const stick = useRef(true);

  useEffect(() => {
    if (!Number.isFinite(id)) return;
    let alive = true;
    fetchDirectMessages(id)
      .then((rows) => {
        if (!alive) return;
        setMessages(rows);
        setHasOlder(rows.length === DM_PAGE);
        markRead(id).then(reload);
      })
      .catch((e) => toast(friendly(e.message), "error"));
    const supabase = getSupabase();
    const channel = supabase
      .channel(`dm:${id}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "direct_messages", filter: `match_id=eq.${id}` },
        (payload) => {
          const m = payload.new as DirectMessage;
          if (m.hidden) return;
          setMessages((list) => (list && !list.some((x) => x.id === m.id) ? [...list, m] : list));
          if (m.sender_id !== me) markRead(id);
        },
      )
      .subscribe();
    return () => {
      alive = false;
      supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useLayoutEffect(() => {
    const el = scroller.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [messages]);

  const loadOlder = useCallback(async () => {
    if (!messages?.length) return;
    const el = scroller.current;
    const prev = el?.scrollHeight ?? 0;
    const older = await fetchDirectMessages(id, messages[0].created_at);
    setHasOlder(older.length === DM_PAGE);
    stick.current = false;
    setMessages((l) => [...older, ...(l ?? [])]);
    requestAnimationFrame(() => {
      if (el) el.scrollTop = el.scrollHeight - prev;
    });
  }, [id, messages]);

  if (matches && !match) {
    return (
      <div className="m-auto flex max-w-md flex-col gap-4 p-6">
        <Alert tone="info">This chat isn&apos;t available.</Alert>
        <Link href="/messages" className="text-label-m font-semibold text-teal">← All messages</Link>
      </div>
    );
  }

  async function send(e: FormEvent) {
    e.preventDefault();
    const body = draft.trim();
    if (!body || sending) return;
    setSending(true);
    const { data, error } = await safeCall<DirectMessage>(() =>
      getSupabase()
        .from("direct_messages")
        .insert({ match_id: id, body })
        .select("id,match_id,sender_id,body,hidden,created_at")
        .single(),
    );
    setSending(false);
    if (error || !data) {
      toast(
        error && /suspended/i.test(error)
          ? "Your account has been suspended, so you can't send messages."
          : error && /keep it clean/i.test(error)
            ? "Please keep it clean. That message has words that aren't allowed on Rhoomie."
            : error && /too many/i.test(error)
            ? "Slow down a little. Try again in a few seconds."
            : error && /can't message/i.test(error)
              ? "You can't message this person."
              : "Couldn't send that. Check your connection and try again.",
        "error",
      );
      return;
    }
    setDraft("");
    stick.current = true;
    setMessages((l) => (l && !l.some((x) => x.id === data.id) ? [...l, data] : l));
    track("dm_sent");
    reload();
  }

  const name = match?.other_name ?? "Member";
  const first = name.split(" ")[0];

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 items-center gap-3 border-b border-line bg-bg px-4 py-3 md:px-6">
        <Link href="/messages" className="text-ink lg:hidden" aria-label="All messages">
          <Icon name="back" size={24} />
        </Link>
        <Link href={match ? `/roommates/${match.other_id}` : "#"} className="flex min-w-0 flex-1 items-center gap-3">
          <Avatar name={name} path={match?.other_photo} size={44} />
          <span className="flex min-w-0 flex-col gap-0.5">
            <span className="truncate text-h4 font-bold text-ink">{name}</span>
            <span className="text-body-s text-success">{match?.score != null ? `${match.score}% match` : "Matched"}</span>
          </span>
        </Link>
        {match ? (
          <Link href={`/roommates/${match.other_id}`} aria-label={`${first}'s profile`} title="View profile" className="rounded-full p-1.5 text-ink hover:bg-surface">
            <Icon name="user" size={22} />
          </Link>
        ) : null}
        <div className="relative">
          <button
            type="button"
            onClick={() => setMenu(menu === "open" ? null : "open")}
            aria-label="More options"
            aria-expanded={menu === "open"}
            className="rounded-full p-1.5 text-ink hover:bg-surface"
          >
            <Icon name="more" size={22} />
          </button>
          {menu === "open" ? (
            <div className="absolute right-0 top-10 z-30 flex w-44 flex-col rounded-field bg-bg py-1 shadow-e2">
              <button type="button" onClick={() => setMenu("report")} className="flex items-center gap-2 px-4 py-2.5 text-left text-label-m text-ink hover:bg-surface">
                <Icon name="flag" size={18} /> Report {first}
              </button>
              <button type="button" onClick={() => setMenu("block")} className="flex items-center gap-2 px-4 py-2.5 text-left text-label-m text-error hover:bg-surface">
                <Icon name="eyeoff" size={18} /> Block {first}
              </button>
            </div>
          ) : null}
        </div>
      </div>

      <div
        ref={scroller}
        onScroll={(e) => {
          const el = e.currentTarget;
          stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
        }}
        className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 py-5 md:px-7"
      >
        <div className="mt-auto" />
        {hasOlder ? (
          <button type="button" onClick={loadOlder} className="self-center rounded-full border border-line-strong px-4 py-2 text-label-s font-semibold text-teal hover:bg-mist">
            Load earlier messages
          </button>
        ) : null}
        <div className="flex items-start gap-2.5 rounded-otp bg-marigold-soft px-3.5 py-3 text-body-s text-ink">
          <Icon name="shield" size={18} className="mt-0.5 shrink-0" />
          <p>
            You matched with {first}. Phone numbers are hidden in chat; share contact details only after you&apos;ve met
            in person. Never pay a deposit before visiting.
          </p>
        </div>
        {messages === null ? (
          <div className="self-center p-6 text-teal">
            <Spinner className="size-6" />
          </div>
        ) : messages.length === 0 ? (
          <p className="self-center py-6 text-body-s text-muted">Say hello to {first}!</p>
        ) : (
          messages.map((m, i) => {
            const mine = m.sender_id === me;
            const lastMine = mine && !messages.slice(i + 1).some((x) => x.sender_id === me);
            const seen = lastMine && match?.other_read_at && match.other_read_at >= m.created_at;
            return (
              <div key={m.id} className={`flex w-full flex-col gap-1 ${mine ? "items-end" : "items-start"}`}>
                <div
                  className={[
                    "max-w-[85%] whitespace-pre-wrap break-words px-4 py-3 text-body-m md:max-w-[352px]",
                    mine ? "rounded-[18px] rounded-br-[6px] bg-teal text-on-dark" : "rounded-[18px] rounded-bl-[6px] bg-surface text-ink",
                  ].join(" ")}
                >
                  {m.body}
                </div>
                <span className="px-1 text-label-s font-semibold text-muted">
                  {formatTime(m.created_at)}
                  {seen ? " · Seen" : ""}
                </span>
              </div>
            );
          })
        )}
      </div>

      <div className="flex shrink-0 gap-2 overflow-x-auto px-4 pb-3 md:px-7">
        {QUICK.map((q) => (
          <button
            key={q.label}
            type="button"
            onClick={() => setDraft(q.text)}
            className="shrink-0 rounded-full border border-line-strong bg-bg px-3.5 py-2 text-label-s font-semibold text-ink hover:border-teal"
          >
            {q.label}
          </button>
        ))}
      </div>
      <form onSubmit={send} className="flex shrink-0 items-center gap-2.5 border-t border-line bg-bg px-4 pb-4 pt-3 md:px-7">
        <label htmlFor="dm-composer" className="sr-only">Message {first}</label>
        <input
          id="dm-composer"
          value={draft}
          maxLength={1000}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={`Message ${first}…`}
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

      {menu === "report" && match ? (
        <ReportUserDialog
          name={name}
          userId={match.other_id}
          context="1:1 chat"
          onClose={() => setMenu(null)}
          onDone={() => {
            setMenu(null);
            toast("Reported. Our team will take a look.", "success");
          }}
        />
      ) : null}
      {menu === "block" && match ? (
        <ConfirmDialog
          title={`Block ${first}?`}
          body="This chat closes for both of you and you won't see each other in Discover. They aren't told. You can unblock them later from Blocked profiles on your profile page."
          confirm="Block"
          onClose={() => setMenu(null)}
          onConfirm={async () => {
            const { error } = await safeCall(() => getSupabase().from("blocks").insert({ blocked_id: match.other_id }));
            if (error && !/duplicate/i.test(error)) {
              toast("Couldn't block. Try again.", "error");
              return;
            }
            track("user_blocked");
            toast(`Blocked ${first}.`, "success");
            reload();
            router.replace("/messages");
          }}
        />
      ) : null}
    </div>
  );
}

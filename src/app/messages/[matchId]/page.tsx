"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { useMember } from "@/components/app/MemberShell";
import { useMatches } from "@/components/roommates/MessagesFrame";
import { Avatar, Tag, VerifiedBadge } from "@/components/roommates/ui";
import { PlanVisitDialog } from "@/components/roommates/PlanVisit";
import { ConfirmDialog, ReportUserDialog } from "@/components/roommates/Dialogs";
import { Spinner } from "@/components/Button";
import { Alert, useToast } from "@/components/Alert";
import { Icon } from "@/components/Icon";
import { getSupabase } from "@/lib/supabase/client";
import { formatTime } from "@/lib/rooms";
import { friendly, safeCall } from "@/lib/safe";
import { track } from "@/lib/analytics";
import {
  DM_PAGE,
  fetchDirectMessages,
  fetchReasons,
  fetchRoommate,
  formatBudget,
  formatMoveIn,
  markRead,
  parseVisit,
  VISIT_OK_PREFIX,
  type DirectMessage,
  type MatchReason,
  type RoommateDetail,
} from "@/lib/roommates";
import { useIsOnline } from "@/lib/presence";

const QUICK = [
  { label: "Share my schedule", text: "My usual week: I'm up early, work from office most days and I'm usually home by 7 pm." },
  { label: "Ask about rent split", text: "How would we split rent and the deposit?" },
  { label: "Ask about bills", text: "How do you usually split bills like electricity, wifi and the maid?" },
  { label: "Say thanks", text: "Thanks for chatting! Looking forward to meeting." },
];

// "You share" lines for the side panel, from the "Why you match" notes.
const SHARE_LINES: Record<string, string> = {
  "Both early risers": "Early mornings",
  "Both night owls": "Late nights",
  "Same bedtime": "Similar bedtimes",
  "Both vegetarian": "Vegetarian kitchen",
  "Both vegan": "Vegan kitchen",
  "Both eggetarian": "Eggetarian kitchen",
  "Both non-veg": "Non-veg kitchen",
  "Spotless, both": "A spotless home",
  "Tidy enough, both": "A tidy home",
  "Relaxed, both": "A relaxed home",
  "Same comfort level": "Same comfort with guests",
};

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
  const [visitOpen, setVisitOpen] = useState(false);
  const [other, setOther] = useState<RoommateDetail | null>(null);
  const [reasons, setReasons] = useState<MatchReason[]>([]);
  const online = useIsOnline(match?.other_id);
  const otherId = match?.other_id;

  // Rent, move-in and area strip and the side panel come from the other person's profile.
  useEffect(() => {
    if (!otherId) return;
    fetchRoommate(otherId).then(setOther).catch(() => setOther(null));
    fetchReasons(otherId).then(setReasons).catch(() => setReasons([]));
  }, [otherId]);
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

  async function sendBody(body: string): Promise<boolean> {
    if (!body || sending) return false;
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
      return false;
    }
    stick.current = true;
    setMessages((l) => (l && !l.some((x) => x.id === data.id) ? [...l, data] : l));
    track("dm_sent");
    reload();
    return true;
  }

  async function send(e: FormEvent) {
    e.preventDefault();
    if (await sendBody(draft.trim())) setDraft("");
  }

  const name = match?.other_name ?? "Member";
  const first = name.split(" ")[0];

  const rent = formatBudget(other?.budget_min ?? null, other?.budget_max ?? null);
  const strip: { icon: "rupee" | "calendar" | "pin"; text: string }[] = [
    rent ? { icon: "rupee" as const, text: other?.looking_for === "roommate" ? `${rent} each` : `Budget ${rent}` } : null,
    other ? { icon: "calendar" as const, text: `Move in ${formatMoveIn(other.move_in)}` } : null,
    other?.neighbourhood ? { icon: "pin" as const, text: other.neighbourhood } : null,
  ].filter((x): x is { icon: "rupee" | "calendar" | "pin"; text: string } => !!x);
  const shared = reasons.filter((r) => r.fit === 100).map((r) => SHARE_LINES[r.note] ?? (r.topic === "Budget" ? `Budget ${r.note.replace("Overlaps ", "")}` : null)).filter((x): x is string => !!x);
  // When the other person last opened this chat (my messages before that get the double tick).
  const readUpTo = match?.other_read_at ?? null;

  return (
    <div className="flex min-h-0 flex-1">
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <div className="flex shrink-0 items-center gap-3 border-b border-line bg-bg px-4 py-3 md:px-6">
          <Link href="/messages" className="text-ink lg:hidden" aria-label="All messages">
            <Icon name="back" size={24} />
          </Link>
          <Link href={match ? `/roommates/${match.other_id}` : "#"} className="flex min-w-0 flex-1 items-center gap-3">
            <span className="relative shrink-0">
              <Avatar name={name} path={match?.other_photo} size={44} />
              {online ? <span className="absolute bottom-0 right-0 size-3 rounded-full bg-success ring-2 ring-bg" aria-hidden="true" /> : null}
            </span>
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="flex items-center gap-1.5 truncate text-h4 font-bold text-ink">
                {first}
                {other?.verified ? <VerifiedBadge size={16} /> : null}
              </span>
              <span className="truncate text-body-s text-success">
                {[online ? "Online now" : null, match?.score != null ? `${match.score}% match` : "Connected", other?.occupation].filter(Boolean).join(" · ")}
              </span>
            </span>
          </Link>
          {match ? (
            <button
              type="button"
              onClick={() => setVisitOpen(true)}
              className="hidden items-center gap-2 rounded-field border-[1.5px] border-teal px-4 py-2 text-label-m font-bold text-teal hover:bg-mist sm:inline-flex"
            >
              Plan a visit <Icon name="calendar" size={18} />
            </button>
          ) : null}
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
              <div className="absolute right-0 top-10 z-30 flex w-48 flex-col rounded-field bg-bg py-1 shadow-e2">
                <button type="button" onClick={() => { setMenu(null); setVisitOpen(true); }} className="flex items-center gap-2 px-4 py-2.5 text-left text-label-m text-ink hover:bg-surface sm:hidden">
                  <Icon name="calendar" size={18} /> Plan a visit
                </button>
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

        {strip.length ? (
          <div className="flex shrink-0 items-center gap-2 overflow-x-auto border-b border-line bg-mist px-4 py-2.5 md:px-6">
            <span className="text-overline font-bold uppercase tracking-wider text-teal-deep">Plan</span>
            {strip.map((x) => (
              <span key={x.text} className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-bg px-3 py-1.5 text-label-s font-semibold text-ink">
                <Icon name={x.icon} size={14} className="text-teal" /> {x.text}
              </span>
            ))}
          </div>
        ) : null}

        <div
          ref={scroller}
          onScroll={(e) => {
            const el = e.currentTarget;
            stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
          }}
          className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto bg-surface/60 px-4 py-5 md:px-7"
        >
          <div className="mt-auto" />
          {hasOlder ? (
            <button type="button" onClick={loadOlder} className="self-center rounded-full border border-line-strong bg-bg px-4 py-2 text-label-s font-semibold text-teal hover:bg-mist">
              Load earlier messages
            </button>
          ) : null}
          <div className="flex items-start gap-2.5 rounded-otp bg-marigold-soft px-3.5 py-3 text-body-s text-ink">
            <Icon name="shield" size={18} className="mt-0.5 shrink-0" />
            <p>
              You&apos;re connected with {first}. Phone numbers are hidden in chat; share contact details only after you&apos;ve met
              in person. Never pay a deposit before visiting.
            </p>
          </div>
          {messages === null ? (
            <div className="self-center p-6 text-teal">
              <Spinner className="size-6" />
            </div>
          ) : messages.length === 0 ? (
            <div className="flex flex-col items-center gap-3 self-center py-6 text-center">
              <p className="text-body-s text-muted">Say hello to {first}, or suggest a time to see the flat.</p>
              <button type="button" onClick={() => setVisitOpen(true)} className="inline-flex items-center gap-2 rounded-field bg-marigold px-4 py-2 text-label-m font-bold text-on-cta hover:bg-marigold-hover">
                Plan a visit <Icon name="calendar" size={16} />
              </button>
            </div>
          ) : (
            messages.map((m) => {
              const mine = m.sender_id === me;
              const seen = mine && !!readUpTo && new Date(readUpTo).getTime() >= new Date(m.created_at).getTime();
              const visit = parseVisit(m.body);
              return (
                <div key={m.id} className={`flex w-full flex-col gap-1 ${mine ? "items-end" : "items-start"}`}>
                  {visit ? (
                    <VisitCard
                      visit={visit}
                      mine={mine}
                      first={first}
                      onAccept={() => sendBody(`${VISIT_OK_PREFIX}${visit.when}`).then(() => track("visit_confirmed"))}
                      onSuggest={() => setVisitOpen(true)}
                    />
                  ) : (
                    <div
                      className={[
                        "max-w-[85%] whitespace-pre-wrap break-words px-4 py-3 text-body-m md:max-w-[420px]",
                        mine ? "rounded-[18px] rounded-br-[6px] bg-teal text-on-dark" : "rounded-[18px] rounded-bl-[6px] bg-bg text-ink shadow-e1",
                      ].join(" ")}
                    >
                      {m.body}
                    </div>
                  )}
                  <span className="flex items-center gap-1 px-1 text-label-s font-semibold text-muted">
                    {formatTime(m.created_at)}
                    {mine ? (
                      <span className={seen ? "text-teal" : "text-muted"} aria-label={seen ? "Read" : "Sent"} title={seen ? "Read" : "Sent"}>
                        <Icon name={seen ? "checks" : "check"} size={16} />
                      </span>
                    ) : null}
                  </span>
                </div>
              );
            })
          )}
        </div>

        <div className="flex shrink-0 gap-2 overflow-x-auto bg-bg px-4 pb-3 pt-3 md:px-7">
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
          <button
            type="button"
            onClick={() => setVisitOpen(true)}
            aria-label="Plan a visit"
            title="Plan a visit"
            className="flex size-11 shrink-0 items-center justify-center rounded-full bg-mist text-teal hover:bg-line"
          >
            <Icon name="plus" size={20} />
          </button>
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
      </div>

      {/* Side panel (wide screens): who they are and what you share. */}
      {match ? (
        <aside className="hidden w-[300px] shrink-0 flex-col gap-5 overflow-y-auto border-l border-line bg-bg p-6 2xl:flex">
          <div className="flex flex-col items-center gap-2 text-center">
            <Avatar name={name} path={match.other_photo} size={88} />
            <p className="flex items-center gap-1.5 text-h4 font-bold text-ink">
              {first}
              {other?.age ? `, ${other.age}` : ""}
              {other?.verified ? <VerifiedBadge size={16} /> : null}
            </p>
            <p className="text-body-s text-muted">{[other?.occupation, other?.neighbourhood].filter(Boolean).join(" · ")}</p>
            {match.score != null ? <Tag>{match.score}% match</Tag> : null}
          </div>
          {shared.length ? (
            <div className="flex flex-col gap-2 rounded-card bg-surface p-4">
              <p className="text-overline font-bold uppercase tracking-wider text-muted">You share</p>
              {shared.map((x) => (
                <p key={x} className="flex items-center gap-2 text-body-s text-ink">
                  <Icon name="check" size={16} className="text-success" /> {x}
                </p>
              ))}
            </div>
          ) : null}
          <Link
            href={`/roommates/${match.other_id}`}
            className="flex items-center justify-center gap-2 rounded-field border-[1.5px] border-teal px-4 py-2.5 text-label-m font-bold text-teal hover:bg-mist"
          >
            View full profile <Icon name="user" size={16} />
          </Link>
          <button type="button" onClick={() => setMenu("report")} className="flex items-center justify-center gap-2 text-label-m font-semibold text-teal hover:underline">
            Report or block <Icon name="flag" size={16} />
          </button>
        </aside>
      ) : null}

      {visitOpen && match ? (
        <PlanVisitDialog
          name={name}
          area={other?.neighbourhood ?? null}
          onClose={() => setVisitOpen(false)}
          onSend={async (body) => {
            const ok = await sendBody(body);
            if (ok) {
              track("visit_proposed");
              toast(`Visit proposed. We'll let you know when ${first} replies.`, "success");
            }
            return ok;
          }}
        />
      ) : null}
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

// Figma "Plan a visit" card inside the chat.
function VisitCard({
  visit,
  mine,
  first,
  onAccept,
  onSuggest,
}: {
  visit: NonNullable<ReturnType<typeof parseVisit>>;
  mine: boolean;
  first: string;
  onAccept: () => void;
  onSuggest: () => void;
}) {
  const confirmed = visit.kind === "confirmed";
  return (
    <div className="flex w-full max-w-[340px] flex-col gap-3 rounded-card border border-line bg-bg p-4 shadow-e1">
      <p className="flex items-center gap-2 text-overline font-bold uppercase tracking-wider text-teal">
        <Icon name={confirmed ? "check" : "calendar"} size={16} /> {confirmed ? "Visit confirmed" : "Visit proposed"}
      </p>
      <p className="text-h4 font-bold text-ink">{visit.when}</p>
      {visit.note ? <p className="text-body-s text-muted">{visit.note}</p> : null}
      {!confirmed && !mine ? (
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={onAccept} className="rounded-field bg-marigold px-3 py-2 text-label-s font-bold text-on-cta hover:bg-marigold-hover">
            Accept
          </button>
          <button type="button" onClick={onSuggest} className="rounded-field border-[1.5px] border-teal px-3 py-2 text-label-s font-bold text-teal hover:bg-mist">
            Suggest another
          </button>
        </div>
      ) : !confirmed ? (
        <p className="text-body-s text-muted">Waiting for {first} to accept.</p>
      ) : (
        <p className="text-body-s text-muted">Meet somewhere public first, and share the exact address in chat.</p>
      )}
    </div>
  );
}

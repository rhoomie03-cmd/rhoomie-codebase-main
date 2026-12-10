"use client";

import { useMemo, useState } from "react";
import { Button } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { VISIT_PREFIX } from "@/lib/roommates";

// Figma "Plan visit": pick your own day on a calendar, choose a time, send it.
// The proposal is sent as a chat message, which shows as a card in the chat.
const TIMES = ["9:00 am", "11:00 am", "1:00 pm", "4:00 pm", "6:00 pm", "7:30 pm"];
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export function PlanVisitDialog({
  name,
  area,
  onClose,
  onSend,
}: {
  name: string;
  area: string | null;
  onClose: () => void;
  onSend: (body: string) => Promise<boolean>;
}) {
  const today = useMemo(() => startOfDay(new Date()), []);
  const [month, setMonth] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));
  const [day, setDay] = useState<Date | null>(null);
  const [time, setTime] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const first = name.split(" ")[0];

  const last = new Date(today.getFullYear(), today.getMonth() + 3, 0); // about 3 months ahead
  const canPrev = month > new Date(today.getFullYear(), today.getMonth(), 1);
  const canNext = new Date(month.getFullYear(), month.getMonth() + 1, 1) <= last;

  // Monday-first grid for the shown month.
  const cells = useMemo(() => {
    const lead = (month.getDay() + 6) % 7;
    const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    return [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => new Date(month.getFullYear(), month.getMonth(), i + 1))] as (Date | null)[];
  }, [month]);

  async function send() {
    if (!day || !time) return;
    setBusy(true);
    const when = `${day.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })} · ${time}`;
    const ok = await onSend(`${VISIT_PREFIX}${when}${area ? `\nAround ${area}` : ""}`);
    setBusy(false);
    if (ok) onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/50 p-4 md:items-center" role="dialog" aria-modal="true" aria-labelledby="visit-title" onClick={onClose}>
      <div className="max-h-[92dvh] w-full max-w-[480px] overflow-y-auto rounded-card bg-bg p-6 shadow-e3" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3">
          <h2 id="visit-title" className="text-h3 font-bold text-ink">Plan a visit with {first}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="text-ink">
            <Icon name="close" size={22} />
          </button>
        </div>
        <p className="mt-1 text-body-s text-muted">Pick any day and time that suits you. {first} can accept or suggest another.</p>

        <div className="mt-5 flex items-center justify-between">
          <p className="flex items-center gap-2 text-label-m font-semibold text-ink">
            <Icon name="calendar" size={18} className="text-teal" />
            {month.toLocaleDateString("en-IN", { month: "long", year: "numeric" })}
          </p>
          <div className="flex gap-1">
            <button
              type="button"
              disabled={!canPrev}
              onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}
              aria-label="Previous month"
              className="flex size-8 items-center justify-center rounded-full text-ink hover:bg-surface disabled:opacity-30"
            >
              <Icon name="back" size={16} />
            </button>
            <button
              type="button"
              disabled={!canNext}
              onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}
              aria-label="Next month"
              className="flex size-8 items-center justify-center rounded-full text-ink hover:bg-surface disabled:opacity-30"
            >
              <Icon name="chev" size={16} />
            </button>
          </div>
        </div>
        <div className="mt-3 grid grid-cols-7 gap-1 text-center" role="grid" aria-label="Choose a day">
          {WEEKDAYS.map((w) => (
            <span key={w} className="py-1 text-label-s text-muted">{w}</span>
          ))}
          {cells.map((d, i) => {
            if (!d) return <span key={`x${i}`} />;
            const past = d < today || d > last;
            const on = day?.getTime() === d.getTime();
            const isToday = d.getTime() === today.getTime();
            return (
              <button
                key={d.toISOString()}
                type="button"
                disabled={past}
                onClick={() => setDay(d)}
                aria-pressed={on}
                aria-label={d.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}
                className={[
                  "mx-auto flex size-10 items-center justify-center rounded-full text-label-m",
                  on ? "bg-teal font-bold text-on-dark" : isToday ? "border border-teal text-ink" : "text-ink hover:bg-mist",
                  past ? "text-line-strong hover:bg-transparent" : "",
                ].join(" ")}
              >
                {d.getDate()}
              </button>
            );
          })}
        </div>

        <p className="mt-5 text-label-m font-semibold text-ink">Time</p>
        <div className="mt-2 flex flex-wrap gap-2" role="radiogroup" aria-label="Time">
          {TIMES.map((t) => (
            <button
              key={t}
              type="button"
              role="radio"
              aria-checked={time === t}
              onClick={() => setTime(t)}
              className={`rounded-full px-4 py-2 text-label-m font-semibold ${time === t ? "bg-teal text-on-dark" : "border border-line-strong text-ink hover:border-teal"}`}
            >
              {t}
            </button>
          ))}
        </div>

        <p className="mt-5 flex items-start gap-2 rounded-field bg-mist px-4 py-3 text-body-s text-ink">
          <Icon name="pin" size={18} className="mt-0.5 shrink-0 text-teal" />
          {area ? `${area}. ` : ""}Share the exact address in chat only once {first} accepts.
        </p>

        <div className="mt-5 grid grid-cols-2 gap-3">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={send} loading={busy} disabled={!day || !time}>
            Send proposal <Icon name="send" size={16} />
          </Button>
        </div>
      </div>
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/Button";
import { Icon, type IconName } from "@/components/Icon";
import { track } from "@/lib/analytics";

// Figma "Tour 1–3": a 3-step welcome shown once, on the first Discover visit
// after signing up. Logging in never shows it.
const KEY = "rh_tour_pending";

/** Called when a new account is verified, so the next Discover visit shows the tour. */
export function markTourPending() {
  try {
    localStorage.setItem(KEY, "1");
  } catch {}
}

const STEPS: { icon: IconName; title: string; body: string }[] = [
  {
    icon: "sparkle",
    title: "Your match score",
    body: "Every card shows how well your days fit: sleep, food, tidiness, guests and budget. The higher the score, the easier living together will feel.",
  },
  {
    icon: "filter",
    title: "Filter what matters",
    body: "Narrow by neighbourhood, relationship status, pets and lifestyle. Pick as many as you like, and change them any time.",
  },
  {
    icon: "handshake",
    title: "Say hi to start",
    body: "When you both say hi, you're connected and your chat opens. Your exact address stays private until you decide to share it.",
  },
];

export function WelcomeTour() {
  const [open, setOpen] = useState(false);
  const [i, setI] = useState(0);

  useEffect(() => {
    try {
      // Reading localStorage only works after the page is in the browser.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (localStorage.getItem(KEY)) setOpen(true);
    } catch {}
  }, []);

  if (!open) return null;

  function finish(skipped: boolean) {
    try {
      localStorage.removeItem(KEY);
    } catch {}
    track("tour_finished", { skipped });
    setOpen(false);
  }

  const s = STEPS[i];
  const last = i === STEPS.length - 1;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4" role="dialog" aria-modal="true" aria-labelledby="tour-title">
      <div className="flex w-full max-w-[440px] flex-col gap-4 rounded-card bg-bg p-6 shadow-e3">
        <div className="flex items-center justify-between">
          <span className="flex size-11 items-center justify-center rounded-[14px] bg-gradient-to-br from-marigold-soft to-mist text-teal">
            <Icon name={s.icon} size={22} />
          </span>
          <span className="text-overline font-bold uppercase tracking-[0.08em] text-teal">
            First time here · {i + 1} of {STEPS.length}
          </span>
        </div>
        <h2 id="tour-title" className="text-h3 font-bold text-ink">{s.title}</h2>
        <p className="text-body-m text-muted">{s.body}</p>
        <div className="flex gap-1.5" aria-hidden="true">
          {STEPS.map((_, j) => (
            <span key={j} className={`h-1.5 rounded-full ${j === i ? "w-5 bg-teal" : "w-1.5 bg-line-strong"}`} />
          ))}
        </div>
        <div className="flex items-center justify-between">
          <Button variant="ghost" size="medium" onClick={() => finish(true)}>
            Skip tour
          </Button>
          <Button size="medium" onClick={() => (last ? finish(false) : setI(i + 1))}>
            {last ? "Start discovering" : "Next"} <Icon name="arrow" size={16} />
          </Button>
        </div>
      </div>
    </div>
  );
}

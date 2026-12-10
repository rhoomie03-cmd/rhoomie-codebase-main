"use client";

import { useEffect, useState } from "react";
import { Button, ButtonLink } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { Avatar, Chip, VerifiedBadge } from "@/components/roommates/ui";
import { getSupabase } from "@/lib/supabase/client";
import { fetchFullProfile, type MyProfile } from "@/lib/roommates";
import { safeCall } from "@/lib/safe";
import { track } from "@/lib/analytics";
import { useSession } from "@/lib/useSession";

// Figma "Write review" ("Share your experience") and "Review thanks".
// Only members with a confirmed phone (Verified profile) can post; the team reads
// every review before it goes live.
const HIGHLIGHTS = ["Lifestyle match", "Safety", "Easy chat", "Verified profiles"];
const RATING_WORDS = ["", "Poor", "Okay", "Good", "Great", "Loved it"];
const MAX = 500;

export function ReviewDialog({ onClose }: { onClose: () => void }) {
  const session = useSession();
  const [me, setMe] = useState<MyProfile | null>(null);
  const [rating, setRating] = useState(0);
  const [body, setBody] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (session) fetchFullProfile(session.user.id).then(setMe).catch(() => setMe(null));
  }, [session]);

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [onClose]);

  const verified = !!session?.user.phone_confirmed_at || !!session?.user.phone;
  const ready = rating > 0 && body.trim().length >= 10;

  async function post() {
    if (!ready) return;
    setBusy(true);
    setError(null);
    const { error } = await safeCall(() =>
      getSupabase().from("reviews").insert({ rating, body: body.trim().slice(0, MAX), highlights: picked }),
    );
    setBusy(false);
    if (error) {
      setError(/row-level security/i.test(error) ? "Only verified profiles can post. Confirm your phone number first." : "Couldn't post your review. Try again.");
      return;
    }
    track("review_posted", { rating });
    setDone(true);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/50 p-4 md:items-center" role="dialog" aria-modal="true" aria-labelledby="review-title" onClick={onClose}>
      <div className="max-h-[92dvh] w-full max-w-[560px] overflow-y-auto rounded-card bg-bg p-6 shadow-e3 md:p-8" onClick={(e) => e.stopPropagation()}>
        <div className="mb-5 flex items-center justify-between gap-3">
          <h2 id="review-title" className="text-h3 font-bold text-ink">
            {done ? "Thank you!" : "Share your experience"}
          </h2>
          <button type="button" onClick={onClose} aria-label="Close" className="text-ink">
            <Icon name="close" size={22} />
          </button>
        </div>

        {done ? (
          <div className="flex flex-col items-center gap-4 text-center">
            <span className="flex size-14 items-center justify-center rounded-full bg-success-bg text-success">
              <Icon name="check" size={28} />
            </span>
            <p className="text-body-m text-muted">Our team reads every review before it goes live. We&apos;ll show yours on the home page soon.</p>
            <Button full onClick={onClose}>Done</Button>
          </div>
        ) : session === undefined ? (
          <p className="text-body-m text-muted">Loading…</p>
        ) : !session ? (
          <div className="flex flex-col gap-4">
            <p className="text-body-m text-muted">
              Reviews come only from verified members, so every story is real. Log in with your confirmed phone number to share yours.
            </p>
            <div className="grid grid-cols-2 gap-3">
              <ButtonLink href="/login" variant="secondary" full>Log in</ButtonLink>
              <ButtonLink href="/signup" full>Sign up free</ButtonLink>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-5">
            <div className="flex items-center gap-3 rounded-field bg-surface px-4 py-3">
              <Avatar name={me?.full_name ?? null} path={me?.photo_paths?.[0]} size={36} />
              <div className="flex flex-col">
                <span className="text-label-m font-semibold text-ink">
                  Posting as {shortName(me?.full_name)}
                  {me?.city_slug ? `, ${cityName(me.city_slug)}` : ""}
                </span>
                {verified ? (
                  <span className="flex items-center gap-1 text-label-s font-semibold text-teal">
                    <VerifiedBadge size={14} /> Verified profile
                  </span>
                ) : (
                  <span className="text-label-s text-muted">Confirm your phone number to post</span>
                )}
              </div>
            </div>

            <fieldset className="flex flex-col gap-2">
              <legend className="mb-2 text-label-m font-semibold text-ink">How was finding a roommate on Rhoomie?</legend>
              <div className="flex gap-2" role="radiogroup" aria-label="Rating">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    role="radio"
                    aria-checked={rating === n}
                    aria-label={`${n} star${n > 1 ? "s" : ""}`}
                    onClick={() => setRating(n)}
                    className={`flex size-10 items-center justify-center rounded-field transition-colors ${
                      n <= rating ? "bg-marigold-soft text-teal" : "bg-surface text-line-strong hover:text-teal"
                    }`}
                  >
                    <Icon name="star" size={20} className={n <= rating ? "[&_path]:fill-marigold" : ""} />
                  </button>
                ))}
              </div>
              {rating ? <span className="text-label-s font-semibold text-teal">{RATING_WORDS[rating]}</span> : null}
            </fieldset>

            <div className="flex flex-col gap-2">
              <label htmlFor="review-body" className="text-label-m font-semibold text-ink">Your story</label>
              <textarea
                id="review-body"
                rows={4}
                maxLength={MAX}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Who did you match with, and what made it work?"
                className="rounded-field border border-line-strong px-4 py-3 text-body-m text-ink outline-none placeholder:text-muted focus:border-2 focus:border-teal focus:px-[15px] focus:py-[11px]"
              />
              <span className="text-label-s text-muted">{body.length} / {MAX}</span>
            </div>

            <fieldset className="flex flex-col gap-2">
              <legend className="mb-2 text-label-m font-semibold text-ink">What stood out?</legend>
              <div className="flex flex-wrap gap-2">
                {HIGHLIGHTS.map((h) => (
                  <Chip key={h} on={picked.includes(h)} onClick={() => setPicked((p) => (p.includes(h) ? p.filter((x) => x !== h) : [...p, h]))}>
                    {h}
                  </Chip>
                ))}
              </div>
            </fieldset>

            <p className="flex items-start gap-2 text-body-s text-muted">
              <Icon name="shield" size={16} className="mt-0.5 shrink-0" /> Only verified profiles can post. Our team reads every review before it goes live.
            </p>
            {error ? <p className="text-body-s text-error">{error}</p> : null}
            <div className="flex items-center justify-end gap-3">
              <Button variant="ghost" size="medium" onClick={onClose}>Cancel</Button>
              <Button size="medium" onClick={post} loading={busy} disabled={!ready || !verified}>
                Post review <Icon name="send" size={16} />
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function shortName(n: string | null | undefined) {
  const parts = (n ?? "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "you";
  return parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1][0]}.` : parts[0];
}

function cityName(slug: string) {
  return slug === "bangalore" ? "Bengaluru" : slug === "delhi-ncr" ? "Delhi NCR" : slug[0].toUpperCase() + slug.slice(1);
}

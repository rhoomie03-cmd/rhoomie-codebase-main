"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState, type FormEvent } from "react";
import { AuthHeading, AuthShell } from "@/components/AuthShell";
import { Button, ButtonLink } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { Alert, useToast } from "@/components/Alert";
import { getSupabase } from "@/lib/supabase/client";
import { maskPhone } from "@/lib/phone";
import { track } from "@/lib/analytics";
import { safeCall } from "@/lib/safe";
import { markTourPending } from "@/components/roommates/WelcomeTour";

const RESEND_SECONDS = 30;

export default function VerifyPage() {
  return (
    <AuthShell>
      <Suspense fallback={null}>
        <Verify />
      </Suspense>
    </AuthShell>
  );
}

function Verify() {
  const params = useSearchParams();
  const router = useRouter();
  const toast = useToast();
  const phone = params.get("phone") ?? "";
  const mode = params.get("mode") === "reset" ? "reset" : "signup";

  const [digits, setDigits] = useState<string[]>(Array(6).fill(""));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [wait, setWait] = useState(RESEND_SECONDS);
  const [attempt, setAttempt] = useState(1);
  const inputs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  if (!phone) {
    return (
      <>
        <AuthHeading title="Something went missing" subtitle="We need your mobile number to send a code." />
        <ButtonLink href="/signup" full>
          Back to sign up
        </ButtonLink>
      </>
    );
  }

  if (done) {
    return (
      <>
        <span className="flex size-16 items-center justify-center rounded-full bg-success-bg text-success">
          <Icon name="check" size={32} />
        </span>
        <AuthHeading
          title="You're verified!"
          subtitle="Your number is confirmed, so you'll get the Verified profile badge. Next: tell us which city you're moving in, then build your profile."
        />
        <ButtonLink href="/choose-city?next=/profile/1" full>
          Continue
        </ButtonLink>
      </>
    );
  }

  function setDigit(i: number, v: string) {
    const clean = v.replace(/\D/g, "");
    if (clean.length > 1) {
      // Pasted a whole code
      const next = clean.slice(0, 6).split("");
      setDigits([...next, ...Array(6 - next.length).fill("")]);
      inputs.current[Math.min(next.length, 5)]?.focus();
      return;
    }
    setDigits((d) => d.map((x, j) => (j === i ? clean : x)));
    if (clean && i < 5) inputs.current[i + 1]?.focus();
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const token = digits.join("");
    if (token.length !== 6) {
      setError("Enter all 6 digits.");
      return;
    }
    setBusy(true);
    setError(null);
    const { error } = await safeCall(() =>
      getSupabase().auth.verifyOtp({ phone, token, type: "sms" }),
    );
    setBusy(false);
    if (error) {
      setError(/expired|invalid|token/i.test(error) ? "That code didn't match. Try again." : error);
      return;
    }
    track("otp_verified", { attempt });
    if (mode === "reset") {
      router.replace("/reset-password");
    } else {
      track("signup_completed", { method: "phone" });
      markTourPending();
      setDone(true);
    }
  }

  async function resend() {
    const { error } = await safeCall(() =>
      mode === "reset"
        ? getSupabase().auth.signInWithOtp({ phone, options: { shouldCreateUser: false } })
        : getSupabase().auth.resend({ type: "sms", phone }),
    );
    if (error) {
      toast(error, "error");
      return;
    }
    setAttempt((a) => a + 1);
    track("otp_sent", { attempt: attempt + 1 });
    toast("New code sent.", "success");
    setWait(RESEND_SECONDS);
  }

  return (
    <>
      <Link
        href={mode === "reset" ? "/forgot-password" : "/signup"}
        className="inline-flex items-center gap-1.5 self-start text-label-s font-semibold text-teal"
      >
        <Icon name="back" size={18} />
        Back
      </Link>
      <AuthHeading
        title="Check your phone"
        subtitle={`We sent a 6-digit code to ${maskPhone(phone)}. It expires in 10 minutes.`}
      />
      <form className="flex flex-col gap-5" onSubmit={onSubmit}>
        {error ? <Alert tone="error">{error}</Alert> : null}
        <fieldset className="flex gap-2 sm:gap-3">
          <legend className="sr-only">6-digit code</legend>
          {digits.map((d, i) => (
            <input
              key={i}
              ref={(el) => {
                inputs.current[i] = el;
              }}
              value={d}
              onChange={(e) => setDigit(i, e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Backspace" && !digits[i] && i > 0) inputs.current[i - 1]?.focus();
              }}
              inputMode="numeric"
              autoComplete={i === 0 ? "one-time-code" : "off"}
              aria-label={`Digit ${i + 1}`}
              className={[
                "h-[60px] w-full min-w-0 flex-1 rounded-otp bg-bg text-center text-h3 font-bold text-ink outline-none",
                error ? "border-2 border-error" : "border border-line-strong focus:border-2 focus:border-teal",
              ].join(" ")}
              autoFocus={i === 0}
            />
          ))}
        </fieldset>
        <p className="flex items-center gap-1.5 text-body-s text-muted">
          Didn&apos;t get it?
          {wait > 0 ? (
            <span className="text-label-s font-semibold text-teal">
              Resend in 0:{String(wait).padStart(2, "0")}
            </span>
          ) : (
            <button type="button" onClick={resend} className="text-label-s font-semibold text-teal underline-offset-2 hover:underline">
              Resend code
            </button>
          )}
        </p>
        <Button type="submit" full loading={busy}>
          Verify and continue
        </Button>
      </form>
    </>
  );
}

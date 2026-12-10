"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { AuthHeading, AuthShell, OrDivider } from "@/components/AuthShell";
import { Button } from "@/components/Button";
import { GoogleButton } from "@/components/GoogleButton";
import { Checkbox, TextField } from "@/components/TextField";
import { Alert } from "@/components/Alert";
import { rememberLoginChoice } from "@/components/SessionGuard";
import { getSupabase } from "@/lib/supabase/client";
import { looksLikeEmail, toE164India } from "@/lib/phone";
import { track } from "@/lib/analytics";
import { safeCall } from "@/lib/safe";

type LoginError = string | { kind: "none"; isEmail: boolean } | { kind: "unverified" };

function renderLoginError(e: LoginError) {
  if (typeof e === "string") return e;
  const signUp = (
    <Link href="/signup" className="font-semibold underline">
      Sign up
    </Link>
  );
  if (e.kind === "none")
    return (
      <>
        No account found for this {e.isEmail ? "email" : "number"}. {signUp} first.
      </>
    );
  return <>Your sign-up isn&apos;t finished: this number was never verified. {signUp} again to get a new code.</>;
}

export default function LoginPage() {
  const router = useRouter();
  const [who, setWho] = useState("");
  const [password, setPassword] = useState("");
  const [keep, setKeep] = useState(true);
  const [error, setError] = useState<LoginError | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const isEmail = looksLikeEmail(who);
    const phone = isEmail ? null : toE164India(who);
    if (!isEmail && !phone) {
      setError("Enter your 10-digit mobile number or your email.");
      return;
    }
    if (!password) {
      setError("Enter your password.");
      return;
    }
    setBusy(true);
    const { error } = await safeCall(() =>
      isEmail
        ? getSupabase().auth.signInWithPassword({ email: who.trim(), password })
        : getSupabase().auth.signInWithPassword({ phone: phone!, password }),
    );
    if (error) {
      let msg: LoginError = error;
      if (/confirm|verif/i.test(error)) {
        msg = { kind: "unverified" };
      } else if (/invalid/i.test(error)) {
        // Supabase gives the same error for "no account" and "wrong password",
        // so ask the database which one it is (see login_account_status SQL).
        const status = await safeCall<string>(() =>
          getSupabase().rpc(
            "login_account_status",
            isEmail ? { p_email: who.trim() } : { p_phone: phone! },
          ),
        );
        msg =
          status.data === "none"
            ? { kind: "none", isEmail }
            : status.data === "unverified"
              ? { kind: "unverified" }
              : "That number/email and password don't match. Try again or reset your password.";
      }
      setBusy(false);
      setError(msg);
      return;
    }
    rememberLoginChoice(keep);
    track("login", { method: isEmail ? "email" : "phone" });
    // Logging in goes straight to Discover (the welcome tour is only for new sign-ups).
    router.replace("/roommates");
  }

  return (
    <AuthShell>
      <AuthHeading title="Welcome back" subtitle="Log in to see who's new near you." required />
      <GoogleButton />
      <OrDivider />
      <form className="flex flex-col gap-5" onSubmit={onSubmit} noValidate>
        {error ? <Alert tone="error">{renderLoginError(error)}</Alert> : null}
        <TextField
          label="Mobile number or email"
          required
          icon={looksLikeEmail(who) ? "mail" : "phone"}
          placeholder="+91 98450 34210"
          autoComplete="username"
          value={who}
          onChange={(e) => setWho(e.target.value)}
        />
        <TextField
          label="Password"
          required
          icon="lock"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <div className="flex items-center justify-between">
          <Checkbox checked={keep} onChange={setKeep}>
            Keep me logged in
          </Checkbox>
          <Link href="/forgot-password" className="text-label-s font-semibold text-teal">
            Forgot password?
          </Link>
        </div>
        <Button type="submit" full loading={busy} disabled={!who.trim() || !password}>
          {busy ? "Logging in…" : "Log in"}
        </Button>
      </form>
      <p className="flex items-center justify-center gap-1 text-body-s text-muted lg:justify-start">
        New to Rhoomie?
        <Link href="/signup" className="text-label-s font-semibold text-teal">
          Sign up
        </Link>
      </p>
    </AuthShell>
  );
}

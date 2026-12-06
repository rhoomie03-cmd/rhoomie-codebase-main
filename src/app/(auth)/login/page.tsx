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

export default function LoginPage() {
  const router = useRouter();
  const [who, setWho] = useState("");
  const [password, setPassword] = useState("");
  const [keep, setKeep] = useState(true);
  const [error, setError] = useState<string | null>(null);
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
      setBusy(false);
      setError(
        /confirm|verif/i.test(error)
          ? "Your number isn't verified yet. Sign up again to get a new code."
          : /invalid/i.test(error)
            ? "That number/email and password don't match. Try again or reset your password."
            : error,
      );
      return;
    }
    rememberLoginChoice(keep);
    track("login", { method: isEmail ? "email" : "phone" });
    router.replace("/rooms");
  }

  return (
    <AuthShell>
      <AuthHeading title="Welcome back" subtitle="Log in to see who's new near you." />
      <GoogleButton />
      <OrDivider />
      <form className="flex flex-col gap-5" onSubmit={onSubmit} noValidate>
        {error ? <Alert tone="error">{error}</Alert> : null}
        <TextField
          label="Mobile number or email"
          icon={looksLikeEmail(who) ? "mail" : "phone"}
          placeholder="+91 98450 34210"
          autoComplete="username"
          value={who}
          onChange={(e) => setWho(e.target.value)}
        />
        <TextField
          label="Password"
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
        <Button type="submit" full loading={busy}>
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

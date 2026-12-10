"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { AuthHeading, AuthShell, OrDivider } from "@/components/AuthShell";
import { Button } from "@/components/Button";
import { GoogleButton } from "@/components/GoogleButton";
import { Checkbox, RequiredMark, TextField } from "@/components/TextField";
import { Alert, useToast } from "@/components/Alert";
import { getSupabase } from "@/lib/supabase/client";
import { toE164India } from "@/lib/phone";
import { track } from "@/lib/analytics";
import { safeCall } from "@/lib/safe";

export default function SignUpPage() {
  const router = useRouter();
  const toast = useToast();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const next: Record<string, string> = {};
    const e164 = toE164India(phone);
    if (name.trim().length < 2) next.name = "Enter your full name.";
    if (!e164) next.phone = "Enter a 10-digit Indian mobile number.";
    if (password.length < 8 || !/\d/.test(password))
      next.password = "Use 8+ characters with a number.";
    if (!agreed) next.terms = "Please accept the Terms to continue.";
    setErrors(next);
    setFormError(null);
    if (Object.keys(next).length || !e164) return;

    setBusy(true);
    track("signup_started", { method: "phone" });
    const { error } = await safeCall(() =>
      getSupabase().auth.signUp({
        phone: e164,
        password,
        options: { data: { full_name: name.trim() } },
      }),
    );
    setBusy(false);
    if (error) {
      setFormError(error);
      return;
    }
    track("otp_sent", { attempt: 1 });
    toast("Code sent. Check your messages.", "success");
    router.push(`/verify?phone=${encodeURIComponent(e164)}&mode=signup`);
  }

  return (
    <AuthShell>
      <AuthHeading title="Create your account" subtitle="Free forever. Takes about two minutes." required />
      <GoogleButton />
      <p className="-mt-2 text-center text-body-s text-muted">
        By continuing with Google you agree to the{" "}
        <Link href="/terms" target="_blank" className="font-semibold text-teal hover:underline">
          Terms
        </Link>{" "}
        and{" "}
        <Link href="/privacy" target="_blank" className="font-semibold text-teal hover:underline">
          Privacy Policy
        </Link>
        , and confirm you&apos;re 18 or older.
      </p>
      <OrDivider />
      <form className="flex flex-col gap-5" onSubmit={onSubmit} noValidate>
        {formError ? <Alert tone="error">{formError}</Alert> : null}
        <TextField
          label="Full name"
          required
          icon="user"
          placeholder="Priya Sharma"
          autoComplete="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          error={errors.name}
        />
        <TextField
          label="Mobile number"
          required
          icon="phone"
          type="tel"
          inputMode="tel"
          placeholder="+91 98450 34210"
          autoComplete="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          error={errors.phone}
        />
        <TextField
          label="Password"
          required
          icon="lock"
          type="password"
          placeholder="At least 8 characters"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          hint="Use 8+ characters with a number."
          error={errors.password}
        />
        <div className="flex flex-col gap-1.5">
          <Checkbox checked={agreed} onChange={setAgreed}>
            I agree to the{" "}
            <Link href="/terms" target="_blank" className="font-semibold text-teal hover:underline">
              Terms
            </Link>{" "}
            and{" "}
            <Link href="/privacy" target="_blank" className="font-semibold text-teal hover:underline">
              Privacy Policy
            </Link>
            , and I&apos;m 18 or older.
            <RequiredMark />
          </Checkbox>
          {errors.terms ? <p className="text-body-s text-error">{errors.terms}</p> : null}
        </div>
        {/* Can't continue until every required field is filled. */}
        <Button type="submit" full loading={busy} disabled={!name.trim() || !phone.trim() || !password || !agreed}>
          Create account
        </Button>
      </form>
      <p className="flex items-center justify-center gap-1 text-body-s text-muted">
        Already have an account?
        <Link href="/login" className="text-label-s font-semibold text-teal">
          Log in
        </Link>
      </p>
    </AuthShell>
  );
}

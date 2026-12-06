"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { AuthHeading, AuthShell } from "@/components/AuthShell";
import { Button } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { TextField } from "@/components/TextField";
import { useToast } from "@/components/Alert";
import { getSupabase } from "@/lib/supabase/client";
import { toE164India } from "@/lib/phone";
import { safeCall } from "@/lib/safe";

// Phone accounts reset their password with a fresh SMS code:
// code → logged in → choose a new password (/reset-password).
export default function ForgotPasswordPage() {
  const router = useRouter();
  const toast = useToast();
  const [phone, setPhone] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const e164 = toE164India(phone);
    if (!e164) {
      setError("Enter a 10-digit Indian mobile number.");
      return;
    }
    setBusy(true);
    const { error } = await safeCall(() =>
      getSupabase().auth.signInWithOtp({ phone: e164, options: { shouldCreateUser: false } }),
    );
    setBusy(false);
    if (error) {
      setError(/not found|signups not allowed|user/i.test(error) ? "We couldn't find an account with that number." : error);
      return;
    }
    toast("Code sent. Check your messages.", "success");
    router.push(`/verify?phone=${encodeURIComponent(e164)}&mode=reset`);
  }

  return (
    <AuthShell>
      <Link href="/login" className="inline-flex items-center gap-1.5 self-start text-label-s font-semibold text-teal">
        <Icon name="back" size={18} />
        Back
      </Link>
      <AuthHeading title="Forgot your password?" subtitle="We'll text you a code so you can set a new one." />
      <form className="flex flex-col gap-5" onSubmit={onSubmit} noValidate>
        <TextField
          label="Mobile number"
          icon="phone"
          type="tel"
          inputMode="tel"
          placeholder="+91 98450 34210"
          autoComplete="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          error={error}
        />
        <Button type="submit" full loading={busy}>
          Send code
        </Button>
      </form>
    </AuthShell>
  );
}

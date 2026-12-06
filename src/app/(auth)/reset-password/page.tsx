"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { AuthHeading, AuthShell } from "@/components/AuthShell";
import { Button } from "@/components/Button";
import { TextField } from "@/components/TextField";
import { useToast } from "@/components/Alert";
import { getSupabase } from "@/lib/supabase/client";
import { safeCall } from "@/lib/safe";

export default function ResetPasswordPage() {
  const router = useRouter();
  const toast = useToast();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (password.length < 8 || !/\d/.test(password)) {
      setError("Use 8+ characters with a number.");
      return;
    }
    setBusy(true);
    const { error } = await safeCall(() => getSupabase().auth.updateUser({ password }));
    setBusy(false);
    if (error) {
      setError(error);
      return;
    }
    toast("Password reset. You're logged in.", "success");
    router.replace("/rooms");
  }

  return (
    <AuthShell>
      <AuthHeading title="Choose a new password" />
      <form className="flex flex-col gap-5" onSubmit={onSubmit} noValidate>
        <TextField
          label="New password"
          icon="lock"
          type="password"
          autoComplete="new-password"
          placeholder="At least 8 characters"
          hint="Use 8+ characters with a number."
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={error}
        />
        <Button type="submit" full loading={busy}>
          Save password
        </Button>
      </form>
    </AuthShell>
  );
}

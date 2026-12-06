"use client";

import { Alert } from "./Alert";
import { isSupabaseConfigured } from "@/lib/supabase/client";

// Shows up only if the site was built without its Supabase settings.
export function ConfigWarning() {
  if (isSupabaseConfigured) return null;
  return (
    <Alert tone="error">
      Setup problem: this site was built without its Supabase settings, so sign up and log in
      won&apos;t work yet.
    </Alert>
  );
}

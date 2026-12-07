"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useMember } from "@/components/app/MemberShell";
import { Spinner } from "@/components/Button";
import { fetchLifestyle, fetchPreferences, nextProfileStep } from "@/lib/roommates";

// /profile: jump to the first step that still needs answers (or step 1 to edit a live profile).
export default function ProfileIndex() {
  const { profile } = useMember();
  const router = useRouter();
  useEffect(() => {
    Promise.all([fetchLifestyle(), fetchPreferences()])
      .then(([l, p]) => {
        const s = nextProfileStep(profile, l, p);
        router.replace(`/profile/${s === "done" ? 1 : s}`);
      })
      .catch(() => router.replace("/profile/1"));
  }, [profile, router]);
  return (
    <div className="m-auto p-10 text-teal">
      <Spinner className="size-6" />
    </div>
  );
}

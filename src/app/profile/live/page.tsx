"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useMember } from "@/components/app/MemberShell";
import { ButtonLink } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { Avatar } from "@/components/roommates/ui";
import { discover, fetchPreferences, type RoommateCard } from "@/lib/roommates";

// Figma "Profile live": the end of onboarding.
export default function ProfileLivePage() {
  const { profile, cities } = useMember();
  const city = cities.find((c) => c.slug === profile.city_slug);
  const [top, setTop] = useState<RoommateCard[] | null>(null);
  const [areas, setAreas] = useState<string[]>([]);

  useEffect(() => {
    discover({}, "match")
      .then(setTop)
      .catch(() => setTop([]));
    fetchPreferences()
      .then((p) => setAreas(p?.areas ?? []))
      .catch(() => setAreas([]));
  }, []);

  const first = (profile.full_name ?? "").trim().split(" ")[0];
  const where = areas.length ? new Intl.ListFormat("en", { type: "conjunction" }).format(areas.slice(0, 2)) : city?.name ?? "your city";
  const total = top?.[0]?.total ?? top?.length ?? 0;
  const best = top?.[0];

  return (
    <main className="flex flex-1 items-center justify-center bg-gradient-sunrise px-5 py-12">
      <div className="flex w-full max-w-[560px] flex-col items-center gap-5 rounded-card bg-bg p-8 text-center shadow-e3 md:p-12">
        <span className="inline-flex items-center gap-2 rounded-field bg-success-bg px-3.5 py-2 text-label-s font-semibold text-success">
          <Icon name="check" size={16} /> Profile saved. You&apos;re live!
        </span>
        <div className="flex items-center">
          {[...(top ?? []).slice(0, 2), null, ...(top ?? []).slice(2, 4)].map((r, i) =>
            r === null ? (
              <span key="me" className="-mx-1 z-10 rounded-full ring-2 ring-bg">
                <Avatar name={profile.full_name} path={profile.photo_paths?.[0]} size={56} />
              </span>
            ) : (
              <span key={r.id} className={`rounded-full ring-2 ring-bg ${i < 2 ? "-mr-2" : "-ml-2"}`}>
                <Avatar name={r.full_name} path={r.photo_path} size={44} />
              </span>
            ),
          )}
        </div>
        <h1 className="text-h2 font-bold text-ink">You&apos;re live{first ? `, ${first}` : ""}!</h1>
        <p className="max-w-sm text-body-m text-muted">
          {top === null
            ? " "
            : total
              ? `${total} ${total === 1 ? "person" : "people"} in ${where} match your lifestyle.${best ? ` ${best.full_name?.split(" ")[0]} is a ${best.score}% match.` : ""}`
              : `People moving to ${city?.name ?? "your city"} can now find you. We'll show you matches as they join.`}
        </p>
        <ButtonLink href="/roommates" full>
          Start discovering <Icon name="arrow" size={18} />
        </ButtonLink>
        <Link href="/profile/1" className="text-label-m font-semibold text-teal hover:underline">
          Edit my profile
        </Link>
      </div>
    </main>
  );
}

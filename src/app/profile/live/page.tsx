"use client";

import Link from "next/link";
import { useMember } from "@/components/app/MemberShell";
import { ButtonLink } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { Avatar, Tag } from "@/components/roommates/ui";

// Figma "Profile live": the end of onboarding.
export default function ProfileLivePage() {
  const { profile, cities } = useMember();
  const city = cities.find((c) => c.slug === profile.city_slug);
  return (
    <main className="flex flex-1 items-center justify-center bg-gradient-sunrise px-5 py-12">
      <div className="flex w-full max-w-[480px] flex-col items-center gap-6 rounded-card bg-bg p-8 text-center shadow-e2">
        <span className="flex size-16 items-center justify-center rounded-full bg-success-bg text-success">
          <Icon name="check" size={32} />
        </span>
        <div className="flex flex-col gap-2">
          <h1 className="text-h2 font-extrabold text-ink">Your profile is live!</h1>
          <p className="text-body-m text-muted">
            People moving to {city?.name ?? "your city"} can now find you. Say hi to someone you like; when they say hi
            back, a private chat opens.
          </p>
        </div>
        <div className="flex w-full items-center gap-3 rounded-field bg-surface p-4 text-left">
          <Avatar name={profile.full_name} path={profile.photo_paths?.[0]} size={56} />
          <div className="flex min-w-0 flex-col gap-1">
            <span className="text-h4 font-bold text-ink">
              {profile.full_name}
              {profile.age ? `, ${profile.age}` : ""}
            </span>
            <span className="flex flex-wrap gap-1.5">
              {profile.occupation ? <Tag>{profile.occupation}</Tag> : null}
              {city ? <Tag>{city.name}</Tag> : null}
            </span>
          </div>
        </div>
        <div className="flex w-full flex-col gap-3">
          <ButtonLink href="/roommates" full>
            Discover roommates
          </ButtonLink>
          <ButtonLink href={city ? `/rooms/${city.slug}` : "/rooms"} variant="secondary" full>
            Say hello in the {city?.name ?? "city"} room
          </ButtonLink>
          <Link href="/profile/1" className="text-label-m font-semibold text-teal hover:underline">
            Edit my profile
          </Link>
        </div>
      </div>
    </main>
  );
}

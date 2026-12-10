"use client";

import { ButtonLink } from "@/components/Button";
import { StatusCard } from "@/components/site/PublicChrome";

// Figma "Account deleted".
export default function AccountDeletedPage() {
  return (
    <StatusCard icon="check" title="Your account has been deleted">
      <p className="text-body-m text-muted">
        We&apos;ve removed your profile, matches and chats. Thanks for trying Rhoomie, and good luck with the new place.
      </p>
      <ButtonLink href="/" variant="secondary" full>
        Back to home
      </ButtonLink>
    </StatusCard>
  );
}

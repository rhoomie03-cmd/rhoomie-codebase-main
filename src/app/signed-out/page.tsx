"use client";

import { ButtonLink } from "@/components/Button";
import { SmartBack, StatusCard } from "@/components/site/PublicChrome";

// Figma "Signed out".
export default function SignedOutPage() {
  return (
    <StatusCard icon="logout" title="You've signed out">
      <p className="text-body-m text-muted">See you soon. Your matches and chats will be right here when you log back in.</p>
      <ButtonLink href="/login" full>
        Log in again
      </ButtonLink>
      <SmartBack />
    </StatusCard>
  );
}

"use client";

// One place to send product events (names from the architecture plan's
// "Events to track from day one" table). Never send chat text, phone numbers or names.
// Sends to PostHog only when NEXT_PUBLIC_POSTHOG_KEY is set; otherwise does nothing.

export type EventName =
  | "landing_viewed"
  | "signup_started"
  | "otp_sent"
  | "otp_verified"
  | "signup_completed"
  | "login"
  | "city_room_opened"
  | "chat_message_sent"
  | "message_reported"
  | "home_viewed"
  | "home_path_chosen"
  | "profile_step_completed"
  | "profile_live"
  | "discover_viewed"
  | "roommate_viewed"
  | "said_hi"
  | "match_made"
  | "dm_sent"
  | "user_reported"
  | "user_blocked"
  | "user_unblocked"
  | "account_deleted"
  | "account_deactivated"
  | "account_reactivated"
  | "review_posted"
  | "support_message_sent"
  | "visit_proposed"
  | "visit_confirmed"
  | "selfie_submitted"
  | "selfie_checked"
  | "tour_finished";

type Props = Record<string, string | number | boolean | undefined>;

let ready: Promise<typeof import("posthog-js").default | null> | null = null;

function load() {
  const key = process.env.NEXT_PUBLIC_POSTHOG_KEY;
  if (!key || typeof window === "undefined") return Promise.resolve(null);
  if (!ready) {
    ready = import("posthog-js").then(({ default: posthog }) => {
      posthog.init(key, {
        api_host: process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://eu.i.posthog.com",
        // Cookieless until we add the consent banner (DPDP).
        persistence: "memory",
        autocapture: false,
        capture_pageview: true,
      });
      return posthog;
    });
  }
  return ready;
}

export function track(event: EventName, props: Props = {}) {
  load().then((ph) => ph?.capture(event, props)).catch(() => {});
}

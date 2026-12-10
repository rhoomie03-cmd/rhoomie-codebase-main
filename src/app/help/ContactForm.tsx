"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { Alert } from "@/components/Alert";
import { Button } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { Chip } from "@/components/roommates/ui";
import { RequiredMark, TextField } from "@/components/TextField";
import { getSupabase } from "@/lib/supabase/client";
import { fetchFullProfile } from "@/lib/roommates";
import { looksLikeEmail } from "@/lib/phone";
import { safeCall } from "@/lib/safe";
import { track } from "@/lib/analytics";
import { LEGAL } from "@/lib/legal";
import { useSession } from "@/lib/useSession";

type Topic = "account" | "safety" | "bug" | "other";
// "Report a bug" replaces the old payments topic (Rhoomie is completely free).
const TOPICS: [Topic, string][] = [
  ["account", "My account"],
  ["safety", "Safety"],
  ["bug", "Report a bug"],
  ["other", "Something else"],
];

export function ContactForm() {
  const params = useSearchParams();
  const session = useSession();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [topic, setTopic] = useState<Topic>(() => (TOPICS.some(([t]) => t === params.get("topic")) ? (params.get("topic") as Topic) : "account"));
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  // Signed in: fill in name and email.
  useEffect(() => {
    if (!session) return;
    // Filling the form from the login session that just loaded.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (session.user.email) setEmail((e) => e || session.user.email!);
    fetchFullProfile(session.user.id)
      .then((p) => p?.full_name && setName((n) => n || p.full_name!))
      .catch(() => {});
  }, [session]);

  const ready = name.trim() && looksLikeEmail(email) && message.trim().length >= 5;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!ready) return setError("Fill in your name, a valid email and a message.");
    setBusy(true);
    setError(null);
    const { error } = await safeCall(() =>
      getSupabase().from("support_messages").insert({ name: name.trim().slice(0, 80), email: email.trim().slice(0, 120), topic, message: message.trim().slice(0, 2000) }),
    );
    setBusy(false);
    if (error) return setError(/too many/i.test(error) ? error : `Couldn't send that. Email us at ${LEGAL.supportEmail} instead.`);
    track("support_message_sent", { topic });
    setSent(true);
  }

  return (
    <section id="contact" className="grid scroll-mt-24 gap-6 px-5 py-14 md:px-10 md:py-16 lg:grid-cols-[1fr_380px] xl:px-20">
      <div className="rounded-card border border-line bg-bg p-6 md:p-8">
        {sent ? (
          <div className="flex flex-col items-start gap-3">
            <span className="flex size-12 items-center justify-center rounded-full bg-success-bg text-success">
              <Icon name="check" size={24} />
            </span>
            <h2 className="text-h3 font-bold text-ink">Message sent</h2>
            <p className="text-body-m text-muted">Thanks, {name.split(" ")[0] || "there"}. We&apos;ll reply to {email}.</p>
          </div>
        ) : (
          <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
            <h2 className="text-h3 font-bold text-ink">Contact us</h2>
            {error ? <Alert tone="error">{error}</Alert> : null}
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField label="Your name" required icon="user" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={80} />
              <TextField label="Email" required icon="mail" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" maxLength={120} />
            </div>
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-2 text-label-m font-semibold text-ink">What&apos;s it about?</legend>
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Topic">
                {TOPICS.map(([t, label]) => (
                  <Chip key={t} role="radio" on={topic === t} onClick={() => setTopic(t)}>
                    {label}
                  </Chip>
                ))}
              </div>
            </fieldset>
            <div className="flex flex-col gap-2">
              <label htmlFor="help-message" className="text-label-m font-semibold text-ink">
                Message
                <RequiredMark />
              </label>
              <textarea
                id="help-message"
                rows={4}
                maxLength={2000}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder={topic === "bug" ? "What happened, and on which page? What did you expect?" : "How can we help?"}
                className="rounded-field border border-line-strong px-4 py-3 text-body-m text-ink outline-none placeholder:text-muted focus:border-2 focus:border-teal focus:px-[15px] focus:py-[11px]"
              />
            </div>
            <Button type="submit" loading={busy} disabled={!ready} className="self-start">
              Send message <Icon name="send" size={16} />
            </Button>
          </form>
        )}
      </div>
      <aside className="flex flex-col gap-4">
        <div className="flex flex-col items-start gap-3 rounded-card bg-error-bg p-6">
          <Icon name="flag" size={22} className="text-error" />
          <h2 className="text-h4 font-bold text-error">Report a profile</h2>
          <p className="text-body-s text-ink">Fake photos, asking for money, or anything that feels off. Our safety team reviews every report.</p>
          {session ? (
            <p className="text-body-s text-ink">Open their profile or your chat with them and tap the flag. Or pick &ldquo;Safety&rdquo; above and tell us here.</p>
          ) : null}
          <button
            type="button"
            onClick={() => {
              setTopic("safety");
              document.getElementById("help-message")?.focus();
            }}
            className="rounded-field border-[1.5px] border-teal bg-bg px-4 py-2 text-label-m font-bold text-teal hover:bg-mist"
          >
            Report a profile
          </button>
        </div>
        <div className="flex flex-col gap-3 rounded-card bg-mist p-6 text-body-s text-ink">
          <a href={`mailto:${LEGAL.supportEmail}`} className="flex items-center gap-2 hover:text-teal">
            <Icon name="mail" size={18} className="text-teal" /> {LEGAL.supportEmail}
          </a>
          <p className="flex items-start gap-2">
            <Icon name="pin" size={18} className="shrink-0 text-teal" /> {LEGAL.address}
          </p>
          <Link href="/#faq" className="flex items-center gap-2 font-semibold text-teal hover:underline">
            <Icon name="help" size={18} /> Read the FAQ
          </Link>
        </div>
      </aside>
    </section>
  );
}

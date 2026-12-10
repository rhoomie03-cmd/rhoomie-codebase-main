"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useMember } from "@/components/app/MemberShell";
import { Button, ButtonLink } from "@/components/Button";
import { Icon, type IconName } from "@/components/Icon";
import { BackLink } from "@/components/roommates/ui";
import { signOut } from "@/components/rooms/AppHeader";
import { deactivateAccount, deleteMyAccount } from "@/lib/roommates";
import { maskPhone } from "@/lib/phone";
import { friendly } from "@/lib/safe";
import { track } from "@/lib/analytics";

// Figma "Account settings", "Deactivate confirm", "Delete confirm".
export default function AccountPage() {
  const { session, profile } = useMember();
  const photoOk = profile.selfie_status === "verified";
  const router = useRouter();
  const [dialog, setDialog] = useState<null | "deactivate" | "delete">(null);
  const phone = session.user.phone ? maskPhone(`+${session.user.phone.replace(/^\+/, "")}`) : null;
  const who = [session.user.email, phone].filter(Boolean).join(" · ");

  return (
    <main className="flex flex-1 flex-col bg-surface px-5 py-6 md:px-10 md:py-10 xl:px-20">
      <div className="mx-auto flex w-full max-w-[1100px] flex-col gap-6">
        <BackLink />
        <div className="grid gap-6 md:grid-cols-[220px_1fr]">
          <SettingsNav active="account" />
          <div className="flex flex-col gap-5">
            <div className="flex flex-col gap-2">
              <h1 className="text-h2 font-bold text-ink">Account</h1>
              {who ? <p className="text-body-m text-muted">Signed in as {who}</p> : null}
            </div>

            <section className="flex flex-col items-start gap-3 rounded-card border border-line bg-bg p-6">
              <span className="flex size-10 items-center justify-center rounded-full bg-mist text-teal">
                <Icon name="camera" size={18} />
              </span>
              <h2 className="text-h4 font-bold text-ink">{photoOk ? "Your photos are verified" : "Verify your photos"}</h2>
              <p className="text-body-m text-muted">
                {photoOk
                  ? "Your selfie matched your profile photos, so your profile shows a Photo verified badge. Adding a new photo means verifying again."
                  : "Take a quick selfie and we'll match it with your profile photos in a few seconds. A match adds a Photo verified badge."}
              </p>
              {photoOk ? null : (
                <ButtonLink href="/profile/verify" variant="secondary" size="medium">
                  Verify with a selfie <Icon name="camera" size={16} />
                </ButtonLink>
              )}
            </section>

            <section className="flex flex-col items-start gap-3 rounded-card border border-line bg-bg p-6">
              <span className="flex size-10 items-center justify-center rounded-full bg-mist text-teal">
                <Icon name="pause" size={18} />
              </span>
              <h2 className="text-h4 font-bold text-ink">Deactivate your account</h2>
              <p className="text-body-m text-muted">
                Your profile disappears from Discover and nobody new can say hi. Your matches and chats are saved. Log in any time to come back.
              </p>
              <Button variant="secondary" size="medium" onClick={() => setDialog("deactivate")}>
                Deactivate account <Icon name="pause" size={16} />
              </Button>
            </section>

            <section className="flex flex-col items-start gap-3 rounded-card bg-error-bg p-6">
              <span className="flex size-10 items-center justify-center rounded-full bg-bg text-error">
                <Icon name="trash" size={18} />
              </span>
              <h2 className="text-h4 font-bold text-ink">Delete your account</h2>
              <p className="text-body-m text-ink">
                This permanently removes your profile, photos, matches, chats and verified badge. It can&apos;t be undone.
              </p>
              <button
                type="button"
                onClick={() => setDialog("delete")}
                className="inline-flex items-center gap-2 rounded-field bg-error px-5 py-[11px] text-button font-bold text-on-dark hover:opacity-90"
              >
                <Icon name="trash" size={16} /> Delete account
              </button>
            </section>
          </div>
        </div>
      </div>

      {dialog === "deactivate" ? (
        <DeactivateDialog
          onClose={() => setDialog(null)}
          onDone={() => {
            track("account_deactivated");
            router.replace("/paused");
          }}
        />
      ) : null}
      {dialog === "delete" ? (
        <DeleteDialog
          onClose={() => setDialog(null)}
          onConfirm={async () => {
            await deleteMyAccount(session.user.id);
            track("account_deleted");
            router.replace("/account-deleted");
          }}
        />
      ) : null}
    </main>
  );
}

export function SettingsNav({ active }: { active: "account" | "notifications" }) {
  const router = useRouter();
  const items: { href: string; label: string; icon: IconName; id?: string }[] = [
    { href: "/profile/1", label: "Edit profile", icon: "user" },
    { href: "/notifications", label: "Notifications", icon: "bell", id: "notifications" },
    { href: "/account", label: "Account", icon: "settings", id: "account" },
    { href: "/blocked", label: "Blocked profiles", icon: "eyeoff" },
    { href: "/help", label: "Help & contact", icon: "help" },
  ];
  return (
    <nav className="flex h-fit flex-row flex-wrap gap-1 rounded-card bg-bg p-2 shadow-e1 md:flex-col" aria-label="Settings">
      {items.map((i) => (
        <Link
          key={i.href}
          href={i.href}
          aria-current={i.id === active ? "page" : undefined}
          className={`flex items-center gap-2.5 rounded-field px-3 py-2.5 text-label-m ${
            i.id === active ? "bg-mist font-semibold text-teal" : "text-ink hover:bg-surface"
          }`}
        >
          <Icon name={i.icon} size={18} /> {i.label}
        </Link>
      ))}
      <button type="button" onClick={() => signOut(router)} className="flex items-center gap-2.5 rounded-field px-3 py-2.5 text-left text-label-m text-ink hover:bg-surface">
        <Icon name="logout" size={18} /> Sign out
      </button>
    </nav>
  );
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/50 p-4 md:items-center" role="dialog" aria-modal="true" aria-label={title} onClick={onClose}>
      <div className="w-full max-w-[460px] rounded-card bg-bg p-6 shadow-e3" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-start justify-between gap-3">
          <h2 className="text-h3 font-bold text-ink">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="text-muted hover:text-ink">
            <Icon name="close" size={22} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

const REASONS = ["I found a roommate on Rhoomie", "I found a place elsewhere", "Taking a break", "Something else"];

function DeactivateDialog({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <Modal title="Deactivate your account?" onClose={onClose}>
      <p className="text-body-m text-muted">You&apos;ll be hidden from Discover straight away. Your matches and chats stay safe until you come back.</p>
      <label htmlFor="deactivate-reason" className="mt-4 block text-label-m font-semibold text-ink">
        Reason (optional)
      </label>
      <select
        id="deactivate-reason"
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        className="mt-2 w-full rounded-field border border-line-strong bg-bg px-4 py-3 text-body-m text-ink"
      >
        <option value="">Choose a reason</option>
        {REASONS.map((r) => (
          <option key={r}>{r}</option>
        ))}
      </select>
      {error ? <p className="mt-3 text-body-s text-error">{error}</p> : null}
      <div className="mt-5 grid grid-cols-2 gap-3">
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button
          variant="dark"
          loading={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await deactivateAccount();
              if (reason) track("account_deactivated", { reason });
              onDone();
            } catch (e) {
              setBusy(false);
              setError(friendly(e instanceof Error ? e.message : String(e)));
            }
          }}
        >
          Deactivate
        </Button>
      </div>
    </Modal>
  );
}

function DeleteDialog({ onClose, onConfirm }: { onClose: () => void; onConfirm: () => Promise<void> }) {
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <Modal title="Delete your account for good?" onClose={onClose}>
      <p className="text-body-m text-muted">This removes everything below and can&apos;t be undone.</p>
      <ul className="mt-3 flex flex-col gap-2 rounded-field bg-error-bg p-4 text-body-s text-ink">
        {["Your profile and photos", "Your matches and every chat", "Your verified badge"].map((x) => (
          <li key={x} className="flex items-center gap-2">
            <Icon name="close" size={16} className="text-error" /> {x}
          </li>
        ))}
      </ul>
      <label htmlFor="delete-confirm" className="mt-4 block text-label-m font-semibold text-ink">
        Type DELETE to confirm
      </label>
      <input
        id="delete-confirm"
        value={typed}
        onChange={(e) => setTyped(e.target.value)}
        autoComplete="off"
        placeholder="DELETE"
        className="mt-2 w-full rounded-field border border-line-strong px-4 py-3 text-body-m text-ink outline-none focus:border-2 focus:border-error"
      />
      {error ? <p className="mt-3 text-body-s text-error">{error}</p> : null}
      <div className="mt-5 grid grid-cols-2 gap-3">
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <button
          type="button"
          disabled={typed.trim() !== "DELETE" || busy}
          onClick={async () => {
            setBusy(true);
            try {
              await onConfirm();
            } catch (e) {
              setBusy(false);
              setError(friendly(e instanceof Error ? e.message : String(e)));
            }
          }}
          className="inline-flex items-center justify-center gap-2 rounded-field bg-error px-5 py-4 text-button font-bold text-on-dark disabled:opacity-50"
        >
          {busy ? "Deleting…" : "Delete forever"}
        </button>
      </div>
    </Modal>
  );
}

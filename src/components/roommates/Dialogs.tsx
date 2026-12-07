"use client";

import { useState } from "react";
import { Button } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { getSupabase } from "@/lib/supabase/client";
import { safeCall } from "@/lib/safe";
import { track } from "@/lib/analytics";

// Report / block dialogs used on a roommate's profile and in 1:1 chat.
const REASONS = ["Fake profile", "Asking for money", "Harassment or hate", "Spam or scam", "Something else"];

export function ReportUserDialog({
  name,
  userId,
  context,
  onClose,
  onDone,
}: {
  name: string | null;
  userId: string;
  context?: string;
  onClose: () => void;
  onDone: () => void;
}) {
  const [reason, setReason] = useState(REASONS[0]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <Modal title={`Report ${name?.split(" ")[0] ?? "this person"}`} onClose={onClose}>
      <fieldset className="mb-5 flex flex-col gap-2">
        <legend className="mb-2 text-label-m font-semibold text-ink">What&apos;s wrong?</legend>
        {REASONS.map((x) => (
          <label key={x} className="flex cursor-pointer items-center gap-2.5 text-body-m text-ink">
            <input type="radio" name="reason" checked={reason === x} onChange={() => setReason(x)} className="size-4 accent-teal" />
            {x}
          </label>
        ))}
      </fieldset>
      {error ? <p className="mb-3 text-body-s text-error">{error}</p> : null}
      <Button
        full
        variant="dark"
        loading={busy}
        onClick={async () => {
          setBusy(true);
          const { error } = await safeCall(() =>
            getSupabase()
              .from("reports")
              .insert({ reported_user_id: userId, reason: `${reason}${context ? ` (${context})` : " (profile)"}`.slice(0, 200) }),
          );
          setBusy(false);
          if (error) return setError("Couldn't send the report. Try again.");
          track("user_reported", { reason });
          onDone();
        }}
      >
        Send report
      </Button>
    </Modal>
  );
}

export function ConfirmDialog({
  title,
  body,
  confirm,
  onClose,
  onConfirm,
}: {
  title: string;
  body: string;
  confirm: string;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <Modal title={title} onClose={onClose}>
      <p className="mb-5 text-body-m text-muted">{body}</p>
      <div className="flex gap-3">
        <Button variant="secondary" full onClick={onClose}>Cancel</Button>
        <Button
          variant="dark"
          full
          loading={busy}
          onClick={async () => {
            setBusy(true);
            await onConfirm();
            setBusy(false);
          }}
        >
          {confirm}
        </Button>
      </div>
    </Modal>
  );
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-ink/40 p-4 md:items-center" role="dialog" aria-modal="true" aria-label={title} onClick={onClose}>
      <div className="w-full max-w-[440px] rounded-card bg-bg p-6 shadow-e3" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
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

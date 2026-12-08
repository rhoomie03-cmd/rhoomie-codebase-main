"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Alert, useToast } from "@/components/Alert";
import { Button, Spinner } from "@/components/Button";
import { Pager } from "@/components/admin/Pager";
import {
  cityLabel,
  fetchReports,
  formatDateTime,
  removeMessage,
  restoreMessage,
  setBan,
  setReportStatus,
  type AdminReport,
  type ReportStatus,
} from "@/lib/admin";
import { friendly } from "@/lib/safe";

const FILTERS: { value: ReportStatus | "all"; label: string }[] = [
  { value: "open", label: "Open" },
  { value: "actioned", label: "Removed" },
  { value: "dismissed", label: "Dismissed" },
  { value: "all", label: "All" },
];

const STATUS_LABEL: Record<ReportStatus, string> = {
  open: "Open",
  reviewed: "Reviewed",
  actioned: "Message removed",
  dismissed: "Dismissed",
};

// Moderation queue: every "Report this message" lands here.
export default function AdminReports() {
  const toast = useToast();
  const [filter, setFilter] = useState<ReportStatus | "all">("open");
  const [page, setPage] = useState(0);
  const [rows, setRows] = useState<AdminReport[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(() => {
    fetchReports(filter, page)
      .then((r) => {
        setRows(r);
        setError(null);
      })
      .catch((e) => setError(friendly(e.message)));
  }, [filter, page]);

  useEffect(load, [load]);

  async function act(key: string, fn: () => Promise<void>, done: string) {
    setBusy(key);
    try {
      await fn();
      toast(done, "success");
      load();
    } catch (e) {
      toast(friendly((e as Error).message), "error");
    } finally {
      setBusy(null);
    }
  }

  const total = rows?.[0]?.total_count ?? 0;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-h2 font-bold text-ink">Reported messages</h1>
        <div className="flex gap-2" role="radiogroup" aria-label="Show">
          {FILTERS.map((f) => (
            <button
              key={f.value}
              type="button"
              role="radio"
              aria-checked={filter === f.value}
              onClick={() => {
                setFilter(f.value);
                setPage(0);
                setRows(null);
              }}
              className={`rounded-full px-3.5 py-1.5 text-label-s font-semibold ${
                filter === f.value ? "bg-teal text-on-dark" : "border border-line-strong bg-bg text-ink hover:border-teal"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {error ? <Alert tone="error">{error}</Alert> : null}

      {rows === null && !error ? (
        <div className="p-10 text-center text-teal">
          <Spinner className="size-6" />
        </div>
      ) : rows?.length === 0 ? (
        <div className="rounded-card bg-bg p-10 text-center text-body-m text-muted shadow-e1">
          {filter === "open" ? "Nothing to review. The queue is empty." : "No reports here."}
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {rows?.map((r) => (
            <li key={r.id} className="flex flex-col gap-3 rounded-card bg-bg p-4 shadow-e1 md:p-5">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-label-s text-muted">
                <span className="rounded-full bg-error-bg px-2.5 py-0.5 font-semibold text-error">{r.reason}</span>
                <span>
                  Reported by <strong className="text-ink">{r.reporter_name ?? "a member"}</strong> ·{" "}
                  {formatDateTime(r.created_at)}
                </span>
                <span className="ml-auto font-semibold text-ink">{STATUS_LABEL[r.status]}</span>
              </div>

              {r.message_id ? (
                <div className="rounded-field bg-surface px-4 py-3">
                  <div className="mb-1 flex flex-wrap gap-x-2 text-label-s text-muted">
                    <span className="font-semibold text-teal">{r.reported_user_name ?? "Member"}</span>
                    {r.reported_user_banned ? <span className="font-semibold text-error">Banned</span> : null}
                    <span>
                      in {cityLabel(r.message_city)} · {formatDateTime(r.message_created_at)}
                    </span>
                    {r.message_hidden ? <span className="font-semibold text-error">Removed from the room</span> : null}
                  </div>
                  <p className="whitespace-pre-wrap break-words text-body-m text-ink">{r.message_body}</p>
                </div>
              ) : (
                <p className="text-body-s text-muted">The message no longer exists.</p>
              )}

              <div className="flex flex-wrap gap-2">
                {r.message_id && !r.message_hidden ? (
                  <Button
                    size="medium"
                    variant="dark"
                    loading={busy === `rm${r.id}`}
                    disabled={busy !== null}
                    onClick={() =>
                      act(`rm${r.id}`, () => removeMessage(r.message_id!), "Message removed from the room.")
                    }
                  >
                    Remove message
                  </Button>
                ) : null}
                {r.message_id && r.message_hidden ? (
                  <Button
                    size="medium"
                    variant="ghost"
                    loading={busy === `rs${r.id}`}
                    disabled={busy !== null}
                    onClick={() => act(`rs${r.id}`, () => restoreMessage(r.message_id!), "Message put back.")}
                  >
                    Put message back
                  </Button>
                ) : null}
                {r.status === "open" ? (
                  <Button
                    size="medium"
                    variant="secondary"
                    loading={busy === `ds${r.id}`}
                    disabled={busy !== null}
                    onClick={() => act(`ds${r.id}`, () => setReportStatus(r.id, "dismissed"), "Report dismissed.")}
                  >
                    Dismiss (no problem)
                  </Button>
                ) : (
                  <Button
                    size="medium"
                    variant="ghost"
                    loading={busy === `ro${r.id}`}
                    disabled={busy !== null}
                    onClick={() => act(`ro${r.id}`, () => setReportStatus(r.id, "open"), "Report re-opened.")}
                  >
                    Re-open
                  </Button>
                )}
                {r.reported_user_id && !r.reported_user_banned ? (
                  <Button
                    size="medium"
                    variant="ghost"
                    className="!text-error"
                    loading={busy === `bn${r.id}`}
                    disabled={busy !== null}
                    onClick={() => {
                      if (
                        !confirm(
                          `Ban ${r.reported_user_name ?? "this member"}? They won't be able to post or log in, and all their messages will be removed. You can unban them later from Users.`,
                        )
                      )
                        return;
                      act(
                        `bn${r.id}`,
                        async () => {
                          await setBan(r.reported_user_id!, true, `Reported: ${r.reason}`, true);
                          await setReportStatus(r.id, "actioned");
                        },
                        "Member banned.",
                      );
                    }}
                  >
                    Ban this member
                  </Button>
                ) : null}
                {r.reported_user_id ? (
                  <Link
                    href={`/admin/users?q=${r.reported_user_id}`}
                    className="self-center px-2 text-label-s font-semibold text-teal hover:underline"
                  >
                    See member
                  </Link>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}

      <Pager page={page} total={total} onPage={(p) => { setPage(p); setRows(null); }} />
    </div>
  );
}

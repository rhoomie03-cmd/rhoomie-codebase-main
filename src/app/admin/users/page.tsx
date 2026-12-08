"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState, type FormEvent } from "react";
import { Alert, useToast } from "@/components/Alert";
import { Button, Spinner } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { Pager } from "@/components/admin/Pager";
import { cityLabel, fetchUsers, formatDateTime, formatPhone, setBan, type AdminUser } from "@/lib/admin";
import { friendly } from "@/lib/safe";

export default function AdminUsersPage() {
  return (
    <Suspense
      fallback={
        <div className="p-10 text-center text-teal">
          <Spinner className="size-6" />
        </div>
      }
    >
      <AdminUsers />
    </Suspense>
  );
}

// Member list: search by name, phone, email; ban and unban.
function AdminUsers() {
  const toast = useToast();
  const initial = useSearchParams().get("q") ?? "";
  const [draft, setDraft] = useState(initial);
  const [search, setSearch] = useState(initial);
  const [onlyBanned, setOnlyBanned] = useState(false);
  const [page, setPage] = useState(0);
  const [rows, setRows] = useState<AdminUser[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [banning, setBanning] = useState<AdminUser | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(() => {
    fetchUsers(search, onlyBanned, page)
      .then((r) => {
        setRows(r);
        setError(null);
      })
      .catch((e) => setError(friendly(e.message)));
  }, [search, onlyBanned, page]);

  useEffect(load, [load]);

  function submit(e: FormEvent) {
    e.preventDefault();
    setPage(0);
    setRows(null);
    setSearch(draft.trim());
  }

  async function unban(u: AdminUser) {
    setBusy(u.id);
    try {
      await setBan(u.id, false);
      toast(`${u.full_name ?? "Member"} can use Rhoomie again.`, "success");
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
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h1 className="text-h2 font-bold text-ink">Users</h1>
        {rows ? (
          <span className="text-body-s text-muted">
            {total.toLocaleString("en-IN")} {total === 1 ? "member" : "members"}
            {search ? " match" : ""}
          </span>
        ) : null}
      </div>

      <form onSubmit={submit} className="flex flex-wrap items-center gap-3">
        <label className="flex min-w-[240px] flex-1 items-center gap-2.5 rounded-field border border-line-strong bg-bg px-4 py-2.5 focus-within:border-teal">
          <Icon name="user" size={20} className="shrink-0 text-muted" />
          <span className="sr-only">Search</span>
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Search by name, phone or email"
            className="min-w-0 flex-1 bg-transparent text-body-m text-ink outline-none placeholder:text-muted"
          />
        </label>
        <Button size="medium" variant="dark" type="submit">
          Search
        </Button>
        <label className="flex cursor-pointer items-center gap-2 text-body-s text-ink">
          <input
            type="checkbox"
            checked={onlyBanned}
            onChange={(e) => {
              setOnlyBanned(e.target.checked);
              setPage(0);
              setRows(null);
            }}
            className="size-4 accent-teal"
          />
          Only banned
        </label>
      </form>

      {error ? <Alert tone="error">{error}</Alert> : null}

      {rows === null && !error ? (
        <div className="p-10 text-center text-teal">
          <Spinner className="size-6" />
        </div>
      ) : rows?.length === 0 ? (
        <div className="rounded-card bg-bg p-10 text-center text-body-m text-muted shadow-e1">No members found.</div>
      ) : (
        <div className="overflow-x-auto rounded-card bg-bg shadow-e1">
          <table className="w-full min-w-[820px] text-body-s">
            <thead>
              <tr className="border-b border-line text-left text-muted">
                <th className="px-4 py-3 font-semibold">Member</th>
                <th className="px-4 py-3 font-semibold">Contact</th>
                <th className="px-4 py-3 font-semibold">City</th>
                <th className="px-4 py-3 font-semibold">Joined</th>
                <th className="px-4 py-3 text-right font-semibold">Messages</th>
                <th className="px-4 py-3 text-right font-semibold">Reported</th>
                <th className="px-4 py-3 font-semibold">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows?.map((u) => (
                <tr key={u.id} className="border-b border-line last:border-0">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-ink">{u.full_name ?? "No name"}</div>
                    <div className="flex gap-2 text-label-s">
                      {u.is_admin ? <span className="font-semibold text-teal">Admin</span> : null}
                      {u.banned_at ? (
                        <span className="font-semibold text-error" title={u.ban_reason ?? undefined}>
                          Banned {formatDateTime(u.banned_at)}
                        </span>
                      ) : null}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-ink">
                    <div>{formatPhone(u.phone) ?? "—"}</div>
                    {u.email ? <div className="text-label-s text-muted">{u.email}</div> : null}
                  </td>
                  <td className="px-4 py-3 text-ink">{cityLabel(u.city_slug)}</td>
                  <td className="px-4 py-3 text-ink">
                    <div>{formatDateTime(u.created_at)}</div>
                    <div className="text-label-s text-muted">Last login {formatDateTime(u.last_sign_in_at)}</div>
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-ink">{u.message_count}</td>
                  <td
                    className={`px-4 py-3 text-right tabular-nums ${u.report_count ? "font-semibold text-error" : "text-ink"}`}
                  >
                    {u.report_count}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {u.is_admin ? null : u.banned_at ? (
                      <Button
                        size="medium"
                        variant="secondary"
                        loading={busy === u.id}
                        disabled={busy !== null}
                        onClick={() => unban(u)}
                      >
                        Unban
                      </Button>
                    ) : (
                      <Button
                        size="medium"
                        variant="ghost"
                        className="!text-error"
                        disabled={busy !== null}
                        onClick={() => setBanning(u)}
                      >
                        Ban
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Pager
        page={page}
        total={total}
        onPage={(p) => {
          setPage(p);
          setRows(null);
        }}
      />

      {banning ? (
        <BanDialog
          user={banning}
          onClose={() => setBanning(null)}
          onDone={() => {
            toast(`${banning.full_name ?? "Member"} is banned.`, "success");
            setBanning(null);
            load();
          }}
        />
      ) : null}
    </div>
  );
}

function BanDialog({ user, onClose, onDone }: { user: AdminUser; onClose: () => void; onDone: () => void }) {
  const [reason, setReason] = useState("");
  const [hide, setHide] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-ink/40 p-4 md:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ban-title"
      onClick={onClose}
    >
      <div className="w-full max-w-[460px] rounded-card bg-bg p-6 shadow-e3" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between">
          <h2 id="ban-title" className="text-h3 font-bold text-ink">
            Ban {user.full_name ?? "this member"}?
          </h2>
          <button type="button" onClick={onClose} aria-label="Close" className="text-muted hover:text-ink">
            <Icon name="close" size={22} />
          </button>
        </div>
        <p className="mb-4 text-body-s text-muted">
          They won&apos;t be able to post, report or log in again. You can unban them any time.
        </p>
        <label className="mb-1.5 block text-label-m font-semibold text-ink" htmlFor="ban-reason">
          Reason (only admins see this)
        </label>
        <input
          id="ban-reason"
          value={reason}
          maxLength={200}
          onChange={(e) => setReason(e.target.value)}
          placeholder="e.g. Asking for deposits before visits"
          className="mb-4 w-full rounded-field border border-line-strong px-4 py-2.5 text-body-m text-ink outline-none focus:border-teal"
        />
        <label className="mb-5 flex cursor-pointer items-center gap-2.5 text-body-m text-ink">
          <input type="checkbox" checked={hide} onChange={(e) => setHide(e.target.checked)} className="size-4 accent-teal" />
          Also remove all {user.message_count} of their messages
        </label>
        {error ? <p className="mb-3 text-body-s text-error">{error}</p> : null}
        <Button
          full
          variant="dark"
          className="!bg-error"
          loading={busy}
          onClick={async () => {
            setBusy(true);
            setError(null);
            try {
              await setBan(user.id, true, reason, hide);
              onDone();
            } catch (e) {
              setError(friendly((e as Error).message));
              setBusy(false);
            }
          }}
        >
          Ban member
        </Button>
      </div>
    </div>
  );
}

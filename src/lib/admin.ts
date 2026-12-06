"use client";

import { getSupabase } from "./supabase/client";

// Admin dashboard data. Every call goes to a database function that checks
// the caller is listed in public.admins and refuses otherwise
// (see supabase/migrations/20261206120000_admin_dashboard.sql).

export type CityStat = {
  slug: string;
  name: string;
  active: boolean;
  members: number;
  messages: number;
  messages_7d: number;
};

export type AdminStats = {
  total_users: number;
  signups_today: number;
  signups_7d: number;
  signups_30d: number;
  banned_users: number;
  total_messages: number;
  messages_7d: number;
  open_reports: number;
  signups_by_day: { day: string; count: number }[];
  cities: CityStat[];
};

export type AdminUser = {
  id: string;
  full_name: string | null;
  city_slug: string | null;
  phone: string | null;
  email: string | null;
  created_at: string;
  last_sign_in_at: string | null;
  banned_at: string | null;
  ban_reason: string | null;
  message_count: number;
  report_count: number;
  is_admin: boolean;
  total_count: number;
};

export type ReportStatus = "open" | "reviewed" | "actioned" | "dismissed";

export type AdminReport = {
  id: number;
  reason: string;
  status: ReportStatus;
  created_at: string;
  reporter_id: string;
  reporter_name: string | null;
  reported_user_id: string | null;
  reported_user_name: string | null;
  reported_user_banned: boolean | null;
  message_id: number | null;
  message_body: string | null;
  message_city: string | null;
  message_created_at: string | null;
  message_hidden: boolean | null;
  total_count: number;
};

export const ADMIN_PAGE_SIZE = 50;

async function rpc<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await getSupabase().rpc(fn, args);
  if (error) throw new Error(error.message);
  return data as T;
}

export const checkIsAdmin = () => rpc<boolean>("is_admin");

export const fetchStats = () => rpc<AdminStats>("admin_stats");

export const fetchUsers = (search: string, onlyBanned: boolean, page: number) =>
  rpc<AdminUser[]>("admin_list_users", {
    search: search || null,
    only_banned: onlyBanned,
    page_size: ADMIN_PAGE_SIZE,
    page_offset: page * ADMIN_PAGE_SIZE,
  });

export const setBan = (target: string, banned: boolean, reason?: string, hideMessages = false) =>
  rpc<void>("admin_set_ban", { target, banned, reason: reason ?? null, hide_messages: hideMessages });

export const fetchReports = (status: ReportStatus | "all", page: number) =>
  rpc<AdminReport[]>("admin_list_reports", {
    status_filter: status,
    page_size: ADMIN_PAGE_SIZE,
    page_offset: page * ADMIN_PAGE_SIZE,
  });

export const removeMessage = (id: number) => rpc<void>("admin_remove_message", { target_message: id });
export const restoreMessage = (id: number) => rpc<void>("admin_restore_message", { target_message: id });
export const setReportStatus = (id: number, status: ReportStatus) =>
  rpc<void>("admin_set_report_status", { target_report: id, new_status: status });

export const setCityActive = (slug: string, active: boolean) =>
  rpc<void>("admin_set_city_active", { target_city: slug, make_active: active });

export function formatDateTime(iso: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

export function formatPhone(phone: string | null) {
  if (!phone) return null;
  const d = phone.replace(/\D/g, "");
  if (d.length === 12 && d.startsWith("91")) return `+91 ${d.slice(2, 7)} ${d.slice(7)}`;
  return `+${d}`;
}

/** "delhi-ncr" → "Delhi NCR", "bangalore" → "Bangalore". */
export function cityLabel(slug: string | null) {
  if (!slug) return "—";
  return slug
    .split("-")
    .map((w) => (w.length <= 3 ? w.toUpperCase() : w[0].toUpperCase() + w.slice(1)))
    .join(" ");
}

"use client";

import { NotificationList, useNotifications } from "@/components/app/Notifications";
import { BackLink } from "@/components/roommates/ui";
import { SettingsNav } from "@/app/account/page";

// Figma "Notifications" as a full page (the bell opens the same list as a panel).
export default function NotificationsPage() {
  const { unread, markAll } = useNotifications();
  return (
    <main className="flex flex-1 flex-col bg-surface px-5 py-6 md:px-10 md:py-10 xl:px-20">
      <div className="mx-auto flex w-full max-w-[1100px] flex-col gap-6">
        <BackLink />
        <div className="grid gap-6 md:grid-cols-[220px_1fr]">
          <SettingsNav active="notifications" />
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h1 className="flex items-center gap-2 text-h2 font-bold text-ink">
                Notifications
                {unread ? <span className="rounded-full bg-error px-2.5 py-0.5 text-label-s font-bold text-on-dark">{unread} new</span> : null}
              </h1>
              {unread ? (
                <button type="button" onClick={markAll} className="text-label-m font-semibold text-teal hover:underline">
                  Mark all read
                </button>
              ) : null}
            </div>
            <div className="overflow-hidden rounded-card bg-bg pb-2 shadow-e1">
              <NotificationList />
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}

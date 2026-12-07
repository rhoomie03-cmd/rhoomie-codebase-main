"use client";

import { Icon } from "@/components/Icon";

// Desktop placeholder (the list is always visible on the left).
export default function MessagesIndex() {
  return (
    <div className="m-auto flex max-w-sm flex-col items-center gap-3 p-10 text-center">
      <Icon name="chat" size={36} className="text-muted" />
      <p className="text-body-m text-muted">Pick a conversation on the left.</p>
    </div>
  );
}

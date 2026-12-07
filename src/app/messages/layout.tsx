import type { ReactNode } from "react";
import { MemberShell } from "@/components/app/MemberShell";
import { MessagesFrame } from "@/components/roommates/MessagesFrame";

// Figma "Messages" + "1:1 Chat". Desktop: list on the left, chat on the right.
// Phone/tablet: list and chat are separate screens.
export default function MessagesLayout({ children }: { children: ReactNode }) {
  return (
    <MemberShell fill>
      <MessagesFrame>{children}</MessagesFrame>
    </MemberShell>
  );
}

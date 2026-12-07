import type { ReactNode } from "react";
import { MemberShell } from "@/components/app/MemberShell";

export default function RoommatesLayout({ children }: { children: ReactNode }) {
  return <MemberShell>{children}</MemberShell>;
}

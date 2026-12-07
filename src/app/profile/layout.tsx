import type { ReactNode } from "react";
import { MemberShell } from "@/components/app/MemberShell";

export default function ProfileLayout({ children }: { children: ReactNode }) {
  return <MemberShell flow>{children}</MemberShell>;
}

import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHero, PublicFooter, PublicHeader } from "@/components/site/PublicChrome";
import { ContactForm } from "./ContactForm";

export const metadata: Metadata = {
  title: "Help & contact · Rhoomie",
  description: "Send the Rhoomie team a message. We're here every day.",
};

// Figma "Help & contact".
export default function HelpPage() {
  return (
    <div className="flex min-h-dvh flex-col bg-bg">
      <PublicHeader />
      <main className="flex-1">
        <PageHero overline="Help & contact" title="We're here every day.">
          Send us a message and we&apos;ll get back to you. For anything urgent about your safety, call 112 first, then tell us.
        </PageHero>
        <Suspense fallback={null}>
          <ContactForm />
        </Suspense>
      </main>
      <PublicFooter />
    </div>
  );
}

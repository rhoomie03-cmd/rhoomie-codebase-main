"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ButtonLink } from "@/components/Button";
import { Logo } from "@/components/Logo";
import { Icon, type IconName } from "@/components/Icon";
import { MatchPill, Tag } from "@/components/roommates/ui";
import { track } from "@/lib/analytics";
import { LEGAL } from "@/lib/legal";

// Figma "D · Landing" / "T · Landing" (Website Functioning page), with the
// "Hero video" component from the Design system page: three scenes that
// cross-fade with a slow zoom behind the hero text.

const NAV = [
  { href: "#how", label: "How it works" },
  { href: "/roommates", label: "Find roommates" },
  { href: "#safety", label: "Safety" },
  { href: "#stories", label: "Stories" },
  { href: "#faq", label: "FAQ" },
];

const STATS = [
  { n: "48k+", label: "verified members" },
  { n: "92%", label: "would match again" },
  { n: "3 days", label: "to a first chat, on average" },
  { n: "0", label: "exact addresses shared" },
];

const STEPS: { icon: IconName; title: string; body: string }[] = [
  { icon: "user", title: "Tell us how you live", body: "A two-minute lifestyle quiz: sleep, food, guests, tidiness and budget." },
  { icon: "sparkle", title: "Meet people who fit", body: "See a match score for everyone nearby, with the reasons behind it." },
  { icon: "key", title: "Chat, visit, move in", body: "Talk safely on Rhoomie, plan a visit, and share your address only when you're ready." },
];

const FEATURES: { icon: IconName; title: string; body: string }[] = [
  {
    icon: "people",
    title: "Lifestyle matching",
    body: "Sleep times, cleanliness, food, guests and work hours. We score how well your days fit, not just your budget.",
  },
  {
    icon: "shield",
    title: "Verified profiles",
    body: "Every member confirms their phone number and a government ID before going live. Look for the teal Verified profile badge.",
  },
  {
    icon: "pin",
    title: "Privacy-first location",
    body: "Others only ever see your neighbourhood. Your exact address stays yours until you choose to share it.",
  },
];

const PEOPLE = [
  { name: "Ananya, 24", photo: "/landing/person-ananya.jpg", score: 92, line: "Product designer · Koramangala", tags: ["Early riser", "Vegetarian", "₹14–18k"] },
  { name: "Meghna, 26", photo: "/landing/person-meghna.jpg", score: 89, line: "Data analyst · HSR Layout", tags: ["Tidy", "Yoga", "₹12–16k"] },
  { name: "Sneha, 25", photo: "/landing/person-sneha.jpg", score: 87, line: "Architect · Indiranagar", tags: ["Night owl", "Plants", "₹15–20k"] },
  { name: "Kabir, 27", photo: "/landing/person-kabir.jpg", score: 84, line: "Software engineer · Whitefield", tags: ["Gym", "Non-veg", "₹13–17k"] },
];

const STORIES = [
  {
    quote: "“Meghna and I matched at 94% and it shows. Same sleep schedule, same love for filter coffee. Eight months in, zero fights about dishes.”",
    name: "Kabir Sethi",
    line: "Software engineer · Pune · Verified profile",
    photo: "/landing/story-kabir.png",
  },
  {
    quote: "“I moved from Lucknow knowing nobody. Sneha's profile said ‘plants, quiet weekdays, loud Sundays’. That was exactly me.”",
    name: "Diya Rao",
    line: "Marketing associate · Bengaluru · Verified profile",
    photo: "/landing/story-diya.png",
  },
  {
    quote: "“The location privacy sold me. Nobody saw my address until we'd chatted for a week and met at a café.”",
    name: "Meghna Iyer",
    line: "Data analyst · Bengaluru · Verified profile",
    photo: "/landing/story-meghna.png",
  },
];

const SAFETY: { icon: IconName; title: string; body: string }[] = [
  { icon: "shield", title: "Verified profiles", body: "Phone and government ID checks for every member." },
  { icon: "pin", title: "Neighbourhood only", body: "Your exact address is never shown." },
  { icon: "flag", title: "Report and block", body: "One tap, reviewed within 24 hours." },
  { icon: "chat", title: "Private chat", body: "No phone numbers until you share them." },
];

const FAQ = [
  {
    q: "How does Rhoomie verify people?",
    a: "Every member confirms their mobile number with a one-time code before they can join. Profiles that pass our checks show the teal Verified profile badge.",
  },
  { q: "Is Rhoomie free?", a: "Yes. Creating a profile, seeing your matches and chatting are all free." },
  {
    q: "Who can see my location?",
    a: "Other members only see the neighbourhoods you pick, never your exact address. You decide if and when to share more in a private chat.",
  },
  {
    q: "Can I list a room I already have?",
    a: "Yes. Add the neighbourhood and rent in your profile and mention the room in your bio, so people looking in that area can find you.",
  },
];

const HERO_SCENES = ["/landing/hero-1.jpg", "/landing/hero-2.jpg", "/landing/hero-3.jpg"];

function Overline({ children, tone = "teal", center = false }: { children: string; tone?: "teal" | "marigold"; center?: boolean }) {
  return (
    <p
      className={`text-overline font-bold uppercase tracking-[0.08em] ${tone === "teal" ? "text-teal" : "text-marigold"} ${center ? "text-center" : ""}`}
    >
      {children}
    </p>
  );
}

function SectionTitle({ children, dark = false, center = false }: { children: string; dark?: boolean; center?: boolean }) {
  return (
    <h2
      className={`text-h2 font-extrabold tracking-[-0.01em] md:text-display-m ${dark ? "text-on-dark" : "text-ink"} ${center ? "text-center" : ""}`}
    >
      {children}
    </h2>
  );
}

function Stars() {
  return (
    <div className="flex gap-0.5 text-teal" aria-label="5 out of 5 stars">
      {Array.from({ length: 5 }, (_, i) => (
        <Icon key={i} name="star" size={18} />
      ))}
    </div>
  );
}

function VerifiedBadge() {
  return (
    <span className="inline-flex size-[18px] items-center justify-center rounded-full bg-teal-deep text-on-dark" aria-label="Verified profile">
      <Icon name="check" size={12} />
    </span>
  );
}

function FaqItem({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="w-full rounded-[16px] border border-line bg-bg">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left"
      >
        <span className="text-h4 font-bold text-ink">{q}</span>
        <span className={`shrink-0 text-teal transition-transform ${open ? "rotate-45" : ""}`}>
          <Icon name="plus" size={22} />
        </span>
      </button>
      {open ? <p className="px-6 pb-5 text-body-m text-muted">{a}</p> : null}
    </div>
  );
}

export default function Home() {
  useEffect(() => track("landing_viewed"), []);

  return (
    <div className="flex min-h-dvh flex-col bg-bg">
      {/* Nav */}
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-line bg-bg px-5 md:h-20 md:px-10 xl:px-20">
        <Logo />
        <nav className="hidden items-center gap-9 text-label-m font-semibold text-ink lg:flex" aria-label="Main">
          {NAV.map((n) => (
            <Link key={n.label} href={n.href} className="hover:text-teal">
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2 md:gap-3 [&_a]:whitespace-nowrap">
          <span className="hidden sm:contents">
            <ButtonLink href="/login" variant="ghost" size="medium">
              Log in
            </ButtonLink>
          </span>
          <ButtonLink href="/signup" size="medium">
            Sign up free
          </ButtonLink>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="relative flex min-h-[640px] items-center overflow-hidden bg-teal-deep px-5 py-20 md:min-h-[820px] md:px-10 xl:px-20">
          <div className="absolute inset-0" aria-hidden="true">
            {HERO_SCENES.map((src) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={src} src={src} alt="" className="hero-scene absolute inset-0 size-full object-cover" />
            ))}
          </div>
          <div
            className="absolute inset-0 bg-gradient-to-r from-[rgba(7,59,58,0.94)] via-[rgba(7,59,58,0.72)] to-[rgba(7,59,58,0.12)]"
            aria-hidden="true"
          />
          <div className="absolute inset-0 bg-teal-deep/50 md:hidden" aria-hidden="true" />
          <div className="relative flex max-w-[620px] flex-col items-start gap-6">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/12 px-3 py-1.5 text-overline font-bold uppercase tracking-[0.08em] text-on-dark">
              <Icon name="shield" size={16} /> 48,000+ verified members
            </span>
            <h1 className="text-display-m font-extrabold tracking-[-0.02em] text-on-dark md:text-display-l lg:text-display-xl">
              Find a roommate who feels like home.
            </h1>
            <p className="text-body-l text-on-dark-muted">
              Rhoomie matches you on how you live, not just what you pay. Verified people, honest profiles, and chats that stay
              private until you&apos;re ready to meet.
            </p>
            <div className="flex flex-wrap gap-3">
              <ButtonLink href="/signup">
                Find my roommate <Icon name="arrow" size={18} />
              </ButtonLink>
              <ButtonLink href="#how" variant="light">
                See how it works
              </ButtonLink>
            </div>
            <div className="flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/landing/hero-faces.png" alt="" width={114} height={36} className="h-9 w-[114px]" />
              <p className="text-body-s text-on-dark-muted">Loved in Hyderabad, Bangalore, Pune, Delhi NCR, Chennai and Mumbai</p>
            </div>
          </div>
          <div className="absolute bottom-8 right-5 hidden items-center gap-3 rounded-[20px] bg-bg px-[18px] py-3.5 shadow-e3 md:flex xl:right-20">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/landing/hero-pair.png" alt="" width={68} height={40} className="h-10 w-[68px]" />
            <div className="flex flex-col gap-0.5">
              <p className="text-label-m font-semibold text-ink">Priya &amp; Ananya</p>
              <p className="text-body-s text-muted">Matched on sleep, food and budget</p>
            </div>
            <MatchPill score={92} size="lg" suffix="" />
          </div>
        </section>

        {/* Stats */}
        <section className="grid grid-cols-2 gap-6 bg-marigold-soft px-5 py-10 md:grid-cols-4 md:px-10 xl:px-20">
          {STATS.map((s) => (
            <div key={s.label} className="flex flex-col gap-0.5">
              <p className="text-[32px] font-extrabold leading-[40px] tracking-[-0.01em] text-teal-deep md:text-[40px] md:leading-[44px]">
                {s.n}
              </p>
              <p className="text-body-s text-ink">{s.label}</p>
            </div>
          ))}
        </section>

        {/* How it works */}
        <section id="how" className="flex scroll-mt-20 flex-col gap-6 px-5 py-20 md:gap-12 md:px-10 md:py-28 xl:px-20">
          <div className="flex flex-col gap-3">
            <Overline>How it works</Overline>
            <SectionTitle>Three steps to your people</SectionTitle>
          </div>
          <div className="grid gap-6 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <div key={s.title} className="flex flex-col gap-3.5 rounded-card bg-surface p-7">
                <div className="flex items-center gap-3">
                  <span className="flex size-11 items-center justify-center rounded-full bg-marigold text-h4 font-bold text-on-cta">
                    {i + 1}
                  </span>
                  <Icon name={s.icon} size={24} className="text-teal" />
                </div>
                <h3 className="text-h3 font-bold text-ink">{s.title}</h3>
                <p className="text-body-m text-muted">{s.body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Features */}
        <section className="flex flex-col gap-6 bg-gradient-to-b from-white to-mist px-5 py-20 md:gap-12 md:px-10 md:py-24 xl:px-20">
          <div className="flex flex-col gap-3">
            <Overline>Why Rhoomie</Overline>
            <SectionTitle>Built for living well together</SectionTitle>
          </div>
          <div className="grid gap-6 md:grid-cols-3">
            {FEATURES.map((f) => (
              <div key={f.title} className="flex flex-col gap-3.5 rounded-card border border-line bg-bg p-7">
                <span className="flex size-[52px] items-center justify-center rounded-[16px] bg-gradient-to-br from-marigold-soft to-mist text-teal">
                  <Icon name={f.icon} size={26} />
                </span>
                <h3 className="text-h3 font-bold text-ink">{f.title}</h3>
                <p className="text-body-m text-muted">{f.body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Meet people */}
        <section className="flex flex-col gap-8 px-5 py-20 md:px-10 md:py-24 xl:px-20">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-col gap-3">
              <Overline>Near you in Bengaluru</Overline>
              <SectionTitle>People looking right now</SectionTitle>
            </div>
            <ButtonLink href="/roommates" variant="secondary" size="medium">
              Browse all roommates <Icon name="arrow" size={18} />
            </ButtonLink>
          </div>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {PEOPLE.map((p) => (
              <article key={p.name} className="flex flex-col overflow-hidden rounded-[20px] border border-line bg-bg shadow-e1">
                <div className="relative h-[260px] shrink-0 overflow-hidden">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.photo} alt="" className="absolute inset-0 size-full object-cover object-top" />
                  <span className="absolute left-3.5 top-3.5">
                    <MatchPill score={p.score} size="lg" />
                  </span>
                  <span className="absolute right-3.5 top-3.5 rounded-full bg-bg p-2 text-teal">
                    <Icon name="heart" size={18} />
                  </span>
                </div>
                <div className="flex flex-1 flex-col gap-2.5 px-[18px] pb-[18px] pt-4">
                  <div className="flex items-center gap-1.5">
                    <h3 className="text-h4 font-bold text-ink">{p.name}</h3>
                    <VerifiedBadge />
                  </div>
                  <p className="text-body-s text-muted">{p.line}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {p.tags.map((t) => (
                      <Tag key={t}>{t}</Tag>
                    ))}
                  </div>
                  <div className="mt-auto grid grid-cols-2 gap-2 pt-1 [&_a]:whitespace-nowrap [&_a]:px-3">
                    <ButtonLink href="/signup" variant="secondary" size="medium">
                      View profile
                    </ButtonLink>
                    <ButtonLink href="/signup" size="medium">
                      Say hi
                    </ButtonLink>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* Stories */}
        <section
          id="stories"
          className="flex scroll-mt-20 flex-col gap-8 bg-gradient-to-br from-marigold-soft to-mist px-5 py-20 md:px-10 md:py-24 xl:px-20"
        >
          <div className="flex flex-col gap-3">
            <Overline>Stories</Overline>
            <SectionTitle>Roommates who found home</SectionTitle>
          </div>
          <div className="grid items-start gap-6 md:grid-cols-3">
            {STORIES.map((s) => (
              <figure key={s.name} className="flex flex-col gap-5 rounded-card bg-bg p-7 shadow-e2">
                <Stars />
                <blockquote className="text-body-l text-ink">{s.quote}</blockquote>
                <figcaption className="flex items-center gap-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={s.photo} alt="" width={44} height={44} className="size-11 rounded-full object-cover" />
                  <span className="flex flex-col gap-0.5">
                    <span className="text-label-m font-semibold text-ink">{s.name}</span>
                    <span className="text-body-s text-muted">{s.line}</span>
                  </span>
                </figcaption>
              </figure>
            ))}
          </div>
        </section>

        {/* Safety */}
        <section
          id="safety"
          className="flex scroll-mt-20 flex-col gap-10 bg-teal-deep px-5 py-20 md:px-10 md:py-24 lg:flex-row lg:items-center lg:gap-16 xl:px-20"
        >
          <div className="flex flex-col gap-4 lg:w-[480px] lg:shrink-0">
            <Overline tone="marigold">Safe by design</Overline>
            <SectionTitle dark>You decide who sees what, and when.</SectionTitle>
            <p className="text-body-l text-on-dark-muted">
              Rhoomie was built with women renting alone in mind. Every safety tool is one tap away.
            </p>
          </div>
          <div className="grid flex-1 gap-4 sm:grid-cols-2">
            {SAFETY.map((s) => (
              <div key={s.title} className="flex flex-col gap-2 rounded-[20px] bg-white/8 p-5">
                <Icon name={s.icon} size={24} className="text-marigold" />
                <h3 className="text-h4 font-bold text-on-dark">{s.title}</h3>
                <p className="text-body-s text-on-dark-muted">{s.body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="flex scroll-mt-20 flex-col items-center gap-8 px-5 py-20 md:px-10 md:py-24 xl:px-20">
          <div className="flex flex-col gap-3">
            <Overline center>Questions</Overline>
            <SectionTitle center>Good to know</SectionTitle>
          </div>
          <div className="flex w-full max-w-[800px] flex-col gap-3">
            {FAQ.map((f) => (
              <FaqItem key={f.q} q={f.q} a={f.a} />
            ))}
          </div>
        </section>

        {/* CTA band */}
        <section className="px-5 pb-20 md:px-10 md:pb-24 xl:px-20">
          <div className="flex flex-col items-start gap-6 rounded-[32px] bg-gradient-to-br from-teal-deep to-[#0e8a82] p-8 md:flex-row md:items-center md:justify-between md:p-16">
            <div className="flex flex-col gap-3">
              <h2 className="text-h2 font-extrabold tracking-[-0.01em] text-on-dark md:text-display-m">
                Your next home starts with the right person.
              </h2>
              <p className="text-body-l text-on-dark-muted">Free to join. Your first matches in under two minutes.</p>
            </div>
            <ButtonLink href="/signup">
              Create free profile
            </ButtonLink>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="flex flex-col gap-10 bg-teal-deep px-5 pb-8 pt-16 md:px-10 md:pt-[72px] xl:px-20">
        <div className="flex flex-col justify-between gap-10 md:flex-row">
          <div className="flex max-w-[360px] flex-col gap-4">
            <Logo reverse />
            <p className="text-body-s text-on-dark-muted">Roommate matching for India&apos;s cities. Made in Bengaluru.</p>
          </div>
          <div className="flex flex-wrap gap-x-[72px] gap-y-6">
            {[
              { title: "Product", links: [["How it works", "#how"], ["Find roommates", "/roommates"], ["Safety", "#safety"], ["Stories", "#stories"]] },
              { title: "Help", links: [["FAQ", "#faq"], ["Log in", "/login"], ["Sign up", "/signup"]] },
              { title: "Legal", links: [["Privacy Policy", "/privacy"], ["Terms of Service", "/terms"]] },
            ].map((col) => (
              <div key={col.title} className="flex flex-col gap-3">
                <p className="text-label-m font-semibold text-on-dark">{col.title}</p>
                {col.links.map(([label, href]) => (
                  <Link key={label} href={href} className="text-body-s text-on-dark-muted hover:text-on-dark">
                    {label}
                  </Link>
                ))}
              </div>
            ))}
          </div>
        </div>
        <div className="h-px w-full bg-white/15" />
        <p className="text-body-s text-on-dark-muted">© 2026 {LEGAL.company}</p>
      </footer>
    </div>
  );
}

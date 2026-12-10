import type { Metadata } from "next";
import { Icon, type IconName } from "@/components/Icon";
import { PageHero, PublicFooter, PublicHeader } from "@/components/site/PublicChrome";
import { LEGAL } from "@/lib/legal";

export const metadata: Metadata = {
  title: "About Rhoomie · Company and press",
  description: "Rhoomie launched in Bengaluru in December 2026. We match people on how they actually live.",
};

const VALUES: { icon: IconName; title: string; body: string }[] = [
  { icon: "shield", title: "Verified first", body: "Every profile confirms a phone number, and members can add a quick selfie check. No government ID needed." },
  { icon: "lock", title: "Private by default", body: "Nobody sees your exact address until you choose to share it." },
  { icon: "people", title: "People over places", body: "We match on how you live, then help you find the flat together." },
];

// Figma "Company": About us and Press. No Careers section.
export default function CompanyPage() {
  return (
    <div className="flex min-h-dvh flex-col bg-bg">
      <PublicHeader />
      <main className="flex-1">
        <PageHero overline="About Rhoomie" title="Home is the people you share it with.">
          We launched Rhoomie in Bengaluru in December 2026, after one too many roommate horror stories. We match people on how they
          actually live, so home feels like home.
        </PageHero>

        <section id="about" className="flex scroll-mt-24 flex-col gap-8 px-5 py-16 md:px-10 md:py-20 xl:px-20">
          <div className="flex flex-col gap-3">
            <p className="text-overline font-bold uppercase tracking-[0.08em] text-teal">About us</p>
            <h2 className="text-h2 font-extrabold text-ink md:text-display-m">Built on trust, not listings</h2>
          </div>
          <div className="grid gap-5 md:grid-cols-3">
            {VALUES.map((v) => (
              <div
                key={v.title}
                className="flex flex-col gap-3 rounded-card bg-surface p-6 transition-[transform,box-shadow] duration-300 hover:-translate-y-1 hover:shadow-e2 motion-reduce:hover:translate-y-0"
              >
                <Icon name={v.icon} size={22} className="text-teal" />
                <h3 className="text-h4 font-bold text-ink">{v.title}</h3>
                <p className="text-body-m text-muted">{v.body}</p>
              </div>
            ))}
          </div>
        </section>

        <section id="press" className="flex scroll-mt-24 flex-col items-start gap-4 px-5 pb-20 md:px-10 xl:px-20">
          <p className="text-overline font-bold uppercase tracking-[0.08em] text-teal">Press</p>
          <h2 className="text-h2 font-extrabold text-ink md:text-display-m">Writing about us?</h2>
          <p className="max-w-[760px] text-body-l text-muted">
            Rhoomie launched in Bengaluru in December 2026. For interviews, logos and photos, write to{" "}
            <a href={`mailto:${LEGAL.supportEmail}?subject=Press`} className="font-semibold text-teal hover:underline">
              {LEGAL.supportEmail}
            </a>
            .
          </p>
          <a
            href={`mailto:${LEGAL.supportEmail}?subject=Press%20kit%20request`}
            className="inline-flex items-center gap-2 rounded-field border-[1.5px] border-teal px-5 py-[11px] text-button font-bold text-teal hover:bg-mist"
          >
            Request the press kit <Icon name="mail" size={18} />
          </a>
        </section>
      </main>
      <PublicFooter />
    </div>
  );
}

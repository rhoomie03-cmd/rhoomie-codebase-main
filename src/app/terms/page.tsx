import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, List, Mail, Section } from "@/components/LegalPage";
import { LEGAL } from "@/lib/legal";

export const metadata: Metadata = {
  title: "Terms of Service · Rhoomie",
  description: "The rules for using Rhoomie to find roommates and flats in India.",
};

// Starting draft: have it reviewed by a lawyer before launch.
export default function TermsPage() {
  return (
    <LegalPage
      title="Terms of Service"
      intro={
        <p>
          These terms are an agreement between you and {LEGAL.company} (&ldquo;Rhoomie&rdquo;, &ldquo;we&rdquo;,
          &ldquo;us&rdquo;) for using the Rhoomie website and app. By creating an account you agree to them and to our{" "}
          <Link href="/privacy" className="font-semibold text-teal hover:underline">
            Privacy Policy
          </Link>
          . If you don&apos;t agree, please don&apos;t use Rhoomie.
        </p>
      }
    >
      <Section title="1. What Rhoomie is">
        <p>
          Rhoomie is a platform that helps people find compatible roommates and rooms in Indian cities, through city
          chatrooms, roommate profiles, matching and one-to-one chats. We are an intermediary: we don&apos;t own, rent or
          manage any property, we aren&apos;t a broker or agent, and we aren&apos;t a party to any arrangement you make with
          another member.
        </p>
      </Section>

      <Section title="2. Who can use it">
        <List>
          <li>You must be at least 18 years old and able to enter a binding contract under Indian law.</li>
          <li>You may have only one account, and it must be in your own real name with a mobile number you own.</li>
          <li>You can&apos;t use Rhoomie if we have previously banned you.</li>
        </List>
      </Section>

      <Section title="3. Your account">
        <p>
          Keep your password and one-time codes to yourself. You&apos;re responsible for what happens on your account. Tell
          us at <Mail to={LEGAL.supportEmail} /> if you think someone else has access to it.
        </p>
      </Section>

      <Section title="4. Being a good member">
        <p>You agree not to:</p>
        <List>
          <li>Pretend to be someone else, or post false information about yourself, a room or a flat.</li>
          <li>Harass, threaten, abuse, stalk or discriminate against anyone, including based on religion, caste, gender, sexual orientation, region, food habits or disability.</li>
          <li>Post sexual, violent, hateful or illegal content, or anything that infringes someone else&apos;s rights.</li>
          <li>Share another person&apos;s personal details (like their number or address) without their permission.</li>
          <li>Ask for money, deposits or tokens before a viewing, or run scams, brokerage or paid listings through Rhoomie.</li>
          <li>Send spam, advertise, or use bots, scrapers or automated tools on Rhoomie.</li>
          <li>Try to break, overload or get around the security of Rhoomie, or access data you aren&apos;t meant to.</li>
          <li>Use Rhoomie for anything that breaks Indian law, including the Information Technology Act, 2000 and its rules.</li>
        </List>
      </Section>

      <Section title="5. Your content">
        <p>
          You own what you post: your photos, profile text and messages. You give us a non-exclusive, royalty-free licence
          to store, display and process it only so that Rhoomie can work (for example, showing your profile to other
          members). This licence ends when you delete the content or your account, except for copies we must keep by law.
        </p>
        <p>
          You confirm you have the right to post what you post, and that photos of you are actually of you.
        </p>
      </Section>

      <Section title="6. Safety, reports and moderation">
        <p>
          Members can report people and messages. We review reports and may remove content, hide profiles, or suspend or
          ban accounts that we reasonably believe break these terms or the law, with or without notice. We aim to act on
          reports quickly, and on valid legal orders within the time the law requires.
        </p>
        <p>
          We don&apos;t verify every member&apos;s identity, background or listing. Please take sensible precautions:
          meet first in a public place, see a flat in person before paying anything, never pay deposits to someone you
          haven&apos;t met, and sign a proper rental agreement. If you ever feel unsafe, contact the police (112).
        </p>
      </Section>

      <Section title="7. Arrangements between members">
        <p>
          Any agreement about renting, sharing rent, deposits or house rules is between you and the other members
          involved. Rhoomie isn&apos;t responsible for the conduct of members, the condition of any property, or any
          payment or dispute between members, on or off Rhoomie.
        </p>
      </Section>

      <Section title="8. Price">
        <p>
          Rhoomie is free to use today. If we ever introduce paid features, we&apos;ll tell you the price clearly before
          you pay, and nothing you already use will start costing money without your agreement.
        </p>
      </Section>

      <Section title="9. Ending your account">
        <p>
          You can leave whenever you want with <strong>Delete account</strong> in Account settings, or pause it any time with <strong>Deactivate account</strong>. This permanently
          deletes your account and data as described in our Privacy Policy. We may suspend or close your account if you
          break these terms, if the law requires it, or if we stop running Rhoomie, and we&apos;ll tell you where we
          reasonably can.
        </p>
      </Section>

      <Section title="10. Our liability">
        <p>
          We work hard to keep Rhoomie running and safe, but we provide it &ldquo;as is&rdquo;, without promising it will
          always be available, error-free, or that you&apos;ll find a match. To the extent the law allows, we aren&apos;t
          liable for indirect or consequential losses, or for losses caused by other members, and our total liability to
          you is limited to the greater of the amount you paid Rhoomie in the 12 months before the claim, or ₹1,000. Nothing in these terms limits rights you have under the Consumer
          Protection Act, 2019 or other laws that can&apos;t be excluded.
        </p>
      </Section>

      <Section title="11. Changes to these terms">
        <p>
          We may update these terms. If a change matters, we&apos;ll tell you in the app before it takes effect. If you keep
          using Rhoomie after that, the new terms apply. If you don&apos;t agree, you can delete your account.
        </p>
      </Section>

      <Section title="12. Law and disputes">
        <p>
          These terms are governed by the laws of India. Please contact us first so we can try to sort it out. If we
          can&apos;t, the courts at {LEGAL.courtsCity} have jurisdiction.
        </p>
      </Section>

      <Section id="grievance" title="13. Contact and Grievance Officer">
        <p>
          Questions about these terms: <Mail to={LEGAL.supportEmail} />
        </p>
        <p>
          Grievance Officer: {LEGAL.grievanceName}, <Mail to={LEGAL.grievanceEmail} />
          <br />
          {LEGAL.company}
          {LEGAL.cin ? ` (CIN ${LEGAL.cin})` : ""}, {LEGAL.address}
        </p>
        <p>
          We acknowledge complaints within 24 hours and resolve them within 15 days, as the Information Technology
          (Intermediary Guidelines and Digital Media Ethics Code) Rules, 2021 require. Requests to remove content that
          shows someone in a sexual or intimate way without consent are acted on within 24 hours.
        </p>
      </Section>
    </LegalPage>
  );
}
